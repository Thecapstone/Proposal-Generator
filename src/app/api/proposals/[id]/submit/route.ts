import { NextResponse } from "next/server";
import { BUCKET } from "@/lib/proposal";
import { getSupabase } from "@/lib/supabase";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Step 2 of submission: confirm every file reached storage, then mark the proposal SUBMITTED. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("Invalid proposal id.", 400);

  try {
    const supabase = getSupabase();

    const expected = await supabase.from("proposal_documents").select("id,storage_path,original_filename").eq("proposal_id", id);
    if (expected.error) throw expected.error;

    if (expected.data.length) {
      const stored = await supabase.storage.from(BUCKET).list(`${id}/originals`, { limit: 100 });
      if (stored.error) throw stored.error;
      const names = new Set(stored.data.map((file) => `${id}/originals/${file.name}`));
      const missing = expected.data.filter((d) => !names.has(d.storage_path));
      if (missing.length) return fail(`Upload did not finish for: ${missing.map((d) => d.original_filename).join(", ")}`, 409);

      const marked = await supabase.from("proposal_documents").update({ upload_status: "UPLOADED" }).eq("proposal_id", id);
      if (marked.error) throw marked.error;
    }

    const submitted = await supabase.from("proposals")
      .update({ status: "SUBMITTED", submitted_at: new Date().toISOString() })
      .eq("id", id).eq("status", "DRAFT")
      .select("proposal_number").maybeSingle();
    if (submitted.error) throw submitted.error;
    if (!submitted.data) return fail("This proposal was not found or is already submitted.", 409);

    return NextResponse.json({ proposalNumber: submitted.data.proposal_number });
  } catch (error) {
    console.error("Submitting proposal failed", error);
    return fail("Could not submit the proposal. Check the server log for details.", 500);
  }
}
