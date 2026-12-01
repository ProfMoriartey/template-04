import { site } from "@/content/site";
import { Rich } from "@/components/ui/Rich";
import { CopyPill, PillLink } from "@/components/ui/CopyPill";
import styles from "./Hero.module.css";

/**
 * The opening screen. Built by cursors on load: the title word by word, then the pills,
 * then the contents row. Afterwards one cursor revises a word in the title (see build/revision.ts).
 */
export function Hero() {
  const h = site.hero;
  return (
    <section className={styles.hero} data-build="hero" aria-labelledby="hero-title">
      <div className="wrap">
        <div className={styles.pills}>
          <PillLink label={h.pills.book.label} href={h.pills.book.href} />
          <CopyPill label={h.pills.copy.label} value={h.pills.copy.value} done={h.pills.copy.done} />
        </div>
        <nav className={styles.toc} aria-label="Contents">
          <span className={styles.tocLabel} data-type="">{h.tocLabel}</span>
          <ul>
            {h.toc.map((l) => (
              <li key={l.href}>
                <a className="link" href={l.href}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <h1 id="hero-title" className={`type-serif ${styles.title}`}>
          <Rich text={h.title} />
        </h1>
      </div>
    </section>
  );
}
