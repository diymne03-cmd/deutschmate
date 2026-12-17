import type { TaskRow } from "@/components/task-item";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDuration, sessionSeconds } from "@/lib/progress";

const hm = (iso: string) => new Date(iso).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

/** The day's journal: time per task (timer or hand-entered), the day's total, and the start→stop timeline. */
export function Journal({ tasks }: { tasks: TaskRow[] }) {
  const now = Date.now();
  const rows = tasks
    .map((t) => ({ t, sec: t.task_sessions.length ? sessionSeconds(t.task_sessions, now) : (t.actual_seconds ?? 0) }))
    .filter((r) => r.sec > 0 || r.t.is_completed)
    .sort((a, b) => b.sec - a.sec);
  const total = rows.reduce((s, r) => s + r.sec, 0);
  const max = Math.max(1, ...rows.map((r) => r.sec));
  const timeline = tasks
    .flatMap((t) => t.task_sessions.map((s) => ({ ...s, title: t.title })))
    .sort((a, b) => a.started_at.localeCompare(b.started_at));

  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between">
        <CardTitle className="text-base">하루 저널</CardTitle>
        <p className="text-sm">
          총 <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{formatDuration(total)}</span>
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">아직 기록이 없습니다. 할 일의 ▶ 시작을 누르면 시간이 자동으로 기록됩니다.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map(({ t, sec }) => (
              <li key={t.id} className="flex flex-col gap-1 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="truncate">
                    {t.is_completed ? "✓" : "○"} {t.title}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatDuration(sec)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950" aria-hidden>
                  <div className="h-full rounded-full" style={{ width: `${(sec / max) * 100}%`, backgroundColor: t.study_plans?.color ?? "#10b981" }} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {timeline.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm text-muted-foreground underline">시간대별 기록 ({timeline.length})</summary>
            <ol className="mt-2 flex flex-col gap-1 border-l-2 border-emerald-200 pl-3 text-sm dark:border-emerald-800">
              {timeline.map((s) => (
                <li key={s.started_at} className="flex justify-between gap-2">
                  <span className="truncate">
                    <span className="tabular-nums text-muted-foreground">
                      {hm(s.started_at)}–{s.ended_at ? hm(s.ended_at) : "진행 중"}
                    </span>{" "}
                    {s.title}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatDuration(sessionSeconds([s], now))}</span>
                </li>
              ))}
            </ol>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
