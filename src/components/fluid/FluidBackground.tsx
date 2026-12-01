"use client";

import { useEffect, useRef } from "react";
import { Fluid, TUNE } from "./fluid";
import { Ghosts } from "./ghosts";
import { buildMask } from "./contentMask";
import styles from "./FluidBackground.module.css";

/** Canvas pixels per CSS pixel. The film is soft, so half resolution looks the same and costs a quarter. */
const RENDER_SCALE = 0.5;
/** Film parallax: how far the shimmer travels per screen of scroll */
const PARALLAX = 0.35;

const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v));

function readTheme() {
  const cs = getComputedStyle(document.documentElement);
  const hex = cs.getPropertyValue("--paper").trim() || "#9fe4d8";
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  return {
    paper: [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as [number, number, number],
    hue: parseFloat(cs.getPropertyValue("--film-hue")) || 0,
    strength: parseFloat(cs.getPropertyValue("--film-strength")) || 0.5,
  };
}

/**
 * The fixed background: a fluid sim the pointer stirs, drawn as an iridescent film.
 * Sleeps 3.7 s after the last input, pauses on hidden tabs, and draws one still frame for reduced motion.
 */
export function FluidBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let fluid: Fluid;
    try {
      fluid = new Fluid(canvas);
    } catch {
      canvas.dataset.fallback = "";
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ghosts = new Ghosts();
    let theme = readTheme();
    let raf = 0;
    let last = performance.now();
    let lastInput = -Infinity;
    let lastDraw = 0;
    let time = 0;
    let pointerMoved = performance.now();
    let mask: { h: number; docH: number } | null = null;

    // Pointer: normalised 0–1 with y up, eased towards its target at rate 30/s.
    const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, present: false, snap: true, px: 0, py: 0, had: false };
    let scrollPrev = window.scrollY;
    let pageVel = 0;

    const size = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.max(1, Math.round(w * RENDER_SCALE));
      canvas.height = Math.max(1, Math.round(h * RENDER_SCALE));
      const long = w < 700 ? TUNE.resolution / 2 : TUNE.resolution;
      fluid.resize(w, h, Math.min(long, (Math.max(w, h) * Math.min(2, devicePixelRatio)) / 8));
    };

    const remask = () => {
      const m = buildMask();
      fluid.setMask(m.data, m.w, m.h);
      mask = { h: m.h, docH: m.docH };
      wake();
    };
    let maskTimer = 0;
    const queueMask = () => {
      clearTimeout(maskTimer);
      maskTimer = window.setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(remask, { timeout: 500 }) : remask()), 250);
    };

    const frame = (now: number) => {
      raf = 0;
      const rawDt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const dt = Math.min(Math.max(rawDt, 1 / 240), 1 / 30);
      const H = window.innerHeight;
      const aspect = window.innerWidth / Math.max(1, H);
      const still = reduced.matches;

      // Scroll speed in screen heights per second, smoothed for the film tint.
      const sy = window.scrollY;
      const scrollVel = rawDt > 0 ? (sy - scrollPrev) / H / rawDt : 0;
      const scrolled = Math.abs(sy - scrollPrev) > 0.5;
      scrollPrev = sy;
      pageVel += (clamp(scrollVel, 6) - pageVel) * (1 - Math.exp(-4 * rawDt));

      if (ptr.snap) {
        ptr.x = ptr.tx;
        ptr.y = ptr.ty;
        ptr.snap = false;
      }
      const k = 1 - Math.exp(-30 * rawDt);
      ptr.x += (ptr.tx - ptr.x) * k;
      ptr.y += (ptr.ty - ptr.y) * k;
      const px = ptr.x * aspect;
      const py = ptr.y;
      const from: [number, number] = ptr.present && ptr.had ? [ptr.px, ptr.py] : [px, py];
      ptr.px = px;
      ptr.py = py;
      ptr.had = ptr.present;
      const dx = px - from[0];
      const dy = py - from[1];
      const moved = Math.hypot(dx, dy);
      const pushing = !still && ptr.present && moved > 1e-4;

      const ghostOn = !still && ghosts.update(dt, aspect, (now - pointerMoved) / 1000);
      if (pushing || ghostOn || scrolled) lastInput = now;
      const stepping = !still && now - lastInput < TUNE.sleepAfter * TUNE.fade * 1000;

      if (stepping) {
        time += dt;
        const speed = Math.min(moved / dt, 12);
        fluid.step({
          dt,
          time,
          from,
          to: [px, py],
          force: pushing ? [(dx / dt) * TUNE.push, (dy / dt) * TUNE.push] : [0, 0],
          dye: pushing ? Math.min(0.5, speed * 0.15) : 0,
          ghosts: ghosts.out,
          page: clamp(scrollVel, 40),
          stir: clamp(scrollVel * 0.15, 0.6),
          pushY: clamp(scrollVel * 0.5, 1.2),
        });
      }

      // The film drifts slowly even when the sim sleeps; redraw at 30 fps then, every frame otherwise.
      if (!still) time += stepping ? 0 : dt;
      const due = stepping || scrolled || now - lastDraw > 33;
      if (due) {
        lastDraw = now;
        const docH = mask?.docH ?? H;
        fluid.draw({
          time,
          scroll: (sy / H) * PARALLAX,
          pageVel,
          hue: theme.hue,
          strength: theme.strength,
          paper: theme.paper,
          mask: { on: !!mask, top: sy / docH, span: H / docH },
          fluid: !still,
        });
      }
      if (!still && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!raf && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const onMove = (e: PointerEvent) => {
      ptr.tx = e.clientX / window.innerWidth;
      ptr.ty = 1 - e.clientY / window.innerHeight;
      if (!ptr.present) ptr.snap = true;
      ptr.present = true;
      pointerMoved = performance.now();
      wake();
    };
    const onLeave = () => (ptr.present = false);
    const onResize = () => {
      size();
      queueMask();
      wake();
    };
    const onVisible = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else wake();
    };
    const onMotion = () => {
      theme = readTheme();
      wake();
    };

    size();
    remask();
    document.fonts?.ready.then(queueMask);
    const ro = new ResizeObserver(queueMask);
    ro.observe(document.body);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", wake, { passive: true });
    document.addEventListener("visibilitychange", onVisible);
    reduced.addEventListener("change", onMotion);
    raf = requestAnimationFrame(frame);
    // Fade in once the first frame is on screen.
    requestAnimationFrame(() => requestAnimationFrame(() => (canvas.dataset.ready = "")));

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(maskTimer);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", onVisible);
      reduced.removeEventListener("change", onMotion);
      delete canvas.dataset.ready;
      fluid.destroy();
    };
  }, []);

  return <canvas ref={ref} className={styles.canvas} aria-hidden="true" />;
}
