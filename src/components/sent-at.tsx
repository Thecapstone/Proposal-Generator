"use client";

import { useEffect, useState } from "react";

/** "sent at: Jan 01, 2027 10:30 PM", in the viewer's own time zone. */
export default function SentAt({ value }: { value: string }) {
  // Formatted after loading: the server's time zone may differ from the viewer's.
  const [when, setWhen] = useState("");
  useEffect(() => {
    const date = new Date(value);
    setWhen(`${date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })} ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`);
  }, [value]);
  return <>sent at: <time dateTime={value}>{when}</time></>;
}
