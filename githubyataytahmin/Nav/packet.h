/* Telsiz paketlerinin biçimi. */
#ifndef ROCKETFC_PACKET_H
#define ROCKETFC_PACKET_H

#include <stdint.h>
#include <stdbool.h>
#include "flight_types.h"

#define TLM_SYNC            0xA5
#define TLM_TYPE_FLIGHT     0x01
#define TLM_TYPE_BEACON     0x02
#define TLM_FLIGHT_LEN      35
#define TLM_BEACON_LEN      34

#define TLM_F_HW_ARMED      (1u << 0)
#define TLM_F_GPS_TRUSTED   (1u << 1)
#define TLM_F_CONT_DROGUE   (1u << 2)
#define TLM_F_CONT_MAIN     (1u << 3)
#define TLM_F_DROGUE_FIRED  (1u << 4)
#define TLM_F_MAIN_FIRED    (1u << 5)
#define TLM_F_NAV_HEALTHY   (1u << 6)
#define TLM_F_WARM_RESTART  (1u << 7)

#define TLM_F2_ACC_HIGHG    (1u << 0)
#define TLM_F2_BARO_OK      (1u << 1)
#define TLM_F2_ACC_OK       (1u << 2)
#define TLM_F2_LOG_OK       (1u << 3)
#define TLM_F2_MAG_OK       (1u << 4)

typedef struct {
    uint16_t seq;
    uint32_t t_ms;
    uint8_t  state;
    uint8_t  flags;
    uint8_t  flags2;
    int16_t  h_agl_m;
    int16_t  v_vert_dms;
    int16_t  h_max_m;
    int32_t  lkg_lat_1e7;
    int32_t  lkg_lon_1e7;
    uint16_t lkg_age_s;
    uint8_t  num_sv;
    uint8_t  h_acc_m;
    uint8_t  vbat_cV50;
    uint8_t  last_event;
    int16_t  nav_h_m;
} tlm_flight_t;

typedef struct {
    uint8_t  seq;
    int32_t  lat_1e7;
    int32_t  lon_1e7;
    int32_t  nav_lat_1e7;
    int32_t  nav_lon_1e7;
    uint16_t lkg_age_s;
    uint16_t radius_m;
    int32_t  drift_lat_1e7;
    int32_t  drift_lon_1e7;
    uint16_t nogps_s;
} tlm_beacon_t;

uint16_t tlm_crc16(const uint8_t *data, uint32_t len);

uint32_t tlm_encode_flight(uint8_t *buf, const tlm_flight_t *p);
uint32_t tlm_encode_beacon(uint8_t *buf, const tlm_beacon_t *p);

bool tlm_decode_flight(const uint8_t *buf, uint32_t len, tlm_flight_t *p);
bool tlm_decode_beacon(const uint8_t *buf, uint32_t len, tlm_beacon_t *p);

#endif
