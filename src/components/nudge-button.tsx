"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PRESETS = {
  nudge: ["오늘 할 일 같이 끝내요! 💪", "Los geht's! 🇩🇪", "아직 시간 있어요, 화이팅!"],
  cheer: ["Super! 👏", "Toll gemacht! 🎉", "오늘도 완벽해요!"],
} as const;

export function NudgeButton({ receiverId, name, kind }: { receiverId: string; name: string; kind: "nudge" | "cheer" }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(message: string) {
    setBusy(true);
    const res = await fetch("/api/nudges", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ receiver_id: receiverId, kind, message }),
    });
    const r = (await res.json().catch(() => ({}))) as { error?: string; remaining?: number; quiet?: boolean };
    setBusy(false);
    if (!res.ok) return setStatus(r.error ?? "보내지 못했습니다.");
    setOpen(false);
    setCustom("");
    setStatus(
      `${name}님에게 보냈어요${r.quiet ? " (방해금지 시간이라 알림함에만 남겨요)" : ""}. 오늘 ${r.remaining}번 더 보낼 수 있어요.`,
    );
  }

  const label = kind === "nudge" ? "👉 찌르기" : "👏 응원하기";
  return (
    <div className="flex flex-col gap-2">
      <Button size="sm" variant={kind === "nudge" ? "outline" : "default"} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {label}
      </Button>
      {open && (
        <div className="flex flex-col gap-2 rounded-md border p-2">
          <div className="flex flex-wrap gap-1">
            {PRESETS[kind].map((m) => (
              <Button key={m} size="sm" variant="secondary" disabled={busy} onClick={() => send(m)}>
                {m}
              </Button>
            ))}
          </div>
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (custom.trim()) send(custom);
            }}
          >
            <Input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={100} placeholder="직접 쓰기" aria-label={`${name}님에게 보낼 메시지`} />
            <Button type="submit" size="sm" disabled={busy || !custom.trim()}>보내기</Button>
          </form>
        </div>
      )}
      {status && <p role="status" className="text-xs text-muted-foreground">{status}</p>}
    </div>
  );
}
