/* Rüzgâr bantlarının arayüzü. */
#ifndef ROCKETFC_WIND_H
#define ROCKETFC_WIND_H

#include <stdint.h>
#include <stdbool.h>
#include "params.h"

typedef struct {
    float    ve_sum[WIND_NUM_BANDS], vn_sum[WIND_NUM_BANDS];
    uint32_t n[WIND_NUM_BANDS];
    float    ve_est_sum[WIND_NUM_BANDS], vn_est_sum[WIND_NUM_BANDS];
    uint32_t n_est[WIND_NUM_BANDS];
} wind_t;

void wind_init(wind_t *w);
int  wind_band(float h_agl);
void wind_add_measured(wind_t *w, float h_agl, float ve, float vn);

void wind_add_estimated(wind_t *w, float h_agl, const float v_enu[3],
                        const float nose_n[3], float f_norm, float rho, float mach);

float wind_rocket_cd(float mach);
bool wind_get(const wind_t *w, int band, bool estimated, float *ve, float *vn, uint32_t *n);
float wind_air_density(float p_pa, float t_kelvin);

#endif
