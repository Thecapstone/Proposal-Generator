import Link from "next/link";
import { problems } from "@/lib/problems";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function ReviewListPage() {
  const db = getSupabase();
  const { data, error } = await db.from("proposals")
    .select("id,proposal_number,project_title,company_name,status,viewed_at")
    .in("status", ["VALIDATED", "GENERATING", "READY_FOR_REVIEW", "APPROVED", "SENT", "FAILED", "CHANGES_REQUESTED"])
    .order("submitted_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  const log = await db.from("processing_log").select("proposal_id,code,severity,message")
    .in("proposal_id", data.map((p) => p.id)).order("id", { ascending: false }).limit(500);
  if (log.error) console.error("Reading processing_log failed", log.error);

  return (
    <main className="shell">
      <p><Link href="/new" className="nav-button">← New proposal</Link></p>
      <h1 className="mt-0 text-3xl font-bold text-[#3a2415]">Review proposals</h1>
      {data.length === 0 && <p className="card">Nothing to review yet.</p>}
      {data.map((p) => {
        const [problem] = problems((log.data ?? []).filter((entry) => entry.proposal_id === p.id), p.status);
        return (
        <Link key={p.id} href={`/review/${p.id}`} className="card block text-inherit no-underline hover:border-slate-400">
          <strong>{p.project_title}</strong>
          {p.status === "READY_FOR_REVIEW" && !p.viewed_at && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">New</span>}
          <span className="hint mt-1 block">{p.proposal_number} · {p.company_name} · {p.status.replaceAll("_", " ").toLowerCase()}</span>
          {problem && <span className={`mt-1 block text-xs font-semibold ${problem.isError ? "text-red-700" : "text-amber-700"}`}>{problem.title}</span>}
        </Link>
        );
      })}
    </main>
  );
}
