"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Tables } from "@/lib/database.types";
import { PLAN_COLORS, VISIBILITY } from "@/lib/labels";
import { savePlan } from "./actions";

export function PlanForm({ plan, defaultStart, tracks }: { plan?: Tables<"study_plans">; defaultStart: string; tracks: string[] }) {
  const [state, action, pending] = useActionState(savePlan, undefined);
  const v = state?.values; // echoed input after a failed save
  const id = plan?.id ?? "new";
  const selected = v?.color ?? plan?.color ?? PLAN_COLORS[0].hex;
  // Keep a plan's existing off-palette color selectable so editing doesn't silently change it.
  const colorOptions = PLAN_COLORS.some((c) => c.hex === selected) ? PLAN_COLORS : [...PLAN_COLORS, { hex: selected, name: "현재 색상" }];

  return (
    <form action={action} className="flex flex-col gap-3">
      {plan && <input type="hidden" name="id" value={plan.id} />}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`title-${id}`}>플랜 제목</Label>
        <Input id={`title-${id}`} name="title" defaultValue={v?.title ?? plan?.title} maxLength={100} required placeholder="예: 필기 준비 → 2/12 응시" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`track-${id}`}>트랙 (선택, 로드맵의 한 줄)</Label>
        <Input
          id={`track-${id}`}
          name="track"
          list={`tracks-${id}`}
          defaultValue={v?.track ?? plan?.track ?? ""}
          maxLength={40}
          placeholder="예: 정보처리산업기사 (제1회)"
        />
        <datalist id={`tracks-${id}`}>
          {tracks.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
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
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm font-medium">플랜 색상</legend>
        <div className="flex flex-wrap gap-2">
          {colorOptions.map((c) => (
            <label key={c.hex} title={c.name} className="cursor-pointer">
              <input type="radio" name="color" value={c.hex} defaultChecked={selected === c.hex} className="peer sr-only" />
              <span className="sr-only">{c.name}</span>
              <span
                aria-hidden
                className="block size-8 rounded-full ring-offset-2 ring-offset-background peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400"
                style={{ backgroundColor: c.hex }}
              />
            </label>
          ))}
        </div>
      </fieldset>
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
