"use client";

export default function ProposalsError({ reset }: { reset: () => void }) {
  return (
    <main className="shell">
      <p className="card">Could not load proposals from Supabase. Check the server log for details.</p>
      <button type="button" className="button" onClick={reset}>Try again</button>
    </main>
  );
}
