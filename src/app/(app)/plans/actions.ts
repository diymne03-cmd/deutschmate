"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/auth-actions";
import { isValidDate } from "@/lib/kst";
import { isVisibility } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function parsePlan(fd: FormData) {
  const title = text(fd, "title");
  const description = text(fd, "description") || null;
  const start_date = text(fd, "start_date");
  const end_date = text(fd, "end_date");
  const visibility = text(fd, "visibility");
  const track = text(fd, "track") || null;
  if (track && track.length > 40) return { error: "트랙은 40자 이하로 입력하세요." };
  const color = text(fd, "color").toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(color)) return { error: "색상을 확인하세요." };
  if (title.length < 1 || title.length > 100) return { error: "제목은 1~100자로 입력하세요." };
  if (!isValidDate(start_date) || !isValidDate(end_date)) return { error: "날짜를 확인하세요." };
  if (end_date < start_date) return { error: "종료일이 시작일보다 빠릅니다." };
  if (!isVisibility(visibility)) return { error: "공개 범위를 선택하세요." };
  return { plan: { title, description, start_date, end_date, visibility, color, track } };
}

/** Create when no id, otherwise update (RLS: owner only). */
export async function savePlan(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = parsePlan(fd);
  // React 19 resets the form after an action; echo the input so the user doesn't retype it.
  if (!parsed.plan) return { error: parsed.error, values: Object.fromEntries([...fd].map(([k, v]) => [k, String(v)])) };
  const id = text(fd, "id");
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("study_plans").update(parsed.plan).eq("id", id)
    : await supabase.from("study_plans").insert(parsed.plan);
  if (error) return { error: "저장에 실패했습니다." };
  revalidatePath("/", "layout");
  return { ok: id ? "수정했습니다." : "플랜을 만들었습니다." };
}

export async function deletePlan(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("study_plans").delete().eq("id", text(fd, "id"));
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
