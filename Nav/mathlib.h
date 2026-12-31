/* Vektör, kuaterniyon ve matris işlevleri. */
#ifndef ROCKETFC_MATHLIB_H
#define ROCKETFC_MATHLIB_H

#include <stdint.h>
#include <stdbool.h>
#include <math.h>

static inline void  v3_set(float r[3], float x, float y, float z) { r[0]=x; r[1]=y; r[2]=z; }
static inline void  v3_copy(float r[3], const float a[3])          { r[0]=a[0]; r[1]=a[1]; r[2]=a[2]; }
static inline void  v3_add(float r[3], const float a[3], const float b[3]) { r[0]=a[0]+b[0]; r[1]=a[1]+b[1]; r[2]=a[2]+b[2]; }
static inline void  v3_sub(float r[3], const float a[3], const float b[3]) { r[0]=a[0]-b[0]; r[1]=a[1]-b[1]; r[2]=a[2]-b[2]; }
static inline void  v3_scale(float r[3], const float a[3], float s) { r[0]=a[0]*s; r[1]=a[1]*s; r[2]=a[2]*s; }
static inline float v3_dot(const float a[3], const float b[3])      { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
static inline float v3_norm(const float a[3])                       { return sqrtf(v3_dot(a,a)); }
static inline void  v3_cross(float r[3], const float a[3], const float b[3])
{
    float x = a[1]*b[2]-a[2]*b[1], y = a[2]*b[0]-a[0]*b[2], z = a[0]*b[1]-a[1]*b[0];
    r[0]=x; r[1]=y; r[2]=z;
}
static inline bool  v3_normalize(float r[3])
{
    float n = v3_norm(r);
    if (n < 1e-9f) return false;
    r[0]/=n; r[1]/=n; r[2]/=n;
    return true;
}
static inline bool  v3_finite(const float a[3]) { return isfinite(a[0]) && isfinite(a[1]) && isfinite(a[2]); }

static inline void m3_skew(float m[9], const float a[3])
{
    m[0]=0;     m[1]=-a[2]; m[2]= a[1];
    m[3]= a[2]; m[4]=0;     m[5]=-a[0];
    m[6]=-a[1]; m[7]= a[0]; m[8]=0;
}
static inline void m3_mulv(float r[3], const float m[9], const float v[3])
{
    float x = m[0]*v[0]+m[1]*v[1]+m[2]*v[2];
    float y = m[3]*v[0]+m[4]*v[1]+m[5]*v[2];
    float z = m[6]*v[0]+m[7]*v[1]+m[8]*v[2];
    r[0]=x; r[1]=y; r[2]=z;
}
static inline void m3_mulv_t(float r[3], const float m[9], const float v[3])
{
    float x = m[0]*v[0]+m[3]*v[1]+m[6]*v[2];
    float y = m[1]*v[0]+m[4]*v[1]+m[7]*v[2];
    float z = m[2]*v[0]+m[5]*v[1]+m[8]*v[2];
    r[0]=x; r[1]=y; r[2]=z;
}

static inline void q_identity(float q[4]) { q[0]=1; q[1]=0; q[2]=0; q[3]=0; }
static inline void q_normalize(float q[4])
{
    float n = sqrtf(q[0]*q[0]+q[1]*q[1]+q[2]*q[2]+q[3]*q[3]);
    if (n < 1e-9f) { q_identity(q); return; }
    q[0]/=n; q[1]/=n; q[2]/=n; q[3]/=n;
}

static inline void q_mul(float r[4], const float a[4], const float b[4])
{
    float w = a[0]*b[0] - a[1]*b[1] - a[2]*b[2] - a[3]*b[3];
    float x = a[0]*b[1] + a[1]*b[0] + a[2]*b[3] - a[3]*b[2];
    float y = a[0]*b[2] - a[1]*b[3] + a[2]*b[0] + a[3]*b[1];
    float z = a[0]*b[3] + a[1]*b[2] - a[2]*b[1] + a[3]*b[0];
    r[0]=w; r[1]=x; r[2]=y; r[3]=z;
}

static inline void q_to_dcm(float m[9], const float q[4])
{
    float w=q[0], x=q[1], y=q[2], z=q[3];
    m[0]=1-2*(y*y+z*z); m[1]=2*(x*y-w*z);   m[2]=2*(x*z+w*y);
    m[3]=2*(x*y+w*z);   m[4]=1-2*(x*x+z*z); m[5]=2*(y*z-w*x);
    m[6]=2*(x*z-w*y);   m[7]=2*(y*z+w*x);   m[8]=1-2*(x*x+y*y);
}

#ifndef MATHLIB_POLY_ROTVEC
#define MATHLIB_POLY_ROTVEC 1
#endif
static inline void q_from_rotvec(float q[4], const float rv[3])
{
#if MATHLIB_POLY_ROTVEC
    float a2 = v3_dot(rv, rv);
    if (a2 < 0.25f) {
        float h2 = 0.25f * a2;
        float c  = 1.0f - h2 * (0.5f - h2 * (1.0f / 24.0f - h2 * (1.0f / 720.0f)));
        float s  = 0.5f * (1.0f - h2 * (1.0f / 6.0f - h2 * (1.0f / 120.0f - h2 * (1.0f / 5040.0f))));
        q[0] = c; q[1] = rv[0] * s; q[2] = rv[1] * s; q[3] = rv[2] * s;
        return;
    }
#endif
    float a = v3_norm(rv);
    if (a < 1e-6f) {
        q[0]=1; q[1]=0.5f*rv[0]; q[2]=0.5f*rv[1]; q[3]=0.5f*rv[2];
        q_normalize(q);
        return;
    }
    float s = sinf(0.5f*a)/a, c = cosf(0.5f*a);
    q[0]=c; q[1]=rv[0]*s; q[2]=rv[1]*s; q[3]=rv[2]*s;
}

static inline void q_rotate(float r[3], const float q[4], const float v[3])
{
    float m[9]; q_to_dcm(m, q); m3_mulv(r, m, v);
}
static inline void q_rotate_inv(float r[3], const float q[4], const float v[3])
{
    float m[9]; q_to_dcm(m, q); m3_mulv_t(r, m, v);
}

void mat_mul(float *c, const float *a, const float *b, int n, int m, int p);
void mat_mul_abt(float *c, const float *a, const float *b, int n, int m, int p);
void mat_add_inplace(float *a, const float *b, int n, int m);
void mat_symmetrize(float *a, int n);
void mat_identity(float *a, int n);
float mat_max_asym(const float *a, int n);

bool chol_solve(float *a, float *b, int n, int nrhs);

uint32_t xorshift32(uint32_t *s);
float    randn(uint32_t *s);
float    randu(uint32_t *s);

#endif
