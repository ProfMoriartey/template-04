/**
 * The little labelled cursors that build the page, and the moves they share.
 * Written by Chrollo.
 */
import { gsap } from "@/lib/gsap";
import { site } from "@/content/site";

/** Timing, matched to the reference. Seconds unless noted. */
export const BUILD = {
  /** Seconds per character at 80 px type; smaller type is faster, down to 0.3× */
  char: 0.045,
  /** Stagger between items that enter together */
  stagger: 0.045,
  /** Fly-in time to the first target, ±35% */
  fly: 0.55,
  /** Spawn distance from the target, as a share of the larger viewport side */
  spawnMin: 0.08,
  spawnMax: 0.4,
  /** Pause between hero groups */
  gap: 0.15,
  /** All build timelines run this much faster */
  timeScale: 1.25,
  /** Type at or above this size gets one cursor per word */
  wordCursorPx: 40,
  /** At most this many cursors per text block */
  maxRunsPerLeaf: 8,
  eases: ["power3.inOut", "power2.inOut", "expo.inOut", "back.inOut(1.4)", "circ.inOut"],
} as const;

const COLOURS = ["--mark-coral", "--mark-blue", "--mark-butter", "--foam", "--mint"];

let counter = 0;
const colourStart = Math.floor(Math.random() * COLOURS.length);

/** value × random(1 − spread, 1 + spread) */
export const jitter = (v: number, spread = 0.35) => v * gsap.utils.random(1 - spread, 1 + spread);

export type Point = { x: number; y: number };

/** Creates a cursor in a layer, hidden until a timeline shows it. */
export function makeCursor(layer: HTMLElement, label?: string): HTMLElement {
  const n = counter++;
  const colour = COLOURS[(n + colourStart) % COLOURS.length];
  const names = site.crewLabels;
  const text = label ?? `${names[n % names.length]} ${String(n + 1).padStart(2, "0")}`;
  const el = document.createElement("div");
  el.className = "build-cursor";
  el.style.setProperty("--c", `var(${colour})`);
  el.innerHTML =
    `<svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M1.5 1.2v13.6l3.6-3.2 2.5 5.4 2.3-1-2.5-5.3 4.9-.3z"/></svg>` +
    `<span></span>`;
  el.lastElementChild!.textContent = text;
  layer.append(el);
  return el;
}

/**
 * Pops the cursor in at a random point 8–40% of the screen away from `to`,
 * then flies it there with a randomly picked ease. Returns the arrival time.
 */
export function flyIn(tl: gsap.core.Timeline, cursor: HTMLElement, to: Point, at: number, duration = jitter(BUILD.fly), reach = 1) {
  at = Math.max(0, at);
  const a = Math.random() * Math.PI * 2;
  const d = reach * gsap.utils.random(BUILD.spawnMin, BUILD.spawnMax) * Math.max(window.innerWidth, window.innerHeight);
  tl.set(cursor, { x: to.x + Math.cos(a) * d, y: to.y + Math.sin(a) * d, scale: 0, opacity: 0 }, at);
  tl.to(cursor, { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2.5)" }, at);
  tl.to(cursor, { ...to, duration, ease: gsap.utils.random(BUILD.eases as unknown as string[]) }, at + 0.05);
  return at + 0.05 + duration;
}

/** Shrinks the label, then the arrow, then removes the cursor. */
export function leave(tl: gsap.core.Timeline, cursor: HTMLElement, at: number) {
  const [arrow, pill] = Array.from(cursor.children);
  const a = at + gsap.utils.random(0, 0.1);
  tl.to(pill, { scale: 0, duration: jitter(0.14, 0.2), ease: "power3.in" }, a);
  tl.to(arrow, { scale: 0, duration: jitter(0.14, 0.2), ease: "power3.in" }, a + gsap.utils.random(0.04, 0.08));
  tl.call(() => cursor.remove(), [], a + 0.35);
}

/** Position of an element's box relative to a root box. */
export function rel(r: DOMRect, root: DOMRect, corner: "tl" | "tr" | "bl" | "br" | "mid" = "tl"): Point {
  const x = corner === "tr" || corner === "br" ? r.right : r.left;
  const y = corner === "bl" || corner === "br" ? r.bottom : corner === "mid" ? r.top + r.height * 0.6 : r.top;
  return { x: x - root.left, y: y - root.top };
}
