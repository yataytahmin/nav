/* Uçuş yazılımının ortak veri türleri: sensör örnekleri, GPS konumu, uçuş evreleri. */
#ifndef ROCKETFC_FLIGHT_TYPES_H
#define ROCKETFC_FLIGHT_TYPES_H

#include <stdint.h>
#include <stdbool.h>

typedef enum {
    FS_IDLE   = 0,
    FS_PAD    = 1,
    FS_BOOST  = 2,
    FS_COAST  = 3,
    FS_DROGUE = 4,
    FS_MAIN   = 5,
    FS_LANDED = 6,
    FS_COUNT
} flight_state_t;

typedef enum {
    EV_NONE = 0,
    EV_GROUND_REF_SET,
    EV_LAUNCH_ACCEL,
    EV_LAUNCH_BARO,
    EV_BURNOUT_ACCEL,
    EV_BURNOUT_TIMEOUT,
    EV_APOGEE_BARO_DROP,
    EV_APOGEE_VELOCITY,
    EV_APOGEE_BACKSTOP,
    EV_APOGEE_EARLY_FALL,
    EV_MAIN_ALTITUDE,
    EV_MAIN_BACKSTOP,
    EV_MAIN_DROGUE_FAIL,
    EV_LANDED_STILL,
    EV_LANDED_BACKSTOP,
    EV_PYRO_DROGUE_ON,
    EV_PYRO_DROGUE_OFF,
    EV_PYRO_MAIN_ON,
    EV_PYRO_MAIN_OFF,
    EV_WARM_RESTART,
    EV_BARO_GLITCH,
    EV_ACCEL_HANDOVER_HIGHG,
    EV_ACCEL_HANDOVER_BMI,
    EV_EKF_REINIT,
    EV_GNSS_LOST,
    EV_GNSS_REACQUIRED,
    EV_APOGEE_DEADBARO,
    EV_MAIN_AT_APOGEE,
    EV_LAUNCH_ABORTED,
    EV_COUNT
} flight_event_t;

typedef struct {
    uint32_t t_us;
    float    acc[3];
    float    gyro[3];
    float    acc_norm;
    bool     acc_valid;
    bool     gyro_valid;
    bool     acc_is_highg;
    float    highg[3];
    float    acc2[3];
    float    gyro2[3];
    bool     acc2_valid, gyro2_valid;
    bool     gyro_is_second;
    bool     baro_new;
    bool     baro_valid;
    float    baro_p;
    float    baro_t;
    bool     mag_new;
    bool     mag_valid;
    float    mag[3];
} raw_sample_t;

typedef struct {
    uint32_t t_us;
    uint32_t itow_ms;
    uint8_t  fix_type;
    bool     gnss_fix_ok;
    uint8_t  num_sv;
    float    pdop;
    float    h_acc_m;
    float    v_acc_m;
    float    s_acc_mss;
    int32_t  lat_1e7;
    int32_t  lon_1e7;
    float    height_msl_m;
    float    vel_ned[3];
    uint8_t  jam_ind;
    bool     valid_epoch;
} gnss_fix_t;

typedef struct {
    bool drogue_on;
    bool main_on;
} pyro_cmd_t;

#endif
