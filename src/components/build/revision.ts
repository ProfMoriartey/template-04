/**
 * After the hero builds, one named cursor revises a word in the title, like a drawing revision:
 * it sweeps a highlighter over the word, deletes it and types the new one.
 * Waits until the word is on screen and the page has been still for 2.5 s.
 */
import { gsap } from "@/lib/gsap";
import { BUILD, flyIn, jitter, leave, makeCursor } from "./cursor";

const QUIET = 2.5;

export type Revision = { from: string; to: string; cursor: string; note: string };

function findWord(root: HTMLElement, word: string) {
  const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const m = re.exec((n as Text).data);
    if (m) return { node: n as Text, index: m.index };
  }
  return null;
}

/** Starts watching; returns a function that cancels everything and leaves the text in its final state. */
export function reviseTitle(hero: HTMLElement, layer: HTMLElement, rev: Revision): () => void {
  const title = hero.querySelector<HTMLElement>("h1");
  if (!title) return () => {};
  let timer: gsap.core.Tween | null = null;
  let tl: gsap.core.Timeline | null = null;
  let finish: (() => void) | null = null;
  const stopWatching = () => {
    timer?.kill();
    window.removeEventListener("scroll", arm);
  };

  const check = () => {
    const hit = findWord(title, rev.from);
    if (!hit) return stopWatching();
    const range = document.createRange();
    range.setStart(hit.node, hit.index);
    range.setEnd(hit.node, hit.index + rev.from.length);
    const r = range.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) return;
    stopWatching();
    run(hit.node, hit.index, r);
  };
  function arm() {
    timer?.kill();
    timer = gsap.delayedCall(QUIET, check);
  }

  const run = (node: Text, index: number, r: DOMRect) => {
    if (!layer.isConnected) hero.append(layer);
    const root = hero.getBoundingClientRect();
    const original = node.data;
    const before = original.slice(0, index);
    const after = original.slice(index + rev.from.length);

    const bar = document.createElement("div");
    bar.className = "build-box";
    Object.assign(bar.style, {
      left: `${r.left - root.left}px`,
      top: `${r.top - root.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      background: "color-mix(in srgb, var(--mark-butter) 60%, transparent)",
      mixBlendMode: "multiply",
      transformOrigin: "left center",
      transform: "scaleX(0)",
    });
    layer.append(bar);

    const cursor = makeCursor(layer, rev.cursor);
    tl = gsap.timeline().timeScale(BUILD.timeScale);
    const y = r.top - root.top + r.height * 0.6;
    const t = flyIn(tl, cursor, { x: r.left - root.left, y }, 0, jitter(BUILD.fly), 0.6);
    const g = jitter(0.45, 0.2);
    tl.to(bar, { scaleX: 1, duration: g, ease: "power2.inOut" }, t);
    tl.to(cursor, { x: r.right - root.left, duration: g, ease: "power2.inOut" }, t);

    let spans: HTMLElement[] = [];
    let tail: Text | null = null;
    finish = () => {
      spans.forEach((s) => s.remove());
      tail?.remove();
      bar.remove();
      node.data = before + rev.to + after;
      spans = [];
      tail = null;
    };

    tl.call(() => {
      bar.remove();
      node.data = before;
      spans = Array.from(rev.to).map((c) => {
        const s = document.createElement("span");
        s.textContent = c;
        s.style.opacity = "0";
        return s;
      });
      tail = document.createTextNode(after);
      node.after(...spans, tail);
      const r0 = hero.getBoundingClientRect();
      const type = gsap.timeline().timeScale(BUILD.timeScale);
      tl = type;
      const first = spans[0].getBoundingClientRect();
      type.to(cursor, { x: first.left - r0.left, y: first.top - r0.top + first.height * 0.6, duration: 0.18, ease: "power2.out" }, 0);
      let at = 0.25;
      for (const s of spans) {
        const d = jitter(BUILD.char * 1.3, 0.3);
        const b = s.getBoundingClientRect();
        type.set(s, { opacity: 1 }, at);
        type.to(cursor, { x: b.right - r0.left, duration: d, ease: "none" }, at);
        at += d;
      }
      type.call(() => {
        const pill = cursor.lastElementChild;
        if (pill) pill.textContent = rev.note;
      }, [], at);
      leave(type, cursor, at + jitter(1.4, 0.2));
      type.call(() => {
        finish?.();
        finish = null;
      }, [], at + 0.15);
    }, [], t + g + jitter(0.3, 0.3));
  };

  window.addEventListener("scroll", arm, { passive: true });
  arm();

  return () => {
    stopWatching();
    tl?.kill();
    finish?.();
    layer.querySelectorAll(".build-cursor").forEach((c) => c.remove());
  };
}
