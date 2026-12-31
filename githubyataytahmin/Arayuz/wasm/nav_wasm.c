/* Tarayıcı katmanı: Nav/ klasöründeki uçuş yazılımını DEĞİŞTİRMEDEN çağırır.
   Kayıttaki irtifa ve GPS noktaları, yazılımın beklediği biçimde (200 Hz IMU, 100 Hz barometre, GPS paketi) verilir.
   Kayıtlarda IMU verisi yoktur; IMU örnekleri kayıttaki yörüngenin ivmesinden türetilir. İniş kestirimi (dn_*) IMU kullanmaz. */
#include <emscripten.h>
#include <math.h>
#include <string.h>
#include "nav.h"
#include "params.h"
#include "mathlib.h"

#define MAXT   20000      /* yörünge noktası */
#define MAXF   4000       /* GPS ölçümü */
#define MAXK   16         /* GPS kesintisi */
#define MAXS   1400       /* saniyelik anlık görüntü */
#define MAXO   14000      /* 0.1 s'lik çıktı */
#define OUTN   12
#define PADS   12.0       /* rampada bekleme (s): hizalama + başlangıç noktası */
#define LAT0   39.0
#define LON0   (-8.0)
#define EARTH  6371000.0
#define D2R    0.017453292519943295

typedef struct { nav_t n; int k; int kf; unsigned rng; float q0[4]; bool haveq; float ab[3], hb; double t; unsigned itow; int nfix; } sim_t;

static double Tt[MAXT]; static float Th[MAXT], Te[MAXT], Tn[MAXT], Ah[MAXT], Ae[MAXT], An[MAXT]; static int NT;
static double Ft[MAXF]; static float Ff[MAXF][9]; static int NF;  /* e n h ve vn vu | geçmişten ve vn | log */
static double cut_a[MAXK], cut_b[MAXK]; static int NC;
static double tl, tb, ta, tend, t0s; static int logv;
static float pad_e, pad_n;
static sim_t S; static sim_t snap[MAXS]; static unsigned char snapok[MAXS];
static float out[MAXO][OUTN]; static int nout;

EMSCRIPTEN_KEEPALIVE double *b_tt(void) { return Tt; }
EMSCRIPTEN_KEEPALIVE float  *b_tr(int c) { return c == 0 ? Th : c == 1 ? Te : c == 2 ? Tn : c == 3 ? Ah : c == 4 ? Ae : An; }
EMSCRIPTEN_KEEPALIVE double *b_ft(void) { return Ft; }
EMSCRIPTEN_KEEPALIVE float  *b_ff(void) { return &Ff[0][0]; }
EMSCRIPTEN_KEEPALIVE float  *b_out(void) { return &out[0][0]; }
EMSCRIPTEN_KEEPALIVE int     out_len(void) { return nout; }
EMSCRIPTEN_KEEPALIVE double  sim_t0(void) { return t0s; }
EMSCRIPTEN_KEEPALIVE double  sim_now(void) { return S.t; }

static float gauss(unsigned *r)
{
    float s = 0.0f;
    for (int i = 0; i < 4; i++) { *r ^= *r << 13; *r ^= *r >> 17; *r ^= *r << 5; s += (float)(*r & 0xFFFFFF) / 16777216.0f - 0.5f; }
    return s * 1.7320508f;
}
static int seek(double t, int k) { if (k > NT - 2) k = NT - 2; while (k > 0 && Tt[k] > t) k--; while (k < NT - 2 && Tt[k + 1] <= t) k++; return k; }
static float mix(const float *y, int k, double t) { double d = Tt[k + 1] - Tt[k], u = d > 0 ? (t - Tt[k]) / d : 0; if (u < 0) u = 0; if (u > 1) u = 1; return y[k] + (float)u * (y[k + 1] - y[k]); }
static bool denied(double t) { for (int i = 0; i < NC; i++) if (t >= cut_a[i] && t < cut_b[i]) return true; return false; }
static flight_state_t phase_at(double t, float h)
{
    if (t < tl) return FS_PAD;
    if (t < tl + tb) return FS_BOOST;
    if (t < ta) return FS_COAST;
    return h < MAIN_ALT_M ? FS_MAIN : FS_DROGUE;
}

static void record(void)
{
    int i = (int)floor((S.t - t0s) * 10.0 + 1e-6);
    if (i < 0 || i >= MAXO) return;
    float p[3], r; uint32_t us = (uint32_t)llround((S.t - t0s) * 1e6);
    nav_landing_estimate(&S.n, us, p, &r);
    float age = nav_time_without_gps(&S.n, us);
    float *o = out[i];
    o[0] = p[0] + pad_e; o[1] = p[1] + pad_n; o[2] = p[2]; o[3] = r;
    o[4] = (float)((S.n.gps_trusted ? 1 : 0) | (S.n.dn_active && S.n.dn_valid ? 2 : 0) | (age > 1.5f ? 4 : 0) | (S.n.aligned ? 8 : 0) | (denied(S.t) ? 16 : 0) | (S.n.dn_low_band >= 0 ? 32 : 0));
    o[5] = age > 1e6f ? -1.0f : age; o[6] = S.n.dh_v[0]; o[7] = S.n.dh_v[1]; o[8] = (float)S.n.phase; o[9] = S.n.ekf.v[2];
    o[10] = S.n.dn_active ? (S.n.dn_v0 > NAV_DN_FAST_MSS ? NAV_DN_RADIUS_MSS : fminf(S.n.dn_rate, NAV_DN_RADIUS_MSS)) : 0.0f; o[11] = S.n.ekf.bs;
    if (i + 1 > nout) nout = i + 1;
}

EMSCRIPTEN_KEEPALIVE void sim_load(int nt, int nf, double kalkis, double yanma, double tepe, double son, float pe, float pn, int log)
{
    NT = nt; NF = nf; tl = kalkis; tb = yanma; ta = tepe; tend = son; pad_e = pe; pad_n = pn; logv = log; NC = 0; t0s = tl - PADS; nout = 0;
    memset(snapok, 0, sizeof(snapok)); memset(&S, 0, sizeof(S)); nav_init(&S.n);
    S.rng = 0x1F2E3D4Cu ^ (unsigned)(nt * 2654435761u); S.t = t0s; S.hb = 0;
    for (int i = 0; i < 3; i++) S.ab[i] = 0.04f * gauss(&S.rng);
    while (S.kf < NF && Ft[S.kf] < t0s) S.kf++;
}

/* Kesintiler değişince: etkilenen ilk GPS ölçümünden sonraki anlık görüntüler geçersizdir. */
EMSCRIPTEN_KEEPALIVE void sim_cuts(int n, double a0, double b0, double a1, double b1, double a2, double b2, double a3, double b3, double from)
{
    double A[4] = {a0, a1, a2, a3}, B[4] = {b0, b1, b2, b3}; NC = n > 4 ? 4 : n;
    for (int i = 0; i < NC; i++) { cut_a[i] = A[i]; cut_b[i] = B[i]; }
    double lim = from; for (int k = 0; k < NF && Ft[k] < from; k++) lim = Ft[k];
    for (int i = 0; i < MAXS; i++) if (t0s + i > lim - 0.01) snapok[i] = 0;
    if (S.t > lim - 0.01) { int i = (int)floor(lim - 0.02 - t0s); while (i >= 0 && !snapok[i]) i--; if (i >= 0) S = snap[i]; }
    int o = (int)floor((lim - t0s) * 10.0); if (o < 0) o = 0; if (nout > o) nout = o;
}

static void step(void)
{
    long tick = llround((S.t - t0s) * IMU_RATE_HZ);
    if (tick % IMU_RATE_HZ == 0) { int i = (int)(tick / IMU_RATE_HZ); if (i < MAXS && !snapok[i]) { snap[i] = S; snapok[i] = 1; } }
    if (tick % (IMU_RATE_HZ / 10) == 0) record();
    double t = t0s + (double)(tick + 1) / IMU_RATE_HZ; S.t = t;
    uint32_t us = (uint32_t)((tick + 1) * (1000000L / IMU_RATE_HZ));
    S.k = seek(t, S.k);
    float h = t < tl ? 0.0f : mix(Th, S.k, t); flight_state_t ph = phase_at(t, h);

    raw_sample_t s; memset(&s, 0, sizeof(s)); s.t_us = us;
    float ae = 0, an = 0, au = 0; if (t >= tl) { ae = mix(Ae, S.k, t); an = mix(An, S.k, t); au = mix(Ah, S.k, t); }
    float f[3];
    if (!S.haveq) { f[0] = GRAVITY_MSS; f[1] = f[2] = 0; }
    else { float q[4] = {S.q0[0], -S.q0[1], -S.q0[2], -S.q0[3]}, a[3] = {ae, an, au + GRAVITY_MSS}; /* v' = q* a q */
        float ux = q[1], uy = q[2], uz = q[3], w = q[0], cx = uy * a[2] - uz * a[1], cy = uz * a[0] - ux * a[2], cz = ux * a[1] - uy * a[0];
        f[0] = a[0] + 2 * (w * cx + uy * cz - uz * cy); f[1] = a[1] + 2 * (w * cy + uz * cx - ux * cz); f[2] = a[2] + 2 * (w * cz + ux * cy - uy * cx); }
    float sw = ph == FS_PAD ? 0.03f : ph >= FS_DROGUE ? 0.9f : 0.2f;   /* paraşüt altında sallantı */
    for (int i = 0; i < 3; i++) { s.acc[i] = f[i] + S.ab[i] + sw * gauss(&S.rng); s.gyro[i] = (ph == FS_PAD ? 0.002f : 0.01f) * gauss(&S.rng); s.acc2[i] = s.acc[i]; s.gyro2[i] = s.gyro[i]; s.highg[i] = s.acc[i]; }
    s.acc_norm = v3_norm(s.acc); s.acc_valid = s.gyro_valid = s.acc2_valid = s.gyro2_valid = true;
    s.acc_is_highg = s.acc_norm > HIGHG_HANDOVER_UP_MSS;
    bool bn = (tick & 1) == 0;
    if (bn) { S.hb = h + 0.05f * gauss(&S.rng); s.baro_new = s.baro_valid = true; s.baro_t = 25.0f; s.baro_p = 101325.0f * powf(1.0f - 2.25577e-5f * h, 5.25588f); }
    bool was = S.n.aligned;
    nav_imu_step(&S.n, &s, ph, S.hb, bn);
    if (!was && S.n.aligned) { memcpy(S.q0, S.n.ekf.q, sizeof(S.q0)); S.haveq = true; }

    while (S.kf < NF && Ft[S.kf] <= t) {
        int k = S.kf++;
        if (denied(Ft[k])) continue;
        bool last = !(k + 1 < NF) ? false : denied(Ft[k + 1]);  /* kesintiden önceki son ölçüm geleceği göremez */
        float *q = Ff[k]; gnss_fix_t g; memset(&g, 0, sizeof(g));
        double e = q[0] - pad_e, n = q[1] - pad_n;
        g.t_us = us; g.itow_ms = 100000u + (uint32_t)(us / 1000u); g.fix_type = 3; g.gnss_fix_ok = true; g.valid_epoch = true; g.num_sv = 10; g.pdop = 1.5f; g.h_acc_m = 2.5f; g.v_acc_m = 4.0f; g.s_acc_mss = 0.5f;
        g.lat_1e7 = (int32_t)llround((LAT0 + n / EARTH / D2R) * 1e7); g.lon_1e7 = (int32_t)llround((LON0 + e / (EARTH * cos(LAT0 * D2R)) / D2R) * 1e7);
        g.height_msl_m = 100.0f + q[2]; bool past = last && !logv && q[8] == 0.0f;
        g.vel_ned[0] = past ? q[7] : q[4]; g.vel_ned[1] = past ? q[6] : q[3]; g.vel_ned[2] = -q[5];
        flight_event_t ev = EV_NONE; nav_gnss_step(&S.n, &g, &ev); S.nfix++;
    }
}

/* İstenen ana gider: geri sarma anlık görüntüden, ileri sarma adım adım. En çok maxstep adım atar; bittiyse 1 döner. */
EMSCRIPTEN_KEEPALIVE int sim_goto(double t, int maxstep)
{
    if (t > tend) t = tend;
    if (t < t0s) t = t0s;
    int w = (int)floor(t - t0s); if (w >= MAXS) w = MAXS - 1;
    int i = w; while (i >= 0 && !snapok[i]) i--;
    if (i >= 0 && (S.t > t + 1e-6 || t0s + i > S.t + 1e-6)) S = snap[i];
    while (S.t + 0.5 / IMU_RATE_HZ < t) { if (maxstep-- <= 0) return 0; step(); }
    record(); return 1;
}
EMSCRIPTEN_KEEPALIVE const float *sim_state(void)
{
    static float o[OUTN + 4]; float p[3], r; uint32_t us = (uint32_t)llround((S.t - t0s) * 1e6);
    nav_landing_estimate(&S.n, us, p, &r); float age = nav_time_without_gps(&S.n, us);
    o[0] = p[0] + pad_e; o[1] = p[1] + pad_n; o[2] = p[2]; o[3] = r; o[4] = S.n.gps_trusted; o[5] = age > 1e6f ? -1 : age; o[6] = S.n.dh_v[0]; o[7] = S.n.dh_v[1]; o[8] = (float)S.n.phase;
    o[9] = S.n.ekf.v[2]; o[10] = (float)(S.n.dn_active && S.n.dn_valid); o[11] = (float)(S.n.dn_low_band >= 0); o[12] = (float)S.nfix; o[13] = (float)S.n.aligned; o[14] = S.n.last_gps_p[0] + pad_e; o[15] = S.n.last_gps_p[1] + pad_n;
    return o;
}
/* Ölçülen rüzgâr profili: 50 m'lik bantlar */
EMSCRIPTEN_KEEPALIVE int band(int k, float *o) { if (k < 0 || k >= NAV_DN_BANDS) return 0; o[0] = S.n.dn_ve[k]; o[1] = S.n.dn_vn[k]; return S.n.dn_cnt[k]; }
