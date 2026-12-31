"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Job } from "@/lib/review";

export type Email = { heading: string[]; to: string; subject: string; body: string; textBody: string };

/** Preview, choose PDF or text, and ask n8n to send. */
export default function SendEmail({ id, email, job, sent, copy }: {
  id: string; email: Email; job?: Job; sent: boolean; copy: (text: string, what: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<"PDF" | "TEXT">("PDF");
  const [drafts, setDrafts] = useState({ PDF: email.body, TEXT: email.textBody });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = job?.status === "QUEUED" || job?.status === "RUNNING";

  async function send(confirmResend = false) {
    if (!confirmResend && !window.confirm(`Send this ${format === "PDF" ? "email with the PDF" : "text email"} to ${email.to}?`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/review/${id}/send`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, body: drafts[format], confirmResend }),
      });
      const json = await response.json().catch(() => ({}));
      if (json.needsConfirm && window.confirm(`${json.error}\n\nSend again anyway?`)) return await send(true);
      if (!response.ok) throw new Error(json.error ?? "Request failed.");
      setOpen(false);
      router.refresh();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (sent) return <p className="card text-sm">Sent to {email.to}.</p>;
  if (pending || job?.status === "DONE") {
    return (
      <p className="card text-sm" role="status">
        {pending ? `Waiting for n8n to send to ${email.to}. This updates by itself.` : "The send finished but was not recorded. Check your sent folder."}
      </p>
    );
  }

  return (
    <section className="card">
      <h2>Email to the client</h2>
      {job?.status === "FAILED" && <p className="error">The last send failed: {job.error_message ?? job.error_code}</p>}
      {!open ? (
        <button type="button" className="button button-primary" onClick={() => setOpen(true)}>Send…</button>
      ) : (
        <>
          <fieldset className="m-0 mb-3 flex flex-wrap gap-4 border-0 p-0 text-sm">
            <legend className="label mb-1">Send as</legend>
            {([["PDF", "Email with the PDF attached"], ["TEXT", "Proposal as text"]] as const).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2"><input type="radio" name="format" checked={format === value} onChange={() => setFormat(value)} />{label}</label>
            ))}
          </fieldset>
          <p className="hint">
            {format === "PDF"
              ? "The letter below is built from your form answers. The attached PDF holds the approved sections."
              : "The text below is your approved proposal, without headings."}
          </p>
          <p className="text-sm"><strong>To:</strong> {email.to}<br /><strong>Subject:</strong> {email.subject}
            {format === "PDF" && <><br /><strong>Attachment:</strong> <a className="link" href={`/api/review/${id}/pdf`}>the approved PDF</a></>}
          </p>
          <p className="text-center text-sm font-bold whitespace-pre-line">{email.heading.join("\n")}</p>
          <textarea className="control min-h-96" aria-label="Email body" value={drafts[format]} onChange={(e) => setDrafts({ ...drafts, [format]: e.target.value })} />
          {error && <p className="error" role="alert">{error}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="button button-primary" disabled={busy || !drafts[format].trim()} onClick={() => send()}>{busy ? "Sending…" : "Send now"}</button>
            <button type="button" className="button" onClick={() => copy(`${email.heading.join("\n")}\n\n${drafts[format]}`, "Email")}>Copy email</button>
            <button type="button" className="button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </>
      )}
    </section>
  );
}
