/* Navigasyonun veri yapısı ve arayüzü. */
#ifndef ROCKETFC_NAV_H
#define ROCKETFC_NAV_H

#include "eskf.h"
#include "gnss_gate.h"
#include "wind.h"
#include "flight_types.h"

typedef struct {
    eskf_t      ekf;
    gnss_gate_t gnss;
    wind_t      wind;

    float    acc_sum[3], gyro_sum[3], mag_sum[3];
    uint32_t align_n;
    uint32_t mag_n;
    bool     aligned;
    bool     align_degraded;

    float    mach;
    float    rho;
    float    vz_lpf;
    float    h_agl_baro;
    float    f_norm_last;
    float    baro_p_last, baro_t_last;
    bool     gps_trusted;
    flight_state_t phase;
    uint32_t t_last_us;
    bool     have_t;
    uint32_t n_health_fail;
    uint32_t gps_rej_consec;
    uint32_t tilt_rej_consec;
    uint32_t n_recover;
    uint32_t n_wind_aid;

    bool     landed_latched;
    float    h_same, h_same_s;
    float    still_s;
    float    dh_s2, dn_k;
    uint32_t canopy_t0_us; bool canopy_seen, wind_ok;
    bool     land_untrusted;
    float    land_p[3];
    float    still_timer_s;
    uint32_t lkg_age_at_land_s;
    uint32_t n_touchdown_zupt;
    uint32_t static_tick;
    bool     gyro_lost_in_flight, accel_lost_in_flight;
    float    last_gps_p[3], last_gps_v[3];

    float    dh_v[2];
    bool     dh_valid, dh_canopy;
    uint32_t dh_t_us;

    float    dn_ve[NAV_DN_BANDS], dn_vn[NAV_DN_BANDS];
    uint16_t dn_cnt[NAV_DN_BANDS];
    int      dn_low_band;
    float    dn_p[2];
    bool     dn_active, dn_valid;
    float    fall_h, fall_v; bool fall_init;
    int      dn_use_band; uint16_t dn_use_cnt;
    float    dn_v0, dn_radius;
    float    dn_rate;
    bool     have_gps_meas;
    float    baro_rate, h_baro_prev;
    bool     have_baro_rate;

    eskf_policy_t policy;
} nav_t;

void nav_init(nav_t *n);

#define NAV_PERSIST_MAGIC 0x4E415631u
typedef struct {
    uint32_t magic;
    int32_t  lat0_1e7;
    int32_t  lon0_1e7;
    float    h0_m;
    uint32_t checksum;
} nav_persist_t;
void nav_get_persist(const nav_t *n, nav_persist_t *p);
bool nav_restore(nav_t *n, const nav_persist_t *p);

void nav_imu_step(nav_t *n, const raw_sample_t *s, flight_state_t phase,
                  float h_baro_agl, bool h_baro_new);

void nav_gnss_step(nav_t *n, const gnss_fix_t *fix, flight_event_t *ev_out);

static inline const eskf_t *nav_ekf(const nav_t *n) { return &n->ekf; }
float nav_mach(const nav_t *n);

void nav_landing_estimate(const nav_t *n, uint32_t now_us, float p_enu[3], float *radius_m);

float nav_time_without_gps(const nav_t *n, uint32_t now_us);

bool nav_drift_estimate(const nav_t *n, uint32_t now_us, float p_enu[2]);

bool nav_canopy_drift(const nav_t *n, float p_enu[2]);

#endif
