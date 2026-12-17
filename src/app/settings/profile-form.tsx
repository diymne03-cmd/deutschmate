"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Tables } from "@/lib/database.types";
import { updateProfile } from "./actions";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const selectClass = "h-9 rounded-md border border-input bg-transparent px-3 text-sm";

export function ProfileForm({ profile }: { profile: Tables<"profiles"> }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="display_name">이름</Label>
        <Input id="display_name" name="display_name" defaultValue={profile.display_name} maxLength={30} required />
      </div>
      <div className="flex items-center gap-3">
        <Label htmlFor="avatar_color">아바타 색상</Label>
        <input
          id="avatar_color"
          name="avatar_color"
          type="color"
          defaultValue={profile.avatar_color}
          className="h-9 w-14 cursor-pointer rounded border"
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">야간 방해금지 (한국 시간)</legend>
        <div className="flex items-center gap-2 text-sm">
          <select aria-label="시작 시각" name="quiet_start_hour" defaultValue={profile.quiet_start_hour} className={selectClass}>
            {HOURS.map((h) => (
              <option key={h} value={h}>{`${h}시`}</option>
            ))}
          </select>
          부터
          <select aria-label="종료 시각" name="quiet_end_hour" defaultValue={profile.quiet_end_hour} className={selectClass}>
            {HOURS.map((h) => (
              <option key={h} value={h}>{`${h}시`}</option>
            ))}
          </select>
          까지
        </div>
        <p className="text-xs text-muted-foreground">이 시간에는 찌르기 알림을 보내지 않고 알림함에만 남깁니다. 시작과 종료를 같게 하면 꺼집니다.</p>
      </fieldset>
      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-green-600">{state.ok}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "저장 중…" : "저장"}
      </Button>
    </form>
  );
}
