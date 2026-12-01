import { site } from "@/content/site";
import styles from "./Footer.module.css";

/** Link columns, contact details and a giant italic wordmark that runs off the bottom of the page. */
export function Footer() {
  const f = site.footer;
  return (
    <footer className={styles.footer} data-build="">
      <div className={`wrap ${styles.cols}`}>
        {f.columns.map((col) => (
          <div key={col.title}>
            <h2 className="type-mono">{col.title}</h2>
            <ul>
              {col.links.map((l) => (
                <li key={l.label}>
                  <a className="link" href={l.href}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div id="contact">
          <h2 className="type-mono">{f.contactTitle}</h2>
          <ul>
            <li>
              <a className="link" href={`mailto:${site.email}`}>
                {site.email}
              </a>
            </li>
            <li>
              <a className="link" href={`tel:${site.phone.replace(/\s/g, "")}`}>
                {site.phone}
              </a>
            </li>
            {site.address.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
      <p className={`wrap ${styles.legal}`}>{f.legal}</p>
      <p className={styles.wordmark} data-wordmark="" aria-hidden="true">
        {f.wordmark}
      </p>
    </footer>
  );
}
