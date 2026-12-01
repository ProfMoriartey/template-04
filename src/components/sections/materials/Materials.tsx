import { site } from "@/content/site";
import { AsciiTable } from "@/components/ui/AsciiTable";
import styles from "./Materials.module.css";

/** A short materials library: dark chips and a schedule of where each one goes. */
export function Materials() {
  const m = site.materials;
  return (
    <section id="materials" className={styles.section} data-build="" aria-labelledby="materials-title">
      <div className={`wrap ${styles.grid}`}>
        <div className={styles.left}>
          <h2 id="materials-title" className={`type-serif ${styles.title}`}>
            {m.title}
          </h2>
          <ul className={styles.chips}>
            {m.chips.map((c) => (
              <li key={c} data-wipe="x">
                {c}
              </li>
            ))}
          </ul>
        </div>
        <AsciiTable head={m.table.head} rows={m.table.rows} caption={m.table.caption} max={56} />
      </div>
    </section>
  );
}
