import type { ReactNode } from "react";

const normalise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const sentences = (s: string) => s.split(/(?<=[.!?])\s+|\n+/).filter((part) => part.trim());

/** The salesperson's answer beside the processed one, with new or reworded sentences highlighted. */
export function Comparison({ label, before, after }: { label: string; before: string; after: string }) {
  if (!before && !after) return null;
  const changed = normalise(before) !== normalise(after);
  const original = ` ${normalise(before)} `;
  return (
    <div className="row">
      <h3 className="m-0 mb-2 text-sm font-bold">{label} <span className="hint font-normal">{changed ? "Changed" : "Unchanged"}</span></h3>
      {!changed ? <p className="prose-text">{before}</p> : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="label">You entered</span>
            <p className="prose-text">{before || <span className="hint">Nothing</span>}</p>
          </div>
          <div>
            <span className="label">What we understood</span>
            <p className="prose-text">
              {after ? sentences(after).map((part, i) => (
                <span key={i}>{original.includes(` ${normalise(part)} `) ? part : <mark>{part}</mark>}{" "}</span>
              )) : <span className="hint">Nothing</span>}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

const bold = (line: string): ReactNode =>
  // Drop single-asterisk italics, then turn **pairs** into bold.
  line.replace(/(?<!\*)\*(?!\*)([^*]+)(?<!\*)\*(?!\*)/g, "$1").split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

/** Just enough Markdown for the outline: headings, bullets and bold. Everything else is plain text. */
export function Outline({ markdown }: { markdown: string }) {
  return (
    <div className="text-sm leading-relaxed">
      {markdown.split("\n").map((line, i) => {
        const heading = line.match(/^#{1,6}\s+(.*)/);
        if (heading) return <p key={i} className="mt-4 mb-1 font-bold">{bold(heading[1])}</p>;
        const bullet = line.match(/^\s*[-*]\s+(.*)/);
        if (bullet) return <p key={i} className="my-1 pl-4 -indent-3">• {bold(bullet[1])}</p>;
        return line.trim() ? <p key={i} className="my-1">{bold(line)}</p> : null;
      })}
    </div>
  );
}
