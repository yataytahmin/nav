/* Hata-durumlu Kalman filtresi (19 durum): GPS varken konum, hız ve yönelimi kestirir. Modelin açıklaması eskf.h dosyasındadır. */
#include "eskf.h"
#include "mathlib.h"
#include "params.h"
#include <string.h>

#define N ESKF_N
#define IDX_P  0
#define IDX_V  3
#define IDX_TH 6
#define IDX_BA 9
#define IDX_BG 12
#define IDX_BS 15
#define IDX_MB (15 + ESKF_HAVE_BARO_SCALE)

static const float k_g_n[3] = { 0.0f, 0.0f, -GRAVITY_MSS };

static void set_block3(float *M, int r0, int c0, const float b[9], float scale)
{
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < 3; j++)
            M[(r0 + i) * N + (c0 + j)] = b[i * 3 + j] * scale;
}

static void set_diag3(float *M, int r0, int c0, float v)
{
    for (int i = 0; i < 3; i++) M[(r0 + i) * N + (c0 + i)] = v;
}

static void dcm_to_quat(float q[4], const float m[9])
{

    float tr = m[0] + m[4] + m[8];
    if (tr > 0.0f) {
        float s = sqrtf(tr + 1.0f) * 2.0f;
        q[0] = 0.25f * s;
        q[1] = (m[7] - m[5]) / s;
        q[2] = (m[2] - m[6]) / s;
        q[3] = (m[3] - m[1]) / s;
    } else if (m[0] > m[4] && m[0] > m[8]) {
        float s = sqrtf(1.0f + m[0] - m[4] - m[8]) * 2.0f;
        q[0] = (m[7] - m[5]) / s;
        q[1] = 0.25f * s;
        q[2] = (m[1] + m[3]) / s;
        q[3] = (m[2] + m[6]) / s;
    } else if (m[4] > m[8]) {
        float s = sqrtf(1.0f + m[4] - m[0] - m[8]) * 2.0f;
        q[0] = (m[2] - m[6]) / s;
        q[1] = (m[1] + m[3]) / s;
        q[2] = 0.25f * s;
        q[3] = (m[5] + m[7]) / s;
    } else {
        float s = sqrtf(1.0f + m[8] - m[0] - m[4]) * 2.0f;
        q[0] = (m[3] - m[1]) / s;
        q[1] = (m[2] + m[6]) / s;
        q[2] = (m[5] + m[7]) / s;
        q[3] = 0.25f * s;
    }
    q_normalize(q);
}

static void reset_covariance(eskf_t *f)
{
    memset(f->P, 0, sizeof(f->P));
    set_diag3(f->P, IDX_P,  IDX_P,  EKF_INIT_POS_SD * EKF_INIT_POS_SD);
    set_diag3(f->P, IDX_V,  IDX_V,  EKF_INIT_VEL_SD * EKF_INIT_VEL_SD);
    set_diag3(f->P, IDX_TH, IDX_TH, EKF_INIT_ATT_SD * EKF_INIT_ATT_SD);

    f->P[(IDX_TH + 0) * N + (IDX_TH + 0)] = EKF_INIT_YAW_SD * EKF_INIT_YAW_SD;
    set_diag3(f->P, IDX_BA, IDX_BA, EKF_INIT_ABIAS_SD * EKF_INIT_ABIAS_SD);
    set_diag3(f->P, IDX_BG, IDX_BG, EKF_INIT_GBIAS_SD * EKF_INIT_GBIAS_SD);
#if ESKF_HAVE_BARO_SCALE
    f->P[IDX_BS * N + IDX_BS] = EKF_INIT_BSCALE_SD * EKF_INIT_BSCALE_SD;
#endif
#if ESKF_HAVE_MAG_BIAS
    set_diag3(f->P, IDX_MB, IDX_MB, EKF_INIT_MBIAS_SD_UT * EKF_INIT_MBIAS_SD_UT);
#endif
}

/* Filtreyi başlatır. */
void eskf_init(eskf_t *f)
{
    memset(f, 0, sizeof(*f));
    q_identity(f->q);
    f->acc_noise    = EKF_ACC_NOISE;
    f->gyro_noise   = EKF_GYRO_NOISE;
    f->acc_bias_rw  = EKF_ACC_BIAS_RW;
    f->gyro_bias_rw = EKF_GYRO_BIAS_RW;
    f->soft_gate    = EKF_SOFT_GATE;

    float ci = cosf(MAG_INCLINATION_RAD), si = sinf(MAG_INCLINATION_RAD);
    f->mag_n[0] = ci * sinf(MAG_DECLINATION_RAD);
    f->mag_n[1] = ci * cosf(MAG_DECLINATION_RAD);
    f->mag_n[2] = -si;
    f->mag_norm_expect = MAG_FIELD_NORM_UT;
    reset_covariance(f);
}

/* Rampada durağan ölçümlerle yönelimi bulur. */
void eskf_align_static(eskf_t *f, const float acc_b[3], const float gyro_b[3],
                       const float mag_b[3], bool mag_ok)
{

    float up_b[3];
    v3_copy(up_b, acc_b);
    if (!v3_normalize(up_b)) v3_set(up_b, 1.0f, 0.0f, 0.0f);

    float n_b[3];
    if (mag_ok) {
        float d = v3_dot(mag_b, up_b);
        float t[3]; v3_scale(t, up_b, d);
        v3_sub(n_b, mag_b, t);
        if (!v3_normalize(n_b)) mag_ok = false;
    }
    if (!mag_ok) {

        float y[3] = { 0.0f, 1.0f, 0.0f };
        float d = v3_dot(y, up_b), t[3];
        v3_scale(t, up_b, d);
        v3_sub(n_b, y, t);
        if (!v3_normalize(n_b)) { v3_set(n_b, 0.0f, 0.0f, 1.0f); }
    }
    float e_b[3];
    v3_cross(e_b, n_b, up_b);
    v3_normalize(e_b);

    float rm[9] = { e_b[0], e_b[1], e_b[2],
                    n_b[0], n_b[1], n_b[2],
                    up_b[0], up_b[1], up_b[2] };

    float dec = mag_ok ? MAG_DECLINATION_RAD : 0.0f;
    float c = cosf(-dec), s = sinf(-dec);
    float rz[9] = { c, -s, 0, s, c, 0, 0, 0, 1 };
    float r[9];
    mat_mul(r, rz, rm, 3, 3, 3);
    dcm_to_quat(f->q, r);

    v3_set(f->p, 0, 0, 0);
    v3_set(f->v, 0, 0, 0);
    v3_set(f->ba, 0, 0, 0);
    v3_copy(f->bg, gyro_b);
    reset_covariance(f);
    f->initialised = true;
}

/* Filtre bozulunca güvenli değerlerle yeniden başlatır. */
void eskf_reinit(eskf_t *f)
{
    reset_covariance(f);
    q_normalize(f->q);
    for (int i = 0; i < 3; i++) {
        if (!isfinite(f->p[i]))  f->p[i] = 0.0f;
        if (!isfinite(f->v[i]))  f->v[i] = 0.0f;
        if (!isfinite(f->ba[i])) f->ba[i] = 0.0f;
        if (!isfinite(f->bg[i])) f->bg[i] = 0.0f;
    }
    if (!isfinite(f->q[0]) || !isfinite(f->q[1]) || !isfinite(f->q[2]) || !isfinite(f->q[3]))
        q_identity(f->q);
    f->n_reinit++;
}

/* Tahmin adımı: ivme ve dönüş hızını integre eder, belirsizliği büyütür (Ek 2, Denklem 1). */
void eskf_predict(eskf_t *f, const float acc_b[3], const float gyro_b[3],
                  float dt, bool acc_is_highg, bool gyro_valid)
{
    if (!f->initialised || dt <= 0.0f || dt > 0.1f) return;

    float fb[3], wb[3];
    v3_sub(fb, acc_b, f->ba);
    if (gyro_valid) v3_sub(wb, gyro_b, f->bg);
    else            v3_set(wb, 0.0f, 0.0f, 0.0f);

    float R[9];
    q_to_dcm(R, f->q);

    float a_n[3];
    m3_mulv(a_n, R, fb);
    v3_add(a_n, a_n, k_g_n);
    for (int i = 0; i < 3; i++) {
        f->p[i] += f->v[i] * dt + 0.5f * a_n[i] * dt * dt;
        f->v[i] += a_n[i] * dt;
    }
    float rv[3], dq[4], qn[4];
    v3_scale(rv, wb, dt);
    q_from_rotvec(dq, rv);
    q_mul(qn, f->q, dq);
    q_normalize(qn);
    memcpy(f->q, qn, sizeof(qn));

    float skf[9], rskf[9], skw[9];
    m3_skew(skf, fb);
    mat_mul(rskf, R, skf, 3, 3, 3);
    m3_skew(skw, wb);

    float *AP = f->tmp;
    const float *P = f->P;
    for (int j = 0; j < N; j++) {
        for (int i = 0; i < 3; i++) {
            AP[(IDX_P + i) * N + j] = P[(IDX_V + i) * N + j];
            float sv = 0.0f, st = 0.0f;
            for (int k = 0; k < 3; k++) {
                sv -= rskf[i * 3 + k] * P[(IDX_TH + k) * N + j] + R[i * 3 + k] * P[(IDX_BA + k) * N + j];
                st -= skw[i * 3 + k] * P[(IDX_TH + k) * N + j];
            }
            AP[(IDX_V + i) * N + j]  = sv;
            AP[(IDX_TH + i) * N + j] = st - P[(IDX_BG + i) * N + j];
        }
    }

    float APAt[81];
    for (int i = 0; i < 9; i++) {
        for (int c = 0; c < 3; c++) {
            APAt[i * 9 + IDX_P + c] = AP[i * N + IDX_V + c];
            float sv = 0.0f, st = 0.0f;
            for (int k = 0; k < 3; k++) {
                sv -= rskf[c * 3 + k] * AP[i * N + IDX_TH + k] + R[c * 3 + k] * AP[i * N + IDX_BA + k];
                st -= skw[c * 3 + k] * AP[i * N + IDX_TH + k];
            }
            APAt[i * 9 + IDX_V + c]  = sv;
            APAt[i * 9 + IDX_TH + c] = st - AP[i * N + IDX_BG + c];
        }
    }

    for (int i = 0; i < 9; i++)
        for (int j = 0; j < N; j++) {
            float v = dt * AP[i * N + j];
            f->P[i * N + j] += v;
            f->P[j * N + i] += v;
        }
    for (int i = 0; i < 9; i++)
        for (int j = 0; j < 9; j++) f->P[i * N + j] += dt * dt * APAt[i * 9 + j];

    float sa = (acc_is_highg ? EKF_HIGHG_ACC_NOISE : f->acc_noise) + EKF_ACC_NOISE_PER_F * v3_norm(fb);
    float qv  = sa * sa * dt * dt;
    float qth = gyro_valid ? f->gyro_noise * f->gyro_noise * dt * dt : 1.0f * dt;
    float qba = f->acc_bias_rw * f->acc_bias_rw * dt;
    float qbg = f->gyro_bias_rw * f->gyro_bias_rw * dt;
    for (int i = 0; i < 3; i++) {
        f->P[(IDX_V + i) * N + (IDX_V + i)]   += qv;
        f->P[(IDX_TH + i) * N + (IDX_TH + i)] += qth;
        f->P[(IDX_BA + i) * N + (IDX_BA + i)] += qba;
        f->P[(IDX_BG + i) * N + (IDX_BG + i)] += qbg;
    }
#if ESKF_HAVE_BARO_SCALE
    f->P[IDX_BS * N + IDX_BS] += EKF_BSCALE_RW * EKF_BSCALE_RW * dt;
#endif
#if ESKF_HAVE_MAG_BIAS
    for (int i = 0; i < 3; i++) f->P[(IDX_MB + i) * N + (IDX_MB + i)] += EKF_MBIAS_RW_UT * EKF_MBIAS_RW_UT * dt;
#endif

    for (int i = 0; i < 9; i++)
        for (int j = i + 1; j < 9; j++) {
            float v = 0.5f * (f->P[i * N + j] + f->P[j * N + i]);
            f->P[i * N + j] = v;
            f->P[j * N + i] = v;
        }
    f->n_predict++;
}

#if ESKF_SEQ_UPDATE

#define HROW_MAX 6
#ifndef ESKF_P_DIAG_FLOOR
#define ESKF_P_DIAG_FLOOR 1.0e-12f
#endif
typedef struct { int n; int idx[HROW_MAX]; float val[HROW_MAX]; } hrow_t;

/* Ölçümün beklentiden uzaklığı (ki-kare). */
static bool innovation_chi2(const float *S0, const float *Rd, const float *r, int m, float *chi2)
{
    float A[9], b[3];
    for (int i = 0; i < m; i++) {
        for (int j = 0; j < m; j++) A[i * m + j] = S0[i * m + j];
        A[i * m + i] += Rd[i];
        b[i] = r[i];
    }
    if (!chol_solve(A, b, m, 1)) return false;
    float c = 0.0f;
    for (int i = 0; i < m; i++) c += r[i] * b[i];
    *chi2 = c;
    return true;
}

static void reset_attitude_cov(eskf_t *f, const float dth[3])
{
    float G[9], half[3];
    v3_scale(half, dth, 0.5f);
    m3_skew(G, half);
    for (int i = 0; i < 9; i++) G[i] = -G[i];
    G[0] += 1.0f; G[4] += 1.0f; G[8] += 1.0f;

    for (int c = 0; c < N; c++) {
        if (c >= IDX_TH && c < IDX_TH + 3) continue;
        float t0 = f->P[(IDX_TH + 0) * N + c], t1 = f->P[(IDX_TH + 1) * N + c], t2 = f->P[(IDX_TH + 2) * N + c];
        for (int i = 0; i < 3; i++) {
            float v = G[i * 3 + 0] * t0 + G[i * 3 + 1] * t1 + G[i * 3 + 2] * t2;
            f->P[(IDX_TH + i) * N + c] = v;
            f->P[c * N + (IDX_TH + i)] = v;
        }
    }
    float B[9], T[9];
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < 3; j++) B[i * 3 + j] = f->P[(IDX_TH + i) * N + (IDX_TH + j)];
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < 3; j++)
            T[i * 3 + j] = G[i * 3 + 0] * B[0 * 3 + j] + G[i * 3 + 1] * B[1 * 3 + j] + G[i * 3 + 2] * B[2 * 3 + j];
    for (int i = 0; i < 3; i++)
        for (int j = i; j < 3; j++) {
            float a = T[i * 3 + 0] * G[j * 3 + 0] + T[i * 3 + 1] * G[j * 3 + 1] + T[i * 3 + 2] * G[j * 3 + 2];
            float b = T[j * 3 + 0] * G[i * 3 + 0] + T[j * 3 + 1] * G[i * 3 + 1] + T[j * 3 + 2] * G[i * 3 + 2];
            float v = 0.5f * (a + b);
            f->P[(IDX_TH + i) * N + (IDX_TH + j)] = v;
            f->P[(IDX_TH + j) * N + (IDX_TH + i)] = v;
        }
}

/* Ölçümü filtreye işler: kapı denetimi, kazanç, durum ve belirsizlik. */
static bool apply_update(eskf_t *f, const float *H, int m, const float *r,
                         const float *Rdiag, float gate_per_dof, bool allow_soft)
{
    if (!f->initialised || m < 1 || m > 3) return false;

    hrow_t hr[3];
    for (int i = 0; i < m; i++) {
        hr[i].n = 0;
        for (int j = 0; j < N; j++) {
            float h = H[i * N + j];
            if (h == 0.0f) continue;
            if (hr[i].n == HROW_MAX) return false;
            hr[i].idx[hr[i].n] = j;
            hr[i].val[hr[i].n] = h;
            hr[i].n++;
        }
    }

    float PHt[N * 3];
    for (int j = 0; j < N; j++) {
        const float *Pj = f->P + j * N;
        for (int i = 0; i < m; i++) {
            float acc = 0.0f;
            for (int k = 0; k < hr[i].n; k++) acc += Pj[hr[i].idx[k]] * hr[i].val[k];
            PHt[j * m + i] = acc;
        }
    }
    float S0[9];
    for (int a = 0; a < m; a++)
        for (int b = 0; b < m; b++) {
            float acc = 0.0f;
            for (int k = 0; k < hr[a].n; k++) acc += hr[a].val[k] * PHt[hr[a].idx[k] * m + b];
            S0[a * m + b] = acc;
        }

    float Rd[3];
    for (int i = 0; i < m; i++) Rd[i] = Rdiag[i];
    float chi2;
    if (!innovation_chi2(S0, Rd, r, m, &chi2)) {
        f->n_chol_fail++;
        f->n_update_rejected++;
        return false;
    }
    f->last_chi2 = chi2;
    if (!isfinite(chi2)) { f->n_update_rejected++; return false; }
    float limit = gate_per_dof * (float)m;
    if (chi2 > limit) {
        if (!f->soft_gate || !allow_soft || chi2 > limit * EKF_SOFT_GATE_HARD_RATIO) {
            f->n_update_rejected++;
            return false;
        }

        float inflate = chi2 / limit;
        for (int i = 0; i < m; i++) Rd[i] = Rdiag[i] * inflate;
        f->n_update_downweighted++;
    }

    float dx[N];
    for (int j = 0; j < N; j++) dx[j] = 0.0f;
    for (int i = 0; i < m; i++) {
        float ph[N], K[N];
        if (i == 0) {
            for (int j = 0; j < N; j++) ph[j] = PHt[j * m];
        } else {
            for (int j = 0; j < N; j++) {
                const float *Pj = f->P + j * N;
                float acc = 0.0f;
                for (int k = 0; k < hr[i].n; k++) acc += Pj[hr[i].idx[k]] * hr[i].val[k];
                ph[j] = acc;
            }
        }
        float sc = Rd[i], ri = r[i];
        for (int k = 0; k < hr[i].n; k++) {
            sc += hr[i].val[k] * ph[hr[i].idx[k]];
            ri -= hr[i].val[k] * dx[hr[i].idx[k]];
        }
        if (!(sc > 1.0e-12f)) continue;
        float inv = 1.0f / sc;
        for (int j = 0; j < N; j++) {
            K[j] = ph[j] * inv;
            dx[j] += K[j] * ri;
        }

        for (int a = 0; a < N; a++) {
            float *Pa = f->P + a * N;
            float ka = K[a];
            for (int b = a; b < N; b++) {
                float v = Pa[b] - ka * ph[b];
                Pa[b] = v;
                f->P[b * N + a] = v;
            }

            if (!(Pa[a] >= ESKF_P_DIAG_FLOOR)) Pa[a] = ESKF_P_DIAG_FLOOR;
        }
    }

    for (int i = 0; i < 3; i++) {
        f->p[i]  += dx[IDX_P + i];
        f->v[i]  += dx[IDX_V + i];
        f->ba[i] += dx[IDX_BA + i];
        f->bg[i] += dx[IDX_BG + i];
    }
#if ESKF_HAVE_BARO_SCALE
    f->bs += dx[IDX_BS];
#endif
#if ESKF_HAVE_MAG_BIAS
    for (int i = 0; i < 3; i++) f->mb[i] += dx[IDX_MB + i];
#endif
    float dth[3] = { dx[IDX_TH], dx[IDX_TH + 1], dx[IDX_TH + 2] };
    float dq[4], qn[4];
    q_from_rotvec(dq, dth);
    q_mul(qn, f->q, dq);
    q_normalize(qn);
    memcpy(f->q, qn, sizeof(qn));
    reset_attitude_cov(f, dth);

    f->n_update_ok++;
    return true;
}

#else

/* Ölçümü filtreye işler: kapı denetimi, kazanç, durum ve belirsizlik. */
static bool apply_update(eskf_t *f, const float *H, int m, const float *r,
                         const float *Rdiag, float gate_per_dof, bool allow_soft)
{
    if (!f->initialised || m < 1 || m > 3) return false;

    float PHt[N * 3];
    mat_mul_abt(PHt, f->P, H, N, N, m);

    float S[9], S_full[9];
    mat_mul(S, H, PHt, m, N, m);
    for (int i = 0; i < m; i++) S[i * m + i] += Rdiag[i];
    memcpy(S_full, S, sizeof(S));

    float B[3 * (1 + N)];
    for (int i = 0; i < m; i++) {
        B[i * (1 + N)] = r[i];
        for (int j = 0; j < N; j++) B[i * (1 + N) + 1 + j] = PHt[j * m + i];
    }
    if (!chol_solve(S, B, m, 1 + N)) {
        f->n_chol_fail++;
        f->n_update_rejected++;
        return false;
    }

    float chi2 = 0.0f;
    for (int i = 0; i < m; i++) chi2 += r[i] * B[i * (1 + N)];
    f->last_chi2 = chi2;
    if (!isfinite(chi2)) { f->n_update_rejected++; return false; }
    float limit = gate_per_dof * (float)m;
    if (chi2 > limit) {
        if (!f->soft_gate || !allow_soft || chi2 > limit * EKF_SOFT_GATE_HARD_RATIO) {
            f->n_update_rejected++;
            return false;
        }

        float inflate = chi2 / limit;
        float Rsoft[3];
        for (int i = 0; i < m; i++) Rsoft[i] = Rdiag[i] * inflate;
        mat_mul(S, H, PHt, m, N, m);
        for (int i = 0; i < m; i++) S[i * m + i] += Rsoft[i];
        memcpy(S_full, S, sizeof(S));
        for (int i = 0; i < m; i++) {
            B[i * (1 + N)] = r[i];
            for (int j = 0; j < N; j++) B[i * (1 + N) + 1 + j] = PHt[j * m + i];
        }
        if (!chol_solve(S, B, m, 1 + N)) { f->n_chol_fail++; f->n_update_rejected++; return false; }
        Rdiag = Rsoft;
        f->n_update_downweighted++;
    }

    float K[N * 3];
    for (int i = 0; i < m; i++)
        for (int j = 0; j < N; j++) K[j * m + i] = B[i * (1 + N) + 1 + j];

    float dx[N];
    for (int j = 0; j < N; j++) {
        float s = 0.0f;
        for (int i = 0; i < m; i++) s += K[j * m + i] * r[i];
        dx[j] = s;
    }

    float KS[N * 3];
    for (int i = 0; i < N; i++)
        for (int j = 0; j < m; j++) {
            float s = 0.0f;
            for (int k = 0; k < m; k++) s += K[i * m + k] * S_full[k * m + j];
            KS[i * m + j] = s;
        }
    for (int i = 0; i < N; i++)
        for (int j = 0; j < N; j++) {
            float s = 0.0f;
            for (int k = 0; k < m; k++)
                s += KS[i * m + k] * K[j * m + k] - K[i * m + k] * PHt[j * m + k] - PHt[i * m + k] * K[j * m + k];
            f->P[i * N + j] += s;
        }
    float asym = mat_max_asym(f->P, N);
    if (asym > f->max_asym) f->max_asym = asym;
    mat_symmetrize(f->P, N);

    for (int i = 0; i < 3; i++) {
        f->p[i]  += dx[IDX_P + i];
        f->v[i]  += dx[IDX_V + i];
        f->ba[i] += dx[IDX_BA + i];
        f->bg[i] += dx[IDX_BG + i];
    }
#if ESKF_HAVE_BARO_SCALE
    f->bs += dx[IDX_BS];
#endif
#if ESKF_HAVE_MAG_BIAS
    for (int i = 0; i < 3; i++) f->mb[i] += dx[IDX_MB + i];
#endif
    float dth[3] = { dx[IDX_TH], dx[IDX_TH + 1], dx[IDX_TH + 2] };
    float dq[4], qn[4];
    q_from_rotvec(dq, dth);
    q_mul(qn, f->q, dq);
    q_normalize(qn);
    memcpy(f->q, qn, sizeof(qn));

    float G[9], half[3];
    v3_scale(half, dth, 0.5f);
    m3_skew(G, half);
    for (int i = 0; i < 9; i++) G[i] = -G[i];
    G[0] += 1.0f; G[4] += 1.0f; G[8] += 1.0f;

    float blk[3 * N];
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < N; j++) {
            float s = 0.0f;
            for (int k = 0; k < 3; k++) s += G[i * 3 + k] * f->P[(IDX_TH + k) * N + j];
            blk[i * N + j] = s;
        }
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < N; j++) f->P[(IDX_TH + i) * N + j] = blk[i * N + j];
    for (int i = 0; i < N; i++)
        for (int j = 0; j < 3; j++) {
            float s = 0.0f;
            for (int k = 0; k < 3; k++) s += f->P[i * N + (IDX_TH + k)] * G[j * 3 + k];
            blk[j * N + i] = s;
        }
    for (int i = 0; i < N; i++)
        for (int j = 0; j < 3; j++) f->P[i * N + (IDX_TH + j)] = blk[j * N + i];
    mat_symmetrize(f->P, N);

    f->n_update_ok++;
    return true;
}

#endif

/* GPS konumuyla düzeltme. */
bool eskf_update_gps_pos(eskf_t *f, const float p_enu[3], float h_acc, float v_acc, float gate)
{
    float H[3 * N] = { 0 };
    for (int i = 0; i < 3; i++) H[i * N + IDX_P + i] = 1.0f;
    float r[3];
    v3_sub(r, p_enu, f->p);
    v3_copy(f->innov_gps_pos, r);
    float sh = h_acc > EKF_GPS_POS_SD_MIN_M ? h_acc : EKF_GPS_POS_SD_MIN_M;
    float sv = v_acc > EKF_GPS_POS_SD_MIN_M ? v_acc : EKF_GPS_POS_SD_MIN_M;
    float Rd[3] = { sh * sh, sh * sh, sv * sv };
    return apply_update(f, H, 3, r, Rd, gate, true);
}

/* GPS hızıyla düzeltme. */
bool eskf_update_gps_vel(eskf_t *f, const float v_enu[3], float s_acc, float gate)
{
    float H[3 * N] = { 0 };
    for (int i = 0; i < 3; i++) H[i * N + IDX_V + i] = 1.0f;
    float r[3];
    v3_sub(r, v_enu, f->v);
    v3_copy(f->innov_gps_vel, r);
    float s = s_acc > EKF_GPS_VEL_SD_MIN_MSS ? s_acc : EKF_GPS_VEL_SD_MIN_MSS;
    float Rd[3] = { s * s, s * s, s * s };
    return apply_update(f, H, 3, r, Rd, gate, true);
}

/* Yatay hız bilgisiyle düzeltme. */
bool eskf_update_vel_h(eskf_t *f, float ve, float vn, float sd, float gate)
{

    float H[2 * N] = { 0 };
    H[0 * N + IDX_V + 0] = 1.0f;
    H[1 * N + IDX_V + 1] = 1.0f;
    float r[2] = { ve - f->v[0], vn - f->v[1] };
    float Rd[2] = { sd * sd, sd * sd };
    return apply_update(f, H, 2, r, Rd, gate, true);
}

/* Barometre irtifasıyla düzeltme. */
bool eskf_update_baro(eskf_t *f, float h_agl, float r_scale, float speed, float gate)
{
    float H[N] = { 0 };
#if ESKF_HAVE_BARO_SCALE

    H[IDX_P + 2] = 1.0f + f->bs;
    H[IDX_BS]    = f->p[2];
    float r = h_agl - (1.0f + f->bs) * f->p[2];
    float sd_h = EKF_BARO_SD_M + EKF_BARO_H_COEF_BS * fabsf(h_agl);
#else
    H[IDX_P + 2] = 1.0f;
    float r = h_agl - f->p[2];

    float sd_h = EKF_BARO_SD_M + 0.03f * fabsf(h_agl);
#endif
    f->innov_baro = r;
    float sd_q = EKF_BARO_Q_COEF * speed * speed;
    float Rd = (sd_h * sd_h + sd_q * sd_q) * (r_scale < 1.0f ? 1.0f : r_scale);
    return apply_update(f, H, 1, &r, &Rd, gate, true);
}

/* Manyetometreyle yön düzeltmesi. */
bool eskf_update_mag(eskf_t *f, const float mag_b[3], float gate)
{
#if ESKF_HAVE_MAG_BIAS

    float mc[3];
    v3_sub(mc, mag_b, f->mb);
    float nb = v3_norm(mc);
    if (!(nb > 0.0f) || fabsf(nb - f->mag_norm_expect) > EKF_MAG_MAG_TOL * f->mag_norm_expect)
        return false;
    float R[9], hb[3], sk[9];
    q_to_dcm(R, f->q);
    m3_mulv_t(hb, R, f->mag_n);
    m3_skew(sk, hb);
    float H[3 * N] = { 0 };
    set_block3(H, 0, IDX_TH, sk, f->mag_norm_expect);
    for (int i = 0; i < 3; i++) H[i * N + IDX_MB + i] = 1.0f;
    float r[3];
    for (int i = 0; i < 3; i++) r[i] = mag_b[i] - (f->mag_norm_expect * hb[i] + f->mb[i]);
    v3_copy(f->innov_mag, r);
    float sd = EKF_MAG_YAW_SD_RAD * f->mag_norm_expect;
    float Rd[3] = { sd * sd, sd * sd, sd * sd };
    return apply_update(f, H, 3, r, Rd, gate, false);
#else

    float nb = v3_norm(mag_b);
    if (!(nb > 0.0f) || fabsf(nb - f->mag_norm_expect) > EKF_MAG_MAG_TOL * f->mag_norm_expect)
        return false;
    float z[3];
    v3_scale(z, mag_b, 1.0f / nb);

    float R[9], hb[3], sk[9];
    q_to_dcm(R, f->q);
    m3_mulv_t(hb, R, f->mag_n);
    m3_skew(sk, hb);
    float H[3 * N] = { 0 };
    set_block3(H, 0, IDX_TH, sk, 1.0f);
    float r[3];
    v3_sub(r, z, hb);
    v3_copy(f->innov_mag, r);
    float sd = EKF_MAG_YAW_SD_RAD;
    float Rd[3] = { sd * sd, sd * sd, sd * sd };
    return apply_update(f, H, 3, r, Rd, gate, false);
#endif
}

/* Sakin inişte yerçekimi yönünden eğim bilgisi. */
bool eskf_update_tilt_aid(eskf_t *f, const float acc_b[3], float sd_rad, float gate)
{
    float z[3];
    v3_copy(z, acc_b);
    if (!v3_normalize(z)) return false;
    float R[9], hb[3], sk[9];
    q_to_dcm(R, f->q);
    const float up[3] = { 0.0f, 0.0f, 1.0f };
    m3_mulv_t(hb, R, up);
    m3_skew(sk, hb);
    float H[3 * N] = { 0 };
    set_block3(H, 0, IDX_TH, sk, 1.0f);
    float r[3];
    v3_sub(r, z, hb);
    float Rd[3] = { sd_rad * sd_rad, sd_rad * sd_rad, sd_rad * sd_rad };
    return apply_update(f, H, 3, r, Rd, gate, false);
}

/* Tırmanışta burnun hız yönünü gösterdiği bilgisi. */
bool eskf_update_nose_aid(eskf_t *f, const float v_nav[3], float sd_rad, float gate)
{
    float vh[3];
    v3_copy(vh, v_nav);
    if (!v3_normalize(vh)) return false;
    float R[9], hb[3], sk[9];
    q_to_dcm(R, f->q);
    m3_mulv_t(hb, R, vh);
    m3_skew(sk, hb);
    float H[3 * N] = { 0 };
    set_block3(H, 0, IDX_TH, sk, 1.0f);
    const float ex[3] = { 1.0f, 0.0f, 0.0f };
    float r[3];
    v3_sub(r, ex, hb);
    float Rd[3] = { sd_rad * sd_rad, sd_rad * sd_rad, sd_rad * sd_rad };
    return apply_update(f, H, 3, r, Rd, gate, false);
}

/* Sıfır hız güncellemesi. */
bool eskf_update_zupt(eskf_t *f, float r_scale)
{

    float H[3 * N] = { 0 };
    for (int i = 0; i < 3; i++) H[i * N + IDX_V + i] = 1.0f;
    float r[3] = { -f->v[0], -f->v[1], -f->v[2] };
    float s = EKF_ZUPT_SD_MSS * EKF_ZUPT_SD_MSS * r_scale;
    float Rd[3] = { s, s, s };
    return apply_update(f, H, 3, r, Rd, 1.0e6f, false);
}

/* Rampada konumun değişmediği bilgisi. */
bool eskf_update_origin_hold(eskf_t *f, float r_scale)
{
    float Hp[3 * N] = { 0 };
    for (int i = 0; i < 3; i++) Hp[i * N + IDX_P + i] = 1.0f;
    float rp[3] = { -f->p[0], -f->p[1], -f->p[2] };
    float sp = 0.25f * r_scale;
    float Rp[3] = { sp, sp, sp };
    return apply_update(f, Hp, 3, rp, Rp, 1.0e6f, false);
}

/* Hızı sıfırlar. */
void eskf_force_zero_velocity(eskf_t *f)
{

    v3_set(f->v, 0.0f, 0.0f, 0.0f);
    for (int i = 0; i < 3; i++) {
        for (int j = 0; j < N; j++) { f->P[(IDX_V + i) * N + j] = 0.0f; f->P[j * N + (IDX_V + i)] = 0.0f; }
        f->P[(IDX_V + i) * N + (IDX_V + i)] = EKF_ZUPT_SD_MSS * EKF_ZUPT_SD_MSS;
    }
}

/* Sayısal sağlık denetimi. */
bool eskf_healthy(const eskf_t *f)
{
    if (!f->initialised) return false;
    if (!v3_finite(f->p) || !v3_finite(f->v) || !v3_finite(f->ba) || !v3_finite(f->bg)) return false;
    if (!isfinite(f->bs) || !v3_finite(f->mb)) return false;
    for (int i = 0; i < 4; i++) if (!isfinite(f->q[i])) return false;
    float qn = f->q[0]*f->q[0] + f->q[1]*f->q[1] + f->q[2]*f->q[2] + f->q[3]*f->q[3];
    if (fabsf(qn - 1.0f) > 1e-2f) return false;
    for (int i = 0; i < N; i++) {
        float d = f->P[i * N + i];
        if (!isfinite(d) || d < 0.0f || d > EKF_MAX_P_DIAG) return false;
    }
    if (mat_max_asym(f->P, N) > EKF_SYM_TOL) return false;
    return true;
}

void eskf_body_x_in_nav(const eskf_t *f, float x_n[3])
{
    const float ex[3] = { 1.0f, 0.0f, 0.0f };
    q_rotate(x_n, f->q, ex);
}

float eskf_tilt_from_vertical(const eskf_t *f)
{
    float xn[3];
    eskf_body_x_in_nav(f, xn);
    float c = xn[2];
    if (c > 1.0f) c = 1.0f;
    if (c < -1.0f) c = -1.0f;
    return acosf(c);
}

void eskf_euler(const eskf_t *f, float *roll, float *pitch, float *yaw)
{

    float R[9];
    q_to_dcm(R, f->q);
    float xe = R[0], xn_ = R[3], xu = R[6];
    *yaw   = atan2f(xe, xn_);
    float h = sqrtf(xe * xe + xn_ * xn_);
    *pitch = atan2f(xu, h);

    float ye = R[1], yn = R[4], yu = R[7];

    float rh[3] = { xn_, -xe, 0.0f };
    float rn = sqrtf(rh[0]*rh[0] + rh[1]*rh[1]);
    if (rn < 1e-6f) { *roll = 0.0f; return; }
    rh[0] /= rn; rh[1] /= rn;
    float y_dot_r = ye * rh[0] + yn * rh[1];
    *roll = atan2f(-yu, y_dot_r);
}

float eskf_speed(const eskf_t *f)
{
    return v3_norm(f->v);
}
