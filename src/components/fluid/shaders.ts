/**
 * GLSL for the fluid background. Written by Chrollo.
 *
 * Coordinates: every pass works in texture space with y up (GL convention).
 * "p-space" is uv with x multiplied by the aspect ratio, so circles stay round.
 */

export const VERT = /* glsl */ `#version 300 es
void main() {
  // One triangle that covers the screen, no vertex buffer needed.
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 outColor;
`;

/**
 * Step 1: forces, advection, swirl and spring.
 * Output: rg = velocity (p-space units per second), b = dye (0–1).
 */
export const FORCE = HEAD + /* glsl */ `
uniform sampler2D uVel;
uniform sampler2D uDivCurl; // g = curl from the previous step
uniform sampler2D uDisp;    // rg = displacement, pulls velocity back like a spring
uniform float uDt;
uniform float uAspect;
uniform vec2 uDecay;        // velocity, dye
uniform vec4 uSeg;          // pointer segment: from.xy, to.xy (p-space)
uniform vec4 uSplat;        // force.xy, radius, dye
uniform vec4 uGhost[4];     // two idle ghosts: (from.xy, to.xy), (force.xy, radius, dye)
uniform float uPage;        // page scroll velocity in screen heights per second
uniform vec2 uScrollStir;   // stir, push
uniform float uTime;
uniform float uSwirl;
uniform float uElastic;
uniform float uVmax;

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
  return length(p - a - ab * h);
}

vec2 splat(vec2 p, vec4 seg, vec4 f, inout float dye) {
  if (f.z <= 0.0) return vec2(0.0);
  float d = segDist(p, seg.xy, seg.zw);
  float g = exp(-d * d / (f.z * f.z)); // gaussian falloff around the whole stroke
  dye = min(dye + f.w * g, 1.0);
  return f.xy * g;
}

void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(uVel, 0);
  vec2 uv = gl_FragCoord.xy / vec2(size);

  // Semi-Lagrangian advection: look back along the flow (and along the page scroll).
  vec2 here = texelFetch(uVel, c, 0).xy;
  vec2 back = uv - uDt * (here + vec2(0.0, uPage)) * vec2(1.0 / uAspect, 1.0);
  vec4 s = texture(uVel, back);
  vec2 vel = s.xy * uDecay.x;
  float dye = s.z * uDecay.y;

  vec2 p = vec2(uv.x * uAspect, uv.y);
  vel += splat(p, uSeg, uSplat, dye);
  vel += splat(p, uGhost[0], uGhost[1], dye);
  vel += splat(p, uGhost[2], uGhost[3], dye);

  // Scrolling stirs the film in vertical waves and pushes it along in bands.
  vel.y += uScrollStir.x * uDt * (0.6 * sin(p.x * 7.0 + uTime * 0.7) + 0.4 * sin(p.x * 13.0 - p.y * 3.0 + uTime));
  vel.y += uScrollStir.y * uDt * (0.65 + 0.35 * sin(p.x * 3.3 + uTime * 0.31 + 1.4 * sin(p.x * 1.3 - uTime * 0.17)));

  // Vorticity confinement: feed curl back in so eddies keep curling.
  if (uSwirl > 0.0 && all(greaterThan(c, ivec2(1))) && all(lessThan(c, size - 2))) {
    float wl = abs(texelFetch(uDivCurl, c - ivec2(1, 0), 0).g);
    float wr = abs(texelFetch(uDivCurl, c + ivec2(1, 0), 0).g);
    float wb = abs(texelFetch(uDivCurl, c - ivec2(0, 1), 0).g);
    float wt = abs(texelFetch(uDivCurl, c + ivec2(0, 1), 0).g);
    float w = texelFetch(uDivCurl, c, 0).g;
    vec2 g = vec2(wr - wl, wt - wb);
    vec2 n = g / (length(g) + 1e-4);
    vel += uSwirl * uDt * w * vec2(n.y, -n.x);
  }

  // Spring: displacement pulls the flow back, so the film settles where it started.
  vel -= uElastic * uDt * texelFetch(uDisp, c, 0).xy;

  float m = length(vel);
  if (m > uVmax) vel *= uVmax / m;
  outColor = vec4(vel, dye, 1.0);
}`;

/** Step 2: divergence (r) and curl (g), with open edges. */
export const DIVCURL = HEAD + /* glsl */ `
uniform sampler2D uVel;
vec2 v(ivec2 c, ivec2 size) { return texelFetch(uVel, clamp(c, ivec2(0), size - 1), 0).xy; }
void main() {
  ivec2 size = textureSize(uVel, 0);
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 l = v(c - ivec2(1, 0), size), r = v(c + ivec2(1, 0), size);
  vec2 b = v(c - ivec2(0, 1), size), t = v(c + ivec2(0, 1), size);
  float div = 0.5 * (r.x - l.x + t.y - b.y);
  float curl = 0.5 * (r.y - l.y - (t.x - b.x));
  if (c.x == 0 || c.y == 0 || c.x == size.x - 1 || c.y == size.y - 1) curl = 0.0;
  outColor = vec4(div, curl, 0.0, 1.0);
}`;

/** Step 3: one Jacobi pressure iteration. Pressure outside the grid is 0 (fluid can leave). */
export const JACOBI = HEAD + /* glsl */ `
uniform sampler2D uP;
uniform sampler2D uDivCurl;
uniform float uKeep;
float pr(ivec2 c, ivec2 size) {
  if (any(lessThan(c, ivec2(0))) || any(greaterThanEqual(c, size))) return 0.0;
  return texelFetch(uP, c, 0).r;
}
void main() {
  ivec2 size = textureSize(uP, 0);
  ivec2 c = ivec2(gl_FragCoord.xy);
  float n = pr(c - ivec2(1, 0), size) + pr(c + ivec2(1, 0), size) + pr(c - ivec2(0, 1), size) + pr(c + ivec2(0, 1), size);
  outColor = vec4((n * uKeep - texelFetch(uDivCurl, c, 0).r) * 0.25, 0.0, 0.0, 1.0);
}`;

/** Step 4: subtract the pressure gradient so the flow has no divergence. */
export const PROJECT = HEAD + /* glsl */ `
uniform sampler2D uVel;
uniform sampler2D uP;
float pr(ivec2 c, ivec2 size) {
  if (any(lessThan(c, ivec2(0))) || any(greaterThanEqual(c, size))) return 0.0;
  return texelFetch(uP, c, 0).r;
}
void main() {
  ivec2 size = textureSize(uP, 0);
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uVel, c, 0);
  vec2 grad = 0.5 * vec2(pr(c + ivec2(1, 0), size) - pr(c - ivec2(1, 0), size), pr(c + ivec2(0, 1), size) - pr(c - ivec2(0, 1), size));
  outColor = vec4(s.xy - grad, s.z, 1.0);
}`;

/** Step 5: displacement. Carried by the flow, grows with velocity, heals slowly, capped. */
export const DISPLACE = HEAD + /* glsl */ `
uniform sampler2D uVel;
uniform sampler2D uDisp;
uniform float uDt;
uniform float uAspect;
uniform float uPage;
uniform float uHeal;
uniform float uMaxDisp;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(uDisp, 0));
  vec2 v = texelFetch(uVel, c, 0).xy;
  vec2 back = uv - uDt * (v + vec2(0.0, uPage)) * vec2(1.0 / uAspect, 1.0);
  vec2 d = texture(uDisp, back).xy * uHeal + v * uDt;
  float m = length(d);
  if (m > uMaxDisp) d *= uMaxDisp / m;
  outColor = vec4(d, 0.0, 1.0);
}`;

/**
 * Final pass to the screen: paper colour plus a thin-film shimmer,
 * pushed around by the displacement, brightened by dye, calmed near text.
 */
export const FILM = HEAD + /* glsl */ `
uniform sampler2D uVel;
uniform sampler2D uDisp;
uniform sampler2D uMask;
uniform vec2 uRes;
uniform vec3 uPaper;
uniform float uTime;
uniform float uScroll;    // page scroll in screen heights (already scaled for parallax)
uniform float uPageVel;   // smoothed scroll speed, tints the film a little while moving
uniform float uHue;
uniform float uStrength;
uniform vec4 uMaskMap;    // x: on (0/1), y: scroll top in doc uv, z: screen height in doc uv
uniform float uFluid;     // 0 when the sim is off (reduced motion)

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return s / 0.9375;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;

  vec4 fl = texture(uVel, uv);
  float dye = fl.z * uFluid;
  vec2 disp = texture(uDisp, uv).xy * uFluid;

  // Distance to the nearest text (0 at text, 1 far away), from the content mask.
  float dist = 1.0;
  if (uMaskMap.x > 0.5) {
    vec2 muv = vec2(uv.x, uMaskMap.y + (1.0 - uv.y) * uMaskMap.z);
    dist = texture(uMask, muv).r;
  }
  vec2 dp0 = vec2(uv.x * aspect, uv.y - uScroll);
  vec2 np = dp0 * 4.0;
  float n = noise(np) * 0.65 + noise(np * 2.7 + vec2(17.0, 5.0)) * 0.35;
  float ramp = pow(smoothstep(0.0, 0.3, dist + (n - 0.5) * 0.07), 1.2);
  float weight = mix(0.5, 1.0, ramp); // half strength next to text

  vec2 dp = dp0 - disp * weight;

  // Thin-film interference: domain-warped noise as film thickness, cosine palette as colour.
  vec2 q = dp * 1.3;
  float t = uTime * 0.05;
  vec2 w = vec2(fbm(q + vec2(0.0, t)), fbm(q + vec2(5.2, 1.3) - vec2(t * 0.7, 0.0)));
  float h = fbm(q + 1.4 * w);
  float th = h * 2.4 + uScroll * 0.12 + uPageVel * 0.08;
  vec3 film = 0.5 + 0.5 * cos(6.28318 * (th * vec3(1.0, 1.2, 1.42) + uHue));
  vec3 tint = mix(vec3(0.97, 0.99, 0.98), film, 0.45);
  float alpha = 0.35 + 0.65 * smoothstep(0.25, 0.75, h);

  float glow = 1.0 - exp(-dye * 3.0 * 1.5);
  float amt = clamp(alpha * uStrength * (1.0 + 2.0 * glow), 0.0, 1.0) * weight;
  vec3 col = mix(uPaper, tint, amt);
  col = mix(col, vec3(1.0), glow * 0.08 * weight);

  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0; // dither against banding
  outColor = vec4(col, 1.0);
}`;
