import type { Rich as RichText } from "@/content/site";

/** Renders rich text from the content file: plain strings and highlighter marks with note numbers. */
export function Rich({ text }: { text: RichText }) {
  return (
    <>
      {text.map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <mark key={i} className="mark" data-colour={part.colour}>
            {part.mark}
            {part.note !== undefined && (
              <sup data-marker="" aria-label={`note ${part.note}`}>
                ({part.note})
              </sup>
            )}
          </mark>
        ),
      )}
    </>
  );
}

/** Plain text of a rich string, for labels and alt text. */
export const plain = (text: RichText) => text.map((p) => (typeof p === "string" ? p : p.mark)).join("");
