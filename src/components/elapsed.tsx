"use client";

import { useEffect, useState } from "react";

/** Live H:MM:SS for a running timer: `baseMs` already-stopped time plus time since `since`. */
export function Elapsed({ since, baseMs }: { since: string; baseMs: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((baseMs + now - Date.parse(since)) / 1000));
  const text = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  // Server and client clocks differ by a moment; the client value wins.
  return (
    <span suppressHydrationWarning className="tabular-nums">
      {text}
    </span>
  );
}
