"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { Media } from "@/content/site";
import { drawScene } from "@/lib/scenes";
import styles from "./Photo.module.css";

/**
 * An image slot. A real photo ({ type: "image" }) is shown as is; a scene ({ type: "scene" })
 * is drawn in code as a lit placeholder, once it comes near the screen, and redrawn on resize.
 */
export function Photo({ media, ratio = "4 / 3", sizes = "50vw", className = "" }: { media: Media; ratio?: string; sizes?: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || media.type !== "scene") return;
    let lastW = 0;
    let lastH = 0;
    let visible = false;
    let timer = 0;
    const draw = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(el.clientWidth * dpr);
      const h = Math.round(el.clientHeight * dpr);
      if (!w || !h || (Math.abs(w - lastW) < 8 && Math.abs(h - lastH) < 8)) return;
      lastW = w;
      lastH = h;
      drawScene(el, media.scene, w, h);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) draw();
      },
      { rootMargin: "50% 0px" },
    );
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => visible && draw(), 150);
    });
    io.observe(el);
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
      clearTimeout(timer);
    };
  }, [media]);

  return (
    <div className={`${styles.photo} ${className}`} style={{ aspectRatio: ratio }} data-wipe="" data-mask="">
      {media.type === "image" ? (
        <Image src={media.src} alt={media.alt} fill sizes={sizes} className={styles.img} />
      ) : (
        <canvas ref={canvas} className={styles.img} role="img" aria-label={media.alt} />
      )}
    </div>
  );
}
