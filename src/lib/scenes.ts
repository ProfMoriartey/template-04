/**
 * Built-in placeholder photos, drawn in code: rooms in one-point perspective with a real light source.
 * Sunlight comes through a window, falls on the floor as a bright patch, lights the faces that
 * turn towards it and casts soft shadows. Swap any slot for a real photo in src/content/site.ts.
 * Written by Chrollo.
 */
import type { SceneName } from "@/content/site";

type Ctx = CanvasRenderingContext2D;
type V3 = [number, number, number];
type RGB = [number, number, number];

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

const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const rgb = (c: RGB, k = 1, a = 1) => `rgba(${Math.round(Math.min(255, c[0] * k))},${Math.round(Math.min(255, c[1] * k))},${Math.round(Math.min(255, c[2] * k))},${a})`;

/** A room: x across (−w/2…w/2), y up (0…h), z away from the camera (near…depth). */
type Room = {
  w: number;
  h: number;
  depth: number;
  /** Direction the sunlight travels */
  sun: V3;
  /** Warm light colour and ambient level */
  light: RGB;
  ambient: number;
  wall: RGB;
  floor: RGB;
  ceiling: RGB;
  /** Camera height and focal length (in room units → screen fraction) */
  eye: number;
  focal: number;
  /** Window on the left wall: z0, z1, y0, y1. Or a roof light: x0, x1, z0, z1 */
  window?: [number, number, number, number];
  roof?: [number, number, number, number];
};

class Scene {
  constructor(
    public c: Ctx,
    public W: number,
    public H: number,
    public room: Room,
  ) {}

  /** 3D → screen. The camera stands at z = 0, looking down +z. */
  p([x, y, z]: V3): [number, number] {
    const s = (this.room.focal * this.H) / Math.max(0.05, z);
    return [this.W / 2 + x * s, this.H * 0.52 - (y - this.room.eye) * s];
  }

  poly(pts: V3[], fill: string | CanvasGradient) {
    const c = this.c;
    c.beginPath();
    pts.forEach((pt, i) => {
      const [x, y] = this.p(pt);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  /** Brightness of a face with this normal under the room's sun */
  shade(n: V3) {
    const l = norm(this.room.sun);
    const d = Math.max(0, -(n[0] * l[0] + n[1] * l[1] + n[2] * l[2]));
    return this.room.ambient + (1 - this.room.ambient) * d;
  }

  /** Projects a point along the sun to the floor (y = 0) */
  toFloor([x, y, z]: V3): V3 {
    const l = this.room.sun;
    const t = -y / l[1];
    return [x + l[0] * t, 0, z + l[2] * t];
  }

  shell() {
    const { w, h, depth: d } = this.room;
    const r = this.room;
    const near = 0.6;
    const L = -w / 2;
    const R = w / 2;
    // Back wall, a little darker towards the floor
    const [bx0, by0] = this.p([L, h, d]);
    const [, by1] = this.p([R, 0, d]);
    const back = this.c.createLinearGradient(0, by0, 0, by1);
    back.addColorStop(0, rgb(r.wall, this.shade([0, 0, -1]) * 1.05));
    back.addColorStop(1, rgb(r.wall, this.shade([0, 0, -1]) * 0.86));
    this.poly([[L, 0, d], [R, 0, d], [R, h, d], [L, h, d]], back);
    void bx0;
    // Ceiling: lit by light bouncing off the floor, brighter towards the back
    const [, cy0] = this.p([0, h, near + 0.4]);
    const [, cy1] = this.p([0, h, d]);
    const ceil = this.c.createLinearGradient(0, cy0, 0, cy1);
    ceil.addColorStop(0, rgb(r.ceiling, r.ambient * 1.05));
    ceil.addColorStop(1, rgb(r.ceiling, r.ambient * 1.45));
    this.poly([[L, h, near], [R, h, near], [R, h, d], [L, h, d]], ceil);
    // Floor: brighter near the back where the light pools
    const [, fy0] = this.p([0, 0, d]);
    const floor = this.c.createLinearGradient(0, fy0, 0, this.H);
    floor.addColorStop(0, rgb(r.floor, this.shade([0, 1, 0]) * 0.8));
    floor.addColorStop(1, rgb(r.floor, r.ambient * 0.82));
    this.poly([[L, 0, near], [R, 0, near], [R, 0, d], [L, 0, d]], floor);
    // Side walls: the window wall faces away from the sun, the far wall catches it
    const lw = this.c.createLinearGradient(0, 0, this.p([L, 0, d])[0], 0);
    lw.addColorStop(0, rgb(r.wall, this.shade([1, 0, 0]) * 0.8));
    lw.addColorStop(1, rgb(r.wall, this.shade([1, 0, 0]) * 1.0));
    this.poly([[L, 0, near], [L, 0, d], [L, h, d], [L, h, near]], lw);
    const rw = this.c.createLinearGradient(this.W, 0, this.p([R, 0, d])[0], 0);
    rw.addColorStop(0, rgb(r.wall, this.shade([-1, 0, 0]) * 0.9));
    rw.addColorStop(1, rgb(r.wall, this.shade([-1, 0, 0]) * 1.0));
    this.poly([[R, 0, near], [R, 0, d], [R, h, d], [R, h, near]], rw);
  }

  boards(gap: number, col: RGB) {
    const { w, depth } = this.room;
    const c = this.c;
    c.strokeStyle = rgb(col, 0.6, 0.35);
    c.lineWidth = Math.max(0.5, this.W / 900);
    for (let x = -w / 2; x <= w / 2; x += gap) {
      const [x0, y0] = this.p([x, 0, 0.6]);
      const [x1, y1] = this.p([x, 0, depth]);
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
  }

  /** Tile grid on the back wall up to height `top` */
  tiles(size: number, top: number, col: RGB) {
    const { w, depth: d } = this.room;
    const c = this.c;
    this.poly([[-w / 2, 0, d], [w / 2, 0, d], [w / 2, top, d], [-w / 2, top, d]], rgb(col, this.shade([0, 0, -1])));
    c.strokeStyle = rgb(col, 0.7, 0.6);
    c.lineWidth = Math.max(0.5, this.W / 1100);
    for (let x = -w / 2; x <= w / 2 + 1e-6; x += size) {
      const [a, b] = this.p([x, 0, d]);
      const [e, f] = this.p([x, top, d]);
      c.beginPath();
      c.moveTo(a, b);
      c.lineTo(e, f);
      c.stroke();
    }
    for (let y = 0; y <= top + 1e-6; y += size) {
      const [a, b] = this.p([-w / 2, y, d]);
      const [e, f] = this.p([w / 2, y, d]);
      c.beginPath();
      c.moveTo(a, b);
      c.lineTo(e, f);
      c.stroke();
    }
  }

  /** Window glow on the left wall, the beam through the air and the sun patch on the floor */
  sunlight() {
    const r = this.room;
    const c = this.c;
    if (r.window) {
      const [z0, z1, y0, y1] = r.window;
      const L = -r.w / 2;
      const pane: V3[] = [[L, y0, z0], [L, y0, z1], [L, y1, z1], [L, y1, z0]];
      this.poly(pane, rgb([255, 252, 240], 1));
      this.light(pane);
      // mullions
      c.strokeStyle = rgb(r.wall, 0.55);
      c.lineWidth = Math.max(1, this.W / 400);
      const mid = (y0 + y1) / 2;
      const zm = (z0 + z1) / 2;
      for (const seg of [[[L, mid, z0], [L, mid, z1]], [[L, y0, zm], [L, y1, zm]]] as V3[][]) {
        const [a, b] = this.p(seg[0]);
        const [e, f] = this.p(seg[1]);
        c.beginPath();
        c.moveTo(a, b);
        c.lineTo(e, f);
        c.stroke();
      }
    }
    if (r.roof) {
      const [x0, x1, z0, z1] = r.roof;
      const pane: V3[] = [[x0, r.h, z0], [x1, r.h, z0], [x1, r.h, z1], [x0, r.h, z1]];
      this.poly(pane, rgb([255, 252, 240], 1));
      this.light(pane);
    }
  }

  private light(pane: V3[]) {
    const c = this.c;
    const patch = pane.map((p) => this.toFloor(p));
    // beam
    c.save();
    c.globalCompositeOperation = "screen";
    c.filter = `blur(${Math.round(this.W / 60)}px)`;
    const beam = c.createLinearGradient(...this.p(pane[0]), ...this.p(patch[2]));
    beam.addColorStop(0, rgb(this.room.light, 1, 0.32));
    beam.addColorStop(1, rgb(this.room.light, 1, 0.04));
    this.poly([pane[0], pane[2], patch[2], patch[0]], beam);
    this.poly([pane[1], pane[3], patch[3], patch[1]], beam);
    // floor patch: a wide soft glow, then a crisper bright core
    c.filter = `blur(${Math.round(this.W / 45)}px)`;
    this.poly(patch, rgb(this.room.light, 1, 0.45));
    c.filter = `blur(${Math.round(this.W / 160)}px)`;
    this.poly(patch, rgb(this.room.light, 1, 0.85));
    c.restore();
  }

  /** A box (furniture) with lit and shaded faces and a soft cast shadow. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: RGB, shadow = true) {
    const c = this.c;
    if (shadow) {
      const top: V3[] = [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
      const s = top.map((p) => this.toFloor(p));
      c.save();
      c.filter = `blur(${Math.round(this.W / 140)}px)`;
      this.poly([[x0, 0, z0], [x1, 0, z0], s[1], s[2], s[3], [x0, 0, z1]], "rgba(20,14,10,0.28)");
      c.restore();
      c.save();
      c.filter = `blur(${Math.round(this.W / 300)}px)`;
      this.poly([[x0 - 0.03, 0, z0 - 0.03], [x1 + 0.03, 0, z0 - 0.03], [x1 + 0.03, 0, z1 + 0.03], [x0 - 0.03, 0, z1 + 0.03]], "rgba(20,14,10,0.35)");
      c.restore();
    }
    const faces: { pts: V3[]; n: V3; vis: boolean }[] = [
      { pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], n: [0, 1, 0], vis: y1 < this.room.eye },
      { pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0], vis: x0 > 0 },
      { pts: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], n: [1, 0, 0], vis: x1 < 0 },
      { pts: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], n: [0, 0, -1], vis: true },
    ];
    for (const f of faces) {
      if (!f.vis) continue;
      const k = this.shade(f.n);
      const [ax, ay] = this.p(f.pts[0]);
      const [bx, by] = this.p(f.pts[2]);
      const g = c.createLinearGradient(ax, ay, bx, by);
      g.addColorStop(0, rgb(col, k * 1.06));
      g.addColorStop(1, rgb(col, k * 0.9));
      this.poly(f.pts, g);
    }
  }

  /** Corner shadows and a gentle vignette, like a lens does */
  finish() {
    const c = this.c;
    const g = c.createRadialGradient(this.W * 0.5, this.H * 0.48, this.H * 0.2, this.W * 0.5, this.H * 0.5, Math.hypot(this.W, this.H) * 0.62);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(10,8,6,0.38)");
    c.fillStyle = g;
    c.fillRect(0, 0, this.W, this.H);
    const r = rng(7);
    const img = c.getImageData(0, 0, this.W, this.H);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (r() - 0.5) * 10;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    c.putImageData(img, 0, 0);
  }
}

const SUN_LEFT: V3 = [0.9, -0.75, 0.35];
const WARM: RGB = [255, 226, 180];

function living(s: Scene) {
  s.shell();
  s.boards(0.18, [150, 110, 72]);
  s.sunlight();
  // rug
  s.poly([[-1.2, 0.005, 3.2], [1.4, 0.005, 3.2], [1.4, 0.005, 5.2], [-1.2, 0.005, 5.2]], "rgba(196,176,150,0.85)");
  // sofa: base, back, arms
  const linen: RGB = [214, 204, 188];
  s.box(-1.0, 1.6, 0, 0.42, 5.6, 6.5, linen);
  s.box(-1.0, 1.6, 0.42, 0.85, 6.2, 6.5, linen, false);
  s.box(-1.0, -0.8, 0.42, 0.62, 5.6, 6.5, linen, false);
  s.box(1.4, 1.6, 0.42, 0.62, 5.6, 6.5, linen, false);
  // coffee table and a plant pot
  s.box(-0.3, 0.9, 0.3, 0.38, 4.0, 4.7, [120, 86, 58]);
  s.box(-0.2, -0.1, 0, 0.3, 4.1, 4.2, [90, 64, 44], false);
  s.box(2.1, 2.5, 0, 0.5, 4.6, 5.0, [170, 120, 90]);
  s.box(2.15, 2.45, 0.5, 1.4, 4.65, 4.95, [70, 110, 74], false);
  // pendant lamp
  s.box(-0.1, 0.1, 1.9, 2.0, 4.6, 4.8, [40, 38, 36], false);
  s.finish();
}

function kitchen(s: Scene) {
  s.shell();
  s.tiles(0.25, 1.5, [226, 222, 214]);
  s.boards(0.2, [160, 120, 80]);
  // wall cabinets and worktop run on the back wall
  s.box(-2.6, 2.6, 0, 0.9, 6.4, 7.0, [86, 104, 96], false);
  s.box(-2.65, 2.65, 0.9, 0.94, 6.35, 7.0, [228, 224, 216], false);
  s.box(-2.6, -0.4, 1.6, 2.3, 6.65, 7.0, [86, 104, 96], false);
  s.sunlight();
  // island with a terrazzo top
  s.box(-1.4, 1.4, 0, 0.88, 3.8, 4.8, [92, 112, 104]);
  s.box(-1.5, 1.5, 0.88, 0.93, 3.7, 4.9, [232, 228, 220], false);
  // stools
  for (const x of [-0.9, 0, 0.9]) {
    s.box(x - 0.18, x + 0.18, 0.62, 0.68, 3.1, 3.45, [150, 110, 70]);
    s.box(x - 0.03, x + 0.03, 0, 0.62, 3.25, 3.3, [40, 40, 40], false);
  }
  s.finish();
}

function stair(s: Scene) {
  s.shell();
  s.boards(0.2, [150, 110, 72]);
  s.sunlight();
  // a straight timber stair rising along the right wall towards the back
  const oak: RGB = [176, 128, 82];
  const steps = 13;
  for (let i = steps - 1; i >= 0; i--) {
    const z0 = 2.6 + i * 0.27;
    s.box(0.6, 1.5, 0, 0.19 * (i + 1), z0, z0 + 0.27, oak, i === 0);
  }
  // white stringer wall face
  s.box(0.55, 0.6, 0, 2.6, 2.6, 6.2, [236, 232, 224], false);
  s.finish();
}

function bath(s: Scene) {
  s.shell();
  s.tiles(0.15, 2.8, [196, 120, 92]);
  // floor tiles in clay
  s.boards(0.3, [140, 80, 60]);
  s.sunlight();
  s.box(-1.4, 1.4, 0, 0.55, 5.0, 5.8, [238, 236, 230]);
  s.box(-1.3, 1.3, 0.5, 0.56, 5.1, 5.7, [170, 196, 200], false);
  s.box(1.6, 2.3, 0.75, 0.85, 3.6, 4.1, [238, 236, 230]);
  s.box(1.7, 2.2, 0, 0.75, 3.7, 4.0, [150, 110, 72], false);
  s.finish();
}

function bedroom(s: Scene) {
  s.shell();
  s.boards(0.18, [160, 124, 90]);
  s.sunlight();
  const cotton: RGB = [232, 228, 220];
  s.box(-1.1, 1.1, 0, 0.35, 4.2, 6.3, [150, 112, 80]);
  s.box(-1.05, 1.05, 0.35, 0.58, 4.25, 6.25, cotton, false);
  s.box(-1.0, -0.1, 0.58, 0.72, 5.8, 6.2, cotton, false);
  s.box(0.1, 1.0, 0.58, 0.72, 5.8, 6.2, cotton, false);
  s.box(-1.15, 1.15, 0, 1.2, 6.3, 6.45, [176, 132, 92], false);
  s.box(-1.0, 1.05, 0.59, 0.62, 4.25, 5.4, [205, 150, 120], false);
  s.box(1.5, 2.0, 0, 0.5, 6.0, 6.4, [176, 132, 92]);
  s.finish();
}

/** Exterior: a brick terrace front in low sun, with bay windows casting shadows. */
function facade(c: Ctx, W: number, H: number) {
  const r = rng(3);
  const sky = c.createLinearGradient(0, 0, 0, H * 0.35);
  sky.addColorStop(0, "#8fb3c9");
  sky.addColorStop(1, "#e9d9bd");
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  const sun = c.createRadialGradient(W * 0.88, H * 0.06, 0, W * 0.88, H * 0.06, W * 0.4);
  sun.addColorStop(0, "rgba(255,236,200,0.9)");
  sun.addColorStop(1, "rgba(255,236,200,0)");
  c.fillStyle = sun;
  c.fillRect(0, 0, W, H);
  const top = H * 0.16;
  const ground = H * 0.86;
  // brick wall with light from the right
  const wall = c.createLinearGradient(0, 0, W, 0);
  wall.addColorStop(0, "#7d4a36");
  wall.addColorStop(1, "#b9714e");
  c.fillStyle = wall;
  c.fillRect(0, top, W, ground - top);
  const bh = H / 70;
  const bw = bh * 2.6;
  for (let y = top; y < ground; y += bh) {
    const off = Math.round((y - top) / bh) % 2 ? bw / 2 : 0;
    for (let x = -off; x < W; x += bw) {
      c.fillStyle = `rgba(${40 + r() * 40},${20 + r() * 20},${10},${0.08 + r() * 0.12})`;
      c.fillRect(x + 1, y + 1, bw - 2, bh - 2);
    }
    c.fillStyle = "rgba(230,214,190,0.25)";
    c.fillRect(0, y, W, 1);
  }
  // parapet shadow
  c.fillStyle = "rgba(40,20,10,0.25)";
  c.fillRect(0, top, W, H * 0.02);
  // two bays, each with three sash windows; shadows fall left
  const bays = [W * 0.08, W * 0.55];
  for (const bx of bays) {
    const bwid = W * 0.36;
    const by = top + H * 0.08;
    const bhgt = ground - by - H * 0.05;
    c.save();
    c.filter = `blur(${Math.round(W / 120)}px)`;
    c.fillStyle = "rgba(30,14,8,0.45)";
    c.fillRect(bx - W * 0.05, by + H * 0.02, W * 0.06, bhgt);
    c.restore();
    const face = c.createLinearGradient(bx, 0, bx + bwid, 0);
    face.addColorStop(0, "#9a5a40");
    face.addColorStop(1, "#cf8a62");
    c.fillStyle = face;
    c.fillRect(bx, by, bwid, bhgt);
    for (let i = 0; i < 3; i++) {
      const wx = bx + bwid * (0.08 + i * 0.31);
      const ww = bwid * 0.24;
      for (const [wy, wh] of [[by + bhgt * 0.08, bhgt * 0.36], [by + bhgt * 0.54, bhgt * 0.36]]) {
        c.fillStyle = "#efe7da";
        c.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        const glass = c.createLinearGradient(wx, wy, wx + ww, wy + wh);
        glass.addColorStop(0, "#2c3a44");
        glass.addColorStop(0.55, "#5d7684");
        glass.addColorStop(1, "#c9d6da");
        c.fillStyle = glass;
        c.fillRect(wx, wy, ww, wh);
        c.fillStyle = "#efe7da";
        c.fillRect(wx, wy + wh / 2 - 2, ww, 4);
        c.fillStyle = "rgba(20,10,5,0.35)";
        c.fillRect(wx, wy, ww * 0.12, wh);
      }
    }
  }
  // pavement
  const pave = c.createLinearGradient(0, ground, 0, H);
  pave.addColorStop(0, "#9c958a");
  pave.addColorStop(1, "#6f6a62");
  c.fillStyle = pave;
  c.fillRect(0, ground, W, H - ground);
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(10,6,4,0.35)");
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}

const ROOMS: Record<Exclude<SceneName, "facade">, { room: Room; draw: (s: Scene) => void }> = {
  living: {
    room: { w: 6, h: 3, depth: 8, sun: SUN_LEFT, light: WARM, ambient: 0.55, wall: [228, 220, 206], floor: [176, 132, 92], ceiling: [236, 232, 224], eye: 1.3, focal: 0.55, window: [3.0, 6.4, 0.3, 2.6] },
    draw: living,
  },
  kitchen: {
    room: { w: 5.4, h: 2.8, depth: 7, sun: [0.25, -1, 0.15], light: WARM, ambient: 0.55, wall: [232, 228, 220], floor: [170, 128, 88], ceiling: [238, 236, 230], eye: 1.45, focal: 0.6, roof: [-1.2, 1.2, 3.4, 5.0] },
    draw: kitchen,
  },
  stair: {
    room: { w: 3.4, h: 3.2, depth: 7, sun: SUN_LEFT, light: WARM, ambient: 0.5, wall: [236, 232, 224], floor: [168, 124, 84], ceiling: [238, 236, 230], eye: 1.4, focal: 0.6, window: [2.4, 4.2, 0.9, 2.7] },
    draw: stair,
  },
  bath: {
    room: { w: 4.2, h: 2.6, depth: 6.2, sun: [0.3, -1, 0.2], light: [255, 238, 214], ambient: 0.55, wall: [222, 214, 204], floor: [176, 104, 80], ceiling: [236, 232, 226], eye: 1.35, focal: 0.6, roof: [-0.8, 0.8, 4.4, 5.6] },
    draw: bath,
  },
  bedroom: {
    room: { w: 5, h: 2.8, depth: 7.4, sun: [0.95, -0.55, 0.25], light: [255, 220, 186], ambient: 0.5, wall: [224, 214, 204], floor: [180, 140, 104], ceiling: [236, 232, 226], eye: 1.25, focal: 0.55, window: [3.2, 5.6, 0.6, 2.3] },
    draw: bedroom,
  },
};

/** Draws a placeholder scene into a canvas sized w × h device pixels. */
export function drawScene(canvas: HTMLCanvasElement, name: SceneName, w: number, h: number) {
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) return;
  if (name === "facade") {
    facade(c, w, h);
    return;
  }
  const spec = ROOMS[name];
  const s = new Scene(c, w, h, spec.room);
  // Keep the room filling the frame whatever the box's shape.
  const fit = Math.max(1, (w / h) * 0.75) * 1.3;
  spec.room.focal = spec.room.focal * fit;
  spec.draw(s);
  spec.room.focal = spec.room.focal / fit;
}
