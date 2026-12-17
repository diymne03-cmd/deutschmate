"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Tables } from "@/lib/database.types";
import { saveAnnouncement } from "./actions";

export function AnnouncementForm({ item }: { item?: Tables<"announcements"> }) {
  const [state, action, pending] = useActionState(saveAnnouncement, undefined);
  const v = state?.values; // echoed input after a failed save
  const checked = (k: string, fallback: boolean) => (v ? v[k] === "on" : fallback);
  const id = item?.id ?? "new";

  return (
    <form action={action} className="flex flex-col gap-3">
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="flex gap-4 text-sm">
        {(["notice", "schedule"] as const).map((c) => (
          <label key={c} className="flex items-center gap-1">
            <input type="radio" name="category" value={c} defaultChecked={(v?.category ?? item?.category ?? "notice") === c} />
            {c === "notice" ? "공지" : "일정"}
          </label>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`a-title-${id}`}>제목</Label>
        <Input id={`a-title-${id}`} name="title" defaultValue={v?.title ?? item?.title} maxLength={200} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`a-content-${id}`}>내용</Label>
        <textarea
          id={`a-content-${id}`}
          name="content"
          defaultValue={v?.content ?? item?.content}
          rows={4}
          maxLength={5000}
          className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`a-date-${id}`}>날짜 (일정은 필수)</Label>
          <Input id={`a-date-${id}`} name="event_date" type="date" defaultValue={v?.event_date ?? item?.event_date ?? ""} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`a-time-${id}`}>시간 (선택)</Label>
          <Input id={`a-time-${id}`} name="event_time" type="time" defaultValue={v?.event_time ?? item?.event_time ?? ""} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_pinned" defaultChecked={checked("is_pinned", !!item?.is_pinned)} /> 상단 고정
      </label>
      {!item && (
        <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="push" defaultChecked={checked("push", true)} /> 전체 푸시 알림 보내기
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="urgent" defaultChecked={checked("urgent", false)} /> 긴급 (야간 방해금지 시간에도 알림)
          </label>
        </>
      )}
      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-green-600">{state.ok}</p>}
      <Button type="submit" disabled={pending}>{pending ? "저장 중…" : item ? "수정 저장" : "등록"}</Button>
    </form>
  );
}
