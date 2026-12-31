/* GPS kalite kapısı: alıcının kendi raporuna ve uçuşun medyanına göre bir konumun güvenilir olup olmadığına karar verir; son güvenilir konumu saklar. */
#include "gnss_gate.h"
#include "params.h"
#include <math.h>
#include <string.h>

#define EARTH_R_M   6371000.0
#define DEG2RAD     0.017453292519943295

void gnss_gate_init(gnss_gate_t *g)
{
    memset(g, 0, sizeof(*g));
    g->hacc_bar = GNSS_MAX_HACC_M;
    g->pdop_bar = GNSS_MAX_PDOP;
}

static float window_median(const float *w, uint32_t n)
{
    float t[GNSS_MEDIAN_WINDOW];
    for (uint32_t i = 0; i < n; i++) {
        float v = w[i];
        uint32_t j = i;
        while (j > 0 && t[j - 1] > v) { t[j] = t[j - 1]; j--; }
        t[j] = v;
    }
    return (n & 1u) ? t[n / 2] : 0.5f * (t[n / 2 - 1] + t[n / 2]);
}

static float clampf(float x, float lo, float hi) { return x < lo ? lo : (x > hi ? hi : x); }

/* Kalite sınırlarını uçuşun medyanına göre ayarlar. */
static void update_bars(gnss_gate_t *g, const gnss_fix_t *fix)
{
    if (!fix->valid_epoch || fix->fix_type != 3 || !fix->gnss_fix_ok) return;
    if (!(fix->h_acc_m > 0.0f) || !(fix->pdop > 0.0f)) return;
    g->hacc_win[g->win_i] = fix->h_acc_m;
    g->pdop_win[g->win_i] = fix->pdop;
    g->win_i = (g->win_i + 1u) % GNSS_MEDIAN_WINDOW;
    if (g->win_n < GNSS_MEDIAN_WINDOW) g->win_n++;
    if (g->win_n < GNSS_MEDIAN_WINDOW / 2) return;
    float mh = window_median(g->hacc_win, g->win_n);
    float mp = window_median(g->pdop_win, g->win_n);
    g->hacc_bar = clampf(GNSS_REL_FACTOR * mh, GNSS_MAX_HACC_M, GNSS_HACC_CEILING_M);
    g->pdop_bar = clampf(GNSS_REL_FACTOR * mp, GNSS_MAX_PDOP,   GNSS_PDOP_CEILING);
}

/* Konum kullanılabilir mi? */
bool gnss_fix_usable(const gnss_gate_t *g, const gnss_fix_t *fix)
{
    if (!fix->valid_epoch) return false;
    if (fix->fix_type != 3) return false;
    if (!fix->gnss_fix_ok) return false;
    if (fix->num_sv < GNSS_MIN_SV) return false;
    if (!(fix->pdop > 0.0f && fix->pdop < g->pdop_bar)) return false;
    if (!(fix->h_acc_m > 0.0f && fix->h_acc_m < g->hacc_bar)) return false;
    if (!(fix->v_acc_m > 0.0f && fix->v_acc_m < GNSS_MAX_VACC_M * (g->hacc_bar / GNSS_MAX_HACC_M))) return false;
    if (!(fix->s_acc_mss >= 0.0f && fix->s_acc_mss < GNSS_MAX_SACC_MSS)) return false;
    if (fix->jam_ind > GNSS_JAM_IND_MAX) return false;
    if (fix->lat_1e7 == 0 && fix->lon_1e7 == 0) return false;
    if (fabsf(fix->vel_ned[0]) > 600.0f || fabsf(fix->vel_ned[1]) > 600.0f ||
        fabsf(fix->vel_ned[2]) > 600.0f) return false;
    return true;
}

/* Yeni GPS konumunu değerlendirir, son güvenilir konumu günceller. */
bool gnss_gate_update(gnss_gate_t *g, const gnss_fix_t *fix, flight_event_t *ev_out)
{
    if (ev_out) *ev_out = EV_NONE;
    update_bars(g, fix);
    bool ok = gnss_fix_usable(g, fix);

    if (fix->valid_epoch) {
        bool same = fix->lat_1e7 == g->prev_lat && fix->lon_1e7 == g->prev_lon &&
                    fix->height_msl_m == g->prev_h;
        bool stale = fix->itow_ms == g->prev_itow;
        g->frozen_epochs = (same || stale) ? g->frozen_epochs + 1 : 0;
        g->prev_lat = fix->lat_1e7; g->prev_lon = fix->lon_1e7;
        g->prev_h = fix->height_msl_m; g->prev_itow = fix->itow_ms;
        if (g->frozen_epochs >= GNSS_FROZEN_EPOCHS - 1) ok = false;
    }

    if (ok) {
        g->good_consec++;
        g->bad_consec = 0;
        g->t_last_good_us = fix->t_us;
        g->lkg_valid     = true;
        g->lkg_lat_1e7   = fix->lat_1e7;
        g->lkg_lon_1e7   = fix->lon_1e7;
        g->lkg_height_m  = fix->height_msl_m;
        g->lkg_t_us      = fix->t_us;
        g->lkg_h_acc_m   = fix->h_acc_m;
        g->lkg_num_sv    = fix->num_sv;
        if (!g->trusted && g->good_consec >= GNSS_REACQ_CONSEC) {
            g->trusted = true;
            g->n_reacq++;
            if (ev_out) *ev_out = EV_GNSS_REACQUIRED;
        }
    } else {
        g->good_consec = 0;
        g->bad_consec++;
        if (g->trusted) {
            g->trusted = false;
            g->n_lost++;
            if (ev_out) *ev_out = EV_GNSS_LOST;
        }
    }
    return g->trusted && ok;
}

void gnss_gate_origin_accumulate(gnss_gate_t *g, const gnss_fix_t *fix)
{
    if (!gnss_fix_usable(g, fix)) return;
    g->origin_acc_lat += (double)fix->lat_1e7 * 1e-7;
    g->origin_acc_lon += (double)fix->lon_1e7 * 1e-7;
    g->origin_acc_h   += (double)fix->height_msl_m;
    g->origin_n++;
}

/* Başlangıç noktasını kilitler. */
bool gnss_gate_origin_latch(gnss_gate_t *g)
{
    if (g->origin_n < 5) return false;
    double n = (double)g->origin_n;
    gnss_gate_origin_force(g, g->origin_acc_lat / n, g->origin_acc_lon / n,
                           (float)(g->origin_acc_h / n));
    g->origin_acc_lat = g->origin_acc_lon = g->origin_acc_h = 0.0;
    g->origin_n = 0;
    return true;
}

void gnss_gate_origin_force(gnss_gate_t *g, double lat_deg, double lon_deg, float h_m)
{
#if GNSS_ENU_FLOAT

    g->lat0_1e7 = (int32_t)llround(lat_deg * 1e7);
    g->lon0_1e7 = (int32_t)llround(lon_deg * 1e7);
    g->lat0_rad = (double)g->lat0_1e7 * 1e-7 * DEG2RAD;
    g->lon0_rad = (double)g->lon0_1e7 * 1e-7 * DEG2RAD;
    g->m_per_dlat = (float)(EARTH_R_M * DEG2RAD * 1e-7);
    g->m_per_dlon = (float)(EARTH_R_M * DEG2RAD * 1e-7 * cos(g->lat0_rad));
#else
    g->lat0_rad = lat_deg * DEG2RAD;
    g->lon0_rad = lon_deg * DEG2RAD;
#endif
    g->h0_m = h_m;
    g->origin_set = true;
}

/* Enlem ve boylamı metre cinsinden doğu-kuzey konumuna çevirir. */
void gnss_to_enu(const gnss_gate_t *g, const gnss_fix_t *fix, float p_enu[3])
{
#if GNSS_ENU_FLOAT

    int32_t dlat = (int32_t)((uint32_t)fix->lat_1e7 - (uint32_t)g->lat0_1e7);
    int32_t dlon = (int32_t)((uint32_t)fix->lon_1e7 - (uint32_t)g->lon0_1e7);
    p_enu[0] = (float)dlon * g->m_per_dlon;
    p_enu[1] = (float)dlat * g->m_per_dlat;
    p_enu[2] = fix->height_msl_m - g->h0_m;
#else
    double lat = (double)fix->lat_1e7 * 1e-7 * DEG2RAD;
    double lon = (double)fix->lon_1e7 * 1e-7 * DEG2RAD;
    double dn = (lat - g->lat0_rad) * EARTH_R_M;
    double de = (lon - g->lon0_rad) * EARTH_R_M * cos(g->lat0_rad);
    p_enu[0] = (float)de;
    p_enu[1] = (float)dn;
    p_enu[2] = fix->height_msl_m - g->h0_m;
#endif
}

/* Metre cinsinden konumu enlem ve boylama çevirir. */
bool gnss_enu_to_latlon(const gnss_gate_t *g, const float p_enu[3], int32_t *lat_1e7, int32_t *lon_1e7)
{
    if (!g->origin_set) return false;
    double lat = g->lat0_rad + (double)p_enu[1] / EARTH_R_M;
    double lon = g->lon0_rad + (double)p_enu[0] / (EARTH_R_M * cos(g->lat0_rad));
    *lat_1e7 = (int32_t)(lat / DEG2RAD * 1e7);
    *lon_1e7 = (int32_t)(lon / DEG2RAD * 1e7);
    return true;
}

void gnss_vel_to_enu(const gnss_fix_t *fix, float v_enu[3])
{
    v_enu[0] = fix->vel_ned[1];
    v_enu[1] = fix->vel_ned[0];
    v_enu[2] = -fix->vel_ned[2];
}

/* Son güvenilir konumun yaşı (s). */
float gnss_gate_lkg_age_s(const gnss_gate_t *g, uint32_t now_us)
{
    if (!g->lkg_valid) return 1.0e9f;
    return (float)(now_us - g->lkg_t_us) * 1e-6f;
}
