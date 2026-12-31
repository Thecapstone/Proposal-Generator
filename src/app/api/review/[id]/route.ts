import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { proposalHeading } from "@/lib/email";
import { buildPdf, UnsupportedCharacters } from "@/lib/pdf";
import { BUCKET } from "@/lib/proposal";
import { canRevise, EDITABLE, inReadingOrder, type Section } from "@/lib/review";
import { getSupabase } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const done = () => NextResponse.json({ ok: true });
const CHANGED = "This section changed since you opened it. Refresh and try again.";

type Db = ReturnType<typeof getSupabase>;

async function loadSections(db: Db, id: string) {
  const { data, error } = await db.from("proposal_sections")
    .select("id,section_key,position,title,content,version").eq("proposal_id", id).order("position");
  if (error) throw error;
  return inReadingOrder(data as Section[]);
}

/** Any change to an approved proposal withdraws the approval and its PDF. */
async function reopen(db: Db, id: string) {
  const { error } = await db.from("proposals")
    .update({ status: "READY_FOR_REVIEW", approved_at: null, final_pdf_path: null }).eq("id", id).eq("status", "APPROVED");
  if (error) throw error;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!UUID.test(id) || !body) return fail("Invalid request.", 400);

  try {
    const db = getSupabase();

    if (body.action === "viewed") {
      const { error } = await db.from("proposals").update({ viewed_at: new Date().toISOString() })
        .eq("id", id).eq("status", "READY_FOR_REVIEW").is("viewed_at", null);
      if (error) throw error;
      return done();
    }

    const proposal = await db.from("proposals").select("*").eq("id", id).maybeSingle();
    if (proposal.error) throw proposal.error;
    if (!proposal.data) return fail("Proposal not found.", 404);
    const { status, proposal_number, project_title } = proposal.data;

    if (body.action === "retry") {
      if (!UUID.test(body.jobId)) return fail("Invalid request.", 400);
      const { error } = await db.from("jobs")
        .update({ status: "QUEUED", created_at: new Date().toISOString(), attempts: 0, error_code: null, error_message: null })
        .eq("id", body.jobId).eq("proposal_id", id).eq("status", "FAILED").neq("type", "SEND");
      if (error) throw error;
      return done();
    }

    if (!EDITABLE.includes(status)) return fail("This proposal cannot be changed right now.", 409);

    const active = await db.from("jobs").select("section_id,type").eq("proposal_id", id).in("status", ["QUEUED", "RUNNING"]);
    if (active.error) throw active.error;

    if (active.data.some((job) => job.type === "SEND")) return fail("This proposal is being sent and cannot be changed.", 409);

    if (body.action === "approve") {
      if (status !== "READY_FOR_REVIEW") return fail("Already approved.", 409);
      if (active.data.length) return fail("Wait for the running revision to finish.", 409);
      const sections = await loadSections(db, id);
      if (!sections.length) return fail("There are no sections to approve.", 409);

      const pdf = await buildPdf(project_title, proposal_number, proposal.data.salesperson_company ?? "", proposalHeading(proposal.data), sections);
      const path = `${id}/final/${randomUUID()}.pdf`;
      const uploaded = await db.storage.from(BUCKET).upload(path, pdf, { contentType: "application/pdf" });
      if (uploaded.error) throw uploaded.error;

      const approved = await db.from("proposals")
        .update({ status: "APPROVED", approved_at: new Date().toISOString(), final_pdf_path: path })
        .eq("id", id).eq("status", "READY_FOR_REVIEW").select("id").maybeSingle();
      if (approved.error) throw approved.error;
      if (!approved.data) return fail("The proposal changed while approving. Try again.", 409);

      // A section saved while the PDF was being built must not end up approved.
      const latest = await loadSections(db, id);
      if (latest.map((s) => `${s.id}:${s.version}`).join() !== sections.map((s) => `${s.id}:${s.version}`).join()) {
        await reopen(db, id);
        return fail("A section changed while approving. Check it and approve again.", 409);
      }
      return done();
    }

    if (!UUID.test(body.sectionId) || !Number.isInteger(body.version)) return fail("Invalid request.", 400);
    const section = (await loadSections(db, id)).find((s) => s.id === body.sectionId);
    if (!section) return fail("Section not found.", 404);
    if (section.version !== body.version) return fail(CHANGED, 409);
    if (active.data.some((job) => job.section_id === section.id)) return fail("This section is being revised. Wait for it to finish.", 409);

    if (body.action === "revise") {
      const instruction = typeof body.instruction === "string" ? body.instruction.trim().slice(0, 2000) : "";
      if (!instruction) return fail("Say what you want changed.", 422);
      if (!canRevise(section.section_key)) return fail("Edit this section yourself; AI does not rewrite figures or dates.", 422);
      await reopen(db, id);
      const { error } = await db.from("jobs")
        .insert({ proposal_id: id, section_id: section.id, type: "REVISE", instruction, base_version: section.version });
      if (error?.code === "23505") return fail("This section is already being revised.", 409);
      if (error) throw error;
      return done();
    }

    let content: string;
    if (body.action === "save") {
      content = typeof body.content === "string" ? body.content.trim().slice(0, 20000) : "";
      if (!content) return fail("A section cannot be empty.", 422);
    } else if (body.action === "restore") {
      const previous = await db.from("section_versions").select("content")
        .eq("section_id", section.id).order("version", { ascending: false }).limit(1).maybeSingle();
      if (previous.error) throw previous.error;
      if (!previous.data) return fail("There is no earlier text for this section.", 409);
      content = previous.data.content;
    } else {
      return fail("Unknown action.", 400);
    }

    const saved = await db.from("proposal_sections").update({ content })
      .eq("id", section.id).eq("version", section.version).select("id").maybeSingle();
    if (saved.error) throw saved.error;
    if (!saved.data) return fail(CHANGED, 409);
    await reopen(db, id);
    return done();
  } catch (error) {
    if (error instanceof UnsupportedCharacters) return fail(error.message, 422);
    console.error("Review action failed", error);
    return fail("Something went wrong. Check the server log for details.", 500);
  }
}
