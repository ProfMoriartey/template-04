import { site } from "@/content/site";
import { AsciiTable } from "@/components/ui/AsciiTable";
import { PillLink } from "@/components/ui/CopyPill";
import styles from "./Fees.module.css";

/** Fees as a box-drawn table, with a real table beside it for screen readers. */
export function Fees() {
  const f = site.fees;
  return (
    <section id={f.id} className={styles.section} data-build="" aria-labelledby="fees-title">
      <div className="wrap">
        <h2 id="fees-title" className={`type-serif ${styles.title}`}>
          {f.title}
        </h2>
        <p className={`type-mono ${styles.eyebrow}`}>{f.eyebrow}</p>
        <AsciiTable head={f.table.head} rows={f.table.rows} caption={f.table.caption} max={96} />
        <div className={styles.foot}>
          <PillLink label={f.cta.label} href={f.cta.href} />
          <p className={styles.note}>{f.note}</p>
        </div>
      </div>
    </section>
  );
}
