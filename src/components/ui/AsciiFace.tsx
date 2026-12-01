"use client";

import { useEffect, useRef } from "react";
import { gsap, isTouch, prefersReducedMotion } from "@/lib/gsap";
import styles from "./ui.module.css";

/** Eye offsets for the 8 directions (east, then clockwise in screen space), plus "straight ahead". */
const LOOK = ["0.2em 0", "0.15em 0.12em", "0 0.16em", "-0.15em 0.12em", "-0.2em 0", "-0.15em -0.12em", "0 -0.16em", "0.15em -0.12em", "0 0"];
const AHEAD = 8;
/** The pointer must be further than this many em from the face before the eyes turn */
const DEAD_ZONE = 2;
const BLINK = { min: 3, max: 7, time: 0.12, longChance: 0.12, long: 0.9 };
const TAP_LOOK = 1.4;
const OPEN = "●";

/**
 * An ASCII character whose eyes follow the pointer in 8 directions and blink now and then.
 * Each "●" in the art becomes an eye. On touch screens they look where you tap.
 */
export function AsciiFace({ art, label }: { art: string[]; label: string }) {
  const pre = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const el = pre.current;
    if (!el) return;
    const eyes = Array.from(el.querySelectorAll<HTMLElement>("[data-eye]"));
    if (eyes.length === 0 || prefersReducedMotion()) return;
    let look = AHEAD;
    let busy = false;
    let px = 0;
    let py = 0;
    let active = false;
    let raf = 0;
    const calls: gsap.core.Tween[] = [];

    const apply = () => {
      for (const e of eyes) e.style.translate = LOOK[look];
    };
    const update = () => {
      raf = 0;
      let next = AHEAD;
      if (active) {
        const a = eyes[0].getBoundingClientRect();
        const b = eyes[eyes.length - 1].getBoundingClientRect();
        const cx = (a.left + b.right) / 2;
        const cy = (a.top + a.bottom) / 2;
        const em = parseFloat(getComputedStyle(el).fontSize) || 12;
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy > (DEAD_ZONE * em) ** 2) next = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
      }
      if (next !== look) {
        look = next;
        apply();
      }
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      active = true;
      px = e.clientX;
      py = e.clientY;
      queue();
    };
    let tapTimer: gsap.core.Tween | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch" && !isTouch()) return;
      active = true;
      px = e.clientX;
      py = e.clientY;
      queue();
      tapTimer?.kill();
      tapTimer = gsap.delayedCall(TAP_LOOK, () => {
        active = false;
        queue();
      });
    };

    const open = () => {
      busy = false;
      for (const e of eyes) e.textContent = OPEN;
      schedule();
    };
    const blink = () => {
      busy = true;
      let t = BLINK.time;
      if (Math.random() < BLINK.longChance) {
        t = BLINK.long;
        if (Math.random() < 0.5) eyes[eyes.length - 1].textContent = "–";
        else for (const e of eyes) e.textContent = "^";
      } else for (const e of eyes) e.textContent = "–";
      calls.push(gsap.delayedCall(t, open));
    };
    function schedule() {
      calls.push(gsap.delayedCall(gsap.utils.random(BLINK.min, BLINK.max), () => !busy && blink()));
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("scroll", queue, { passive: true });
    schedule();
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", queue);
      cancelAnimationFrame(raf);
      tapTimer?.kill();
      calls.forEach((c) => c.kill());
      for (const e of eyes) {
        e.textContent = OPEN;
        e.style.translate = "";
      }
    };
  }, []);

  return (
    <pre ref={pre} className={styles.face} role="img" aria-label={label} data-wipe="">
      {art.map((line, i) => {
        const parts = line.split(OPEN);
        return (
          <span key={i}>
            {parts.map((p, k) => (
              <span key={k}>
                {p}
                {k < parts.length - 1 && (
                  <span className={styles.eye} data-eye="">
                    {OPEN}
                  </span>
                )}
              </span>
            ))}
            {"\n"}
          </span>
        );
      })}
    </pre>
  );
}
