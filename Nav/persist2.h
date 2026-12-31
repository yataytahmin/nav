/* Yeniden başlatma kaydı: aynı kayıt iki kez saklanır, ikincisi bitleri ters çevrilmiş olarak. */
#ifndef ROCKETFC_PERSIST2_H
#define ROCKETFC_PERSIST2_H

#include <stdint.h>
#include <stdbool.h>
#include <string.h>

typedef bool (*persist2_valid_fn)(const void *record);

enum { PERSIST2_NONE = 0, PERSIST2_PRIMARY = 1, PERSIST2_INVERSE = 2 };

#define PERSIST2_MAX_WORDS 16u

static inline uint32_t persist2_crc32(const void *data, uint32_t bytes, uint32_t seed)
{
    const uint8_t *b = (const uint8_t *)data;
    uint32_t c = ~seed;
    for (uint32_t i = 0; i < bytes; i++) {
        c ^= b[i];
        for (int k = 0; k < 8; k++) c = (c >> 1) ^ (0xEDB88320u & (0u - (c & 1u)));
    }
    return ~c;
}

static inline void persist2_invert(uint32_t *dst, const uint32_t *src, uint32_t words)
{
    for (uint32_t i = 0; i < words; i++) dst[i] = ~src[i];
}

static inline int persist2_select(const uint32_t *primary, const uint32_t *inverse, uint32_t words,
                                  void *out, persist2_valid_fn valid)
{
    uint32_t t[PERSIST2_MAX_WORDS];
    if (words > PERSIST2_MAX_WORDS) return PERSIST2_NONE;
    memcpy(out, primary, words * 4u);
    if (valid(out)) return PERSIST2_PRIMARY;
    persist2_invert(t, inverse, words);
    memcpy(out, t, words * 4u);
    if (valid(out)) return PERSIST2_INVERSE;
    return PERSIST2_NONE;
}

#endif
