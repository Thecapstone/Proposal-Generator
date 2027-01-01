import { NextResponse } from "next/server";
import { BUCKET } from "@/lib/proposal";
import { getSupabase } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Permanently deletes a proposal and its files. Sections, jobs and logs go with the row (cascade). */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return fail("Invalid request.", 400);

  try {
    const db = getSupabase();

    const sending = await db.from("jobs").select("id").eq("proposal_id", id).eq("type", "SEND").in("status", ["QUEUED", "RUNNING"]);
    if (sending.error) throw sending.error;
    if (sending.data.length) return fail("This proposal is being sent. Wait for that to finish.", 409);

    // Files first: if anything fails, the proposal is still listed and can be deleted again.
    for (const folder of [`${id}/originals`, `${id}/final`]) {
      for (;;) {
        const listed = await db.storage.from(BUCKET).list(folder, { limit: 100 });
        if (listed.error) throw listed.error;
        if (!listed.data.length) break;
        const removed = await db.storage.from(BUCKET).remove(listed.data.map((file) => `${folder}/${file.name}`));
        if (removed.error) throw removed.error;
        if (!removed.data.length) throw new Error(`Could not remove the files in ${folder}`);
      }
    }

    const deleted = await db.from("proposals").delete().eq("id", id).select("id").maybeSingle();
    if (deleted.error) throw deleted.error;
    if (!deleted.data) return fail("Proposal not found.", 404);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Deleting proposal failed", error);
    return fail("Could not delete the proposal. Check the server log for details.", 500);
  }
}
