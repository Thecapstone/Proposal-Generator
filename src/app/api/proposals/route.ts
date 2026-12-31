import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { BUCKET, FILE_TYPES, extensionOf, parseDocuments, parseProposal } from "@/lib/proposal";
import { getSupabase } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (error: string, status: number, fields?: Record<string, string>) => NextResponse.json({ error, fields }, { status });

/**
 * Step 1 of submission: save the proposal as DRAFT and hand back one signed upload URL per file.
 * The browser generates the id, so retrying after a failed upload updates the same draft.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || !UUID.test(body.id)) return fail("Invalid request.", 400);
  const id: string = body.id.toLowerCase();

  const { data, errors } = parseProposal(body.proposal);
  if (Object.keys(errors).length) return fail("Some fields need attention.", 422, errors);
  const { documents, error: documentError } = parseDocuments(body.documents);
  if (documentError) return fail(documentError, 422, { documents: documentError });

  try {
    const supabase = getSupabase();

    const existing = await supabase.from("proposals").select("status").eq("id", id).maybeSingle();
    if (existing.error) throw existing.error;
    if (existing.data && existing.data.status !== "DRAFT") return fail("This proposal has already been submitted.", 409);

    const saved = existing.data
      ? await supabase.from("proposals").update(data).eq("id", id).select("proposal_number").single()
      : await supabase.from("proposals").insert({ id, ...data }).select("proposal_number").single();
    if (saved.error) throw saved.error;

    // Drop files left over from an earlier attempt.
    const old = await supabase.from("proposal_documents").delete().eq("proposal_id", id).select("storage_path");
    if (old.error) throw old.error;
    if (old.data.length) await supabase.storage.from(BUCKET).remove(old.data.map((d) => d.storage_path));

    const rows = documents.map((document) => {
      const documentId = randomUUID();
      const extension = extensionOf(document.original_filename);
      return {
        ...document,
        id: documentId,
        proposal_id: id,
        storage_bucket: BUCKET,
        storage_path: `${id}/originals/${documentId}.${extension}`,
        mime_type: FILE_TYPES[extension],
      };
    });
    if (rows.length) {
      const inserted = await supabase.from("proposal_documents").insert(rows);
      if (inserted.error) throw inserted.error;
    }

    // Same order as the request, so the browser can match files to URLs.
    const uploads = await Promise.all(rows.map(async (row) => {
      const signed = await supabase.storage.from(BUCKET).createSignedUploadUrl(row.storage_path);
      if (signed.error) throw signed.error;
      return { url: signed.data.signedUrl, mimeType: row.mime_type };
    }));

    return NextResponse.json({ id, proposalNumber: saved.data.proposal_number, uploads });
  } catch (error) {
    console.error("Saving proposal failed", error);
    if ((error as { code?: string }).code === "PGRST204") return fail("The database is missing a column. Run supabase/company.sql in Supabase.", 500);
    return fail("Could not save the proposal. Check the server log for details.", 500);
  }
}
