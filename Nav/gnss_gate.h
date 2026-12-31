/* GPS kalite kapısının arayüzü. */
#ifndef ROCKETFC_GNSS_GATE_H
#define ROCKETFC_GNSS_GATE_H

#include <stdint.h>
#include <stdbool.h>
#include "flight_types.h"
#include "params.h"

#ifndef GNSS_ENU_FLOAT
#define GNSS_ENU_FLOAT 1
#endif

typedef struct {

    bool     origin_set;
    double   lat0_rad, lon0_rad;
    float    h0_m;

    int32_t  lat0_1e7, lon0_1e7;
    float    m_per_dlat, m_per_dlon;
    double   origin_acc_lat, origin_acc_lon, origin_acc_h;
    uint32_t origin_n;

    bool     trusted;
    uint32_t good_consec;
    uint32_t bad_consec;
    uint32_t t_last_good_us;
    uint32_t n_lost, n_reacq;
    int32_t  prev_lat, prev_lon;
    float    prev_h;
    uint32_t prev_itow;
    uint32_t frozen_epochs;

    float    hacc_win[GNSS_MEDIAN_WINDOW];
    float    pdop_win[GNSS_MEDIAN_WINDOW];
    uint32_t win_n, win_i;
    float    hacc_bar, pdop_bar;

    bool     lkg_valid;
    int32_t  lkg_lat_1e7, lkg_lon_1e7;
    float    lkg_height_m;
    uint32_t lkg_t_us;
    float    lkg_h_acc_m;
    uint8_t  lkg_num_sv;
} gnss_gate_t;

void gnss_gate_init(gnss_gate_t *g);

bool gnss_fix_usable(const gnss_gate_t *g, const gnss_fix_t *fix);

bool gnss_gate_update(gnss_gate_t *g, const gnss_fix_t *fix, flight_event_t *ev_out);

void gnss_gate_origin_accumulate(gnss_gate_t *g, const gnss_fix_t *fix);
bool gnss_gate_origin_latch(gnss_gate_t *g);
void gnss_gate_origin_force(gnss_gate_t *g, double lat_deg, double lon_deg, float h_m);

void gnss_to_enu(const gnss_gate_t *g, const gnss_fix_t *fix, float p_enu[3]);
void gnss_vel_to_enu(const gnss_fix_t *fix, float v_enu[3]);

bool gnss_enu_to_latlon(const gnss_gate_t *g, const float p_enu[3], int32_t *lat_1e7, int32_t *lon_1e7);

float gnss_gate_lkg_age_s(const gnss_gate_t *g, uint32_t now_us);

#endif
