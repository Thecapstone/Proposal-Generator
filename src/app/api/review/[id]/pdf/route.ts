import { NextResponse } from "next/server";
import { BUCKET } from "@/lib/proposal";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Redirects to a one-minute download link for the approved PDF. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return new NextResponse("Not found", { status: 404 });
  const db = getSupabase();
  const { data } = await db.from("proposals").select("status,proposal_number,final_pdf_path").eq("id", id).maybeSingle();
  if (!data?.final_pdf_path || !["APPROVED", "SENT"].includes(data.status)) {
    return new NextResponse("Approve the proposal first.", { status: 404 });
  }
  const signed = await db.storage.from(BUCKET).createSignedUrl(data.final_pdf_path, 60, { download: `${data.proposal_number}.pdf` });
  if (signed.error) return new NextResponse("Could not create the download link.", { status: 500 });
  return NextResponse.redirect(signed.data.signedUrl);
}
