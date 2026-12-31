import "server-only";
import { getSupabase } from "@/lib/supabase";

export type Row = Record<string, unknown>;

export type ReadDocument = {
  id: string;
  filename: string;
  role: string;
  status: string;
  code: string | null;
  text: string;
};

/** Loosely typed because n8n (and an AI step) write these values. */
export const asText = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join("\n");
  if (typeof value === "object") return Object.entries(value).map(([key, v]) => `${key}: ${asText(v)}`).join("; ");
  return String(value);
};

export async function listProposals() {
  const { data, error } = await getSupabase()
    .from("proposals")
    .select("id,proposal_number,project_title,company_name,status,submitted_at")
    .neq("status", "DRAFT")
    .order("submitted_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data as Row[];
}

export async function getProposal(id: string) {
  const supabase = getSupabase();
  const [proposal, files, log] = await Promise.all([
    supabase.from("proposals").select("*").eq("id", id).maybeSingle(),
    supabase.from("proposal_documents").select("id,original_filename,declared_role,processing_status").eq("proposal_id", id).order("created_at"),
    supabase.from("processing_log").select("code,severity,message").eq("proposal_id", id).order("id"),
  ]);
  const failed = proposal.error ?? files.error ?? log.error;
  if (failed) throw new Error(failed.message);
  if (!proposal.data) return null;

  const cleaned = (proposal.data.cleaned_data ?? null) as Row | null;
  const read = Array.isArray(cleaned?.documents) ? (cleaned.documents as Row[]) : [];
  const documents: ReadDocument[] = (files.data ?? []).map((file) => {
    const result = read.find((d) => d?.id === file.id);
    return {
      id: file.id,
      filename: file.original_filename,
      role: file.declared_role,
      status: file.processing_status,
      code: asText(result?.code) || null,
      text: asText(result?.text),
    };
  });
  return { proposal: proposal.data as Row, cleaned, documents, log: (log.data ?? []) as Row[] };
}
