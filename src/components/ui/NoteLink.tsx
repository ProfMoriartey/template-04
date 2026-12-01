import { site } from "@/content/site";
import styles from "./ui.module.css";

/** A journal link that shows a preview card of the article on hover or focus. */
export function NoteLink({ label, href, note }: { label: string; href: string; note: number }) {
  const item = site.journal.items[note];
  return (
    <span className={styles.note}>
      <a className="link" href={href}>
        {label}
      </a>
      {item && (
        <span className={styles.card} role="tooltip" data-build-skip="">
          <span className="type-mono">
            {item.date} · {item.kind}
          </span>
          <span className={styles.cardTitle}>{item.title}</span>
          <span className={styles.cardBody}>{item.summary}</span>
        </span>
      )}
    </span>
  );
}
