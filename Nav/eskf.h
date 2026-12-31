/* Hata-durumlu Kalman filtresi. Durumlar: konum, hız, yönelim hatası, ivmeölçer ve jiroskop sapması (15), barometre ölçek hatası (1), manyetometre sapması (3). */
#ifndef ROCKETFC_ESKF_H
#define ROCKETFC_ESKF_H

#include <stdint.h>
#include <stdbool.h>
#include "flight_types.h"

#ifndef ESKF_HAVE_BARO_SCALE
#define ESKF_HAVE_BARO_SCALE 1
#endif
#ifndef ESKF_HAVE_MAG_BIAS
#define ESKF_HAVE_MAG_BIAS 1
#endif
#define ESKF_N (15 + ESKF_HAVE_BARO_SCALE + 3 * ESKF_HAVE_MAG_BIAS)

#ifndef ESKF_SEQ_UPDATE
#define ESKF_SEQ_UPDATE 1
#endif

typedef struct {
    bool  gps_pos;
    bool  gps_vel;
    bool  baro;
    bool  mag;
    bool  tilt_aid;
    bool  zupt;
    float baro_r_scale;
    float tilt_aid_sd;
} eskf_policy_t;

typedef struct {

    float p[3];
    float v[3];
    float q[4];
    float ba[3];
    float bg[3];
    float bs;
    float mb[3];

    float P[ESKF_N * ESKF_N];
    float tmp[9 * ESKF_N];

    float acc_noise, gyro_noise, acc_bias_rw, gyro_bias_rw;

    float mag_n[3];
    float mag_norm_expect;

    bool     initialised;
    uint32_t n_predict;
    uint32_t n_update_ok;
    uint32_t n_update_rejected;
    uint32_t n_update_downweighted;
    bool     soft_gate;
    uint32_t n_reinit;
    uint32_t n_chol_fail;
    float    last_chi2;
    float    max_asym;
    uint32_t t_last_us;

    float innov_gps_pos[3];
    float innov_gps_vel[3];
    float innov_baro;
    float innov_mag[3];
} eskf_t;

void eskf_init(eskf_t *f);

void eskf_align_static(eskf_t *f, const float acc_b[3], const float gyro_b[3],
                       const float mag_b[3], bool mag_ok);

void eskf_predict(eskf_t *f, const float acc_b[3], const float gyro_b[3],
                  float dt, bool acc_is_highg, bool gyro_valid);

bool eskf_update_gps_pos(eskf_t *f, const float p_enu[3], float h_acc, float v_acc, float gate);
bool eskf_update_vel_h(eskf_t *f, float ve, float vn, float sd, float gate);
bool eskf_update_gps_vel(eskf_t *f, const float v_enu[3], float s_acc, float gate);
bool eskf_update_baro(eskf_t *f, float h_agl, float r_scale, float speed, float gate);
bool eskf_update_mag(eskf_t *f, const float mag_b[3], float gate);
bool eskf_update_tilt_aid(eskf_t *f, const float acc_b[3], float sd_rad, float gate);

bool eskf_update_nose_aid(eskf_t *f, const float v_nav[3], float sd_rad, float gate);

bool eskf_update_zupt(eskf_t *f, float r_scale);
bool eskf_update_origin_hold(eskf_t *f, float r_scale);
void eskf_force_zero_velocity(eskf_t *f);

bool eskf_healthy(const eskf_t *f);

void eskf_reinit(eskf_t *f);

void  eskf_euler(const eskf_t *f, float *roll, float *pitch, float *yaw);
float eskf_tilt_from_vertical(const eskf_t *f);
void  eskf_body_x_in_nav(const eskf_t *f, float x_n[3]);
float eskf_speed(const eskf_t *f);

#endif
