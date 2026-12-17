import { deleteTask, startTimer, stopTimer, toggleTask, updateTask } from "@/app/(app)/today/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Elapsed } from "@/components/elapsed";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDuration } from "@/lib/progress";

export type TaskRow = {
  id: string;
  title: string;
  is_completed: boolean;
  target_minutes: number | null;
  actual_seconds: number | null;
  note: string | null;
  study_plans: { title: string; color: string } | null;
  task_sessions: { started_at: string; ended_at: string | null }[];
};

/**
 * One own task: toggle, timer (today only), record time/note, delete.
 * `future` disables completing; `isToday` enables the start/stop timer.
 */
export function TaskItem({ task, future, isToday, compact = false }: { task: TaskRow; future: boolean; isToday: boolean; compact?: boolean }) {
  const running = task.task_sessions.find((s) => !s.ended_at);
  const stoppedMs = task.task_sessions.reduce((sum, s) => sum + (s.ended_at ? Date.parse(s.ended_at) - Date.parse(s.started_at) : 0), 0);
  return (
    <li className={`flex flex-col gap-2 py-3 ${running ? "-mx-2 rounded-lg bg-emerald-50 px-2 dark:bg-emerald-950" : ""}`}>
      <div className="flex items-center gap-3">
        <form action={toggleTask}>
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="complete" value={task.is_completed ? "0" : "1"} />
          <button
            type="submit"
            disabled={future && !task.is_completed}
            aria-label={task.is_completed ? `${task.title} 완료 취소` : `${task.title} 완료`}
            aria-pressed={task.is_completed}
            className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors disabled:opacity-40 ${
              task.is_completed ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted-foreground/40 hover:border-emerald-500"
            }`}
          >
            {task.is_completed ? "✓" : ""}
          </button>
        </form>
        <div className="min-w-0 flex-1">
          <p className={`truncate ${task.is_completed ? "text-muted-foreground line-through" : ""}`}>{task.title}</p>
          <p className="text-xs text-muted-foreground">
            {task.study_plans && (
              <span aria-hidden className="mr-1 inline-block size-2 rounded-full" style={{ backgroundColor: task.study_plans.color }} />
            )}
            {task.study_plans?.title}
            {task.target_minutes !== null && ` · 목표 ${task.target_minutes}분`}
            {task.actual_seconds !== null && ` · 실제 ${formatDuration(task.actual_seconds)}`}
          </p>
        </div>
        {running ? (
          <form action={stopTimer} className="flex items-center gap-2">
            <input type="hidden" name="id" value={task.id} />
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <span aria-hidden className="size-2 animate-pulse rounded-full bg-emerald-500" />
              실행 중 <Elapsed since={running.started_at} baseMs={stoppedMs} />
            </span>
            <Button type="submit" size="sm" variant="outline" className="border-emerald-300 text-emerald-800 dark:text-emerald-200" aria-label={`${task.title} 중지`}>
              ⏸ 중지
            </Button>
          </form>
        ) : (
          isToday &&
          !task.is_completed && (
            <form action={startTimer}>
              <input type="hidden" name="id" value={task.id} />
              <Button type="submit" size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" aria-label={`${task.title} 시작`}>
                ▶ {stoppedMs > 0 ? "이어서" : "시작"}
              </Button>
            </form>
          )
        )}
      </div>
      {!compact && (
        <details className="ml-10">
          <summary className="cursor-pointer text-xs text-muted-foreground underline">시간·메모 기록{task.note && " (메모 있음)"}</summary>
          <form action={updateTask} className="mt-2 flex flex-col gap-2">
            <input type="hidden" name="id" value={task.id} />
            <div className="flex gap-2">
              <Input name="target_minutes" type="number" min={0} max={1440} defaultValue={task.target_minutes ?? ""} placeholder="목표(분)" aria-label="목표 시간(분)" />
              <Input name="actual_min" type="number" min={0} max={1440} defaultValue={task.actual_seconds === null ? "" : Math.floor(task.actual_seconds / 60)} placeholder="실제(분)" aria-label="실제 시간(분)" />
              <Input name="actual_sec" type="number" min={0} max={59} defaultValue={task.actual_seconds === null ? "" : task.actual_seconds % 60} placeholder="초" aria-label="실제 시간(초)" />
            </div>
            <textarea
              name="note"
              defaultValue={task.note ?? ""}
              rows={2}
              maxLength={1000}
              placeholder="메모"
              aria-label="메모"
              className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            />
            <div className="flex justify-between">
              <Button type="submit" size="sm" variant="outline">저장</Button>
              <ConfirmButton formAction={deleteTask} size="sm" variant="ghost" className="text-destructive" message={`"${task.title}"을(를) 삭제할까요?`}>
                삭제
              </ConfirmButton>
            </div>
          </form>
        </details>
      )}
    </li>
  );
}
