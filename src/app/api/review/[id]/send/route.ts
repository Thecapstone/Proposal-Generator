import { NextResponse } from "next/server";
import { composeEmail, withHeading } from "@/lib/email";
import { inReadingOrder, sendText, type Section } from "@/lib/review";
import { getSupabase } from "@/lib/supabase";

const fail = (error: string, status: number, extra?: object) => NextResponse.json({ error, ...extra }, { status });
// The email may already have gone out when a job fails with one of these.
const MAYBE_SENT = ["SEND_UNCERTAIN", "SENT_NOT_RECORDED"];

/** Queues a SEND job for an approved proposal. n8n sends it. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const input = await request.json().catch(() => null);
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) || !input) return fail("Invalid request.", 400);
  const { format, body, confirmResend } = input;
  if (format !== "PDF" && format !== "TEXT") return fail("Choose PDF or text.", 422);
  const message = typeof body === "string" ? body.trim().slice(0, 50000) : "";
  if (!message) return fail("The email cannot be empty.", 422);

  try {
    const db = getSupabase();
    const [proposal, jobs, sections] = await Promise.all([
      db.from("proposals").select("*").eq("id", id).maybeSingle(),
      db.from("jobs").select("status,error_code").eq("proposal_id", id).eq("type", "SEND").order("created_at", { ascending: false }),
      db.from("proposal_sections").select("id,section_key,position,title,content,version").eq("proposal_id", id).order("position"),
    ]);
    const failed = proposal.error ?? jobs.error ?? sections.error;
    if (failed) throw failed;
    if (!proposal.data) return fail("Proposal not found.", 404);
    if (proposal.data.status !== "APPROVED" || proposal.data.sent_at) return fail("Only an approved proposal that has not been sent can be sent.", 409);
    if (format === "PDF" && !proposal.data.final_pdf_path) return fail("There is no PDF. Edit and approve the proposal again.", 409);
    const attempts = jobs.data ?? [];
    if (attempts.some((job) => job.status !== "FAILED")) return fail("A send has already been requested.", 409);
    if (MAYBE_SENT.includes(attempts[0]?.error_code) && !confirmResend) {
      return fail("The last attempt may have reached the client. Check your sent folder first.", 409, { needsConfirm: true });
    }

    // Subject comes from the server; n8n takes the recipient from the proposal itself.
    const { subject, heading } = composeEmail(proposal.data, sendText(inReadingOrder((sections.data ?? []) as Section[])));
    const { error } = await db.from("jobs")
      .insert({ proposal_id: id, type: "SEND", instruction: JSON.stringify({ format, subject, ...withHeading(heading, message) }) });
    if (error?.code === "23505") return fail("A send has already been requested.", 409);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Queueing the email failed", error);
    return fail("Could not queue the email. Check the server log for details.", 500);
  }
}
