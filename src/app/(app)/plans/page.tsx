import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { Heatmap, pct, ProgressBar, Stat } from "@/components/progress-widgets";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VISIBILITY } from "@/lib/labels";
import { getMyProgress } from "@/lib/my-progress";
import { formatDuration, rateOf } from "@/lib/progress";
import { createClient, requireMember } from "@/lib/supabase/server";
import { deletePlan } from "./actions";
import { PlanForm } from "./plan-form";

export default async function PlansPage() {
  const { profile } = await requireMember();
  const supabase = await createClient();
  const [{ data: plans }, p] = await Promise.all([
    supabase.from("study_plans").select("*").eq("user_id", profile.id).order("start_date"),
    getMyProgress(profile.id),
  ]);
  const tracks = [...new Set((plans ?? []).map((x) => x.track).filter((t): t is string => !!t))];

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 p-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-bold">내 진행도</h1>
        <Link href="/plans/roadmap" className="rounded-full bg-emerald-600 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-700">🗺 로드맵 보기</Link>
      </div>
      <section aria-label="진행 수치" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="오늘 달성률" value={pct(p.todayRate)} />
        <Stat label="최근 7일 달성률" value={pct(p.weekRate)} />
        <Stat label="전체 달성률" value={pct(p.overallRate)} sub="오늘까지 예정된 할 일 기준" />
        <Stat label="연속 학습일" value={`🔥 ${p.streak}일`} />
        <Stat label="누적 학습 시간" value={formatDuration(p.seconds)} />
      </section>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">최근 14일</CardTitle>
        </CardHeader>
        <CardContent>
          <Heatmap cells={p.heat} />
        </CardContent>
      </Card>

      <h2 className="mt-2 text-lg font-semibold">방학 플랜</h2>
      {plans?.length === 0 && <p className="text-sm text-muted-foreground">아직 플랜이 없습니다. 아래에서 첫 플랜을 만들어 보세요.</p>}
      {plans?.map((plan) => {
        const planTasks = p.tasks.filter((t) => t.plan_id === plan.id);
        const rate = rateOf(planTasks);
        const done = planTasks.filter((t) => t.is_completed).length;
        return (
          <Card key={plan.id} className="border-l-4" style={{ borderLeftColor: plan.color }}>
            <CardHeader>
              <CardTitle className="text-base">{plan.title}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {plan.track && `${plan.track} · `}{plan.start_date} ~ {plan.end_date} · {VISIBILITY[plan.visibility].label}
              </p>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {plan.description && <p className="text-sm">{plan.description}</p>}
              <div className="flex items-center gap-2 text-sm">
                <ProgressBar value={rate} label={`${plan.title} 진행률`} color={plan.color} />
                <span className="shrink-0 tabular-nums">
                  {done}/{planTasks.length} · {pct(rate)}
                </span>
              </div>
              <details>
                <summary className="cursor-pointer text-sm underline">수정</summary>
                <div className="mt-3">
                  <PlanForm plan={plan} defaultStart={p.today} tracks={tracks} />
                </div>
              </details>
              <form action={deletePlan}>
                <input type="hidden" name="id" value={plan.id} />
                <ConfirmButton variant="ghost" size="sm" className="text-destructive" message={`"${plan.title}" 플랜과 할 일 ${planTasks.length}개를 삭제할까요? 되돌릴 수 없습니다.`}>
                  플랜 삭제
                </ConfirmButton>
              </form>
            </CardContent>
          </Card>
        );
      })}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">새 플랜</CardTitle>
        </CardHeader>
        <CardContent>
          <PlanForm defaultStart={p.today} tracks={tracks} />
        </CardContent>
      </Card>
    </main>
  );
}
