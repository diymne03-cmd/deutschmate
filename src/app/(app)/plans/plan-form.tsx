"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Tables } from "@/lib/database.types";
import { VISIBILITY } from "@/lib/labels";
import { savePlan } from "./actions";

export function PlanForm({ plan, defaultStart }: { plan?: Tables<"study_plans">; defaultStart: string }) {
  const [state, action, pending] = useActionState(savePlan, undefined);
  const v = state?.values; // echoed input after a failed save
  const id = plan?.id ?? "new";

  return (
    <form action={action} className="flex flex-col gap-3">
      {plan && <input type="hidden" name="id" value={plan.id} />}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`title-${id}`}>플랜 제목</Label>
        <Input id={`title-${id}`} name="title" defaultValue={v?.title ?? plan?.title} maxLength={100} required placeholder="예: 방학 A2 완성" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`desc-${id}`}>설명 (선택)</Label>
        <textarea
          id={`desc-${id}`}
          name="description"
          defaultValue={v?.description ?? plan?.description ?? ""}
          rows={2}
          className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`start-${id}`}>시작일</Label>
          <Input id={`start-${id}`} name="start_date" type="date" defaultValue={v?.start_date ?? plan?.start_date ?? defaultStart} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`end-${id}`}>종료일</Label>
          <Input id={`end-${id}`} name="end_date" type="date" defaultValue={v?.end_date ?? plan?.end_date} required />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Label htmlFor={`color-${id}`}>플랜 색상</Label>
        <Input id={`color-${id}`} name="color" type="color" defaultValue={v?.color ?? plan?.color ?? "#10b981"} className="h-9 w-14 p-1" />
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm font-medium">공개 범위</legend>
        {Object.entries(VISIBILITY).map(([value, opt]) => (
          <label key={value} className="flex items-start gap-2 text-sm">
            <input type="radio" name="visibility" value={value} defaultChecked={(v?.visibility ?? plan?.visibility ?? "public") === value} className="mt-1" />
            <span>
              {opt.label} <span className="text-xs text-muted-foreground">— {opt.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-green-600">{state.ok}</p>}
      <Button type="submit" disabled={pending}>{pending ? "저장 중…" : plan ? "수정 저장" : "플랜 만들기"}</Button>
    </form>
  );
}
