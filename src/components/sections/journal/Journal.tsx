import { site } from "@/content/site";
import { Photo } from "@/components/media/Photo";
import styles from "./Journal.module.css";

/** Three recent articles with a picture, date, title, summary and tags. */
export function Journal() {
  const j = site.journal;
  return (
    <section id={j.id} className={styles.section} data-build="" aria-labelledby="journal-title">
      <div className="wrap">
        <h2 id="journal-title" className={`type-mono ${styles.eyebrow}`}>
          {j.eyebrow}
        </h2>
        <div className={styles.grid}>
          {j.items.map((it) => (
            <article key={it.title} className={styles.card}>
              <Photo media={it.media} ratio="4 / 3" sizes="(max-width: 860px) 100vw, 33vw" />
              <p className={styles.meta}>
                {it.date} / {it.kind}
              </p>
              <h3 className={`type-serif ${styles.title}`}>
                <a href={it.href}>{it.title}</a>
              </h3>
              <p className={styles.summary}>{it.summary}</p>
              <ul className={styles.tags}>
                {it.tags.map((t) => (
                  <li key={t} data-wipe="x">
                    {t}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <p className={`type-serif ${styles.all}`}>
          <a className="link" href={j.all.href}>
            {j.all.label}
          </a>
        </p>
      </div>
    </section>
  );
}
