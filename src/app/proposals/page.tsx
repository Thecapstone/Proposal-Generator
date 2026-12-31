import Link from "next/link";
import { listProposals } from "@/lib/understood";

export const dynamic = "force-dynamic";

export default async function ProposalsPage() {
  const proposals = await listProposals();
  return (
    <main className="shell">
      <p><Link href="/new" className="nav-button">← New proposal</Link></p>
      <h1 className="mt-0 text-3xl font-bold text-[#3a2415]">What we understood</h1>
      <p className="text-sm text-slate-500">Choose a proposal to see what was read from it.</p>
      {proposals.length === 0 && <p className="card">No submitted proposals yet.</p>}
      {proposals.map((p) => (
        <Link key={String(p.id)} href={`/proposals/${p.id}`} className="card block text-inherit no-underline hover:border-slate-400">
          <strong>{String(p.project_title)}</strong>
          <span className="hint mt-1 block">{String(p.proposal_number)} · {String(p.company_name)} · {String(p.status).replaceAll("_", " ").toLowerCase()}</span>
        </Link>
      ))}
    </main>
  );
}
