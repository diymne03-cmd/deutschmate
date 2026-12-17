import "server-only";
import { addDays, kstToday } from "@/lib/kst";
import { between, completedDates, heatmap, rateOf, streak, totalSeconds } from "@/lib/progress";
import { createClient } from "@/lib/supabase/server";

/** The signed-in user's tasks and derived stats (KST). */
export async function getMyProgress(userId: string) {
  const supabase = await createClient();
  // shortcut: one query of all own tasks (PostgREST caps at 1000 rows) — fine for a vacation; paginate/aggregate in SQL if it grows.
  const { data } = await supabase
    .from("plan_tasks")
    .select("id, plan_id, scheduled_date, is_completed, actual_seconds")
    .eq("user_id", userId);
  const tasks = data ?? [];
  const today = kstToday();
  return {
    today,
    tasks,
    todayRate: rateOf(between(tasks, today, today)),
    weekRate: rateOf(between(tasks, addDays(today, -6), today)),
    overallRate: rateOf(tasks.filter((t) => t.scheduled_date <= today)),
    seconds: totalSeconds(tasks),
    streak: streak(completedDates(tasks), today),
    heat: heatmap(tasks, today),
  };
}
