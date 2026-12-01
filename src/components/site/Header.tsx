import { site } from "@/content/site";
import styles from "./Header.module.css";

/** Fixed header: the logo in a highlighter pill (colour picked per visit) and one call to action. */
export function Header() {
  return (
    <header className={styles.header}>
      <a href="#main" className={styles.logo} aria-label={`${site.name}, back to top`}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          {/* A plan of a room: walls with a door swing */}
          <path d="M1.5 1.5h15v15h-15z" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M1.5 10.5a6 6 0 0 1 6 6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M9 1.5v6h7.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
        <span className={styles.word}>{site.shortName}</span>
        <span className={styles.sub}>Interiors</span>
      </a>
      <a href={site.header.cta.href} className={styles.cta}>
        {site.header.cta.label}
      </a>
    </header>
  );
}
