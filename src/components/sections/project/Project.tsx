import { site } from "@/content/site";
import { Photo } from "@/components/media/Photo";
import styles from "./Project.module.css";

/** Draws the floor plan from the room list in site.ts: walls, labels, a north arrow and a scale bar. */
function Plan() {
  const p = site.project.plan;
  const pad = 1.2;
  const vbW = p.width + pad * 2;
  const vbH = p.depth + pad * 2;
  return (
    <svg className={styles.plan} viewBox={`${-pad} ${-pad} ${vbW} ${vbH}`} role="img" aria-label={`Floor plan: ${p.rooms.map((r) => r.name).join(", ")}`}>
      <rect x={0} y={0} width={p.width} height={p.depth} className={styles.outer} />
      {p.rooms.map((r) => (
        <g key={r.name}>
          <rect x={r.x} y={r.y} width={r.w} height={r.h} className={styles.room} />
          <text x={r.x + r.w / 2} y={r.y + r.h / 2} className={styles.label}>
            {r.name}
          </text>
          <text x={r.x + r.w / 2} y={r.y + r.h / 2 + 0.42} className={styles.area}>
            {(r.w * r.h).toFixed(1)} m²
          </text>
        </g>
      ))}
      {/* front door swing */}
      <path d={`M0.2 0 A0.9 0.9 0 0 0 1.1 0.9 L1.1 0`} className={styles.swing} />
      {/* scale bar: 2 m */}
      <g transform={`translate(0 ${p.depth + 0.6})`}>
        <rect x={0} y={0} width={1} height={0.12} className={styles.bar} />
        <rect x={1} y={0} width={1} height={0.12} className={styles.barHollow} />
        <text x={0} y={0.6} className={styles.tiny}>
          0
        </text>
        <text x={2} y={0.6} className={styles.tiny}>
          2 m
        </text>
      </g>
      <g transform={`translate(${p.width + 0.6} 0.2)`}>
        <path d="M0 0.9 L0.25 0 L0.5 0.9 L0.25 0.7 Z" className={styles.bar} />
        <text x={0.25} y={1.4} className={styles.tiny}>
          N
        </text>
      </g>
    </svg>
  );
}

/** A featured project: one large picture, two smaller ones, the floor plan and the key facts. */
export function Project() {
  const p = site.project;
  return (
    <section id={p.id} className={styles.section} data-build="" aria-labelledby="project-title">
      <div className="wrap">
        <div className={styles.head}>
          <p className="type-mono">{p.eyebrow}</p>
          <h2 id="project-title" className={`type-serif ${styles.title}`}>
            {p.name}
          </h2>
          <dl className={styles.facts}>
            {p.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={styles.sheet}>
          <Photo media={p.media} ratio="4 / 3" sizes="(max-width: 900px) 100vw, 60vw" className={styles.main} />
          <div className={styles.side}>
            {p.side.map((m, i) => (
              <Photo key={i} media={m} ratio="5 / 4" sizes="(max-width: 900px) 50vw, 20vw" />
            ))}
          </div>
          <figure className={styles.planWrap} data-wipe="">
            <Plan />
            <figcaption className="type-mono">{p.plan.scaleNote}</figcaption>
          </figure>
        </div>
        <p className={styles.caption}>{p.caption}</p>
      </div>
    </section>
  );
}
