/* Telsiz paketlerinin yazılması ve okunması (uçuş paketi ve iniş sonrası sinyal paketi). */
#include "packet.h"
#include <string.h>

/* Paket denetim toplamı. */
uint16_t tlm_crc16(const uint8_t *data, uint32_t len)
{
    uint16_t crc = 0xFFFF;
    for (uint32_t i = 0; i < len; i++) {
        crc ^= (uint16_t)data[i] << 8;
        for (int b = 0; b < 8; b++)
            crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021) : (uint16_t)(crc << 1);
    }
    return crc;
}

static inline void put_u16(uint8_t *b, uint16_t v) { b[0] = (uint8_t)v; b[1] = (uint8_t)(v >> 8); }
static inline void put_u32(uint8_t *b, uint32_t v) { b[0] = (uint8_t)v; b[1] = (uint8_t)(v >> 8); b[2] = (uint8_t)(v >> 16); b[3] = (uint8_t)(v >> 24); }
static inline uint16_t get_u16(const uint8_t *b) { return (uint16_t)(b[0] | (b[1] << 8)); }
static inline uint32_t get_u32(const uint8_t *b) { return (uint32_t)b[0] | ((uint32_t)b[1] << 8) | ((uint32_t)b[2] << 16) | ((uint32_t)b[3] << 24); }

/* Uçuş paketini yazar. */
uint32_t tlm_encode_flight(uint8_t *buf, const tlm_flight_t *p)
{
    memset(buf, 0, TLM_FLIGHT_LEN);
    buf[0] = TLM_SYNC;
    buf[1] = TLM_TYPE_FLIGHT;
    put_u16(buf + 2, p->seq);
    put_u32(buf + 4, p->t_ms);
    buf[8]  = p->state;
    buf[9]  = p->flags;
    buf[10] = p->flags2;
    put_u16(buf + 11, (uint16_t)p->h_agl_m);
    put_u16(buf + 13, (uint16_t)p->v_vert_dms);
    put_u16(buf + 15, (uint16_t)p->h_max_m);
    put_u32(buf + 17, (uint32_t)p->lkg_lat_1e7);
    put_u32(buf + 21, (uint32_t)p->lkg_lon_1e7);
    put_u16(buf + 25, p->lkg_age_s);
    buf[27] = p->num_sv;
    buf[28] = p->h_acc_m;
    buf[29] = p->vbat_cV50;
    buf[30] = p->last_event;
    put_u16(buf + 31, (uint16_t)p->nav_h_m);
    uint16_t crc = tlm_crc16(buf, 33);
    put_u16(buf + 33, crc);
    return TLM_FLIGHT_LEN;
}

/* Uçuş paketini okur. */
bool tlm_decode_flight(const uint8_t *buf, uint32_t len, tlm_flight_t *p)
{
    if (len < TLM_FLIGHT_LEN || buf[0] != TLM_SYNC || buf[1] != TLM_TYPE_FLIGHT) return false;
    if (tlm_crc16(buf, 33) != get_u16(buf + 33)) return false;
    memset(p, 0, sizeof(*p));
    p->seq        = get_u16(buf + 2);
    p->t_ms       = get_u32(buf + 4);
    p->state      = buf[8];
    p->flags      = buf[9];
    p->flags2     = buf[10];
    p->h_agl_m    = (int16_t)get_u16(buf + 11);
    p->v_vert_dms = (int16_t)get_u16(buf + 13);
    p->h_max_m    = (int16_t)get_u16(buf + 15);
    p->lkg_lat_1e7 = (int32_t)get_u32(buf + 17);
    p->lkg_lon_1e7 = (int32_t)get_u32(buf + 21);
    p->lkg_age_s  = get_u16(buf + 25);
    p->num_sv     = buf[27];
    p->h_acc_m    = buf[28];
    p->vbat_cV50  = buf[29];
    p->last_event = buf[30];
    p->nav_h_m    = (int16_t)get_u16(buf + 31);
    return true;
}

/* İniş sonrası sinyal paketini yazar. */
uint32_t tlm_encode_beacon(uint8_t *buf, const tlm_beacon_t *p)
{
    buf[0] = TLM_SYNC;
    buf[1] = TLM_TYPE_BEACON;
    buf[2] = p->seq;
    put_u32(buf + 3, (uint32_t)p->lat_1e7);
    put_u32(buf + 7, (uint32_t)p->lon_1e7);
    put_u32(buf + 11, (uint32_t)p->nav_lat_1e7);
    put_u32(buf + 15, (uint32_t)p->nav_lon_1e7);
    put_u16(buf + 19, p->lkg_age_s);
    put_u16(buf + 21, p->radius_m);
    put_u32(buf + 23, (uint32_t)p->drift_lat_1e7);
    put_u32(buf + 27, (uint32_t)p->drift_lon_1e7);
    put_u16(buf + 31, p->nogps_s);

    buf[33] = (uint8_t)(tlm_crc16(buf, 33) >> 8);
    return TLM_BEACON_LEN;
}

/* Sinyal paketini okur. */
bool tlm_decode_beacon(const uint8_t *buf, uint32_t len, tlm_beacon_t *p)
{
    if (len < TLM_BEACON_LEN || buf[0] != TLM_SYNC || buf[1] != TLM_TYPE_BEACON) return false;
    if ((uint8_t)(tlm_crc16(buf, 33) >> 8) != buf[33]) return false;
    p->seq         = buf[2];
    p->lat_1e7     = (int32_t)get_u32(buf + 3);
    p->lon_1e7     = (int32_t)get_u32(buf + 7);
    p->nav_lat_1e7 = (int32_t)get_u32(buf + 11);
    p->nav_lon_1e7 = (int32_t)get_u32(buf + 15);
    p->lkg_age_s   = get_u16(buf + 19);
    p->radius_m    = get_u16(buf + 21);
    p->drift_lat_1e7 = (int32_t)get_u32(buf + 23);
    p->drift_lon_1e7 = (int32_t)get_u32(buf + 27);
    p->nogps_s     = get_u16(buf + 31);
    return true;
}
