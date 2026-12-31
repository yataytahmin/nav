/* Navigasyon: filtreyi sürer, paraşüt altında rüzgârı ölçer, GPS kaybolunca konumu rüzgârla ilerletir, arama yarıçapını ve iniş noktasını hesaplar. */
#include "nav.h"
#include "mathlib.h"
#include "params.h"
#include "persist2.h"
#include <string.h>
#include <stddef.h>
#include <math.h>

#ifndef NAV_STATIC_DECIM
#define NAV_STATIC_DECIM   (IMU_RATE_HZ / 20)
#endif
#ifndef NAV_DECIM_PAD
#define NAV_DECIM_PAD       NAV_STATIC_DECIM
#endif
#ifndef NAV_DECIM_PAD_TILT
#define NAV_DECIM_PAD_TILT  NAV_STATIC_DECIM
#endif
#ifndef NAV_DECIM_CANOPY
#define NAV_DECIM_CANOPY    1
#endif
#ifndef NAV_DECIM_TOUCHDOWN
#define NAV_DECIM_TOUCHDOWN NAV_STATIC_DECIM
#endif
#define DECIM_R(d)  (1.0f / (float)(d))

#define ALIGN_SAMPLES      (2 * IMU_RATE_HZ)
#define ALIGN_GYRO_MAX     0.05f
#define SITE_T_K           303.0f

/* Navigasyonu başlatır. */
void nav_init(nav_t *n)
{
    memset(n, 0, sizeof(*n));
    eskf_init(&n->ekf);
    gnss_gate_init(&n->gnss);
    wind_init(&n->wind);
    n->dn_low_band = -1;
    n->rho = 1.04f;
}

static uint32_t nav_persist_sum(const nav_persist_t *p)
{
    return persist2_crc32(p, (uint32_t)offsetof(nav_persist_t, checksum), 0xA5A5A5A5u);
}

/* Yeniden başlatma kaydını hazırlar. */
void nav_get_persist(const nav_t *n, nav_persist_t *p)
{
    memset(p, 0, sizeof(*p));
    if (!n->gnss.origin_set) return;
    p->magic    = NAV_PERSIST_MAGIC;
#if GNSS_ENU_FLOAT
    p->lat0_1e7 = n->gnss.lat0_1e7;
    p->lon0_1e7 = n->gnss.lon0_1e7;
#else
    p->lat0_1e7 = (int32_t)(n->gnss.lat0_rad * 57.29577951308232 * 1e7);
    p->lon0_1e7 = (int32_t)(n->gnss.lon0_rad * 57.29577951308232 * 1e7);
#endif
    p->h0_m     = n->gnss.h0_m;
    p->checksum = nav_persist_sum(p);
}

/* Yeniden başlatmadan sonra kaydı geri yükler. */
bool nav_restore(nav_t *n, const nav_persist_t *p)
{
    if (p->magic != NAV_PERSIST_MAGIC || p->checksum != nav_persist_sum(p)) return false;
    gnss_gate_origin_force(&n->gnss, (double)p->lat0_1e7 * 1e-7, (double)p->lon0_1e7 * 1e-7, p->h0_m);
    return true;
}

/* GPS'siz geçen süre (s). */
float nav_time_without_gps(const nav_t *n, uint32_t now_us)
{
    return n->landed_latched ? (float)n->lkg_age_at_land_s : gnss_gate_lkg_age_s(&n->gnss, now_us);
}

/* Büyüme hızı: 0,5 + 0,6 (rüzgâr + değişimi). */
static float drift_radius_rate(const nav_t *n)
{
#if NAV_DN_RADIUS_ADAPT
    float me = 0.0f, mn = 0.0f, var = 0.0f;
    int c = 0, k0 = n->dn_low_band, k1 = k0 + NAV_DN_SPREAD_BANDS;
    if (k0 < 0) return NAV_DN_RADIUS_MSS;
    if (k1 > NAV_DN_BANDS) k1 = NAV_DN_BANDS;
    for (int k = k0; k < k1; k++) if (n->dn_cnt[k]) { me += n->dn_ve[k]; mn += n->dn_vn[k]; c++; }
    if (c == 0) return NAV_DN_RADIUS_MSS;
    me /= (float)c; mn /= (float)c;
    for (int k = k0; k < k1; k++)
        if (n->dn_cnt[k]) { float e = n->dn_ve[k] - me, d = n->dn_vn[k] - mn; var += e * e + d * d; }
    float wind = sqrtf(n->dh_v[0] * n->dh_v[0] + n->dh_v[1] * n->dh_v[1]);
    return NAV_DN_RADIUS_BASE + NAV_DN_RADIUS_GAIN * (wind + sqrtf(var / (float)c));
#else
    (void)n;
    return NAV_DN_RADIUS_MSS;
#endif
}

/* Arama yarıçapının o anki büyümesi. */
static float drift_radius_growth(const nav_t *n)
{
    float a = n->dn_rate, b = NAV_DN_RADIUS_MSS;
    if (n->dn_v0 <= NAV_DN_FAST_MSS) return a < b ? a : b;
    if (n->fall_v > NAV_DN_FAST_MSS) return a > b ? a : b;
    return b;
}

/* GPS konumunun filtreden en çok ne kadar ayrılabileceği. */
static float nav_gps_limit(const nav_t *n)
{
    float l = 3.0f * n->gnss.lkg_h_acc_m;
    return l > NAV_RADIUS_MIN_M ? l : NAV_RADIUS_MIN_M;
}

/* Gönderilecek iniş noktasını ve yarıçapı verir. */
void nav_landing_estimate(const nav_t *n, uint32_t now_us, float p_enu[3], float *radius_m)
{
    v3_copy(p_enu, n->landed_latched ? n->land_p : n->ekf.p);
    float age = n->landed_latched ? (float)n->lkg_age_at_land_s : gnss_gate_lkg_age_s(&n->gnss, now_us);
    if (age > 3600.0f) age = 3600.0f;
    float r = NAV_DENIED_DRIFT_MSS * age;

    bool no_gps = age > 1.5f || (!n->gps_trusted && !n->landed_latched) || (n->landed_latched && n->land_untrusted);

    if (!no_gps && n->have_gps_meas && !n->landed_latched && (n->phase == FS_DROGUE || n->phase == FS_MAIN || n->phase == FS_LANDED)) {
        float dx = p_enu[0] - n->last_gps_p[0], dy = p_enu[1] - n->last_gps_p[1], lim = nav_gps_limit(n);
        if (dx * dx + dy * dy > lim * lim) { p_enu[0] = n->last_gps_p[0]; p_enu[1] = n->last_gps_p[1]; }
    }
#if NAV_DN_FALLBACK_LKG
    if (!(n->dn_valid && n->dn_active) && no_gps && n->gnss.lkg_valid && n->gnss.origin_set
        && (n->phase == FS_DROGUE || n->phase == FS_MAIN || n->phase == FS_LANDED)) {
        gnss_fix_t lk; memset(&lk, 0, sizeof(lk));
        lk.lat_1e7 = n->gnss.lkg_lat_1e7; lk.lon_1e7 = n->gnss.lkg_lon_1e7; lk.height_msl_m = n->gnss.lkg_height_m;
        float pl[3]; gnss_to_enu(&n->gnss, &lk, pl);
        p_enu[0] = pl[0]; p_enu[1] = pl[1];
        r = NAV_DN_NOWIND_MSS * age;
        if (r < NAV_RADIUS_MIN_M) r = NAV_RADIUS_MIN_M;
        *radius_m = r;
        return;
    }
#endif
    if (n->dn_valid && n->dn_active && no_gps) {
        p_enu[0] = n->dn_p[0]; p_enu[1] = n->dn_p[1];
#if NAV_DN_FAST_FALL
        r = n->dn_radius;
#else
        r = n->dn_rate * age;
#endif
        if (r < NAV_RADIUS_MIN_M) r = NAV_RADIUS_MIN_M;
        *radius_m = r;
        return;
    }
    if (!n->gnss.lkg_valid) { *radius_m = 65535.0f; return; }
    if (r < NAV_RADIUS_MIN_M) r = NAV_RADIUS_MIN_M;

    if ((n->gyro_lost_in_flight || n->accel_lost_in_flight) && age > 5.0f) r = 65535.0f;
    *radius_m = r;
}

/* Son konum ve ortalama hızla basit kestirim. */
bool nav_drift_estimate(const nav_t *n, uint32_t now_us, float p_enu[2])
{
    p_enu[0] = p_enu[1] = 0.0f;
    if (!n->gnss.lkg_valid || !n->gnss.origin_set) return false;
    gnss_fix_t lk; memset(&lk, 0, sizeof(lk));
    lk.lat_1e7 = n->gnss.lkg_lat_1e7; lk.lon_1e7 = n->gnss.lkg_lon_1e7; lk.height_msl_m = n->gnss.lkg_height_m;
    float pl[3]; gnss_to_enu(&n->gnss, &lk, pl);
    p_enu[0] = pl[0]; p_enu[1] = pl[1];
    if (!n->dh_valid || !n->dh_canopy) return false;
    float age = n->landed_latched ? (float)n->lkg_age_at_land_s : gnss_gate_lkg_age_s(&n->gnss, now_us);
    if (age > 3600.0f) age = 3600.0f;
    p_enu[0] += n->dh_v[0] * age; p_enu[1] += n->dh_v[1] * age;
    return true;
}

/* GPS kaybolunca konumu ölçülen rüzgârla ilerletir. */
bool nav_canopy_drift(const nav_t *n, float p_enu[2])
{
    if (!n->dn_valid) return false;
    p_enu[0] = n->dn_p[0]; p_enu[1] = n->dn_p[1];
    return true;
}

float nav_mach(const nav_t *n)
{
    return n->mach;
}

/* Uçuş evresine göre sensörlere duyulan güven. */
static eskf_policy_t policy_for(flight_state_t phase, float mach)
{
    eskf_policy_t p;
    memset(&p, 0, sizeof(p));
    p.baro_r_scale = 1.0f;
    p.tilt_aid_sd  = EKF_TILT_AID_SD_RAD;
    switch (phase) {
    case FS_IDLE:
    case FS_PAD:
    case FS_LANDED:
        p.gps_pos = p.gps_vel = p.baro = p.mag = true;
        p.tilt_aid = true;
        p.tilt_aid_sd = EKF_PAD_TILT_SD_RAD;
        p.zupt = true;
        break;
    case FS_BOOST:
    case FS_COAST: {
        p.gps_pos = p.gps_vel = p.baro = p.mag = true;
        float ex = mach - 0.6f;
        if (ex > 0.0f) p.baro_r_scale = 1.0f + EKF_BARO_MACH_K * ex * ex;
        break;
    }
    case FS_DROGUE:
    case FS_MAIN:
        p.gps_pos = p.gps_vel = p.baro = p.mag = true;
        p.tilt_aid = true;
        break;
    default:
        break;
    }
    return p;
}

/* Rampada yönelimi kurmayı dener. */
static void try_static_align(nav_t *n, const raw_sample_t *s)
{
    float w = v3_norm(s->gyro);
    if (!s->acc_valid || !s->gyro_valid || w > ALIGN_GYRO_MAX) {

        n->align_n = 0; n->mag_n = 0;
        v3_set(n->acc_sum, 0, 0, 0); v3_set(n->gyro_sum, 0, 0, 0); v3_set(n->mag_sum, 0, 0, 0);
        return;
    }
    v3_add(n->acc_sum, n->acc_sum, s->acc);
    v3_add(n->gyro_sum, n->gyro_sum, s->gyro);
    n->align_n++;
    if (s->mag_new && s->mag_valid) { v3_add(n->mag_sum, n->mag_sum, s->mag); n->mag_n++; }
    if (n->align_n >= ALIGN_SAMPLES) {
        float a[3], g[3], m[3];
        v3_scale(a, n->acc_sum, 1.0f / (float)n->align_n);
        v3_scale(g, n->gyro_sum, 1.0f / (float)n->align_n);
        bool mag_ok = n->mag_n >= 10;
        if (mag_ok) v3_scale(m, n->mag_sum, 1.0f / (float)n->mag_n); else v3_set(m, 0, 0, 0);
        eskf_align_static(&n->ekf, a, g, m, mag_ok);
        n->aligned = true;
        n->align_degraded = false;
        n->align_n = 0; n->mag_n = 0;
        v3_set(n->acc_sum, 0, 0, 0); v3_set(n->gyro_sum, 0, 0, 0); v3_set(n->mag_sum, 0, 0, 0);
    }
}

/* Saniyede 200 kez çalışır: filtre tahmini, barometre, sürüklenme, yere temas. */
void nav_imu_step(nav_t *n, const raw_sample_t *s, flight_state_t phase,
                  float h_baro_agl, bool h_baro_new)
{
    float dt = IMU_DT_S;
    if (n->have_t) {
        dt = (float)(s->t_us - n->t_last_us) * 1e-6f;
        if (dt <= 0.0f || dt > 0.1f) dt = IMU_DT_S;
    }
    n->t_last_us = s->t_us;
    n->have_t = true;
    n->phase = phase;

    if (h_baro_new) {
        n->h_agl_baro = h_baro_agl;
        n->baro_p_last = s->baro_p;
        n->baro_t_last = s->baro_t;

        float t_k = SITE_T_K - 0.0065f * h_baro_agl;
        n->rho = wind_air_density(s->baro_p, t_k);
    }

    if (!n->aligned) {
        if (phase == FS_IDLE || phase == FS_PAD || phase == FS_LANDED) try_static_align(n, s);
        if (!n->aligned) return;
    }

    float t_k = SITE_T_K - 0.0065f * (n->ekf.p[2] > 0.0f ? n->ekf.p[2] : 0.0f);
    float a_sound = sqrtf(1.4f * 287.053f * t_k);
    n->mach = eskf_speed(&n->ekf) / a_sound;
    n->policy = policy_for(phase, n->mach);

    uint32_t tick = n->static_tick++;
    bool slot_pad = (tick % (uint32_t)NAV_DECIM_PAD) == 0u;
    bool slot_pad_tilt = (tick % (uint32_t)NAV_DECIM_PAD_TILT) == 0u;
    bool slot_canopy = (tick % (uint32_t)NAV_DECIM_CANOPY) == 0u;
    bool slot_td = (tick % (uint32_t)NAV_DECIM_TOUCHDOWN) == 0u;

    if (s->acc_valid) n->f_norm_last = s->acc_norm;
    if (!s->gyro_valid && phase >= FS_BOOST && phase != FS_LANDED) n->gyro_lost_in_flight = true;
    if (!s->acc_valid && phase >= FS_BOOST && phase != FS_LANDED) n->accel_lost_in_flight = true;
    if (s->acc_valid) {
        eskf_predict(&n->ekf, s->acc, s->gyro, dt, s->acc_is_highg, s->gyro_valid);
    }

    if (h_baro_new) {
        if (n->have_baro_rate) {
            float r = (h_baro_agl - n->h_baro_prev) * (float)BARO_RATE_HZ;
            n->baro_rate += 0.1f * (r - n->baro_rate);
        }
        n->h_baro_prev = h_baro_agl;
        n->have_baro_rate = true;
    }

    float w_norm = v3_norm(s->gyro);
    bool imu_static = s->acc_valid && s->gyro_valid &&
                      fabsf(s->acc_norm - GRAVITY_MSS) < 0.5f && w_norm < 0.1f;
    if (n->policy.zupt && imu_static && slot_pad) {
        eskf_update_zupt(&n->ekf, DECIM_R(NAV_DECIM_PAD));
        if (phase == FS_IDLE || phase == FS_PAD) eskf_update_origin_hold(&n->ekf, DECIM_R(NAV_DECIM_PAD));
    }

    if (h_baro_new && h_baro_agl != n->h_same) { n->h_same = h_baro_agl; n->h_same_s = 0.0f; } else n->h_same_s += dt;
    n->still_s = imu_static ? n->still_s + dt : 0.0f;

    if (!n->fall_init) { n->fall_h = n->h_agl_baro; n->fall_init = true; }
    n->fall_h += (dt < NAV_FALL_TAU_S ? dt / NAV_FALL_TAU_S : 1.0f) * (n->h_agl_baro - n->fall_h);
    n->fall_v = (n->fall_h - n->h_agl_baro) / NAV_FALL_TAU_S;
#if NAV_DN_MODE
    if ((phase == FS_DROGUE || phase == FS_MAIN || phase == FS_LANDED) && !n->landed_latched
        && (!n->gps_trusted || gnss_gate_lkg_age_s(&n->gnss, s->t_us) > 1.5f) && n->dh_valid && n->dh_canopy && n->gnss.lkg_valid && n->gnss.origin_set) {
        if (!n->dn_active) {
            gnss_fix_t lk; memset(&lk, 0, sizeof(lk));
            lk.lat_1e7 = n->gnss.lkg_lat_1e7; lk.lon_1e7 = n->gnss.lkg_lon_1e7; lk.height_msl_m = n->gnss.lkg_height_m;
            float pl[3]; gnss_to_enu(&n->gnss, &lk, pl);
            float age0 = gnss_gate_lkg_age_s(&n->gnss, s->t_us);
            float w2 = n->dh_v[0] * n->dh_v[0] + n->dh_v[1] * n->dh_v[1];
            n->dn_k = w2 > 0.0f ? w2 / (w2 + NAV_DN_NOISE_C * n->dh_s2) : 1.0f;
            n->dn_p[0] = pl[0] + n->dn_k * n->dh_v[0] * age0; n->dn_p[1] = pl[1] + n->dn_k * n->dh_v[1] * age0;
            n->dn_use_cnt = NAV_DN_MIN_FIXES; n->dn_use_band = -1;
            for (int pass = 0; pass < 2 && n->dn_use_band < 0; pass++) {
                if (pass) n->dn_use_cnt = 1;
                for (int k = 0; k < NAV_DN_BANDS; k++) if (n->dn_cnt[k] >= n->dn_use_cnt) { n->dn_use_band = k; break; }
            }
            n->dn_rate = drift_radius_rate(n);
            n->dn_v0 = n->fall_v;
            n->dn_radius = drift_radius_growth(n) * age0;
            n->dn_active = n->dn_valid = true;
        }
        float ve = n->dh_v[0], vn = n->dh_v[1];
#if NAV_DN_MODE == 2
        int b = (int)(n->h_agl_baro / NAV_DN_BAND_M);
        if (b >= NAV_DN_BANDS) b = NAV_DN_BANDS - 1;
        if (b >= 0 && b >= n->dn_use_band && n->dn_use_band >= 0) {
            for (int k = b; k < NAV_DN_BANDS; k++)
                if (n->dn_cnt[k] >= n->dn_use_cnt) { ve = n->dn_ve[k]; vn = n->dn_vn[k]; break; }
        }
#endif
        if (NAV_DN_SHEAR_EXP > 0.0f && n->dn_use_band >= 0) {
            float hl = ((float)n->dn_use_band + 0.5f) * NAV_DN_BAND_M, h = n->h_agl_baro;
            if (h < hl) { float r = powf((h > 2.0f ? h : 2.0f) / hl, NAV_DN_SHEAR_EXP); ve *= r; vn *= r; }
        }
#if NAV_DN_FAST_FALL
        if (n->dn_v0 > NAV_DN_FAST_MSS && n->fall_v <= NAV_DN_FAST_MSS) {
            float q = n->fall_v / n->dn_v0;
            if (q < 0.0f) q = 0.0f;
            ve *= q; vn *= q;
        }
        n->dn_radius += drift_radius_growth(n) * dt;
#endif
        ve *= n->dn_k; vn *= n->dn_k;
        bool on_ground = n->have_baro_rate && fabsf(n->baro_rate) < 0.5f && n->h_agl_baro < 50.0f;
        on_ground = on_ground || (n->h_same_s > 2.0f && n->still_s > 1.0f);
        if (!on_ground) { n->dn_p[0] += ve * dt; n->dn_p[1] += vn * dt; }
    }
#endif

    if ((phase == FS_DROGUE || phase == FS_MAIN || phase == FS_LANDED) && n->aligned && !n->landed_latched) {
        bool stopped = n->have_baro_rate && fabsf(n->baro_rate) < 0.5f && n->h_agl_baro < 50.0f && imu_static;

        if (stopped || phase == FS_LANDED || n->still_timer_s > 0.0f) n->still_timer_s += dt;
        if (n->still_timer_s > 0.0f && slot_td) {
            eskf_update_zupt(&n->ekf, DECIM_R(NAV_DECIM_TOUCHDOWN));
            n->n_touchdown_zupt++;
        }
        if (n->still_timer_s >= TOUCHDOWN_ZUPT_S) {
            n->landed_latched = true;
            v3_copy(n->land_p, n->ekf.p);
#if NAV_LATCH_GPS_CHECK

            if (n->have_gps_meas && gnss_gate_lkg_age_s(&n->gnss, s->t_us) < 3.0f) {
                float dx = n->ekf.p[0] - n->last_gps_p[0], dy = n->ekf.p[1] - n->last_gps_p[1];
                float lim = nav_gps_limit(n);
                if (dx * dx + dy * dy > lim * lim) { n->land_p[0] = n->last_gps_p[0]; n->land_p[1] = n->last_gps_p[1]; }
            }
#endif
            n->lkg_age_at_land_s = (uint32_t)gnss_gate_lkg_age_s(&n->gnss, s->t_us);
            n->land_untrusted = !n->gps_trusted;
        }
    } else if (n->landed_latched) {
        eskf_force_zero_velocity(&n->ekf);
        v3_copy(n->ekf.p, n->land_p);
    }
    if (n->policy.baro && h_baro_new) {
        eskf_update_baro(&n->ekf, h_baro_agl, n->policy.baro_r_scale, eskf_speed(&n->ekf), GNSS_INNOV_GATE_CHI2);
    }
    if (n->policy.mag && s->mag_new && s->mag_valid) {
        eskf_update_mag(&n->ekf, s->mag, GNSS_INNOV_GATE_CHI2);
    }
    if (n->policy.tilt_aid && s->acc_valid && s->gyro_valid) {
        bool ok = true;
        if (phase == FS_DROGUE || phase == FS_MAIN) {

            float w = v3_norm(s->gyro);
            n->vz_lpf += (n->ekf.v[2] - n->vz_lpf) * (dt / 2.0f);
            ok = fabsf(s->acc_norm - GRAVITY_MSS) < EKF_TILT_AID_ACC_TOL &&
                 w < EKF_TILT_AID_GYRO_TOL &&
                 fabsf(n->ekf.v[2] - n->vz_lpf) < EKF_TILT_AID_HDOT_TOL;
        } else {
            n->vz_lpf = n->ekf.v[2];
            ok = imu_static;
        }
        bool canopy = (phase == FS_DROGUE || phase == FS_MAIN);
        float d_tilt = (float)(canopy ? NAV_DECIM_CANOPY : NAV_DECIM_PAD_TILT);
        if (ok && (canopy ? slot_canopy : slot_pad_tilt)) {
            if (eskf_update_tilt_aid(&n->ekf, s->acc, n->policy.tilt_aid_sd / sqrtf(d_tilt),
                                     GNSS_INNOV_GATE_CHI2)) {
                n->tilt_rej_consec = 0;
            } else if (++n->tilt_rej_consec >= (uint32_t)(0.5f * IMU_RATE_HZ / d_tilt)) {

                for (int i = 6; i < 9; i++) n->ekf.P[i * ESKF_N + i] += 0.25f;
                n->tilt_rej_consec = 0;
            }
        }
    }

    if (!eskf_healthy(&n->ekf)) {
        n->n_health_fail++;
        eskf_reinit(&n->ekf);
    }
}

/* Her GPS ölçümünde çalışır: kalite kapısı, filtre, rüzgâr bantları. */
void nav_gnss_step(nav_t *n, const gnss_fix_t *fix, flight_event_t *ev_out)
{
    bool trusted = gnss_gate_update(&n->gnss, fix, ev_out);
    n->gps_trusted = trusted;
    if (trusted) {
        float ve = fix->vel_ned[1], vn = fix->vel_ned[0];
        float dt = n->dh_valid ? (float)(fix->t_us - n->dh_t_us) * 1e-6f : NAV_DRIFT_TAU_S;
        float a = dt / NAV_DRIFT_TAU_S; if (a > 1.0f || a < 0.0f) a = 1.0f;
        float rx = ve - n->dh_v[0], ry = vn - n->dh_v[1];
        n->dh_s2 = n->dh_valid ? n->dh_s2 + a * (rx * rx + ry * ry - n->dh_s2) : 0.0f;
        n->dh_v[0] += a * rx; n->dh_v[1] += a * ry;
        n->dh_valid = true; n->dh_t_us = fix->t_us;
        n->dh_canopy = (n->phase == FS_DROGUE || n->phase == FS_MAIN);
#if NAV_DN_SETTLE

        if (n->dh_canopy && !n->canopy_seen) { n->canopy_seen = true; n->canopy_t0_us = fix->t_us; }
        if (n->dh_canopy && !n->wind_ok) {
            if ((float)(fix->t_us - n->canopy_t0_us) * 1e-6f < NAV_DN_SETTLE_S) n->dh_canopy = false;
            else { n->wind_ok = true; n->dh_v[0] = ve; n->dh_v[1] = vn; n->dh_s2 = 0.0f; }
        }
#endif
        if (n->dh_canopy) {
            float h = n->h_agl_baro; int b = (int)(h / NAV_DN_BAND_M);
            if (b >= 0 && b < NAV_DN_BANDS) {
                float k = 1.0f / (float)(n->dn_cnt[b] + 1);
                n->dn_ve[b] += k * (ve - n->dn_ve[b]); n->dn_vn[b] += k * (vn - n->dn_vn[b]);
                if (n->dn_cnt[b] < 60000) n->dn_cnt[b]++;
                if (n->dn_low_band < 0 || b < n->dn_low_band) n->dn_low_band = b;
            }
        }
        n->dn_active = false;
    }

    if (!n->gnss.origin_set) {
        if (n->phase == FS_IDLE || n->phase == FS_PAD) {
            gnss_gate_origin_accumulate(&n->gnss, fix);
            gnss_gate_origin_latch(&n->gnss);
        } else if (trusted) {

            gnss_gate_origin_force(&n->gnss, (double)fix->lat_1e7 * 1e-7,
                                   (double)fix->lon_1e7 * 1e-7, fix->height_msl_m);
        }
        if (!n->gnss.origin_set) return;
    }
    if (!trusted) {
#if EKF_CANOPY_WIND_AID

        if (n->aligned && (n->phase == FS_DROGUE || n->phase == FS_MAIN)) {
            int b0 = wind_band(n->ekf.p[2]);
            float ve = 0, vn = 0, sd = -1.0f;
            for (int d = 0; d <= EKF_WIND_AID_MAX_BANDS && sd < 0.0f; d++) {
                int cand[2] = { b0 + d, b0 - d };
                for (int k = 0; k < 2 && sd < 0.0f; k++) {
                    int b = cand[k];
                    if (b < 0 || b >= WIND_NUM_BANDS) continue;
                    uint32_t cnt;
                    if (wind_get(&n->wind, b, false, &ve, &vn, &cnt) && cnt >= EKF_WIND_AID_MIN_N)
                        sd = EKF_WIND_AID_SD_MSS + EKF_WIND_AID_SD_PER_BAND * (float)d;
#if EKF_WIND_AID_USE_EST
                    else if (wind_get(&n->wind, b, true, &ve, &vn, &cnt) && cnt >= 3)
                        sd = EKF_WIND_AID_EST_SD_MSS + EKF_WIND_AID_SD_PER_BAND * (float)d;
#endif
                }
            }
            if (sd > 0.0f) {
                eskf_update_vel_h(&n->ekf, ve, vn, sd, GNSS_INNOV_GATE_CHI2);
                n->n_wind_aid++;
            }
        }
#endif
        return;
    }

    float p_enu[3], v_enu[3];
    gnss_to_enu(&n->gnss, fix, p_enu);
    gnss_vel_to_enu(fix, v_enu);

    if (!n->aligned) {

        if (n->phase == FS_IDLE || n->phase == FS_PAD || n->phase == FS_LANDED) return;
        eskf_init(&n->ekf);
        v3_copy(n->ekf.p, p_enu);
        v3_copy(n->ekf.v, v_enu);
        for (int i = 6; i < 9; i++) n->ekf.P[i * ESKF_N + i] = 4.0f;
        n->ekf.initialised = true;
        n->aligned = true;
        n->align_degraded = true;
        return;
    }

    if (n->phase == FS_COAST && v3_norm(v_enu) > EKF_NOSE_AID_MIN_SPEED)
        eskf_update_nose_aid(&n->ekf, v_enu, EKF_NOSE_AID_SD_RAD, GNSS_INNOV_GATE_CHI2);

    bool ok_p = true, ok_v = true;
    if (n->policy.gps_pos) ok_p = eskf_update_gps_pos(&n->ekf, p_enu, fix->h_acc_m, fix->v_acc_m, GNSS_INNOV_GATE_CHI2);
    if (n->policy.gps_vel) ok_v = eskf_update_gps_vel(&n->ekf, v_enu, fix->s_acc_mss, GNSS_INNOV_GATE_CHI2);
    float land_dx = p_enu[0] - n->land_p[0], land_dy = p_enu[1] - n->land_p[1];
    float land_lim = nav_gps_limit(n);
    if (n->landed_latched && (n->land_untrusted || n->lkg_age_at_land_s > 1u || land_dx * land_dx + land_dy * land_dy > land_lim * land_lim)) {

        n->land_p[0] = p_enu[0]; n->land_p[1] = p_enu[1];
        n->lkg_age_at_land_s = 0; n->land_untrusted = false;
    }
    v3_copy(n->last_gps_p, p_enu);
    v3_copy(n->last_gps_v, v_enu);
    n->have_gps_meas = true;
    if (ok_p && ok_v) {
        n->gps_rej_consec = 0;
    } else if (++n->gps_rej_consec >= 2u * GPS_RATE_HZ &&
               fabsf(v_enu[2] - n->baro_rate) < 10.0f) {

        v3_copy(n->ekf.p, p_enu);
        v3_copy(n->ekf.v, v_enu);
        for (int i = 0; i < 3; i++) {
            n->ekf.P[i * ESKF_N + i] = 25.0f;
            n->ekf.P[(3 + i) * ESKF_N + (3 + i)] = 4.0f;
            n->ekf.P[(6 + i) * ESKF_N + (6 + i)] += 1.0f;
        }
        n->ekf.n_reinit++;
        n->n_recover++;
        n->gps_rej_consec = 0;
        if (ev_out && *ev_out == EV_NONE) *ev_out = EV_EKF_REINIT;
    }

    float h = n->ekf.p[2];
    if (n->phase == FS_DROGUE || n->phase == FS_MAIN) {
        wind_add_measured(&n->wind, h, v_enu[0], v_enu[1]);
    } else if (n->phase == FS_COAST) {

        float nose[3];
        eskf_body_x_in_nav(&n->ekf, nose);
        wind_add_estimated(&n->wind, h, v_enu, nose, n->f_norm_last, n->rho, n->mach);
    }
}
