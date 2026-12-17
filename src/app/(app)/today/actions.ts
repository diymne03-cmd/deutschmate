"use server";

// Own tasks only: RLS ("tasks: owner all") rejects anything else. These validate input and the KST rules.
import { revalidatePath } from "next/cache";
import { isValidDate, kstToday } from "@/lib/kst";
import { sessionSeconds } from "@/lib/progress";
import { createClient } from "@/lib/supabase/server";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function minutes(fd: FormData, k: string): number | null {
  const raw = text(fd, k);
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 1440) throw new Error("분은 0~1440 사이 정수");
  return n;
}

/** Hand-entered actual time from 분 + 초 boxes; both empty → no record. */
function actualSeconds(fd: FormData): number | null {
  const m = text(fd, "actual_min");
  const s = text(fd, "actual_sec");
  if (!m && !s) return null;
  const min = m ? Number(m) : 0;
  const sec = s ? Number(s) : 0;
  if (!Number.isInteger(min) || min < 0 || min > 1440) throw new Error("분은 0~1440 사이 정수");
  if (!Number.isInteger(sec) || sec < 0 || sec > 59) throw new Error("초는 0~59 사이 정수");
  return min * 60 + sec;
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

type Db = Awaited<ReturnType<typeof createClient>>;

// Timed tasks: actual_seconds = sum of sessions (overwrites a hand-typed value once the timer is used).
async function syncSeconds(supabase: Db, taskId: string) {
  const { data } = await supabase.from("task_sessions").select("started_at, ended_at").eq("task_id", taskId);
  const { error } = await supabase.from("plan_tasks").update({ actual_seconds: sessionSeconds(data ?? []) }).eq("id", taskId);
  if (error) throw new Error(error.message);
}

/** Stops the caller's running timer (RLS: own rows only), optionally only if it's on `taskId`. */
async function stopRunning(supabase: Db, taskId?: string) {
  let q = supabase.from("task_sessions").update({ ended_at: new Date().toISOString() }).is("ended_at", null);
  if (taskId) q = q.eq("task_id", taskId);
  const { data, error } = await q.select("task_id");
  if (error) throw new Error(error.message);
  for (const s of data ?? []) await syncSeconds(supabase, s.task_id);
}

/** Starts timing a task of today (KST). Any other running timer is stopped first: one at a time. */
export async function startTimer(fd: FormData) {
  const id = text(fd, "id");
  const supabase = await createClient();
  const { data } = await supabase.from("plan_tasks").select("scheduled_date, is_completed").eq("id", id).single();
  if (!data || data.scheduled_date !== kstToday() || data.is_completed) throw new Error("오늘의 미완료 할 일만 시작할 수 있습니다");
  await stopRunning(supabase);
  done(await supabase.from("task_sessions").insert({ task_id: id }));
}

export async function stopTimer(fd: FormData) {
  const supabase = await createClient();
  await stopRunning(supabase, text(fd, "id"));
  revalidatePath("/", "layout");
}

export async function toggleTask(fd: FormData) {
  const id = text(fd, "id");
  const complete = text(fd, "complete") === "1";
  const supabase = await createClient();
  if (complete) {
    // Past (backfill) and today can be completed; future days are plans, not records.
    const { data } = await supabase.from("plan_tasks").select("scheduled_date").eq("id", id).single();
    if (!data || data.scheduled_date > kstToday()) throw new Error("미래 날짜의 할 일은 완료할 수 없습니다");
    await stopRunning(supabase, id); // checking off wraps up a running timer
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
      .update({ actual_seconds: actualSeconds(fd), target_minutes: minutes(fd, "target_minutes"), note })
      .eq("id", text(fd, "id")),
  );
}

export async function deleteTask(fd: FormData) {
  const supabase = await createClient();
  done(await supabase.from("plan_tasks").delete().eq("id", text(fd, "id")));
}
