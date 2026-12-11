// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: 2026 E. T. Carter <support@shader.gallery>
// inkflow (Current) - drops of luminous ink released into still dark water.
// Ported to shaderbg (Shadertoy API: iTime, iResolution, mainImage).
// The original web-runtime uniforms are constants below; mouse is ignored.

// ---- tweakable params (original defaults) ----
const float u_speed      = 0.3;  // drop cadence and sink rate
const float u_turbulence = 1.0;  // how hard the water folds the ink
const float u_spread     = 1.0;  // how wide the ink diffuses
const float u_tendrils   = 0.8;  // strength of the trailing filaments
const float u_separation = 0.7;  // pigment separation at the fringe

// ---- palette (original fallback theme) ----
const vec3 C0 = vec3(0.231, 0.510, 0.965);
const vec3 C1 = vec3(0.659, 0.333, 0.969);
const vec3 C2 = vec3(0.133, 0.827, 0.933);
const vec3 C3 = vec3(0.957, 0.247, 0.369);

const int   NP     = 5;      // drops in flight
const float PERIOD = 26.0;   // seconds per drop cycle at speed 1

float hash11(float n) { return fract(sin(n * 127.1) * 43758.5453123); }
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

const mat2 M2 = mat2(0.80, 0.60, -0.60, 0.80);

float fbm4(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = M2 * p * 2.03 + vec2(11.7, 5.3);
    a *= 0.5;
  }
  return s * 1.07;
}

float ridged5(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(2.0 * vnoise(p) - 1.0);
    s += a * n * n;
    p = M2 * p * 2.11 + vec2(7.3, 3.1);
    a *= 0.52;
  }
  return s;
}

// density in .x, age-weighted mean in .y, fibre texture in .z
vec3 ink(vec2 p, float aspect, float t, float turb, float spread, float tend) {
  vec2 q = vec2(fbm4(p * 1.3 + vec2(t * 0.05, -t * 0.03)),
                fbm4(p * 1.3 + vec2(4.7, 2.9) + vec2(-t * 0.04, t * 0.02))) - 0.5;
  vec2 r = vec2(fbm4(p * 1.3 + 1.6 * q + vec2(1.7, 9.2) + vec2(0.0, t * 0.06)),
                fbm4(p * 1.3 + 1.6 * q + vec2(8.3, 2.8) + vec2(0.0, t * 0.05))) - 0.5;
  vec2 wq = q + 0.8 * r;
  vec2  pw  = p + wq * 0.9 * turb;
  float fib = ridged5(pw * vec2(3.2, 2.2) + vec2(0.0, t * 0.12));
  float tdr = smoothstep(0.62, 0.95, fib);

  float dens = 0.0, ageAcc = 0.0;
  for (int i = 0; i < NP; i++) {
    float k     = float(i);
    float phase = hash11(k + 3.0);
    float cyc   = floor(t / PERIOD + phase);
    float age   = fract(t / PERIOD + phase);
    float hj    = hash11(cyc * 7.0 + k * 13.0);
    float hk    = hash11(cyc * 3.0 + k * 5.0 + 1.0);
    float x0 = ((k + 0.5) / float(NP) * 2.0 - 1.0) * aspect * 1.08 + (hj - 0.5) * 0.45 * aspect / float(NP) * 2.0;
    float y0 = 1.02 + hk * 0.12;
    float L  = (2.55 + 0.3 * hk) * (1.0 - exp(-age * 2.6));
    vec2  qq = p - vec2(x0, y0);
    float s  = -qq.y;
    float sn = clamp(s / max(L, 1e-3), 0.0, 1.0);
    float wA = turb * (0.05 + 0.30 * sn) * (0.6 + 0.7 * age);
    float xl = qq.x + wq.x * wA + (hj - 0.5) * 0.5 * s * s * 0.35;
    float sl = s + wq.y * wA * 0.7;
    float w  = spread * (0.014 + 0.065 * sqrt(max(sn, 0.0)) * (0.55 + 1.0 * age));
    float hd = exp(-(sl - L) * (sl - L) / max(0.05 + 0.03 * L * L, 1e-3));
    w += spread * (0.05 + 0.27 * smoothstep(0.0, 1.3, L)) * hd * (1.0 - 0.3 * age);
    float ra  = xl / max(w, 1e-3);
    float ra2 = ra * ra;
    float body = exp(-ra2 * 1.1);
    float tail  = max(sl - L, 0.0) / (0.6 * w + 0.15);
    float capF  = exp(-(tail * tail) * (1.0 + 1.6 * ra2));
    float along = smoothstep(-0.05, 0.08, sl) * capF;
    float d = body * along * (0.45 + 1.9 * fib) * (0.8 + 1.0 * hd) * 1.6;
    float sheath = exp(-ra2 * 0.10) * along;
    d += tend * tdr * sheath * (0.4 + 0.8 * sn) * 1.3;
    d *= 1.0 - 0.5 * age;
    float life = smoothstep(0.0, 0.04, age) * (1.0 - smoothstep(0.62, 1.0, age));
    d *= life;
    dens   += d;
    ageAcc += d * age;
  }
  return vec3(dens, ageAcc / max(dens, 1e-4), fib);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec3 c0 = C0, c1 = C1, c2 = C2, c3 = C3;

  vec2  res    = iResolution.xy;
  vec2  uv     = fragCoord / res;
  float aspect = res.x / res.y;
  vec2  p      = vec2((uv.x - 0.5) * aspect, uv.y - 0.5) * 2.0;
  // Wrap time so noise inputs stay small during a long (overnight) lock.
  // 26 * 400 = whole number of drop cycles, so the wrap is a cycle boundary.
  float t      = mod(iTime * clamp(u_speed, 0.0, 2.0), PERIOD * 400.0) + 40.0;
  float turb   = clamp(u_turbulence, 0.0, 2.5);
  float spread = clamp(u_spread, 0.3, 2.5);
  float tend   = clamp(u_tendrils, 0.0, 2.0);
  float sep    = clamp(u_separation, 0.0, 1.5);

  float e  = 0.014;
  vec3  d0 = ink(p, aspect, t, turb, spread, tend);
  float dy = ink(p + vec2(0.0, e), aspect, t, turb, spread, tend).x;
  float D   = d0.x;
  float age = d0.y;
  float fib = d0.z;
  float T   = 1.0 - exp(-D * 1.05);
  float dif = clamp(0.5 + 6.0 * (D - dy), 0.0, 1.0);

  vec3 lum3  = vec3(0.299, 0.587, 0.114);
  vec3 deep  = mix(vec3(0.050, 0.054, 0.066), mix(vec3(dot(c3, lum3)), c3, 0.55) * 0.30, 0.50);
  float haze = fbm4(p * 0.7 + vec2(t * 0.02, t * 0.035)) - 0.5;
  vec3 water = deep * (0.70 + 0.80 * uv.y) * (1.0 + haze * 0.6);
  water += mix(c0, c2, 0.5) * 0.07 * smoothstep(-0.25, 0.45, haze) * (0.4 + 0.6 * uv.y);

  float spr   = sep * (0.6 + 0.6 * age);
  float fBody = smoothstep(0.06 + 0.06 * spr, 0.45 + 0.20 * spr, T);
  float fCore = smoothstep(0.55 + 0.10 * spr, 0.97, T);
  vec3 fringe = mix(c2, vec3(1.0), 0.25);
  vec3 bodyC  = mix(fringe, c0, 0.55 + 0.45 * sep);
  vec3 coreC  = mix(c0, c1, 0.80) * (0.55 + 0.55 * fib);
  vec3 inkCol = mix(fringe, bodyC, fBody);
  inkCol = mix(inkCol, coreC, fCore);

  float glowAmt = T * (1.0 - 0.5 * fCore) * (0.9 + 0.8 * fib) * 1.2;
  float shade   = 0.75 + 0.35 * dif;
  vec3  col = water * (1.0 - T * 0.9);
  col += inkCol * glowAmt * shade;

  vec2 vq = uv - 0.5;
  col *= 1.0 - 0.22 * smoothstep(0.3, 1.0, length(vq) * 1.42);

  fragColor = vec4(col, 1.0);
}
