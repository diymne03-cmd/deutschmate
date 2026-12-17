"use server";

// Own tasks only: RLS ("tasks: owner all") rejects anything else. These validate input and the KST rules.
import { revalidatePath } from "next/cache";
import { isValidDate, kstToday } from "@/lib/kst";
import { createClient } from "@/lib/supabase/server";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function minutes(fd: FormData, k: string): number | null {
  const raw = text(fd, k);
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 1440) throw new Error("분은 0~1440 사이 정수");
  return n;
}

function done(res: { error: { message: string } | null }) {
  if (res.error) throw new Error(res.error.message);
  revalidatePath("/", "layout");
}

export async function addTask(fd: FormData) {
  const scheduled_date = text(fd, "date");
  const title = text(fd, "title");
  if (!isValidDate(scheduled_date)) throw new Error("invalid date");
  if (title.length < 1 || title.length > 200) throw new Error("제목은 1~200자");
  const supabase = await createClient();
  done(
    await supabase.from("plan_tasks").insert({
      plan_id: text(fd, "plan_id"),
      scheduled_date,
      title,
      target_minutes: minutes(fd, "target_minutes"),
    }),
  );
}

export async function toggleTask(fd: FormData) {
  const id = text(fd, "id");
  const complete = text(fd, "complete") === "1";
  const supabase = await createClient();
  if (complete) {
    // Past (backfill) and today can be completed; future days are plans, not records.
    const { data } = await supabase.from("plan_tasks").select("scheduled_date").eq("id", id).single();
    if (!data || data.scheduled_date > kstToday()) throw new Error("미래 날짜의 할 일은 완료할 수 없습니다");
  }
  done(
    await supabase
      .from("plan_tasks")
      .update({ is_completed: complete, completed_at: complete ? new Date().toISOString() : null })
      .eq("id", id),
  );
}

export async function updateTask(fd: FormData) {
  const note = text(fd, "note").slice(0, 1000) || null;
  const supabase = await createClient();
  done(
    await supabase
      .from("plan_tasks")
      .update({ actual_minutes: minutes(fd, "actual_minutes"), target_minutes: minutes(fd, "target_minutes"), note })
      .eq("id", text(fd, "id")),
  );
}

export async function deleteTask(fd: FormData) {
  const supabase = await createClient();
  done(await supabase.from("plan_tasks").delete().eq("id", text(fd, "id")));
}
