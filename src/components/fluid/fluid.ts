/**
 * WebGL2 Stable Fluids with a spring-back displacement field, drawn as a thin film.
 * Plain WebGL2, no library. Written by Chrollo.
 *
 * Per step: forces + advection + swirl + spring → divergence/curl → 11 Jacobi
 * pressure iterations → projection → displacement. Then the film pass draws to the canvas.
 */
import { VERT, FORCE, DIVCURL, JACOBI, PROJECT, DISPLACE, FILM } from "./shaders";

/** Tuning, matched to the reference. Units: p-space (screen height = 1) and seconds. */
export const TUNE = {
  /** Sim cells on the long side (phones use half) */
  resolution: 256,
  /** Gaussian radius of a pointer stroke, in screen heights */
  splat: 0.07,
  /** Pointer velocity → force multiplier (0.55 × force 2) */
  push: 1.1,
  /** Velocity cap */
  vmax: 3,
  /** Velocity fades as e^(−(3/fade)·t); dye fades 1.25× faster */
  fade: 2,
  /** Displacement heals as e^(−(3/heal)·t) */
  heal: 20,
  /** Displacement cap, in screen heights */
  maxDisp: 0.3,
  /** Vorticity confinement strength */
  swirl: 15,
  /** Spring pulling velocity back against displacement */
  elastic: 3.1,
  /** Jacobi iterations per step, and the share of last step's pressure kept on the first */
  iterations: 11,
  keep: 0.6,
  /** Seconds of quiet (× fade) before the sim goes to sleep */
  sleepAfter: 1.85,
} as const;

type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export type StepInput = {
  dt: number;
  time: number;
  /** pointer stroke in p-space, y up */
  from: [number, number];
  to: [number, number];
  force: [number, number];
  dye: number;
  ghosts: Float32Array;
  page: number;
  stir: number;
  pushY: number;
};

export type FilmInput = {
  time: number;
  scroll: number;
  pageVel: number;
  hue: number;
  strength: number;
  paper: [number, number, number];
  mask: { on: boolean; top: number; span: number };
  fluid: boolean;
};

export class Fluid {
  readonly gl: WebGL2RenderingContext;
  private vao: WebGLVertexArrayObject;
  private progs: Record<"force" | "divcurl" | "jacobi" | "project" | "displace" | "film", Prog>;
  private vel: [Target, Target] | null = null;
  private disp: [Target, Target] | null = null;
  private pres: [Target, Target] | null = null;
  private divcurl: Target | null = null;
  private maskTex: WebGLTexture | null = null;
  private maskSize = [0, 0];
  aspect = 1;
  simSize: [number, number] = [0, 0];

  /** Throws when WebGL2 or float render targets are missing; the caller falls back to plain paper. */
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: "low-power" });
    if (!gl) throw new Error("webgl2 unavailable");
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("float targets unavailable");
    this.gl = gl;
    this.vao = gl.createVertexArray()!;
    this.progs = {
      force: this.program(FORCE),
      divcurl: this.program(DIVCURL),
      jacobi: this.program(JACOBI),
      project: this.program(PROJECT),
      displace: this.program(DISPLACE),
      film: this.program(FILM),
    };
  }

  private program(frag: string): Prog {
    const gl = this.gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error(`[fluid] compile: ${log}`);
      }
      return s;
    };
    const v = sh(gl.VERTEX_SHADER, VERT);
    const f = sh(gl.FRAGMENT_SHADER, frag);
    const p = gl.createProgram()!;
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`[fluid] link: ${gl.getProgramInfoLog(p)}`);
    const u: Prog["u"] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i)!;
      const name = info.name.replace(/\[0\]$/, "");
      u[name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  private target(w: number, h: number, fmt: "rgba" | "rg" | "r"): Target {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const [internal, format] = fmt === "rgba" ? [gl.RGBA16F, gl.RGBA] : fmt === "rg" ? [gl.RG16F, gl.RG] : [gl.R16F, gl.RED];
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  }

  private drop(t: Target | null) {
    if (!t) return;
    this.gl.deleteFramebuffer(t.fb);
    this.gl.deleteTexture(t.tex);
  }

  private dropSim() {
    for (const t of [...(this.vel ?? []), ...(this.disp ?? []), ...(this.pres ?? []), this.divcurl]) this.drop(t);
    this.vel = this.disp = this.pres = null;
    this.divcurl = null;
  }

  /** Sizes the sim grid to the viewport's shape. Keeps the state when the grid size is unchanged. */
  resize(cssW: number, cssH: number, longSide: number) {
    this.aspect = cssW / Math.max(1, cssH);
    const long = Math.max(32, Math.round(longSide));
    const size: [number, number] = this.aspect >= 1 ? [long, Math.max(1, Math.round(long / this.aspect))] : [Math.max(1, Math.round(long * this.aspect)), long];
    if (size[0] === this.simSize[0] && size[1] === this.simSize[1] && this.vel) return;
    this.dropSim();
    this.simSize = size;
    const [w, h] = size;
    this.vel = [this.target(w, h, "rgba"), this.target(w, h, "rgba")];
    this.disp = [this.target(w, h, "rg"), this.target(w, h, "rg")];
    this.pres = [this.target(w, h, "r"), this.target(w, h, "r")];
    this.divcurl = this.target(w, h, "rg");
  }

  /** Uploads the content distance field (one byte per cell, row 0 = top of the document). */
  setMask(data: Uint8Array, w: number, h: number) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (!this.maskTex || this.maskSize[0] !== w || this.maskSize[1] !== h) {
      if (this.maskTex) gl.deleteTexture(this.maskTex);
      this.maskTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.maskSize = [w, h];
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, data);
    }
  }

  private run(t: Target | null, prog: Prog, textures: [string, WebGLTexture | null][]) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    if (t) gl.viewport(0, 0, t.w, t.h);
    else gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    textures.forEach(([name, tex], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(prog.u[name], i);
    });
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  step(s: StepInput) {
    const { gl } = this;
    if (!this.vel || !this.disp || !this.pres || !this.divcurl) return;
    const v = 3 / TUNE.fade;

    const f = this.progs.force;
    gl.useProgram(f.p);
    gl.uniform1f(f.u.uDt, s.dt);
    gl.uniform1f(f.u.uAspect, this.aspect);
    gl.uniform2f(f.u.uDecay, Math.exp(-v * s.dt), Math.exp(-v * 1.25 * s.dt));
    gl.uniform4f(f.u.uSeg, s.from[0], s.from[1], s.to[0], s.to[1]);
    gl.uniform4f(f.u.uSplat, s.force[0], s.force[1], TUNE.splat, s.dye);
    gl.uniform4fv(f.u.uGhost, s.ghosts);
    gl.uniform1f(f.u.uPage, s.page);
    gl.uniform2f(f.u.uScrollStir, s.stir, s.pushY);
    gl.uniform1f(f.u.uTime, s.time);
    gl.uniform1f(f.u.uSwirl, TUNE.swirl);
    gl.uniform1f(f.u.uElastic, TUNE.elastic);
    gl.uniform1f(f.u.uVmax, TUNE.vmax);
    this.run(this.vel[1], f, [["uVel", this.vel[0].tex], ["uDivCurl", this.divcurl.tex], ["uDisp", this.disp[0].tex]]);
    this.vel.reverse();

    gl.useProgram(this.progs.divcurl.p);
    this.run(this.divcurl, this.progs.divcurl, [["uVel", this.vel[0].tex]]);

    const j = this.progs.jacobi;
    gl.useProgram(j.p);
    for (let i = 0; i < TUNE.iterations; i++) {
      gl.uniform1f(j.u.uKeep, i === 0 ? TUNE.keep : 1);
      this.run(this.pres[1], j, [["uP", this.pres[0].tex], ["uDivCurl", this.divcurl.tex]]);
      this.pres.reverse();
    }

    gl.useProgram(this.progs.project.p);
    this.run(this.vel[1], this.progs.project, [["uVel", this.vel[0].tex], ["uP", this.pres[0].tex]]);
    this.vel.reverse();

    const d = this.progs.displace;
    gl.useProgram(d.p);
    gl.uniform1f(d.u.uDt, s.dt);
    gl.uniform1f(d.u.uAspect, this.aspect);
    gl.uniform1f(d.u.uPage, s.page);
    gl.uniform1f(d.u.uHeal, Math.exp(-(3 / TUNE.heal) * s.dt));
    gl.uniform1f(d.u.uMaxDisp, TUNE.maxDisp);
    this.run(this.disp[1], d, [["uVel", this.vel[0].tex], ["uDisp", this.disp[0].tex]]);
    this.disp.reverse();
  }

  draw(i: FilmInput) {
    const { gl } = this;
    if (!this.vel || !this.disp) return;
    const p = this.progs.film;
    gl.useProgram(p.p);
    gl.uniform2f(p.u.uRes, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform3f(p.u.uPaper, i.paper[0], i.paper[1], i.paper[2]);
    gl.uniform1f(p.u.uTime, i.time);
    gl.uniform1f(p.u.uScroll, i.scroll);
    gl.uniform1f(p.u.uPageVel, i.pageVel);
    gl.uniform1f(p.u.uHue, i.hue);
    gl.uniform1f(p.u.uStrength, i.strength);
    gl.uniform4f(p.u.uMaskMap, i.mask.on && this.maskTex ? 1 : 0, i.mask.top, i.mask.span, 0);
    gl.uniform1f(p.u.uFluid, i.fluid ? 1 : 0);
    this.run(null, p, [["uVel", this.vel[0].tex], ["uDisp", this.disp[0].tex], ["uMask", this.maskTex]]);
  }

  /**
   * Frees every buffer, texture and program. Leaves the context alive on purpose:
   * React's dev double mount reuses the same canvas, and a lost context would not come back.
   */
  destroy() {
    const { gl } = this;
    this.dropSim();
    if (this.maskTex) gl.deleteTexture(this.maskTex);
    this.maskTex = null;
    for (const p of Object.values(this.progs)) gl.deleteProgram(p.p);
    gl.deleteVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
