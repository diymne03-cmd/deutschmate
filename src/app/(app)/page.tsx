import Link from "next/link";
import { redirect } from "next/navigation";
import { JoinGroupForm } from "@/components/auth-form";
import { NudgeButton } from "@/components/nudge-button";
import { pct, ProgressBar } from "@/components/progress-widgets";
import { PushToggle } from "@/components/push-toggle";
import { TaskItem } from "@/components/task-item";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays } from "@/lib/kst";
import { getMyProgress } from "@/lib/my-progress";
import { percent, streak } from "@/lib/progress";
import { createClient, getCurrentProfile, ROLE_LABEL } from "@/lib/supabase/server";

export default async function Home() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const member = profile.group_members;

  if (!member) {
    return (
      <main className="mx-auto flex max-w-lg flex-col gap-6 p-4">
        <Card>
          <CardHeader>
            <CardTitle>참여 중인 그룹이 없습니다</CardTitle>
            <p className="text-sm text-muted-foreground">그룹장에게 받은 초대 코드나 그룹 생성 코드를 입력하세요.</p>
          </CardHeader>
          <CardContent>
            <JoinGroupForm />
          </CardContent>
        </Card>
      </main>
    );
  }

  const p = await getMyProgress(profile.id);
  const supabase = await createClient();
  const [{ data: board }, { data: myToday }, { data: inbox }] = await Promise.all([
    supabase.rpc("group_board", { p_date: p.today }),
    supabase
      .from("plan_tasks")
      .select("id, title, is_completed, target_minutes, actual_minutes, note, study_plans(title, color), task_sessions(started_at, ended_at)")
      .eq("user_id", profile.id)
      .eq("scheduled_date", p.today)
      .order("title"),
    supabase
      .from("nudges")
      .select("id, kind, message, created_at, sender:profiles!nudges_sender_id_fkey(display_name)")
      .eq("receiver_id", profile.id)
      .gte("kst_date", addDays(p.today, -6))
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  // Board cards are for students (the professor follows along on their own dashboard).
  const mates = (board ?? []).filter((m) => m.user_id !== profile.id && m.member_role === "student");

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 p-4">
      <header className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-10 items-center justify-center rounded-full font-bold text-white"
          style={{ backgroundColor: profile.avatar_color }}
        >
          {profile.display_name.slice(0, 1)}
        </span>
        <div>
          <p className="font-semibold">Hallo, {profile.display_name}!</p>
          <p className="text-xs text-muted-foreground">
            {member.study_groups?.name} · {p.today} (KST)
          </p>
        </div>
      </header>

      <Card>
        <CardContent className="flex flex-col gap-3 pt-6">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs text-muted-foreground">오늘 달성률</p>
              <p className="text-3xl font-bold tabular-nums">{pct(p.todayRate)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">연속 학습일</p>
              <p className="text-3xl font-bold tabular-nums">🔥 {p.streak}</p>
            </div>
          </div>
          <ProgressBar value={p.todayRate} label="오늘 달성률" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">내 오늘 할 일</CardTitle>
          <Link href="/today" className="text-sm underline">관리</Link>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {myToday?.map((t) => <TaskItem key={t.id} task={t} future={false} isToday compact />)}
          </ul>
          {myToday?.length === 0 && (
            <p className="text-sm text-muted-foreground">
              오늘 할 일이 없습니다. <Link href="/today" className="underline">추가하기</Link>
            </p>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="board-title" className="flex flex-col gap-2">
        <h2 id="board-title" className="font-semibold">스터디원 현황</h2>
        {mates.length === 0 && <p className="text-sm text-muted-foreground">아직 다른 학생이 없습니다.</p>}
        {mates.map((m) => {
          const rate = percent(m.completed, m.total);
          const allDone = m.total > 0 && m.completed === m.total;
          const tasks = m.tasks as { title: string; done: boolean }[];
          return (
            <Card key={m.user_id}>
              <CardContent className="flex flex-col gap-3 pt-6">
                <div className="flex items-center gap-2">
                  <span aria-hidden className="size-8 rounded-full" style={{ backgroundColor: m.avatar_color }} />
                  <div className="flex-1">
                    <Link href={`/members/${m.user_id}`} className="font-medium hover:underline">
                      {m.display_name} {allDone && "🎉"} <span className="text-xs text-muted-foreground">›</span>
                    </Link>
                    <p className="text-xs text-muted-foreground">{ROLE_LABEL[m.member_role]}</p>
                  </div>
                  {m.numbers_visible && (
                    <div className="text-right text-sm tabular-nums">
                      <p>
                        {m.completed}/{m.total} · {pct(rate)}
                      </p>
                      <p className="text-xs text-muted-foreground">🔥 {streak(m.active_dates, p.today)}일</p>
                    </div>
                  )}
                </div>
                {m.numbers_visible ? (
                  <>
                    <ProgressBar value={rate} label={`${m.display_name} 오늘 달성률`} />
                    {tasks.length > 0 && (
                      <ul className="flex flex-col gap-1 text-sm">
                        {tasks.map((t, i) => (
                          <li key={i} className={t.done ? "text-muted-foreground line-through" : ""}>
                            {t.done ? "✓" : "○"} {t.title}
                          </li>
                        ))}
                      </ul>
                    )}
                    {m.total === 0 && <p className="text-sm text-muted-foreground">오늘 예정된 할 일이 없습니다.</p>}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">{m.has_plans ? "🔒 진행 상황 비공개" : "아직 플랜이 없습니다."}</p>
                )}
                <NudgeButton receiverId={m.user_id} name={m.display_name} kind={allDone ? "cheer" : "nudge"} />
              </CardContent>
            </Card>
          );
        })}
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">알림함 (최근 7일)</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2 text-sm">
            {inbox?.map((n) => (
              <li key={n.id}>
                {n.kind === "nudge" ? "👉" : "👏"} <span className="font-medium">{n.sender?.display_name}</span>: {n.message}
                <span className="ml-1 text-xs text-muted-foreground">
                  {new Date(n.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
          {inbox?.length === 0 && <p className="text-sm text-muted-foreground">받은 찌르기·응원이 없습니다.</p>}
        </CardContent>
      </Card>

      <PushToggle />
    </main>
  );
}
