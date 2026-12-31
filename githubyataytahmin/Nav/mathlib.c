/* Küçük matris ve rastgele sayı işlevleri. */
#include "mathlib.h"
#include <string.h>

void mat_mul(float *c, const float *a, const float *b, int n, int m, int p)
{
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < p; j++) {
            float s = 0.0f;
            const float *ai = a + i * m;
            for (int k = 0; k < m; k++) s += ai[k] * b[k * p + j];
            c[i * p + j] = s;
        }
    }
}

void mat_mul_abt(float *c, const float *a, const float *b, int n, int m, int p)
{
    for (int i = 0; i < n; i++) {
        const float *ai = a + i * m;
        for (int j = 0; j < p; j++) {
            const float *bj = b + j * m;
            float s = 0.0f;
            for (int k = 0; k < m; k++) s += ai[k] * bj[k];
            c[i * p + j] = s;
        }
    }
}

void mat_add_inplace(float *a, const float *b, int n, int m)
{
    int t = n * m;
    for (int i = 0; i < t; i++) a[i] += b[i];
}

void mat_symmetrize(float *a, int n)
{
    for (int i = 0; i < n; i++) {
        for (int j = i + 1; j < n; j++) {
            float s = 0.5f * (a[i * n + j] + a[j * n + i]);
            a[i * n + j] = s;
            a[j * n + i] = s;
        }
    }
}

void mat_identity(float *a, int n)
{
    memset(a, 0, sizeof(float) * (size_t)(n * n));
    for (int i = 0; i < n; i++) a[i * n + i] = 1.0f;
}

float mat_max_asym(const float *a, int n)
{
    float m = 0.0f;
    for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++) {
            float d = fabsf(a[i * n + j] - a[j * n + i]);
            if (d > m) m = d;
        }
    return m;
}

/* Simetrik denklem takımını çözer (Cholesky). */
bool chol_solve(float *a, float *b, int n, int nrhs)
{

    for (int j = 0; j < n; j++) {
        float s = a[j * n + j];
        for (int k = 0; k < j; k++) s -= a[j * n + k] * a[j * n + k];
        if (!(s > 1e-12f) || !isfinite(s)) return false;
        float d = sqrtf(s);
        a[j * n + j] = d;
        for (int i = j + 1; i < n; i++) {
            float t = a[i * n + j];
            for (int k = 0; k < j; k++) t -= a[i * n + k] * a[j * n + k];
            a[i * n + j] = t / d;
        }
    }

    for (int c = 0; c < nrhs; c++) {
        for (int i = 0; i < n; i++) {
            float t = b[i * nrhs + c];
            for (int k = 0; k < i; k++) t -= a[i * n + k] * b[k * nrhs + c];
            b[i * nrhs + c] = t / a[i * n + i];
        }
        for (int i = n - 1; i >= 0; i--) {
            float t = b[i * nrhs + c];
            for (int k = i + 1; k < n; k++) t -= a[k * n + i] * b[k * nrhs + c];
            b[i * nrhs + c] = t / a[i * n + i];
        }
    }
    return true;
}

uint32_t xorshift32(uint32_t *s)
{
    uint32_t x = *s;
    x ^= x << 13; x ^= x >> 17; x ^= x << 5;
    *s = x ? x : 0x9E3779B9u;
    return *s;
}

float randu(uint32_t *s)
{
    return (float)(xorshift32(s) >> 8) * (1.0f / 16777216.0f);
}

float randn(uint32_t *s)
{

    float u1 = randu(s), u2 = randu(s);
    if (u1 < 1e-7f) u1 = 1e-7f;
    return sqrtf(-2.0f * logf(u1)) * cosf(6.2831853f * u2);
}
