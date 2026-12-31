"use client";

import type { ReactNode } from "react";

export function Field({ name, label, required, hint, error, wide, children }: {
  name: string; label: string; required?: boolean; hint?: string; error?: string; wide?: boolean; children: ReactNode;
}) {
  return (
    <div className={`field ${wide ? "sm:col-span-2" : ""}`} data-field={name}>
      <label className="label" htmlFor={name}>
        {label} {required ? <span className="text-red-700" aria-hidden>*</span> : <span className="font-normal text-slate-400">(optional)</span>}
      </label>
      {children}
      {hint && <span className="hint">{hint}</span>}
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}

/** Section heading with a "?" that explains what the section is for. */
export function SectionTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      <details
        className="help"
        onBlur={(e) => e.currentTarget.removeAttribute("open")}
        onKeyDown={(e) => e.key === "Escape" && e.currentTarget.removeAttribute("open")}
      >
        <summary aria-label={`About ${title}`}>?</summary>
        <p>{children}</p>
      </details>
    </div>
  );
}

/** A growable list of single-line entries. */
export function ListInput({ name, values, onChange, addLabel }: {
  name: string; values: string[]; onChange: (values: string[]) => void; addLabel: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {values.map((value, index) => (
        <div className="flex gap-2" key={index}>
          <input
            className="control" id={index === 0 ? name : undefined} aria-label={`${addLabel} ${index + 1}`} value={value}
            onChange={(e) => onChange(values.map((v, i) => (i === index ? e.target.value : v)))}
          />
          {values.length > 1 && (
            <button type="button" className="button" aria-label="Remove" onClick={() => onChange(values.filter((_, i) => i !== index))}>×</button>
          )}
        </div>
      ))}
      <button type="button" className="button self-start" onClick={() => onChange([...values, ""])}>+ {addLabel}</button>
    </div>
  );
}
