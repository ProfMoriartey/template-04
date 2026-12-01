import { site } from "@/content/site";
import { Rich } from "@/components/ui/Rich";
import styles from "./Services.module.css";

/** What each of the three does: a short list, then a stack of highlighted phrases. */
export function Services() {
  const s = site.services;
  return (
    <section className={styles.section} data-build="" aria-label="Services">
      <div className={`wrap ${styles.grid}`}>
        {s.columns.map((col, i) => (
          <div key={i} className={styles.col}>
            <ul className={styles.items}>
              {col.items.map((it) => (
                <li key={it.lead}>
                  <strong>{it.lead}</strong> — {it.body}
                </li>
              ))}
            </ul>
            <div className={styles.phrases}>
              {col.phrases.map((p, k) => (
                <p key={k}>
                  <Rich text={p} />
                </p>
              ))}
            </div>
            <div className={styles.small}>
              {col.small.map((p, k) => (
                <p key={k}>
                  <Rich text={p} />
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className={`wrap type-serif ${styles.together}`}>
        <a href={s.togetherHref}>
          <Rich text={s.together} />
        </a>
      </p>
    </section>
  );
}
