/**
 * Builds each section in front of the visitor: cursors fly in, type the text letter by letter,
 * wipe in pictures and blocks, and draw the highlighter marks. Written by Chrollo.
 *
 * Markup contract:
 *   [data-build]        a section root ("hero" for the hero, which builds on load)
 *   [data-wipe]         a block revealed with a clip-path from a random corner ("x" for a left-to-right wipe)
 *   [data-build-skip]   left alone
 *   .mark / [data-marker]  highlighter phrase and its note number
 * Every other heading, paragraph, list item or [data-type] element is typed.
 *
 * Afterwards every split is undone, so the DOM ends exactly as React rendered it.
 */
import { gsap } from "@/lib/gsap";
import { BUILD, flyIn, jitter, leave, makeCursor, rel, type Point } from "./cursor";

const LEAF = "h1,h2,h3,h4,p,li,dt,dd,figcaption,th,td,[data-type]";

type Leaf = {
  kind: "leaf";
  el: HTMLElement;
  runs: HTMLElement[][];
  charDur: number;
  marks: HTMLElement[];
  restore: [Text, HTMLElement[]][];
};
type Block = { kind: "block"; el: HTMLElement; sideways: boolean };
type Item = Leaf | Block;
type Section = {
  root: HTMLElement;
  hero: boolean;
  back: HTMLElement;
  front: HTMLElement;
  items: Item[];
  prepared: boolean;
};

const corners = ["tl", "tr", "bl", "br"] as const;
const opposite = { tl: "br", tr: "bl", bl: "tr", br: "tl" } as const;

function charsOf(el: HTMLElement) {
  return Array.from(el.querySelectorAll<HTMLElement>("[data-ch]"));
}

function split(el: HTMLElement): Leaf | null {
  const restore: Leaf["restore"] = [];
  const chars: HTMLElement[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement?.closest("[data-marker],[data-build-skip],.sr-only") || !n.textContent?.trim()
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  if (!nodes.length) return null;
  for (const node of nodes) {
    const spans = Array.from(node.data).map((c) => {
      const s = document.createElement("span");
      s.dataset.ch = "";
      s.style.opacity = "0";
      s.textContent = c;
      return s;
    });
    node.replaceWith(...spans);
    restore.push([node, spans]);
    chars.push(...spans);
  }

  const size = parseFloat(getComputedStyle(el).fontSize) || 16;
  let runs: HTMLElement[][] = [];
  if (size >= BUILD.wordCursorPx) {
    let cur: HTMLElement[] = [];
    for (const c of chars) {
      cur.push(c);
      if (c.textContent === " ") {
        runs.push(cur);
        cur = [];
      }
    }
    if (cur.length) runs.push(cur);
  } else {
    let cur: HTMLElement[] = [];
    let target = Math.round(gsap.utils.random(32, 56));
    for (const c of chars) {
      cur.push(c);
      if (cur.length >= target && c.textContent === " ") {
        runs.push(cur);
        cur = [];
        target = Math.round(gsap.utils.random(32, 56));
      }
    }
    if (cur.length) runs.push(cur);
  }
  runs = runs.filter((r) => r.some((c) => c.textContent?.trim()));
  if (runs.length > BUILD.maxRunsPerLeaf) {
    const per = Math.ceil(runs.length / BUILD.maxRunsPerLeaf);
    const merged: HTMLElement[][] = [];
    for (let i = 0; i < runs.length; i += per) merged.push(runs.slice(i, i + per).flat());
    runs = merged;
  }

  const marks = Array.from(el.querySelectorAll<HTMLElement>(".mark"));
  for (const m of marks) {
    m.dataset.pending = "";
    m.querySelectorAll<HTMLElement>("[data-marker]").forEach((s) => (s.style.opacity = "0"));
  }
  return { kind: "leaf", el, runs, charDur: BUILD.char * gsap.utils.clamp(0.3, 1, size / 80), marks, restore };
}

function restoreItem(item: Item) {
  if (item.kind === "block") {
    gsap.killTweensOf(item.el);
    gsap.set(item.el, { clearProps: "clipPath" });
    return;
  }
  for (const [node, spans] of item.restore) {
    if (!spans[0]?.isConnected) continue;
    spans[0].replaceWith(node);
    for (let i = 1; i < spans.length; i++) spans[i].remove();
  }
  item.restore = [];
  for (const m of item.marks) {
    delete m.dataset.pending;
    m.querySelectorAll<HTMLElement>("[data-marker]").forEach((s) => gsap.set(s, { clearProps: "opacity,scale" }));
  }
}

function collect(root: HTMLElement): Item[] {
  const skip = (e: Element) => !!e.closest("[data-build-skip],.sr-only");
  const blocks: Item[] = Array.from(root.querySelectorAll<HTMLElement>("[data-wipe]"))
    .filter((e) => !skip(e) && !e.parentElement?.closest("[data-wipe]"))
    .map((el) => ({ kind: "block", el, sideways: el.dataset.wipe === "x" }));
  const cands = Array.from(root.querySelectorAll<HTMLElement>(LEAF)).filter((e) => !skip(e) && !e.closest("[data-wipe]"));
  const leaves = cands.filter((e) => !cands.some((o) => o !== e && e.contains(o)));
  const items: Item[] = [...blocks];
  for (const el of leaves) {
    const leaf = split(el);
    if (leaf) items.push(leaf);
  }
  return items.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
}

export class Director {
  private sections: Section[] = [];
  private timelines = new Set<gsap.core.Timeline>();
  private pending = new Map<Element, { section: Section; item: Item }>();
  private sectionIO: IntersectionObserver | null = null;
  private itemIO: IntersectionObserver | null = null;
  private cleanups: (() => void)[] = [];
  private dead = false;
  private raf = 0;

  start() {
    const roots = Array.from(document.querySelectorAll<HTMLElement>("[data-build]")).filter((r) => !r.parentElement?.closest("[data-build]"));
    document.documentElement.dataset.buildStarted = "";
    // A remount (React dev double mount, hot reload) starts from a clean slate.
    roots.forEach((r) => delete r.dataset.built);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.documentElement.dataset.buildOff = "";
      roots.forEach((r) => (r.dataset.built = ""));
      return;
    }
    this.sections = roots.map((root) => {
      if (getComputedStyle(root).position === "static") root.style.position = "relative";
      root.style.isolation = "isolate";
      const layer = (z: number) => {
        const l = document.createElement("div");
        l.setAttribute("aria-hidden", "true");
        l.className = "build-layer";
        l.style.zIndex = String(z);
        return l;
      };
      return { root, hero: root.dataset.build === "hero", back: layer(-1), front: layer(20), items: [], prepared: false };
    });

    this.sectionIO = new IntersectionObserver(this.onSection, { rootMargin: "60% 0px" });
    this.itemIO = new IntersectionObserver(this.onItems, { rootMargin: "0px 0px -10% 0px" });
    window.addEventListener("scroll", this.onScroll, { passive: true });

    for (const s of this.sections) {
      if (s.hero) {
        if (window.scrollY > window.innerHeight) this.finishSection(s, true);
        else document.fonts.ready.then(() => {
          if (!this.dead) this.buildHero(s);
        });
      } else this.sectionIO.observe(s.root);
    }
  }

  private tl() {
    const tl = gsap.timeline({ onComplete: () => this.timelines.delete(tl) }).timeScale(BUILD.timeScale);
    this.timelines.add(tl);
    return tl;
  }

  private prepare(s: Section) {
    if (s.prepared || this.dead) return false;
    s.prepared = true;
    s.items = collect(s.root);
    for (const it of s.items) {
      if (it.kind === "block") {
        gsap.set(it.el, { clipPath: "inset(0% 100% 100% 0%)" });
      }
    }
    s.root.append(s.back, s.front);
    s.root.dataset.buildRunning = "";
    return true;
  }

  private onSection = (entries: IntersectionObserverEntry[]) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      this.sectionIO?.unobserve(e.target);
      const s = this.sections.find((x) => x.root === e.target);
      if (!s || !this.prepare(s)) continue;
      for (const it of s.items) {
        if (it.el.getBoundingClientRect().bottom < 0) {
          this.done(s, it);
          continue;
        }
        this.pending.set(it.el, { section: s, item: it });
        this.itemIO?.observe(it.el);
      }
      this.checkSection(s);
    }
  };

  private onItems = (entries: IntersectionObserverEntry[]) => {
    const ready = entries
      .filter((e) => e.isIntersecting)
      .map((e) => this.pending.get(e.target))
      .filter((x): x is { section: Section; item: Item } => !!x)
      .sort((a, b) => {
        const ra = a.item.el.getBoundingClientRect();
        const rb = b.item.el.getBoundingClientRect();
        return ra.top - rb.top || ra.left - rb.left;
      });
    if (!ready.length) return;
    const tl = this.tl();
    let t = 0;
    for (const { section, item } of ready) {
      this.itemIO?.unobserve(item.el);
      this.pending.delete(item.el);
      const root = section.root.getBoundingClientRect();
      const at = t + gsap.utils.random(-0.03, 0.2);
      const end = item.kind === "leaf" ? this.typeLeaf(tl, section, item, root, at).end : this.wipe(tl, section, item, root, at);
      tl.call(() => this.done(section, item), [], end + 0.35);
      t += item.kind === "leaf" ? BUILD.stagger * Math.min(item.runs.length, 4) : BUILD.stagger * 2;
    }
  };

  /** Sections scrolled past before they built are shown at once, so nothing waits off screen. */
  private onScroll = () => {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      for (const s of this.sections) {
        if (!s.prepared && !("built" in s.root.dataset) && s.root.getBoundingClientRect().bottom < 0) {
          this.sectionIO?.unobserve(s.root);
          this.finishSection(s, true);
        }
      }
      for (const [el, { section, item }] of this.pending) {
        if (el.getBoundingClientRect().bottom < 0) {
          this.itemIO?.unobserve(el);
          this.pending.delete(el);
          this.done(section, item);
        }
      }
    });
  };

  private async buildHero(s: Section) {
    if (!this.prepare(s)) return;
    await new Promise(requestAnimationFrame);
    if (this.dead) return;
    const root = s.root.getBoundingClientRect();
    const tl = this.tl();
    const title = s.items.filter((i): i is Leaf => i.kind === "leaf" && i.el.matches("h1, h1 *"));
    const wipes = s.items.filter((i): i is Block => i.kind === "block");
    const rest = s.items.filter((i) => !title.includes(i as Leaf) && !wipes.includes(i as Block));

    let out = 0;
    let firstDraw = Infinity;
    for (const it of title) {
      const r = this.typeLeaf(tl, s, it, root, out, true);
      out = r.out;
      firstDraw = Math.min(firstDraw, r.firstDraw);
      tl.call(() => this.done(s, it), [], r.end + 0.35);
    }
    let t = Math.max(out, Number.isFinite(firstDraw) ? firstDraw : 0) + BUILD.gap;
    for (const it of wipes) {
      const end = this.wipe(tl, s, it, root, t + gsap.utils.random(-0.05, 0.3));
      tl.call(() => this.done(s, it), [], end + 0.35);
      t += BUILD.stagger;
    }
    t += BUILD.gap;
    for (const it of rest) {
      const at = t + gsap.utils.random(-0.05, 0.3);
      const end = it.kind === "leaf" ? this.typeLeaf(tl, s, it, root, at).end : this.wipe(tl, s, it, root, at);
      tl.call(() => this.done(s, it), [], end + 0.35);
      t += BUILD.stagger;
    }
    document.dispatchEvent(new Event("build:start"));
  }

  /** Types a text block, one cursor per run, then draws its highlighter marks. */
  private typeLeaf(tl: gsap.core.Timeline, s: Section, leaf: Leaf, root: DOMRect, start: number, hero = false) {
    const shown = new Map<HTMLElement, number>();
    let end = start;
    const pos = (c: HTMLElement): Point => rel(c.getBoundingClientRect(), root, "mid");
    const right = (c: HTMLElement): Point => {
      const r = c.getBoundingClientRect();
      return { x: r.right - root.left, y: r.top + r.height * 0.6 - root.top };
    };
    leaf.runs.forEach((run, i) => {
      const at = start + i * BUILD.stagger + (hero ? gsap.utils.random(-0.05, 0.15) : gsap.utils.random(0, 0.25));
      const cursor = makeCursor(s.front);
      let t = flyIn(tl, cursor, pos(run[0]), at, jitter(hero ? BUILD.fly * 0.5 : BUILD.fly), hero ? 0.4 : 1);
      for (const c of run) {
        const d = jitter(leaf.charDur, 0.4);
        shown.set(c, t);
        tl.set(c, { opacity: 1 }, t);
        tl.to(cursor, { ...right(c), duration: d, ease: "none" }, t);
        t += d;
      }
      leave(tl, cursor, t);
      end = Math.max(end, t);
    });

    let firstDraw = Infinity;
    for (const mark of leaf.marks) {
      const mine = charsOf(mark);
      const from = Math.max(start, ...mine.map((c) => shown.get(c) ?? 0)) + gsap.utils.random(0.05, 0.25);
      let doneAt = from;
      const colour = getComputedStyle(mark).backgroundColor;
      const boxes = Array.from(mark.getClientRects()).filter((r) => r.width > 2);
      const made: HTMLElement[] = [];
      boxes.forEach((r, k) => {
        const fly = jitter(BUILD.fly);
        const res = this.scaleBox(tl, s, r, root, colour, from + k * jitter(0.08, 0.6) - fly, fly);
        made.push(res.box);
        firstDraw = Math.min(firstDraw, res.start);
        doneAt = Math.max(doneAt, res.end);
      });
      const markers = Array.from(mark.querySelectorAll<HTMLElement>("[data-marker]"));
      tl.call(() => {
        delete mark.dataset.pending;
        made.forEach((b) => b.remove());
      }, [], doneAt);
      markers.forEach((m) =>
        tl.fromTo(m, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(3)", immediateRender: false }, doneAt + gsap.utils.random(0, 0.12)),
      );
      end = Math.max(end, doneAt + 0.4);
    }
    return { out: start + leaf.runs.length * BUILD.stagger, firstDraw, end };
  }

  /** A highlighter box scales out from a random corner while a cursor drags it to the opposite one. */
  private scaleBox(tl: gsap.core.Timeline, s: Section, r: DOMRect, root: DOMRect, colour: string, at: number, fly: number) {
    const from = corners[Math.floor(Math.random() * 4)];
    const box = document.createElement("div");
    box.className = "build-box";
    Object.assign(box.style, {
      left: `${r.left - root.left}px`,
      top: `${r.top - root.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      background: colour,
      transformOrigin: `${from[1] === "l" ? "left" : "right"} ${from[0] === "t" ? "top" : "bottom"}`,
      transform: "scale(0)",
    });
    s.back.append(box);
    const cursor = makeCursor(s.front);
    const t0 = flyIn(tl, cursor, rel(r, root, from), at, fly);
    const d = jitter(Math.min(0.9, 0.3 + Math.hypot(r.width, r.height) / 2500), 0.3);
    tl.to(box, { scale: 1, duration: d, ease: "power2.inOut" }, t0);
    tl.to(cursor, { ...rel(r, root, opposite[from]), duration: d, ease: "power2.inOut" }, t0);
    leave(tl, cursor, t0 + d);
    return { box, start: t0, end: t0 + d };
  }

  /** Reveals a block with a clip-path while a cursor drags the corner. */
  private wipe(tl: gsap.core.Timeline, s: Section, b: Block, root: DOMRect, at: number) {
    const r = b.el.getBoundingClientRect();
    const cursor = makeCursor(s.front);
    if (b.sideways) {
      const t0 = flyIn(tl, cursor, { x: r.left - root.left, y: r.top - root.top + r.height / 2 }, at);
      const d = jitter(0.35);
      tl.fromTo(b.el, { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: d, ease: "power2.inOut" }, t0);
      tl.to(cursor, { x: r.right - root.left, duration: d, ease: "power2.inOut" }, t0);
      leave(tl, cursor, t0 + d);
      return t0 + d;
    }
    const left = Math.random() < 0.5;
    const top = Math.random() < 0.5;
    const start = (top ? "t" : "b") + (left ? "l" : "r");
    const t0 = flyIn(tl, cursor, rel(r, root, start as (typeof corners)[number]), at);
    const d = jitter(Math.min(0.9, 0.3 + Math.hypot(r.width, r.height) / 2500), 0.3);
    const inset = `inset(${top ? 0 : 100}% ${left ? 100 : 0}% ${top ? 100 : 0}% ${left ? 0 : 100}%)`;
    tl.fromTo(b.el, { clipPath: inset }, { clipPath: "inset(0% 0% 0% 0%)", duration: d, ease: "power2.inOut" }, t0);
    tl.to(cursor, { ...rel(r, root, opposite[start as (typeof corners)[number]]), duration: d, ease: "power2.inOut" }, t0);
    leave(tl, cursor, t0 + d);
    return t0 + d;
  }

  private done(s: Section, item: Item) {
    restoreItem(item);
    s.items = s.items.filter((i) => i !== item);
    this.checkSection(s);
  }

  private checkSection(s: Section) {
    if (s.items.length || !s.prepared || "built" in s.root.dataset) return;
    this.finishSection(s, false);
  }

  private finishSection(s: Section, instant: boolean) {
    for (const it of s.items) restoreItem(it);
    s.items = [];
    s.prepared = true;
    s.back.remove();
    if (instant) s.front.remove();
    delete s.root.dataset.buildRunning;
    s.root.dataset.built = "";
    s.root.dispatchEvent(new CustomEvent("build:done", { detail: { instant, layer: s.front } }));
  }

  destroy() {
    this.dead = true;
    window.removeEventListener("scroll", this.onScroll);
    cancelAnimationFrame(this.raf);
    this.sectionIO?.disconnect();
    this.itemIO?.disconnect();
    for (const tl of this.timelines) tl.kill();
    this.timelines.clear();
    this.pending.clear();
    for (const c of this.cleanups) c();
    for (const s of this.sections) {
      for (const it of s.items) restoreItem(it);
      s.items = [];
      s.back.remove();
      s.front.remove();
      s.front.querySelectorAll(".build-cursor").forEach((c) => c.remove());
      delete s.root.dataset.buildRunning;
      if (s.prepared) s.root.dataset.built = "";
    }
  }
}
