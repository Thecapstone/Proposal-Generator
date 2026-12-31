import Link from "next/link";
import { notFound } from "next/navigation";
import Problems from "@/components/problems";
import { Comparison, Outline } from "@/components/understood";
import { problems, problemTitle, type LogEntry } from "@/lib/problems";
import { DOCUMENT_ROLES } from "@/lib/proposal";
import { asText, getProposal, type ReadDocument } from "@/lib/understood";

export const dynamic = "force-dynamic";

const COMPARED = [
  ["client_requirements", "Client requirements"], ["current_solution", "Current solution"],
  ["project_summary", "Project summary"], ["project_scope", "Project scope"], ["client_goals", "Client goals"],
  ["desired_improvements", "Desired improvements"], ["known_constraints", "Known constraints"],
] as const;

const GUIDE_SOURCES: Record<string, string> = {
  TEMPLATE: "Based on your preferred template.",
  PREVIOUS: "Based on the previous proposal you liked.",
  DEFAULT: "No template or previous proposal was used, so this is the standard outline.",
};

function fileState({ status, code }: ReadDocument) {
  if (status === "FAILED") return ["Could not be read", "bg-red-100 text-red-800"];
  if (code) return ["Read with a warning", "bg-amber-100 text-amber-800"];
  if (status === "PROCESSED") return ["Read", "bg-green-100 text-green-800"];
  return ["Not read yet", "bg-slate-100 text-slate-700"];
}

export default async function UnderstoodPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const found = await getProposal(id);
  if (!found) notFound();
  const { proposal, cleaned, documents, log } = found;

  const conflicts = Array.isArray(cleaned?.conflicts) ? cleaned.conflicts.map(asText).filter(Boolean) : [];
  const error = proposal.processing_error as Record<string, unknown> | null;
  const guide = asText(proposal.proposal_guide);
  const usedNotes = documents.some((d) => d.role === "DISCOVERY_NOTES" && d.text);
  const extra = [["current_problem", "Current problem"], ["current_solution_limitations", "Limitations of the current solution"]]
    .map(([key, label]) => [label, asText(cleaned?.[key])])
    .filter(([, value]) => value);

  return (
    <main className="shell">
      <p><Link href="/proposals" className="nav-button">← All proposals</Link></p>
      <h1 className="mt-0 mb-1 text-3xl font-bold text-[#3a2415]">{asText(proposal.project_title)}</h1>
      <p className="hint mb-6">{asText(proposal.proposal_number)} · {asText(proposal.company_name)} · {asText(proposal.status).replaceAll("_", " ").toLowerCase()}</p>

      {error && (
        <p className="card border-red-300 bg-red-50 text-sm text-red-800" role="alert">
          <strong>Processing problem: {asText(error.code)}</strong><br />{asText(error.message)}
        </p>
      )}
      <Problems items={problems(log as LogEntry[], asText(proposal.status))} />
      {!cleaned && !error && <p className="card text-sm">This proposal has not been processed yet. Refresh the page in a moment.</p>}

      <section className="card">
        <h2>Your files</h2>
        {documents.length === 0 && <p className="hint">No files were attached.</p>}
        {documents.map((document) => {
          const [label, colour] = fileState(document);
          return (
            <div className="row" key={document.id}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 text-sm break-all">
                  {document.filename}
                  <span className="hint block">{DOCUMENT_ROLES.find(([r]) => r === document.role)?.[1] ?? document.role}</span>
                </span>
                <span className={`rounded-full px-2 py-1 text-xs font-bold ${colour}`}>{label}</span>
              </div>
              {document.code && <p className="error mb-0">{problemTitle(document.code)}. <span className="opacity-60">({document.code})</span></p>}
              {document.text && (
                <details className="mt-2">
                  <summary className="link cursor-pointer text-xs">Show the text we read</summary>
                  <p className="prose-text max-h-72 overflow-auto rounded border border-slate-200 bg-white p-3">{document.text}</p>
                </details>
              )}
            </div>
          );
        })}
      </section>

      {cleaned && (
        <>
          {conflicts.length > 0 && (
            <section className="card border-amber-300 bg-amber-50">
              <h2>Please check: your form and call notes disagree</h2>
              <ul className="list-disc pl-5 text-sm">{conflicts.map((c, i) => <li key={i}>{c}</li>)}</ul>
            </section>
          )}
          <section className="card">
            <h2>Your answers and what we understood</h2>
            <p className="hint -mt-2 mb-3">
              {usedNotes ? "Highlighted sentences are new or reworded, using your call notes where relevant." : "No call notes were read. Highlighted sentences are new or reworded."}
            </p>
            {COMPARED.map(([key, label]) => (
              <Comparison key={key} label={label} before={asText(proposal[key])} after={key in cleaned ? asText(cleaned[key]) : asText(proposal[key])} />
            ))}
            {extra.map(([label, value]) => <Comparison key={label} label={label} before="" after={value} />)}
          </section>
        </>
      )}

      <section className="card">
        <h2>Outline the proposal will follow</h2>
        <p className="hint -mt-2 mb-3">{GUIDE_SOURCES[asText(proposal.guide_source)] ?? "Not created yet."}</p>
        {guide && <Outline markdown={guide} />}
      </section>
    </main>
  );
}
