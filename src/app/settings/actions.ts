"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/auth-actions";
import { createClient } from "@/lib/supabase/server";

const hour = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : null;
};

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const displayName = String(fd.get("display_name") ?? "").trim();
  const avatarColor = String(fd.get("avatar_color") ?? "");
  const quietStart = hour(fd.get("quiet_start_hour"));
  const quietEnd = hour(fd.get("quiet_end_hour"));

  if (displayName.length < 1 || displayName.length > 30) return { error: "이름은 1~30자로 입력하세요." };
  if (!/^#[0-9a-fA-F]{6}$/.test(avatarColor)) return { error: "색상 값이 올바르지 않습니다." };
  if (quietStart === null || quietEnd === null) return { error: "방해금지 시간을 다시 선택하세요." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다." };

  // RLS + column grants limit this to your own row and these four columns.
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, avatar_color: avatarColor, quiet_start_hour: quietStart, quiet_end_hour: quietEnd })
    .eq("id", user.id);
  if (error) return { error: "저장에 실패했습니다." };

  revalidatePath("/", "layout");
  return { ok: "저장했습니다." };
}
