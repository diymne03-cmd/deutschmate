import { deleteTask, toggleTask, updateTask } from "@/app/(app)/today/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type TaskRow = {
  id: string;
  title: string;
  is_completed: boolean;
  target_minutes: number | null;
  actual_minutes: number | null;
  note: string | null;
  study_plans: { title: string; color: string } | null;
};

/** One own task: toggle, record minutes/note, delete. `future` disables completing. */
export function TaskItem({ task, future, compact = false }: { task: TaskRow; future: boolean; compact?: boolean }) {
  return (
    <li className="flex flex-col gap-2 py-3">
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
            {task.actual_minutes !== null && ` · 실제 ${task.actual_minutes}분`}
          </p>
        </div>
      </div>
      {!compact && (
        <details className="ml-10">
          <summary className="cursor-pointer text-xs text-muted-foreground underline">시간·메모 기록{task.note && " (메모 있음)"}</summary>
          <form action={updateTask} className="mt-2 flex flex-col gap-2">
            <input type="hidden" name="id" value={task.id} />
            <div className="flex gap-2">
              <Input name="target_minutes" type="number" min={0} max={1440} defaultValue={task.target_minutes ?? ""} placeholder="목표(분)" aria-label="목표 시간(분)" />
              <Input name="actual_minutes" type="number" min={0} max={1440} defaultValue={task.actual_minutes ?? ""} placeholder="실제(분)" aria-label="실제 시간(분)" />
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
