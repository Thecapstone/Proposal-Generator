"use client";

import { useEffect, useState } from "react";

/** Link to the review list, with a red count of proposals not opened yet. */
export default function ReviewLink() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const load = () => fetch("/api/review/count").then((r) => r.json()).then((j) => setCount(j.count ?? 0)).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <a className="nav-button" href="/review" target="_blank">
      Review proposals
      {count > 0 && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{count} new</span>}
    </a>
  );
}
