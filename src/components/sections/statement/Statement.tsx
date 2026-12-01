import { site } from "@/content/site";
import { Rich } from "@/components/ui/Rich";
import { NoteLink } from "@/components/ui/NoteLink";
import styles from "./Statement.module.css";

/** One big sentence with numbered highlights, and four short notes that explain them. */
export function Statement() {
  const s = site.statement;
  return (
    <section className={styles.section} data-build="" aria-label="How we work">
      <div className="wrap">
        <p className={`type-serif ${styles.big}`}>
          <Rich text={s.text} />
        </p>
        <ol className={styles.notes}>
          {s.notes.map((n) => (
            <li key={n.n} className={styles.note}>
              <span className={styles.num} data-type="">({n.n})</span>
              <p className={styles.body}>
                <strong>{n.lead}</strong> — {n.body}
              </p>
              <p className={styles.read}>
                <NoteLink {...n.read} />
              </p>
              <p className={styles.see}>
                <a className="link" href={n.see.href}>
                  {n.see.label} →
                </a>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
