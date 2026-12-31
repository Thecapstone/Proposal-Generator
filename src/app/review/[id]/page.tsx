import Link from "next/link";
import { notFound } from "next/navigation";
import Problems from "@/components/problems";
import Review from "@/components/review";
import SentAt from "@/components/sent-at";
import { composeEmail } from "@/lib/email";
import { problems } from "@/lib/problems";
import { inReadingOrder, isCover, sendText, type Job, type Section } from "@/lib/review";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const db = getSupabase();
  const [proposal, sections, jobs, log] = await Promise.all([
    db.from("proposals").select("*").eq("id", id).maybeSingle(),
    db.from("proposal_sections").select("id,section_key,position,title,content,version").eq("proposal_id", id).order("position"),
    db.from("jobs").select("id,section_id,type,status,error_code,error_message").eq("proposal_id", id).order("created_at", { ascending: false }),
    db.from("processing_log").select("code,severity,message").eq("proposal_id", id).order("id"),
  ]);
  // The log only explains problems, so failing to read it must not hide the proposal.
  if (log.error) console.error("Reading processing_log failed", log.error);
  const failed = proposal.error ?? sections.error ?? jobs.error;
  if (failed) throw new Error(failed.message);
  if (!proposal.data) notFound();
  const p = proposal.data;
  const ordered = inReadingOrder(sections.data as Section[]).filter((s) => !isCover(s.section_key));

  return (
    <main className="shell">
      <p className="flex gap-4"><Link href="/review" className="nav-button">← All proposals</Link><Link href={`/proposals/${id}`} className="nav-button">What we understood</Link></p>
      <h1 className="mt-0 mb-1 text-3xl font-bold text-[#3a2415]">{p.project_title}</h1>
      <p className="hint mb-6">{p.proposal_number} · {p.company_name} · {p.status === "SENT" && p.sent_at ? <SentAt value={p.sent_at} /> : p.status.replaceAll("_", " ").toLowerCase()}</p>
      <Problems items={problems(log.data ?? [], p.status)} />
      <Review id={id} status={p.status} viewed={Boolean(p.viewed_at)} sections={ordered} jobs={jobs.data as Job[]} email={composeEmail(p, sendText(ordered))} />
    </main>
  );
}
