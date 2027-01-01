"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/icon";
import type { ProposalRow } from "@/lib/dashboard";
import { FILTERS, statusInfo, type Group } from "@/lib/status";

const PAGE_SIZE = 6;
const DAY = 86_400_000;
const RANGES = [["0", "All time"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]];

const CARDS = [
  { label: "Total Proposals", icon: "file", circle: "bg-[#f1e6dc] text-[#8a5a33]", includes: () => true, upIsGood: true },
  { label: "Submitted", icon: "check", circle: "bg-green-100 text-green-700", includes: (g: Group) => g !== "draft", upIsGood: true },
  { label: "In Review", icon: "clock", circle: "bg-amber-100 text-amber-600", includes: (g: Group) => g === "review", upIsGood: true },
  { label: "Issues", icon: "alert", circle: "bg-red-100 text-red-600", includes: (g: Group) => g === "issues", upIsGood: false },
] as const;

const when = (iso: string) => {
  const date = new Date(iso);
  return `${date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} • ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
};

/** Proposals created in the last 30 days compared with the 30 days before. */
function Trend({ rows, upIsGood, now }: { rows: ProposalRow[]; upIsGood: boolean; now: number }) {
  const age = (r: ProposalRow) => now - Date.parse(r.date);
  const recent = rows.filter((r) => age(r) < 30 * DAY).length;
  const before = rows.filter((r) => age(r) >= 30 * DAY && age(r) < 60 * DAY).length;
  if (!before) return <p className="hint m-0 mt-1">{recent} in the last 30 days</p>;
  const change = Math.round(((recent - before) / before) * 100);
  const good = change === 0 || change > 0 === upIsGood;
  return (
    <p className="hint m-0 mt-1">
      <strong className={good ? "text-green-700" : "text-red-600"}>{change >= 0 ? "↑" : "↓"} {Math.abs(change)}%</strong> vs previous 30 days
    </p>
  );
}

export default function Dashboard({ rows, now }: { rows: ProposalRow[]; now: number }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Group | "all">("all");
  const [days, setDays] = useState("0");
  const [page, setPage] = useState(1);
  const [alerts, setAlerts] = useState(0);
  const [deleting, setDeleting] = useState("");
  const router = useRouter();
  // Dates are formatted in the browser, in the viewer's time zone.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetch("/api/review/count").then((r) => r.json()).then((j) => setAlerts(j.count ?? 0)).catch(() => {});
  }, []);

  async function remove(row: ProposalRow) {
    const sent = row.status === "SENT" ? " It has already been sent to the client, and this removes your record of it." : "";
    if (!window.confirm(`Delete ${row.number}, "${row.title}"?${sent} Its files are deleted too. This cannot be undone.`)) return;
    setDeleting(row.id);
    try {
      const response = await fetch(`/api/proposals/${row.id}`, { method: "DELETE" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not delete the proposal.");
      router.refresh();
    } catch (failure) {
      window.alert((failure as Error).message);
    } finally {
      setDeleting("");
    }
  }

  const search = query.trim().toLowerCase();
  const found = rows.filter((r) =>
    (filter === "all" || statusInfo(r.status).group === filter)
    && (days === "0" || now - Date.parse(r.date) < Number(days) * DAY)
    && (!search || [r.number, r.client, r.company, r.title].some((v) => v.toLowerCase().includes(search))));
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const visible = found.slice(start, start + PAGE_SIZE);
  // A short run of page numbers around the current one.
  const first = Math.max(1, Math.min(current - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => first + i);

  return (
    <>
      <div className="mb-6 flex items-center gap-4">
        <label className="flex w-full max-w-2xl items-center gap-3 rounded-lg border border-[#e6ddd5] bg-white px-4 text-slate-400 focus-within:border-[#8a5a33]">
          <Icon name="search" />
          <input
            type="search" className="w-full border-0 bg-transparent py-3 text-sm text-[#2b1d14] outline-none" placeholder="Search proposals..."
            aria-label="Search proposals" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          />
        </label>
        <Link href="/review" className="pager relative ml-auto" aria-label={`${alerts} proposals waiting for review`}>
          <Icon name="bell" />
          {alerts > 0 && <span className="absolute -top-2 -right-2 rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">{alerts}</span>}
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-3xl font-bold text-[#3a2415]">Proposals</h1>
          <p className="m-0 mt-1 text-slate-500">Track and manage all your proposal requests</p>
        </div>
        <Link href="/new" className="nav-button nav-button-primary gap-2"><Icon name="plus" />New Proposal</Link>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((card) => {
          const matching = rows.filter((r) => card.includes(statusInfo(r.status).group));
          return (
            <div key={card.label} className="flex items-center gap-3 rounded-xl border border-[#e6ddd5] bg-white px-4 py-3">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${card.circle}`}><Icon name={card.icon} className="size-5" /></span>
              <div>
                <p className="m-0 text-xl font-bold">{matching.length}</p>
                <p className="m-0 text-xs text-slate-600">{card.label}</p>
                <Trend rows={matching} upIsGood={card.upIsGood} now={now} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[{ key: "all" as const, label: "All" }, ...FILTERS.filter((f) => f.key !== "rejected" || rows.some((r) => r.status === "REJECTED"))].map((f) => (
          <button key={f.key} type="button" className="chip" aria-pressed={filter === f.key} onClick={() => { setFilter(f.key); setPage(1); }}>{f.label}</button>
        ))}
        <select className="control ml-auto !w-auto" aria-label="Date range" value={days} onChange={(e) => { setDays(e.target.value); setPage(1); }}>
          {RANGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      <div className="mb-4 rounded-xl border border-[#e6ddd5] bg-white">
        <div className="max-lg:overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e6ddd5]">
                {["Proposal #", "Client / Company", "Project Title", "Status", "Submitted", "Actions"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const status = statusInfo(r.status);
                const reviewable = ["review", "approved", "sent"].includes(status.group) || ["VALIDATED", "GENERATING", "FAILED"].includes(r.status);
                return (
                  <tr key={r.id} className="border-b border-[#f0e9e3] last:border-0 hover:bg-[#fbf8f5]">
                    <td className="px-4 py-3 font-bold whitespace-nowrap">{r.number}</td>
                    <td className="px-4 py-3">{r.client}<span className="block text-slate-500">{r.company}</span></td>
                    <td className="px-4 py-3">{r.title}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap ${status.pill}`}>
                        <span className={`size-2 rounded-full ${status.dot}`} />{status.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">{mounted ? when(r.date) : ""}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link href={reviewable ? `/review/${r.id}` : `/proposals/${r.id}`} className="nav-button">View</Link>
                        <details className="relative" name="row-menu">
                          <summary className="pager list-none" aria-label={`More actions for ${r.number}`}>⋮</summary>
                          <div className="absolute right-0 z-10 mt-1 flex w-52 flex-col gap-1 rounded-lg border border-[#e6ddd5] bg-white p-2 shadow-lg">
                            <Link href={`/review/${r.id}`} className="nav-button">Review</Link>
                            <Link href={`/proposals/${r.id}`} className="nav-button">What we understood</Link>
                            <button type="button" className="nav-button text-red-700" disabled={deleting === r.id} onClick={() => remove(r)}>
                              {deleting === r.id ? "Deleting…" : "Delete"}
                            </button>
                          </div>
                        </details>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!visible.length && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">{rows.length ? "No proposals match." : "No proposals yet."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e6ddd5] px-4 py-2 text-sm">
          <span>Showing {found.length ? start + 1 : 0}–{start + visible.length} of {found.length} proposals</span>
          <div className="flex gap-1">
            <button type="button" className="pager" aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)}>‹</button>
            {numbers.map((n) => <button key={n} type="button" className="pager" aria-current={n === current ? "page" : undefined} onClick={() => setPage(n)}>{n}</button>)}
            <button type="button" className="pager" aria-label="Next page" disabled={current === pages} onClick={() => setPage(current + 1)}>›</button>
          </div>
        </div>
      </div>
    </>
  );
}
