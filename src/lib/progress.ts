// Progress math shared by the dashboard, plans page and (Phase 4) professor view. Dates are KST "YYYY-MM-DD".
import { addDays } from "@/lib/kst";

export type TaskLike = { scheduled_date: string; is_completed: boolean; actual_minutes: number | null };

/** Whole percent, or null when there is nothing to measure. */
export function percent(done: number, total: number): number | null {
  return total === 0 ? null : Math.round((done / total) * 100);
}

export function rateOf(tasks: TaskLike[]): number | null {
  return percent(tasks.filter((t) => t.is_completed).length, tasks.length);
}

/** Tasks whose date is in [from, to] (inclusive). */
export function between<T extends TaskLike>(tasks: T[], from: string, to: string): T[] {
  return tasks.filter((t) => t.scheduled_date >= from && t.scheduled_date <= to);
}

/**
 * Consecutive days with at least one completed task, ending today — or yesterday while today has none yet,
 * so the streak isn't "broken" until the day is over. Backfilled past days count.
 */
export function streak(activeDates: Iterable<string>, today: string): number {
  const days = new Set(activeDates);
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export const completedDates = (tasks: TaskLike[]) => tasks.filter((t) => t.is_completed).map((t) => t.scheduled_date);

export type HeatCell = { date: string; total: number; done: number; rate: number | null };

/** Last `days` days ending today, oldest first. */
export function heatmap(tasks: TaskLike[], today: string, days = 14): HeatCell[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - days + 1);
    const day = tasks.filter((t) => t.scheduled_date === date);
    const done = day.filter((t) => t.is_completed).length;
    return { date, total: day.length, done, rate: percent(done, day.length) };
  });
}

export type SessionLike = { started_at: string; ended_at: string | null };

/** Whole minutes across timer sessions; a running one counts up to `now`. */
export function sessionMinutes(sessions: SessionLike[], now = Date.now()): number {
  const ms = sessions.reduce((sum, s) => sum + ((s.ended_at ? Date.parse(s.ended_at) : now) - Date.parse(s.started_at)), 0);
  return Math.round(ms / 60000);
}

export const totalMinutes =(tasks: TaskLike[]) => tasks.reduce((sum, t) => sum + (t.actual_minutes ?? 0), 0);

export function formatMinutes(min: number) {
  const h = Math.floor(min / 60);
  return h ? `${h}시간 ${min % 60}분` : `${min}분`;
}
