"use client";

import { useEffect } from "react";
import { site } from "@/content/site";
import { Director } from "./director";
import { reviseTitle } from "./revision";

/** Mounts the page builder once, after hydration. Renders nothing. */
export function BuildDirector() {
  useEffect(() => {
    const director = new Director();
    let cancelRevision: (() => void) | null = null;
    const hero = document.querySelector<HTMLElement>('[data-build="hero"]');
    const onHeroDone = (e: Event) => {
      const { instant, layer } = (e as CustomEvent<{ instant: boolean; layer: HTMLElement }>).detail;
      if (!instant && hero) cancelRevision = reviseTitle(hero, layer, site.hero.revision);
    };
    hero?.addEventListener("build:done", onHeroDone);
    director.start();
    return () => {
      hero?.removeEventListener("build:done", onHeroDone);
      cancelRevision?.();
      director.destroy();
    };
  }, []);
  return null;
}
