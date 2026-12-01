/**
 * Draws a table in box-drawing characters, wrapping each cell to its column width.
 * Used by AsciiTable; the real HTML table sits beside it for screen readers.
 */

function wrap(text: string, width: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (!line) line = w;
    else if ((line + " " + w).length <= width) line += " " + w;
    else {
      lines.push(line);
      line = w;
    }
    while (line.length > width) {
      lines.push(line.slice(0, width));
      line = line.slice(width);
    }
  }
  if (line || !lines.length) lines.push(line);
  return lines;
}

export function asciiTable(head: string[], rows: string[][], widths: number[]): string {
  const rule = (l: string, m: string, r: string) => l + widths.map((w) => "─".repeat(w + 2)).join(m) + r;
  const row = (cells: string[], upper = false) => {
    const wrapped = cells.map((c, i) => wrap(upper ? c.toUpperCase() : c, widths[i]));
    const h = Math.max(...wrapped.map((w) => w.length));
    const out: string[] = [];
    for (let k = 0; k < h; k++) out.push("│" + wrapped.map((w, i) => " " + (w[k] ?? "").padEnd(widths[i]) + " ").join("│") + "│");
    return out;
  };
  return [
    rule("┌", "┬", "┐"),
    ...row(head, true),
    rule("├", "┼", "┤"),
    ...rows.flatMap((r, i) => (i ? [rule("├", "┼", "┤").replace(/─/g, "┄"), ...row(r)] : row(r))),
    rule("└", "┴", "┘"),
  ].join("\n");
}

/** Natural column widths (longest word / short cell), squeezed to fit `max` characters in total. */
export function fitWidths(head: string[], rows: string[][], max: number, cap = 34): number[] {
  const cols = head.length;
  const natural = head.map((h, i) => Math.min(cap, Math.max(h.length, ...rows.map((r) => r[i].length))));
  const floor = head.map((h, i) => Math.max(h.length, ...rows.flatMap((r) => r[i].split(/\s+/).map((w) => w.length))));
  const chrome = cols * 3 + 1;
  const widths = [...natural];
  let total = widths.reduce((a, b) => a + b, 0) + chrome;
  while (total > max) {
    let k = -1;
    let best = 0;
    widths.forEach((w, i) => {
      const room = w - Math.max(6, Math.min(floor[i], 14));
      if (room > best) {
        best = room;
        k = i;
      }
    });
    if (k < 0) break;
    widths[k]--;
    total--;
  }
  return widths;
}
