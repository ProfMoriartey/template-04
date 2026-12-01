import { site } from "@/content/site";
import { AsciiTable } from "@/components/ui/AsciiTable";
import { CopyPill, PillLink } from "@/components/ui/CopyPill";
import styles from "./Start.module.css";

/** How to begin: two pills and a table of stages drawn in box characters. */
export function Start() {
  const s = site.start;
  const p = site.hero.pills;
  return (
    <section id={s.id} className={styles.section} data-build="" aria-labelledby="start-title">
      <div className={`wrap ${styles.grid}`}>
        <div className={styles.col}>
          <h2 id="start-title" className={`type-serif ${styles.title}`}>
            {s.title}
          </h2>
          <p className={styles.intro}>{s.intro}</p>
          <div className={styles.pills}>
            <PillLink label={p.book.label} href={p.book.href} />
            <CopyPill label={p.copy.label} value={p.copy.value} done={p.copy.done} />
          </div>
          <AsciiTable head={s.table.head} rows={s.table.rows} caption={s.table.caption} max={48} />
        </div>
      </div>
    </section>
  );
}
