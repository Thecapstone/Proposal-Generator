"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import SendEmail, { type Email } from "@/components/send-email";
import { asPlainText, canRevise, EDITABLE, type Job, type Section } from "@/lib/review";

type Send = (body: Record<string, unknown>) => Promise<boolean>;

function SectionCard({ section, job, locked, busy, send }: { section: Section; job?: Job; locked: boolean; busy: boolean; send: Send }) {
  const [mode, setMode] = useState<"view" | "edit" | "revise">("view");
  // The version the draft started from, so a save cannot overwrite a newer one.
  const [draft, setDraft] = useState({ text: "", version: 0 });
  const running = job?.status === "QUEUED" || job?.status === "RUNNING";
  const target = { sectionId: section.id, version: section.version };

  const open = (next: "edit" | "revise") => {
    setDraft({ text: next === "edit" ? section.content : "", version: section.version });
    setMode(next);
  };
  const submit = async () => {
    const body = mode === "edit" ? { action: "save", content: draft.text } : { action: "revise", instruction: draft.text };
    if (await send({ ...body, sectionId: section.id, version: draft.version })) setMode("view");
  };

  return (
    <section className="card">
      <h2>{section.title}</h2>
      {mode === "edit" ? (
        <textarea className="control min-h-48" aria-label={`Text of ${section.title}`} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
      ) : (
        <p className="prose-text">{section.content}</p>
      )}
      {mode === "revise" && (
        <textarea
          className="control mt-3" aria-label={`What to change in ${section.title}`} maxLength={2000}
          placeholder="What should change? Add any extra information here." value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })}
        />
      )}
      {running && <p className="mt-3 text-sm font-semibold text-amber-700" role="status">Being revised… this updates by itself.</p>}
      {job?.status === "FAILED" && (
        <p className="error mt-3">
          Revision failed: {job.error_message ?? job.error_code}{" "}
          <button type="button" className="link cursor-pointer" onClick={() => send({ action: "retry", jobId: job.id })}>Try again</button>
        </p>
      )}
      {!locked && !running && (
        <div className="mt-3 flex flex-wrap gap-2">
          {mode === "view" ? (
            <>
              <button type="button" className="button" onClick={() => open("edit")}>Edit</button>
              {canRevise(section.section_key) && <button type="button" className="button" onClick={() => open("revise")}>Ask for a revision</button>}
              {section.version > 1 && <button type="button" className="button" disabled={busy} onClick={() => send({ action: "restore", ...target })}>Restore previous text</button>}
            </>
          ) : (
            <>
              <button type="button" className="button button-primary" disabled={busy || !draft.text.trim()} onClick={submit}>{mode === "edit" ? "Save" : "Send revision"}</button>
              <button type="button" className="button" disabled={busy} onClick={() => setMode("view")}>Cancel</button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default function Review({ id, status, sections, jobs, viewed, email }: { id: string; status: string; sections: Section[]; jobs: Job[]; viewed: boolean; email: Email }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const waiting = status === "GENERATING" || status === "VALIDATED" || jobs.some((j) => j.status === "QUEUED" || j.status === "RUNNING");
  const sending = jobs.some((j) => j.type === "SEND" && (j.status === "QUEUED" || j.status === "RUNNING"));
  const locked = !EDITABLE.includes(status) || sending;
  const approved = status === "APPROVED" || status === "SENT";
  // Jobs arrive newest first.
  const latest = (sectionId: string | null, type: string) => jobs.find((j) => j.section_id === sectionId && j.type === type);
  const generation = latest(null, "GENERATE");

  useEffect(() => {
    if (!viewed && status === "READY_FOR_REVIEW") {
      fetch(`/api/review/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "viewed" }) }).catch(() => {});
    }
  }, [id, status, viewed]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(timer);
  }, [waiting, router]);

  const send: Send = async (body) => {
    if (status === "APPROVED" && ["save", "revise", "restore"].includes(String(body.action))
      && !window.confirm("This withdraws the approval. You will need to approve again. Continue?")) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/review/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Request failed.");
      if (body.action === "save" || body.action === "revise") {
        setNotice("Only this section changes. If it affects the timeline, pricing or deliverables, check those sections too.");
      }
      router.refresh();
      return true;
    } catch (failure) {
      setError((failure as Error).message);
      router.refresh();
      return false;
    } finally {
      setBusy(false);
    }
  };

  async function copy(value: string, what: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(`${what} copied.`);
    } catch {
      setError("Your browser blocked copying.");
    }
  }

  return (
    <>
      {sections.length === 0 && (
        <p className="card text-sm">
          {generation?.status === "FAILED" ? (
            <>Generation failed: {generation.error_message ?? generation.error_code}{" "}
              <button type="button" className="link cursor-pointer" onClick={() => send({ action: "retry", jobId: generation.id })}>Try again</button></>
          ) : waiting ? "The proposal is being written. This page updates by itself." : "No proposal has been generated yet."}
        </p>
      )}

      {sections.length > 0 && <p className="card text-center text-lg font-bold whitespace-pre-line text-[#142a43]">{email.heading.join("\n")}</p>}

      {sections.map((section) => (
        <SectionCard key={section.id} section={section} job={latest(section.id, "REVISE")} locked={locked} busy={busy} send={send} />
      ))}

      {approved && <SendEmail key={email.textBody} id={id} email={email} job={latest(null, "SEND")} sent={status === "SENT"} copy={copy} />}

      {sections.length > 0 && (
        <div className="sticky bottom-0 -mx-4 border-t border-slate-200 bg-[#f5f7fa] px-4 py-3">
          {error && <p className="error m-0 mb-2" role="alert">{error}</p>}
          {notice && <p className="hint m-0 mb-2" role="status">{notice}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {status === "READY_FOR_REVIEW" && (
              <button
                type="button" className="button button-primary" disabled={busy || waiting}
                onClick={() => window.confirm("Approve this proposal and create the PDF?") && send({ action: "approve" })}
              >
                {busy ? "Working…" : "Approve proposal"}
              </button>
            )}
            {approved && (
              <>
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">{status === "SENT" ? "Sent" : "Approved"}</span>
                <a className="button button-primary no-underline" href={`/api/review/${id}/pdf`}>Download PDF</a>
                <button type="button" className="button" onClick={() => copy(`${email.heading.join("\n")}\n\n${asPlainText(sections)}`, "Proposal text")}>Copy proposal text</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
