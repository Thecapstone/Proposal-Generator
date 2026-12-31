"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const KEY = "koya-popup-dismissed";

/** Pops up when a generated proposal is waiting that has not been announced and dismissed. */
export default function NewProposalPopup() {
  const pathname = usePathname();
  const [ids, setIds] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    try { setDismissed(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch {}
    const load = () => fetch("/api/review/count").then((r) => r.json()).then((j) => setIds(j.ids ?? [])).catch(() => {});
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  if (pathname.startsWith("/review") || !ids.some((id) => !dismissed.includes(id))) return null;

  const dismiss = () => {
    setDismissed(ids);
    try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch {}
  };

  return (
    <div className="fixed right-4 bottom-4 z-20 w-72 max-w-[calc(100%-2rem)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl" role="status">
      <p className="m-0 mb-3 text-sm font-bold">
        <span className="mr-2 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">{ids.length}</span>
        new {ids.length === 1 ? "proposal is" : "proposals are"} ready to review
      </p>
      <div className="flex gap-2">
        <a className="button button-primary no-underline" href="/review" target="_blank" onClick={dismiss}>Review</a>
        <button type="button" className="button" onClick={dismiss}>Dismiss</button>
      </div>
    </div>
  );
}
