import Link from "next/link";
import Dashboard from "@/components/dashboard";
import Icon from "@/components/icon";
import SystemStatus from "@/components/system-status";
import { loadDashboard } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

function ago(iso: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  return minutes < 1440 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago`;
}

export default async function DashboardPage() {
  const { rows, activity } = await loadDashboard();
  const now = Date.now();

  return (
    <main className="mx-auto max-w-6xl px-4 py-5 md:px-8">
      <Dashboard rows={rows} now={now} />
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <h2>Recent Activity</h2>
          {!activity.length && <p className="hint">Nothing yet.</p>}
          {activity.map((a) => (
            <Link key={a.key} href={a.href} className="mb-2 flex items-center gap-3 text-sm text-inherit no-underline hover:underline">
              <span className={`size-2.5 shrink-0 rounded-full ${a.dot}`} />
              <span className="min-w-0 flex-1 break-words">{a.text}</span>
              <span className="hint whitespace-nowrap">{ago(a.at, now)}</span>
            </Link>
          ))}
        </section>
        <section className="card lg:col-span-2">
          <h2>Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/review" className="nav-button justify-center gap-2"><Icon name="review" />Review Proposals</Link>
            <Link href="/proposals" className="nav-button justify-center gap-2"><Icon name="eye" />What We Understood</Link>
            <SystemStatus />
          </div>
        </section>
      </div>
    </main>
  );
}
