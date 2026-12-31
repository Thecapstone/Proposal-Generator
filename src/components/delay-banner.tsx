"use client";

import { useEffect, useState } from "react";

type Health = { count?: number; minutes?: number; database?: boolean; canPing?: boolean; support?: string };

/** Says so when work is stuck, so nobody waits in silence or submits twice. */
export default function DelayBanner() {
  const [health, setHealth] = useState<Health>({});
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = () => fetch("/api/health").then((r) => r.json()).then(setHealth)
      .catch(() => setHealth((last) => ({ ...last, database: false })));
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  const offline = health.database === false;
  if (!offline && !health.count) return null;

  async function ping() {
    setBusy(true);
    setResult("");
    const response = await fetch("/api/health", { method: "POST" }).then((r) => r.json()).catch(() => null);
    setResult(response?.message ?? "Could not reach the dashboard server.");
    setBusy(false);
  }

  return (
    <div className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
      <div className="mx-auto max-w-3xl">
        <p className="m-0">
          {offline ? (
            <><strong>The dashboard cannot reach its server or database.</strong> Changes may not save. Try again shortly.</>
          ) : (
            <><strong>Processing is delayed.</strong> {health.count} {health.count === 1 ? "item has" : "items have"} been waiting up to {health.minutes} minutes.
              Saved work is safe, so don&apos;t submit it again. Queued emails go out once processing resumes.</>
          )}
          {health.support && <> Still stuck? Contact {health.support}.</>}
        </p>
        {!offline && health.canPing && (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" className="button" disabled={busy} onClick={ping}>{busy ? "Checking…" : "Check the workflow"}</button>
            {result && <span role="status">{result}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
