import "server-only";
import { getSupabase } from "@/lib/supabase";

// The app never talks to n8n to get work done: it saves to Supabase and n8n picks it up.
// So an outage shows up as work that has waited too long. n8n's schedule runs every minute.
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export async function findDelays() {
  const db = getSupabase();
  const results = await Promise.all([
    db.from("proposals").select("since:submitted_at").eq("status", "SUBMITTED").lt("submitted_at", minutesAgo(5)),
    db.from("proposals").select("since:processing_started_at").eq("status", "PROCESSING").lt("processing_started_at", minutesAgo(20)),
    db.from("jobs").select("since:created_at").eq("status", "QUEUED").lt("created_at", minutesAgo(5)),
    db.from("jobs").select("since:started_at").eq("status", "RUNNING").lt("started_at", minutesAgo(15)),
  ]);
  const failed = results.find((r) => r.error)?.error;
  if (failed) throw failed;
  const since = results.flatMap((r) => r.data ?? []).map((row) => Date.parse(String(row.since))).filter(Number.isFinite);
  return { count: since.length, minutes: since.length ? Math.floor((Date.now() - Math.min(...since)) / 60_000) : 0 };
}

export const webhooks = () => (process.env.N8N_WEBHOOK_URL ?? "").split(",").map((url) => url.trim()).filter(Boolean);

/** Calls the n8n webhook(s). This only starts a run early; claiming stops anything being done twice. */
export async function pingWorkflow(): Promise<{ ok: boolean; message: string }> {
  const name = process.env.N8N_WEBHOOK_HEADER_NAME;
  const value = process.env.N8N_WEBHOOK_HEADER_VALUE;
  const headers: Record<string, string> = name && value ? { [name]: value } : {};
  for (const url of webhooks()) {
    try {
      const response = await fetch(url, { method: "POST", headers, cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (response.status === 404) return { ok: false, message: "n8n answered, but the workflow is not active (404)." };
      if (response.status === 401 || response.status === 403) return { ok: false, message: "n8n rejected the request's key." };
      if (!response.ok) return { ok: false, message: `n8n returned an error (${response.status}).` };
    } catch (error) {
      console.error("Pinging n8n failed", error);
      return { ok: false, message: "n8n did not respond. It may be down." };
    }
  }
  return { ok: true, message: "n8n answered. Waiting items should move within a few minutes." };
}
