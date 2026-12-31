import "server-only";
import { problemTitle } from "@/lib/problems";
import { getSupabase } from "@/lib/supabase";
import { statusInfo } from "@/lib/status";

export type ProposalRow = {
  id: string; number: string; client: string; company: string; title: string; status: string; date: string;
};
export type Activity = { key: string; at: string; text: string; href: string; dot: string };

export async function loadDashboard() {
  const db = getSupabase();
  const [proposals, history, files, log] = await Promise.all([
    db.from("proposals").select("id,proposal_number,client_name,company_name,project_title,status,submitted_at,created_at")
      .order("created_at", { ascending: false }).limit(1000),
    db.from("proposal_status_history").select("id,proposal_id,to_status,changed_at").order("id", { ascending: false }).limit(5),
    db.from("proposal_documents").select("id,proposal_id,original_filename,created_at").eq("upload_status", "UPLOADED")
      .order("created_at", { ascending: false }).limit(5),
    db.from("processing_log").select("id,proposal_id,code,created_at").order("id", { ascending: false }).limit(5),
  ]);
  if (proposals.error) throw new Error(proposals.error.message);
  // Activity is extra: failing to read it must not hide the proposals.
  for (const result of [history, files, log]) if (result.error) console.error("Reading recent activity failed", result.error);

  const rows: ProposalRow[] = proposals.data.map((p) => ({
    id: p.id, number: p.proposal_number, client: p.client_name, company: p.company_name,
    title: p.project_title, status: p.status, date: p.submitted_at ?? p.created_at,
  }));
  const numbers = new Map(rows.map((r) => [r.id, r.number]));
  const item = (key: string, id: string, at: string, text: string, dot: string): Activity =>
    ({ key, at, text, dot, href: `/proposals/${id}` });

  const activity = [
    ...(history.data ?? []).map((h) => item(`s${h.id}`, h.proposal_id, h.changed_at,
      `Proposal ${numbers.get(h.proposal_id) ?? ""}: ${statusInfo(h.to_status).label.toLowerCase()}`, statusInfo(h.to_status).dot)),
    ...(files.data ?? []).map((f) => item(`f${f.id}`, f.proposal_id, f.created_at, `Document uploaded: ${f.original_filename}`, "bg-sky-500")),
    ...(log.data ?? []).map((l) => item(`l${l.id}`, l.proposal_id, l.created_at,
      `${numbers.get(l.proposal_id) ?? "A proposal"}: ${problemTitle(l.code)}`, "bg-red-500")),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 4);

  return { rows, activity };
}
