/**
 * Two invisible cursors that stir the fluid while the visitor's pointer is still.
 * Each one wanders on a critically damped spring and now and then flicks to a new spot.
 */
import { TUNE } from "./fluid";

const IDLE_AFTER = 1.5; // seconds without pointer movement before ghosts wake fully
const AWAKE_LEVEL = 0.2; // ghost strength while the visitor is moving
const WANDER_K = 2.2; // spring stiffness while wandering
const FLICK_K = 14; // spring stiffness during a flick
const FLICK_TIME = 0.35;
const FLICKS_PER_MIN = 8;
const SPEED = 2;
const STRENGTH = 0.7;
const FORCE_SCALE = 0.28 * 2; // × force setting
const RADIUS_SCALE = 1.35;

type Ghost = { x: number; y: number; vx: number; vy: number; tx: number; ty: number; next: number; flick: number };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Ghosts {
  /** Two strokes in the shader's layout: (from.xy, to.xy), (force.xy, radius, dye) per ghost */
  out = new Float32Array(16);
  level = 0;
  private r = rng((Math.random() * 2 ** 32) >>> 0);
  private clock = 0;
  private nextFlick = 4 + 6 * this.r();
  private g: Ghost[] = [0, 1].map(() => {
    const x = 0.15 + 0.7 * this.r();
    const y = 0.15 + 0.7 * this.r();
    return { x, y, vx: 0, vy: 0, tx: x, ty: y, next: 0, flick: 0 };
  });

  /** Returns true while a ghost is pushing the fluid. `idle` is seconds since the pointer last moved. */
  update(dt: number, aspect: number, idle: number): boolean {
    const goal = idle >= IDLE_AFTER ? 1 : AWAKE_LEVEL;
    this.level += (goal - this.level) * (1 - Math.exp(-1.2 * dt));
    this.out.fill(0);
    if (this.level < 0.01) return false;
    this.clock += dt;
    const r = this.r;

    if (this.clock >= this.nextFlick) {
      const g = this.g[r() < 0.5 ? 0 : 1];
      const a = r() * Math.PI * 2;
      const d = 0.25 + 0.2 * r();
      g.tx = clamp(g.x + (Math.cos(a) * d) / aspect, 0.08, 0.92);
      g.ty = clamp(g.y + Math.sin(a) * d, 0.08, 0.92);
      g.flick = FLICK_TIME;
      g.next = this.clock + FLICK_TIME + 0.5;
      this.nextFlick = this.clock + (60 / FLICKS_PER_MIN) * (0.6 + 0.8 * r());
    }

    let pushing = false;
    this.g.forEach((g, i) => {
      if (this.clock >= g.next && g.flick <= 0) {
        g.tx = 0.1 + 0.8 * r();
        g.ty = 0.1 + 0.8 * r();
        g.next = this.clock + (1.5 + 2.5 * r()) / SPEED;
      }
      const flicking = g.flick > 0;
      const k = flicking ? FLICK_K : WANDER_K;
      const h = flicking ? dt : dt * SPEED;
      g.flick -= dt;
      const ax = k * k * (g.tx - g.x) - 2 * k * g.vx;
      const ay = k * k * (g.ty - g.y) - 2 * k * g.vy;
      g.vx += ax * h;
      g.vy += ay * h;
      const px = g.x;
      const py = g.y;
      g.x += g.vx * h;
      g.y += g.vy * h;
      const dx = (g.x - px) * aspect;
      const dy = g.y - py;
      const speed = Math.hypot(dx, dy) / dt;
      if (speed * dt < 1e-5) return;
      const f = FORCE_SCALE * STRENGTH * this.level;
      const o = i * 8;
      this.out[o] = px * aspect;
      this.out[o + 1] = py;
      this.out[o + 2] = g.x * aspect;
      this.out[o + 3] = g.y;
      this.out[o + 4] = (dx / dt) * f;
      this.out[o + 5] = (dy / dt) * f;
      this.out[o + 6] = TUNE.splat * RADIUS_SCALE;
      this.out[o + 7] = Math.min(0.25, speed * 0.08) * STRENGTH * this.level;
      pushing = true;
    });
    return pushing;
  }
}
