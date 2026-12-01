"use client";

import { useEffect } from "react";

const COLOURS = ["--mark-coral", "--mark-blue", "--mark-butter"];
const SELECTOR = ".link";

/**
 * Hovering or focusing a .link gives it a highlighter colour, picked at random
 * but never the same one it had last time.
 */
export function LinkMarks() {
  useEffect(() => {
    const pick = (e: Event) => {
      const a = e.target instanceof Element ? (e.target.closest(SELECTOR) as HTMLElement | null) : null;
      if (!a) return;
      const from = (e as PointerEvent).relatedTarget;
      if (from instanceof Node && a.contains(from)) return;
      const choices = COLOURS.filter((c) => c !== a.dataset.hl);
      const c = choices[Math.floor(Math.random() * choices.length)];
      a.dataset.hl = c;
      a.style.setProperty("--link-hl", `var(${c})`);
    };
    document.addEventListener("pointerover", pick, { passive: true });
    document.addEventListener("focusin", pick);
    return () => {
      document.removeEventListener("pointerover", pick);
      document.removeEventListener("focusin", pick);
    };
  }, []);
  return null;
}
