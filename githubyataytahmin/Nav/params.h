/* Uçuş yazılımının bütün ayarları tek yerde. Birimler SI'dır (m, s, m/s, m/s², Pa, rad). [UÇUŞA ÖZEL]: her roket için yeniden hesaplanır. [ÖLÇÜM]: ölçümle seçilmiştir. */
#ifndef ROCKETFC_PARAMS_H
#define ROCKETFC_PARAMS_H

#define IMU_RATE_HZ            200  /* ana sensör adımı */
#define IMU_DT_S               (1.0f / IMU_RATE_HZ)
#define BARO_RATE_HZ           100  /* barometre ölçüm sıklığı */
#define BARO_DT_S              (1.0f / BARO_RATE_HZ)
#define MAG_RATE_HZ            50
#ifndef GPS_RATE_HZ
#define GPS_RATE_HZ            10  /* GPS ölçüm sıklığı */
#endif

#define GRAVITY_MSS            9.80665f
#define SITE_ELEVATION_M       950.0f  /* atış yerinin deniz seviyesinden yüksekliği */
#define ISA_T0_K               288.15f

#define LAUNCH_ACCEL_MSS       (3.0f * GRAVITY_MSS)  /* kalkış: bu ivmenin üstü */
#define LAUNCH_ACCEL_CONFIRM_S 0.10f  /* bu süre boyunca */
#define LAUNCH_ALT_M           30.0f  /* barometreyle yedek kalkış ölçütü */
#define LAUNCH_ALT_CONFIRM_S   0.30f

#define BURNOUT_ACCEL_MSS      (0.5f * GRAVITY_MSS)  /* motor bitişi: ivme bunun altı */
#define BURNOUT_CONFIRM_S      0.20f
#define BURN_TIME_MAX_S        6.0f  /* [UÇUŞA ÖZEL] en uzun yanma süresi */

#define APOGEE_LOCKOUT_S       3.0f  /* kalkıştan sonra bu süre tepe noktası kararı yok */
#define APOGEE_DROP_M          5.0f  /* en yüksek noktadan bu kadar alçalma */
#define APOGEE_DROP_CONFIRM_S  0.20f
#define APOGEE_VEL_MSS         -5.0f  /* düşey hız bunun altında */
#define APOGEE_VEL_CONFIRM_S   0.30f
#define APOGEE_DEADBARO_CONFIRM_S 1.0f

#ifndef APOGEE_TILT_GATE
#define APOGEE_TILT_GATE       0  /* burun açısı kapısı; ölçülüp kapalı bırakıldı */
#endif
#ifndef APOGEE_TILT_MIN_DEG
#define APOGEE_TILT_MIN_DEG    45.0f
#endif
#ifndef APOGEE_TILT_MAX_DEG
#define APOGEE_TILT_MAX_DEG    135.0f
#endif
#ifndef APOGEE_TILT_RELEASE_S
#define APOGEE_TILT_RELEASE_S  2.0f
#endif

#ifndef APOGEE_VACC_RELEASE_S
#define APOGEE_VACC_RELEASE_S  6.0f  /* ivmeölçer onayı en çok bu süre bekletir */
#endif
#ifndef APOGEE_BARO_MAX_VACC_MSS
#define APOGEE_BARO_MAX_VACC_MSS 3.0f  /* ivmeölçer bundan hızlı tırmanış gösteriyorsa açma bekletilir */
#endif

#define EARLY_FALL_VEL_MSS     -15.0f  /* erken düşüş koruması */
#define EARLY_FALL_CONFIRM_S   0.50f
#define EARLY_FALL_MIN_ALT_M   30.0f

#define MAIN_AT_APOGEE_DELAY_S 0.5f  /* ana paraşüt, birinci kanaldan bu süre sonra */
#define MAIN_ALT_M             300.0f
#define DROGUE_DESCENT_NOM_MSS 8.6f  /* [UÇUŞA ÖZEL] paraşütle iniş hızı */

#define PYRO_FIRE_S            1.0f  /* ateşleme süresi */
#define PYRO_MAX_RETRY         0

#define LANDED_STILL_S         10.0f  /* bu süre hareketsizse indi */

#define LANDED_MAX_AGL_M       300.0f  /* hareketsizlik yalnız bu yüksekliğin altında sayılır */
#define LANDED_IMPACT_MSS      29.4f  /* bozuk barometrede yere çarpma ölçütü (3 g) */
#define LANDED_IMPACT_AFTER_S  5.0f

#ifndef NAV_DRIFT_TAU_S
#define NAV_DRIFT_TAU_S        5.0f  /* [ÖLÇÜM] en son rüzgârın ortalama süresi */
#endif

#ifndef NAV_DN_MODE
#define NAV_DN_MODE            2  /* [ÖLÇÜM] 0 kapalı, 1 yalnız son rüzgâr, 2 bant profili */
#endif
#define NAV_DN_BAND_M          50.0f  /* irtifa bandı */
#define NAV_DN_BANDS           160  /* bant sayısı (0–8000 m) */
#ifndef NAV_DN_SHEAR_EXP
#define NAV_DN_SHEAR_EXP       0.3f  /* [ÖLÇÜM] en alt bandın altında kuvvet yasası üssü */
#endif
#ifndef NAV_LATCH_GPS_CHECK
#define NAV_LATCH_GPS_CHECK    1  /* yere temasta filtreyle uyuşmayan taze GPS tercih edilir */
#endif
#define NAV_LATCH_GPS_MARGIN_M 20.0f
#ifndef NAV_DN_FALLBACK_LKG
#define NAV_DN_FALLBACK_LKG    1  /* rüzgâr hiç ölçülmediyse son GPS konumu gönderilir */
#endif
#ifndef NAV_DN_RADIUS_MSS
#define NAV_DN_RADIUS_MSS      6.0f  /* [ÖLÇÜM] yarıçapın sabit büyüme hızı */
#endif

#ifndef NAV_DN_RADIUS_ADAPT
#define NAV_DN_RADIUS_ADAPT    1  /* yarıçap ölçülen rüzgârla büyür */
#endif
#define NAV_DN_RADIUS_BASE     0.5f  /* büyüme hızı = BASE + GAIN x (rüzgâr + değişimi) */
#define NAV_DN_RADIUS_GAIN     0.6f
#define NAV_DN_SPREAD_BANDS    6  /* değişim, son 6 x 50 m üzerinden */

#ifndef NAV_DN_MIN_FIXES
#define NAV_DN_MIN_FIXES       3  /* bir bant ancak bu kadar ölçümle sayılır */
#endif

#ifndef NAV_DN_NOISE_C
#define NAV_DN_NOISE_C         0.25f  /* [ÖLÇÜM] güven = w² / (w² + C s²); s, GPS hızının saçılması */
#endif
#ifndef NAV_DN_SETTLE
#define NAV_DN_SETTLE          1
#endif
#ifndef NAV_DN_SETTLE_S
#define NAV_DN_SETTLE_S        3.0f  /* [ÖLÇÜM] hız, paraşüt olayından bu süre sonra rüzgâr sayılır */
#endif
#ifndef NAV_DN_NOWIND_MSS
#define NAV_DN_NOWIND_MSS      17.0f  /* [ÖLÇÜM] rüzgâr hiç ölçülmediyse yarıçap büyüme hızı */
#endif
#ifndef NAV_DN_FAST_FALL
#define NAV_DN_FAST_FALL       1
#endif
#define NAV_DN_FAST_MSS        30.0f  /* bundan hızlı düşüşte ölçülen hız kısmen roketin kendisidir */
#define NAV_FALL_TAU_S         0.75f  /* düşüş hızının ortalama süresi */
#define LANDED_ALT_BAND_M      3.0f
#define LANDED_ACC_TOL_MSS     1.0f
#define LANDED_ACC_LPF_TAU_S   0.5f
#define LANDED_GYRO_TOL_RADS   0.2f
#define LANDED_BACKSTOP_S      900.0f
#define LANDED_BACKSTOP_MAX_AGL_M 50.0f
#define LANDED_BACKSTOP_HARD_S 3600.0f

#define BARO_MAX_VSPEED_MSS    800.0f  /* bundan hızlı irtifa değişimi hatalı ölçümdür */
#define BARO_GLITCH_MAX_CONSEC 20

#define BARO_REJECT_EWMA_A     0.02f
#define BARO_REJECT_RATE_BAD   0.35f
#define BARO_REJECT_RATE_OK    0.15f
#define BARO_LPF_CUTOFF_HZ     3.0f
#define BARO_FROZEN_SAMPLES    50  /* bu kadar aynı basınç: barometre donmuş */
#define BARO_MIN_PA            1000.0f
#define BARO_MAX_PA            120000.0f

#define CF_OMEGA_RADS          2.0f
#define CF_ZETA                0.9f

#define GROUND_REF_AVG_S       10.0f
#define GROUND_REF_UPDATE_S    30.0f

#define BMI088_RANGE_G         24.0f
#define HIGHG_HANDOVER_UP_MSS  (0.88f * BMI088_RANGE_G * GRAVITY_MSS)
#define HIGHG_HANDOVER_DN_MSS  (0.75f * BMI088_RANGE_G * GRAVITY_MSS)
#define HIGHG_HANDOVER_DN_N    20

#define IMU_STUCK_SAMPLES      50  /* bu kadar aynı ölçüm: sensör takılmış */
#define GYRO_DISAGREE_RADS     0.087f

#define GNSS_MIN_SV            5  /* en az uydu sayısı */
#define GNSS_MAX_PDOP          5.0f
#define GNSS_MAX_HACC_M        10.0f  /* en büyük yatay doğruluk değeri */
#define GNSS_HACC_CEILING_M    40.0f
#define GNSS_PDOP_CEILING      8.0f
#define GNSS_REL_FACTOR        2.5f
#define GNSS_MEDIAN_WINDOW     16
#define GNSS_MAX_VACC_M        15.0f
#define GNSS_MAX_SACC_MSS      2.0f
#define GNSS_REACQ_CONSEC      5  /* kayıptan sonra güven için art arda iyi ölçüm */
#define GNSS_JAM_IND_MAX       200
#define GNSS_INNOV_GATE_CHI2   16.0f  /* ki-kare kapısı */
#define EKF_SOFT_GATE          1  /* sınırı aşan ölçümün ağırlığı azaltılır */
#define EKF_SOFT_GATE_HARD_RATIO 25.0f
#define GNSS_FIX_STALE_S       2.0f  /* bundan eski konum taze sayılmaz */
#define GNSS_FROZEN_EPOCHS     3  /* bu kadar aynı konum: alıcı donmuş */
#define EKF_NOSE_AID_SD_RAD    0.10f
#define EKF_NOSE_AID_MIN_SPEED 40.0f

#define EKF_ACC_NOISE          0.35f  /* ivmeölçer gürültüsü */
#define EKF_ACC_NOISE_PER_F    0.02f
#define EKF_GYRO_NOISE         0.015f  /* jiroskop gürültüsü */
#define EKF_ACC_BIAS_RW        0.01f
#define EKF_GYRO_BIAS_RW       0.0005f
#define EKF_HIGHG_ACC_NOISE    2.5f
#define EKF_INIT_POS_SD        1.0f
#define EKF_INIT_VEL_SD        0.5f
#define EKF_INIT_ATT_SD        0.05f
#define EKF_INIT_YAW_SD        0.30f
#define EKF_INIT_ABIAS_SD      0.2f
#define EKF_INIT_GBIAS_SD      0.02f
#define EKF_BARO_SD_M          1.0f  /* barometre belirsizliği */
#define EKF_BARO_MACH_K        1100.0f
#define EKF_BARO_Q_COEF        0.008f
#define EKF_GPS_POS_SD_MIN_M   2.0f
#define EKF_GPS_VEL_SD_MIN_MSS 0.3f
#define EKF_MAG_YAW_SD_RAD     0.15f
#define EKF_MAG_MAG_TOL        0.25f
#ifndef EKF_TILT_AID_SD_RAD
#define EKF_TILT_AID_SD_RAD    0.60f
#endif
#define EKF_TILT_AID_ACC_TOL   1.5f
#define EKF_TILT_AID_GYRO_TOL  0.5f
#define EKF_TILT_AID_HDOT_TOL  4.0f
#define EKF_ZUPT_SD_MSS        0.05f  /* sıfır hız bilgisinin belirsizliği */
#define EKF_PAD_TILT_SD_RAD    0.02f
#define EKF_INIT_BSCALE_SD     0.06f
#define EKF_BARO_H_COEF_BS     0.005f
#define EKF_BSCALE_RW          1.0e-4f
#define EKF_INIT_MBIAS_SD_UT   6.0f
#define EKF_MBIAS_RW_UT        0.05f

#ifndef EKF_CANOPY_WIND_AID
#define EKF_CANOPY_WIND_AID    0  /* filtreye rüzgâr bilgisi vermek; denendi, reddedildi */
#endif
#define EKF_WIND_AID_SD_MSS    2.5f
#define EKF_WIND_AID_SD_PER_BAND 1.0f
#define EKF_WIND_AID_MIN_N     10
#ifndef EKF_WIND_AID_MAX_BANDS
#define EKF_WIND_AID_MAX_BANDS 0
#endif
#ifndef EKF_WIND_AID_USE_EST
#define EKF_WIND_AID_USE_EST   0
#endif
#define EKF_WIND_AID_EST_SD_MSS 4.0f

#define NAV_DENIED_DRIFT_MSS   3.0f  /* ataletsel hesapta yarıçap büyüme hızı */
#define TOUCHDOWN_ZUPT_S       2.0f
#define NAV_RADIUS_MIN_M       15.0f  /* en küçük yarıçap */
#define EKF_MAX_P_DIAG         1.0e8f
#define EKF_SYM_TOL            1.0e-3f

#define MAG_DECLINATION_RAD    (5.8f * 0.0174533f)  /* manyetik sapma; atış yeri için denetlenmeli */
#define MAG_INCLINATION_RAD    (55.0f * 0.0174533f)
#define MAG_FIELD_NORM_UT      48.0f

#define WIND_BAND_M            500.0f
#define WIND_NUM_BANDS         8
#ifndef ROCKET_MASS_KG
#define ROCKET_MASS_KG         5.0f  /* [UÇUŞA ÖZEL] motor bitişindeki kütle */
#endif
#ifndef ROCKET_CD
#define ROCKET_CD              0.50f  /* [UÇUŞA ÖZEL] sürükleme katsayısı */
#endif
#ifndef ROCKET_AREA_M2
#define ROCKET_AREA_M2         3.32e-3f
#endif
#ifndef WIND_EST_MIN_F_MSS
#define WIND_EST_MIN_F_MSS     3.0f
#endif

#ifndef WIND_CD_MACH_N
#define WIND_CD_MACH_N         0
#define WIND_CD_MACH_PTS       { 0.0f, 0.3f, 0.6f, 0.8f, 0.9f, 1.0f, 1.2f }
#define WIND_CD_PTS            { 0.50f, 0.50f, 0.50f, 0.50f, 0.574f, 0.699f, 0.722f }
#endif

#define TLM_RATE_PAD_HZ        0.5f
#define TLM_RATE_FLIGHT_HZ     2.0f
#define BEACON_PERIOD_S        30.0f

#define LOG_RECORD_BYTES       32
#define LOG_PAD_DECIMATION     20
#define LOG_PRELAUNCH_RING_S   2.0f

#endif
