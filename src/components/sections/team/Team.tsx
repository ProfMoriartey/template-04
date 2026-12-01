import { site } from "@/content/site";
import { AsciiFace } from "@/components/ui/AsciiFace";
import styles from "./Team.module.css";

/** The three people on every project, as ASCII characters whose eyes follow the pointer. */
export function Team() {
  const t = site.team;
  return (
    <section id={t.id} className={styles.section} data-build="" aria-label="The team">
      <div className={`wrap ${styles.grid}`}>
        {t.members.map((m) => (
          <article key={m.key} className={styles.member}>
            <span className={styles.key} data-type="">
              {m.key}.
            </span>
            <h2 className={`type-serif ${styles.title}`}>{m.title}</h2>
            <AsciiFace art={m.art} label={`${m.caption.toLowerCase()} drawn in characters`} />
            <hr className={styles.rule} data-wipe="x" />
            <p className={styles.caption}>{m.caption}</p>
            <p className={styles.sub}>{m.sub}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
