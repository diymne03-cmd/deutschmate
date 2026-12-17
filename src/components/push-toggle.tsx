"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type Status = "loading" | "unsupported" | "denied" | "off" | "on";

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Registers the service worker on every page so the app is installable. Render once in the root layout. */
export function SwRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

function vapidKey(base64Url: string) {
  const base64 = (base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function PushToggle({ showTest = false }: { showTest?: boolean }) {
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supported()) return setStatus("unsupported");
    if (Notification.permission === "denied") return setStatus("denied");
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setStatus(sub ? "on" : "off"));
  }, []);

  async function enable() {
    setBusy(true);
    setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setStatus(permission === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: vapidKey(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
        }));
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error();
      setStatus("on");
    } catch {
      setMessage("알림 등록에 실패했습니다. 다시 시도하세요.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
    setStatus("off");
    setBusy(false);
  }

  async function test() {
    setBusy(true);
    const res = await fetch("/api/push/test", { method: "POST" });
    const r = (await res.json().catch(() => ({}))) as { sent?: number };
    setMessage(r.sent ? `${r.sent}개 기기로 보냈습니다.` : "보낼 기기가 없거나 전송에 실패했습니다.");
    setBusy(false);
  }

  if (status === "loading") return null;
  if (status === "unsupported")
    return <p className="text-sm text-muted-foreground">이 브라우저는 푸시 알림을 지원하지 않습니다. Android Chrome에서 홈 화면에 추가해 사용하세요.</p>;
  if (status === "denied")
    return <p className="text-sm text-muted-foreground">알림이 차단되어 있습니다. 브라우저 사이트 설정에서 알림을 허용해 주세요.</p>;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {status === "off" ? (
          <Button onClick={enable} disabled={busy}>🔔 알림 켜기</Button>
        ) : (
          <Button variant="outline" onClick={disable} disabled={busy}>알림 끄기</Button>
        )}
        {showTest && status === "on" && (
          <Button variant="secondary" onClick={test} disabled={busy}>테스트 알림 보내기</Button>
        )}
      </div>
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
    </div>
  );
}
