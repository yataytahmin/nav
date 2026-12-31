/* İrtifa bantlarına göre rüzgâr: GPS ile ölçülen ve sürüklemeden kestirilen değerler. */
#include "wind.h"
#include <math.h>
#include <string.h>

void wind_init(wind_t *w)
{
    memset(w, 0, sizeof(*w));
}

int wind_band(float h_agl)
{
    if (h_agl < 0.0f) return 0;
    int b = (int)(h_agl / WIND_BAND_M);
    if (b >= WIND_NUM_BANDS) b = WIND_NUM_BANDS - 1;
    return b;
}

/* GPS ile ölçülen rüzgârı banda ekler. */
void wind_add_measured(wind_t *w, float h_agl, float ve, float vn)
{
    int b = wind_band(h_agl);
    w->ve_sum[b] += ve;
    w->vn_sum[b] += vn;
    w->n[b]++;
}

/* Roketin sürükleme katsayısı. */
float wind_rocket_cd(float mach)
{
#if WIND_CD_MACH_N > 0
    static const float km[WIND_CD_MACH_N] = WIND_CD_MACH_PTS;
    static const float kc[WIND_CD_MACH_N] = WIND_CD_PTS;
    if (!(mach > km[0])) return kc[0];
    if (mach >= km[WIND_CD_MACH_N - 1]) return kc[WIND_CD_MACH_N - 1];
    int i = 1;
    while (i < WIND_CD_MACH_N - 1 && km[i] < mach) i++;
    float f = (mach - km[i - 1]) / (km[i] - km[i - 1]);
    return kc[i - 1] + f * (kc[i] - kc[i - 1]);
#else
    (void)mach;
    return ROCKET_CD;
#endif
}

/* Kestirilen rüzgârı banda ekler. */
void wind_add_estimated(wind_t *w, float h_agl, const float v_enu[3],
                        const float nose_n[3], float f_norm, float rho, float mach)
{

    float k = wind_rocket_cd(mach) * ROCKET_AREA_M2 / ROCKET_MASS_KG;
    if (!(rho > 0.1f) || !(f_norm > WIND_EST_MIN_F_MSS) || k <= 0.0f) return;
    float va = sqrtf(2.0f * f_norm / (rho * k));
    if (!(va > 20.0f) || va > 400.0f) return;
    float ve = v_enu[0] - va * nose_n[0];
    float vn = v_enu[1] - va * nose_n[1];
    int b = wind_band(h_agl);
    w->ve_est_sum[b] += ve;
    w->vn_est_sum[b] += vn;
    w->n_est[b]++;
}

/* Bir irtifadaki rüzgârı verir. */
bool wind_get(const wind_t *w, int band, bool estimated, float *ve, float *vn, uint32_t *n)
{
    if (band < 0 || band >= WIND_NUM_BANDS) return false;
    uint32_t cnt = estimated ? w->n_est[band] : w->n[band];
    if (n) *n = cnt;
    if (cnt == 0) { *ve = 0.0f; *vn = 0.0f; return false; }
    if (estimated) {
        *ve = w->ve_est_sum[band] / (float)cnt;
        *vn = w->vn_est_sum[band] / (float)cnt;
    } else {
        *ve = w->ve_sum[band] / (float)cnt;
        *vn = w->vn_sum[band] / (float)cnt;
    }
    return true;
}

/* İrtifaya göre hava yoğunluğu. */
float wind_air_density(float p_pa, float t_kelvin)
{
    if (t_kelvin < 150.0f) t_kelvin = 150.0f;
    return p_pa / (287.053f * t_kelvin);
}
