import Link from "next/link";
import { pct, ProgressBar } from "@/components/progress-widgets";
import { TaskItem } from "@/components/task-item";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { addDays, isValidDate, kstToday } from "@/lib/kst";
import { rateOf } from "@/lib/progress";
import { createClient, requireMember } from "@/lib/supabase/server";
import { addTask } from "./actions";
import { Journal } from "./journal";
import { ReflectionCard } from "./reflection";

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const weekday = (d: string) => WEEKDAY[new Date(`${d}T00:00:00Z`).getUTCDay()];

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { profile } = await requireMember();
  const today = kstToday();
  const requested = (await searchParams).date ?? "";
  const date = isValidDate(requested) ? requested : today;
  const future = date > today;

  const supabase = await createClient();
  const [{ data: tasks }, { data: plans }, { data: reflection }, { data: perspectives }] = await Promise.all([
    supabase
      .from("plan_tasks")
      .select("id, title, is_completed, target_minutes, actual_minutes, note, study_plans(title, color), task_sessions(started_at, ended_at)")
      .eq("user_id", profile.id)
      .eq("scheduled_date", date)
      .order("title"),
    supabase.from("study_plans").select("id, title, start_date, end_date").eq("user_id", profile.id).order("start_date"),
    supabase.from("reflections").select("content, visibility").match({ user_id: profile.id, kst_date: date }).maybeSingle(),
    supabase
      .from("perspectives")
      .select("id, content, created_at, author_id, author:profiles!perspectives_author_id_fkey(display_name)")
      .match({ owner_id: profile.id, kst_date: date })
      .order("created_at"),
  ]);
  const rate = rateOf((tasks ?? []).map((t) => ({ ...t, scheduled_date: date })));
  // Preselect a plan whose range covers the date.
  const defaultPlan = plans?.find((p) => p.start_date <= date && date <= p.end_date)?.id ?? plans?.[0]?.id;

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 p-4">
      <nav aria-label="날짜 이동" className="flex items-center justify-between gap-2">
        <Link href={`/today?date=${addDays(date, -1)}`} className="rounded-md px-2 py-1 text-sm hover:bg-muted">← 전날</Link>
        <form className="flex items-center gap-1">
          <Input type="date" name="date" defaultValue={date} aria-label="날짜 선택" className="w-auto" />
          <Button type="submit" size="sm" variant="outline">이동</Button>
        </form>
        <Link href={`/today?date=${addDays(date, 1)}`} className="rounded-md px-2 py-1 text-sm hover:bg-muted">다음날 →</Link>
      </nav>

      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-bold">
          {date === today ? "오늘" : date.slice(5).replace("-", "/")} ({weekday(date)})
        </h1>
        {date !== today && <Link href="/today" className="text-sm underline">오늘로</Link>}
      </div>
      {date < today && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">지난 날짜를 기록하는 중입니다. 완료 처리하면 스트릭도 다시 계산됩니다.</p>}
      {future && <p className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-100">미래 날짜입니다. 할 일을 미리 계획할 수 있고, 완료는 당일부터 가능합니다.</p>}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-sm">
            <ProgressBar value={rate} label="이날 달성률" />
            <span className="shrink-0 tabular-nums">{pct(rate)}</span>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {tasks?.map((t) => <TaskItem key={t.id} task={t} future={future} isToday={date === today} />)}
          </ul>
          {tasks?.length === 0 && <p className="py-2 text-sm text-muted-foreground">이날 할 일이 없습니다.</p>}
        </CardContent>
      </Card>

      {!future && <Journal tasks={tasks ?? []} />}
      {!future && <ReflectionCard date={date} viewerId={profile.id} reflection={reflection} perspectives={perspectives ?? []} />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">할 일 추가</CardTitle>
        </CardHeader>
        <CardContent>
          {plans?.length ? (
            <form action={addTask} className="flex flex-col gap-2">
              <input type="hidden" name="date" value={date} />
              <select name="plan_id" aria-label="플랜" defaultValue={defaultPlan} className="h-9 rounded-md border border-input bg-transparent px-2 text-sm">
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
              <Input name="title" required maxLength={200} placeholder="예: Netzwerk A1 3과 단어 20개" aria-label="할 일" />
              <div className="flex gap-2">
                <Input name="target_minutes" type="number" min={0} max={1440} placeholder="목표 시간(분, 선택)" aria-label="목표 시간(분)" />
                <Button type="submit">추가</Button>
              </div>
            </form>
          ) : (
            <p className="text-sm">
              먼저 <Link href="/plans" className="underline">플랜</Link>을 만들어 주세요.
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
