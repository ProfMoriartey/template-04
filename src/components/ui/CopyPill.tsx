"use client";

import { useId, useRef, useState } from "react";
import styles from "./ui.module.css";

/** A dark pill that copies a value and says so in place. */
export function CopyPill({ label, value, done }: { label: string; value: string; done: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  const id = useId();
  const onClick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.getSelection()?.selectAllChildren(document.getElementById(id)!);
    }
  };
  return (
    <button type="button" className={styles.pill} onClick={onClick} data-wipe="x">
      <span className={styles.pillIcon} aria-hidden="true">{copied ? "✓" : "⧉"}</span>
      <span aria-live="polite">{copied ? done : label}</span>
      <span id={id} className={styles.pillValue}>{value}</span>
    </button>
  );
}

/** A dark pill link. */
export function PillLink({ label, href }: { label: string; href: string }) {
  return (
    <a className={styles.pill} href={href} data-wipe="x">
      <span className={styles.pillIcon} aria-hidden="true">→</span>
      <span>{label}</span>
    </a>
  );
}
