import type { Problem } from "@/lib/problems";

/** What went wrong while the proposal was processed. Errors are red, warnings amber. */
export default function Problems({ items }: { items: Problem[] }) {
  if (!items.length) return null;
  const failed = items.some((p) => p.isError);
  return (
    <section className={`card text-sm ${failed ? "border-red-300 bg-red-50 text-red-800" : "border-amber-300 bg-amber-50 text-amber-900"}`} role="alert">
      <h2>{failed ? "Something went wrong" : "Please check"}</h2>
      <ul className="m-0 list-disc pl-5">
        {items.map((p) => (
          <li key={`${p.code}|${p.detail}`} className="mb-1">
            <strong>{p.title}.</strong> {p.detail} <span className="opacity-60">({p.code})</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
