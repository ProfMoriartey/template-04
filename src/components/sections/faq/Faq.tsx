"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { Flip, gsap, prefersReducedMotion } from "@/lib/gsap";
import { BUILD, flyIn, jitter, leave, makeCursor } from "@/components/build/cursor";
import styles from "./Faq.module.css";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/**
 * Questions in an accordion. After the list builds, a cursor frames one question and moves it
 * up the list (GSAP Flip), like a client reshuffling what matters most.
 */
export function Faq() {
  const f = site.faq;
  const [order, setOrder] = useState(() => f.items.map((_, i) => i));
  const [open, setOpen] = useState<number | null>(null);
  const section = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const flip = useRef<{ state: Flip.FlipState; done: () => void } | null>(null);
  const uid = useId();

  useLayoutEffect(() => {
    const f = flip.current;
    if (!f) return;
    flip.current = null;
    Flip.from(f.state, { duration: jitter(0.9, 0.2), ease: "power3.inOut", onComplete: f.done });
  }, [order]);

  useEffect(() => {
    const root = section.current;
    if (!root || prefersReducedMotion()) return;
    const calls: gsap.core.Tween[] = [];
    const tls: gsap.core.Timeline[] = [];
    let layer: HTMLElement | null = null;
    let dead = false;

    const attempt = (n: number) => {
      calls.push(
        gsap.delayedCall(n ? 1 : gsap.utils.random(0.7, 1.3), () => {
          if (dead || !list.current || !layer) return;
          const lis = Array.from(list.current.children) as HTMLElement[];
          const inView = (el: HTMLElement) => {
            const r = el.getBoundingClientRect();
            return r.top >= 60 && r.bottom <= window.innerHeight - 40;
          };
          const ok = lis.filter((li) => !li.querySelector("[aria-expanded='true']") && inView(li));
          if (ok.length < 2) {
            if (n < 20) attempt(n + 1);
            return;
          }
          const moved = ok[Math.floor(gsap.utils.random(1, ok.length - 0.001))];
          const earlier = ok.slice(0, ok.indexOf(moved));
          const target = earlier[Math.floor(Math.random() * earlier.length)];
          frame(lis, moved, target, layer);
        }),
      );
    };

    const frame = (lis: HTMLElement[], moved: HTMLElement, target: HTMLElement, layer: HTMLElement) => {
      if (!layer.isConnected) root.append(layer);
      const rr = root.getBoundingClientRect();
      const q = moved.querySelector<HTMLElement>("[data-q]") ?? moved;
      const range = document.createRange();
      range.selectNodeContents(q);
      const r = range.getBoundingClientRect();
      const box = { x: r.left - rr.left - 10, y: r.top - rr.top - 5, w: r.width + 20, h: r.height + 10 };
      const el = document.createElement("div");
      el.className = "build-box";
      Object.assign(el.style, {
        left: `${box.x}px`,
        top: `${box.y}px`,
        width: `${box.w}px`,
        height: `${box.h}px`,
        border: "1px solid var(--ink)",
        background: "color-mix(in srgb, var(--mark-butter) 45%, transparent)",
        mixBlendMode: "multiply",
        transformOrigin: "left top",
        transform: "scale(0)",
      });
      layer.append(el);
      const cursor = makeCursor(layer);
      const tl = gsap.timeline().timeScale(BUILD.timeScale);
      tls.push(tl);
      const t = flyIn(tl, cursor, { x: box.x, y: box.y }, 0);
      const g = jitter(0.45, 0.2);
      tl.to(el, { scale: 1, duration: g, ease: "power2.inOut" }, t);
      tl.to(cursor, { x: box.x + box.w, y: box.y + box.h, duration: g, ease: "power2.inOut" }, t);
      tl.to(cursor.firstElementChild, { scale: 0.8, duration: 0.1, ease: "power2.out" }, t + g + 0.12);
      tl.call(() => {
        const before = moved.offsetTop;
        const from = Number(moved.dataset.index);
        const to = Number(target.dataset.index);
        flip.current = {
          state: Flip.getState(lis),
          done: () => {},
        };
        setOrder((o) => {
          const next = o.filter((i) => i !== from);
          next.splice(next.indexOf(to), 0, from);
          return next;
        });
        requestAnimationFrame(() => {
          const dy = moved.offsetTop - before; // layout position, ignores Flip's transforms
          const d = jitter(0.9, 0.2);
          const after = gsap.timeline();
          tls.push(after);
          after.to([cursor, el], { y: `+=${dy}`, duration: d, ease: "power3.inOut" }, 0);
          after.to(cursor.firstElementChild, { scale: 1, duration: 0.15, ease: "back.out(3)" }, d);
          after.call(() => {
            const pill = cursor.lastElementChild;
            if (pill) pill.textContent = f.moved;
          }, [], d);
          after.to(el, { opacity: 0, duration: 0.3, ease: "power2.out" }, d + 0.15);
          leave(after, cursor, d + jitter(1.4, 0.2));
          after.call(() => el.remove(), [], d + 2);
        });
      }, [], t + g + 0.3);
    };

    const onBuilt = (e: Event) => {
      const d = (e as CustomEvent<{ instant: boolean; layer: HTMLElement }>).detail;
      if (d.instant) return;
      layer = d.layer;
      attempt(0);
    };
    root.addEventListener("build:done", onBuilt);
    return () => {
      dead = true;
      root.removeEventListener("build:done", onBuilt);
      calls.forEach((c) => c.kill());
      tls.forEach((t) => t.kill());
    };
  }, [f.moved]);

  return (
    <section id={f.id} ref={section} className={styles.section} data-build="" aria-labelledby="faq-title">
      <div className={`wrap ${styles.grid}`}>
        <div className={styles.aside}>
          <h2 id="faq-title" className={`type-serif ${styles.title}`}>
            {f.title}
          </h2>
          <p>{f.aside}</p>
          <p>{f.asideMore}</p>
        </div>
        <div>
          <ol ref={list} className={styles.list}>
            {order.map((i, pos) => {
              const item = f.items[i];
              const isOpen = open === i;
              const panel = `${uid}-a${i}`;
              return (
                <li key={i} data-index={i} className={styles.item}>
                  <button type="button" className={styles.q} aria-expanded={isOpen} aria-controls={panel} onClick={() => setOpen(isOpen ? null : i)}>
                    <span className={styles.letter} aria-hidden="true">
                      {LETTERS[pos]}.
                    </span>
                    <span data-q="" data-type="">
                      {item.q}
                    </span>
                  </button>
                  <div id={panel} className={styles.a} data-open={isOpen || undefined}>
                    <div>
                      <p>{item.a}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className={`type-serif ${styles.more}`}>
            <a className="link" href={f.moreHref}>
              {f.more}
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
