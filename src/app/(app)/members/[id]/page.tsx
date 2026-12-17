import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PerspectiveList, type Perspective } from "@/components/perspective-list";
import { pct, ProgressBar } from "@/components/progress-widgets";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, isValidDate, kstToday } from "@/lib/kst";
import { percent, rateOf, streak } from "@/lib/progress";
import { createClient, requireMember, ROLE_LABEL } from "@/lib/supabase/server";
import { addPerspective } from "../actions";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Someone else's day, as far as their visibility settings allow — and a place to leave a perspective. */
export default async function MemberDayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ date?: string }> }) {
  const { profile, member } = await requireMember();
  const isProfessor = member.member_role === "professor";
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const today = kstToday();
  const requested = (await searchParams).date ?? "";
  const date = isValidDate(requested) && requested <= today ? requested : today;
  if (id === profile.id) redirect(`/today?date=${date}`);

  const supabase = await createClient();
  const [{ data: who }, { data: board }, { data: reflection }, { data: mine }, { data: plans }, { data: planTasks }] = await Promise.all([
    supabase.from("profiles").select("display_name, avatar_color, group_members(member_role)").eq("id", id).maybeSingle(),
    supabase.rpc("group_board", { p_date: date }),
    supabase.from("reflections").select("content").match({ user_id: id, kst_date: date }).maybeSingle(),
    supabase
      .from("perspectives")
      .select("id, content, created_at, author_id, author:profiles!perspectives_author_id_fkey(display_name)")
      .match({ owner_id: id, kst_date: date })
      .order("created_at"),
    // RLS: groupmates see public plans; the professor also sees progress_only / professor_only.
    supabase.from("study_plans").select("id, title, track, start_date, end_date, color").eq("user_id", id).order("start_date"),
    supabase.from("plan_tasks").select("plan_id, is_completed, scheduled_date, actual_minutes").eq("user_id", id),
  ]);
  if (!who) notFound(); // not in my group (RLS hides the profile)
  const row = board?.find((r) => r.user_id === id);
  const tasks = (row?.tasks ?? []) as { title: string; done: boolean }[];
  const rate = row ? percent(row.completed, row.total) : null;

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 p-4">
      <header className="flex items-center gap-3">
        <span aria-hidden className="flex size-10 items-center justify-center rounded-full font-bold text-white" style={{ backgroundColor: who.avatar_color }}>
          {who.display_name.slice(0, 1)}
        </span>
        <div className="flex-1">
          <h1 className="font-semibold">{who.display_name}님의 하루</h1>
          <p className="text-xs text-muted-foreground">
            {who.group_members ? ROLE_LABEL[who.group_members.member_role] : ""}
            {row?.numbers_visible && ` · 🔥 ${streak(row.active_dates, today)}일 연속`}
          </p>
        </div>
        <Link href={`/plans/roadmap?user=${id}`} className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700">
          🗺 로드맵
        </Link>
      </header>

      <nav aria-label="날짜 이동" className="flex items-center justify-between text-sm">
        <Link href={`/members/${id}?date=${addDays(date, -1)}`} className="rounded-md px-2 py-1 hover:bg-muted">← 전날</Link>
        <span className="font-medium">{date === today ? "오늘" : date}</span>
        {date < today ? (
          <Link href={`/members/${id}?date=${addDays(date, 1)}`} className="rounded-md px-2 py-1 hover:bg-muted">다음날 →</Link>
        ) : (
          <span className="px-2 py-1 text-muted-foreground/40">다음날 →</span>
        )}
      </nav>

      <Card>
        <CardContent className="flex flex-col gap-3 pt-6">
          {row?.numbers_visible ? (
            <>
              <div className="flex items-center gap-2 text-sm">
                <ProgressBar value={rate} label="이날 달성률" />
                <span className="shrink-0 tabular-nums">
                  {row.completed}/{row.total} · {pct(rate)}
                </span>
              </div>
              {tasks.length > 0 && (
                <ul className="flex flex-col gap-1 text-sm">
                  {tasks.map((t, i) => (
                    <li key={i} className={t.done ? "text-muted-foreground line-through" : ""}>
                      {t.done ? "✓" : "○"} {t.title}
                    </li>
                  ))}
                </ul>
              )}
              {row.total === 0 && <p className="text-sm text-muted-foreground">이날 예정된 할 일이 없습니다.</p>}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{row?.has_plans ? "🔒 진행 상황 비공개" : "아직 플랜이 없습니다."}</p>
          )}
          {reflection && (
            <blockquote className="border-l-4 border-emerald-400 pl-3 text-sm">
              <p className="text-xs text-muted-foreground">한 줄 회고 · 🔒 교수님과 {who.display_name}님만</p>
              <p className="whitespace-pre-wrap">{reflection.content}</p>
            </blockquote>
          )}
        </CardContent>
      </Card>

      {plans && plans.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">플랜</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {plans.map((pl) => {
                const r = rateOf((planTasks ?? []).filter((t) => t.plan_id === pl.id));
                return (
                  <li key={pl.id} className="flex flex-col gap-1 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="truncate">{pl.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {pl.start_date.slice(5)} ~ {pl.end_date.slice(5)}
                      </span>
                    </div>
                    <ProgressBar value={r} label={`${pl.title} 진행률`} color={pl.color} />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Only the professor leaves perspectives (RLS enforces it); other students never see them. */}
      {isProfessor && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">💬 다른 시선 남기기</CardTitle>
            <p className="text-xs text-muted-foreground">
              조언이나 정답 대신, 교수님이 본 다른 각도를 나눠 주세요. {who.display_name}님만 볼 수 있어요.
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <PerspectiveList items={(mine ?? []) as Perspective[]} viewerId={profile.id} />
            <form action={addPerspective} className="flex flex-col gap-2">
              <input type="hidden" name="owner_id" value={id} />
              <input type="hidden" name="date" value={date} />
              <textarea
                name="content"
                required
                maxLength={300}
                rows={2}
                placeholder="예: 시간이 줄어든 날인데 회고는 오히려 가벼워 보여요. 쉬어 가는 날이었을까요?"
                aria-label={`${who.display_name}님의 하루에 다른 시선 남기기`}
                className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              />
              <Button type="submit" size="sm" className="self-end bg-emerald-600 text-white hover:bg-emerald-700">남기기</Button>
            </form>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
