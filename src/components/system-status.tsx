"use client";

import { useState } from "react";
import Icon from "@/components/icon";

export default function SystemStatus() {
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);

  async function check() {
    setBusy(true);
    setResult("");
    try {
      const health = await (await fetch("/api/health")).json();
      if (health.database === false) return setResult("The database cannot be reached.");
      const waiting = health.count ? `${health.count} item(s) delayed, up to ${health.minutes} minutes.` : "Nothing is delayed.";
      const ping = health.canPing ? (await (await fetch("/api/health", { method: "POST" })).json()).message : "";
      setResult(`${waiting} ${ping}`);
    } catch {
      setResult("Could not reach the dashboard server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="nav-button cursor-pointer justify-center gap-2" disabled={busy} onClick={check}>
        <Icon name="pulse" />{busy ? "Checking…" : "Check System Status"}
      </button>
      {result && <p className="hint m-0 sm:col-span-2" role="status">{result}</p>}
    </>
  );
}
