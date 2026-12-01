"use client";

import { useEffect, useRef, useState } from "react";
import { asciiTable, fitWidths } from "@/lib/ascii";
import styles from "./ui.module.css";

const BASE_PX = 12;
const MIN_PX = 9;
/** Monospace glyph width as a share of the font size (IBM Plex Mono) */
const CH = 0.6;

/**
 * A table drawn in box characters that re-wraps its columns to fit the space it has,
 * then shrinks its type (down to 9 px) if it still does not fit. A real table sits beside it for screen readers.
 */
export function AsciiTable({ head, rows, caption, max = 84 }: { head: string[]; rows: string[][]; caption: string; max?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ chars: max, px: BASE_PX });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const chars = Math.min(max, Math.floor(w / (MIN_PX * CH)));
      setFit((f) => (f.chars === chars ? f : { chars, px: f.px }));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [max]);

  const widths = fitWidths(head, rows, fit.chars);
  const text = asciiTable(head, rows, widths);
  const lineLen = text.indexOf("\n");

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const px = Math.max(MIN_PX, Math.min(BASE_PX, Math.floor((el.clientWidth / (lineLen * CH)) * 100) / 100));
    setFit((f) => (f.px === px ? f : { ...f, px }));
  }, [lineLen, fit.chars]);

  return (
    <div ref={box} className={styles.asciiBox}>
      <pre className={styles.ascii} style={{ fontSize: fit.px }} aria-hidden="true" data-wipe="">
        {text}
      </pre>
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (i === 0 ? <th key={i} scope="row">{c}</th> : <td key={i}>{c}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
