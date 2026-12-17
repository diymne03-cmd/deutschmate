import Link from "next/link";
import { kstToday } from "@/lib/kst";
import { rateOf } from "@/lib/progress";
import { bottlenecks, monthSpan, monthsBetween, place, rows, seasonBands, textOn } from "@/lib/roadmap";
import { createClient, requireMember } from "@/lib/supabase/server";

const LABEL_W = "11rem";
const LANE_H = 2.25; // rem per lane

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Own roadmap, or a groupmate's (?user=) limited to the plans their visibility lets the viewer read (RLS). */
export default async function RoadmapPage({ searchParams }: { searchParams: Promise<{ user?: string }> }) {
  const { profile } = await requireMember();
  const requested = (await searchParams).user ?? "";
  const userId = UUID_RE.test(requested) ? requested : profile.id;
  const own = userId === profile.id;
  const supabase = await createClient();
  const [{ data }, { data: taskRows }, { data: who }] = await Promise.all([
    supabase.from("study_plans").select("id, title, track, start_date, end_date, color").eq("user_id", userId).order("start_date"),
    supabase.from("plan_tasks").select("plan_id, scheduled_date, is_completed, actual_minutes").eq("user_id", userId),
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
  ]);
  const plans = data ?? [];
  const tasks = taskRows ?? [];
  const today = kstToday();
  const owner = own ? "" : `${who?.display_name ?? ""}님의 `;

  if (plans.length === 0) {
    return (
      <main className="mx-auto flex max-w-lg flex-col gap-4 p-4">
        <h1 className="text-xl font-bold">{owner}로드맵</h1>
        <p className="text-sm text-muted-foreground">
          {own ? (
            <>
              플랜이 없습니다. <Link href="/plans" className="underline">플랜</Link>을 만들고 &lsquo;트랙&rsquo;을 지정하면 같은 트랙끼리 한 줄에 표시됩니다.
            </>
          ) : (
            "볼 수 있는 플랜이 없습니다."
          )}
        </p>
      </main>
    );
  }

  const first = plans.reduce((m, x) => (x.start_date < m ? x.start_date : m), plans[0].start_date);
  const last = plans.reduce((m, x) => (x.end_date > m ? x.end_date : m), plans[0].end_date);
  const months = monthsBetween(first, last); // shortcut: capped at 24 months, later plans are clipped
  const span = monthSpan(months);
  const todayPos = place({ start_date: today, end_date: today }, span);
  const grid = { gridTemplateColumns: `${LABEL_W} repeat(${months.length}, minmax(3.5rem, 1fr))` };
  const lines = { gridColumn: `2 / span ${months.length}` };
  const rate = (planId: string) => rateOf(tasks.filter((t) => t.plan_id === planId));
  const crunch = bottlenecks(plans, months);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h1 className="text-xl font-bold">
          {months[0].slice(0, 4)}
          {months[0].slice(0, 4) !== months[months.length - 1].slice(0, 4) && `–${months[months.length - 1].slice(0, 4)}`} {owner}통합 로드맵
        </h1>
        {own ? (
          <Link href="/plans" className="text-sm underline">플랜 편집</Link>
        ) : (
          <Link href={`/members/${userId}`} className="text-sm underline">← {who?.display_name}님의 하루</Link>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card p-3">
        <div className="grid gap-y-1.5 text-sm" style={{ ...grid, minWidth: `calc(${LABEL_W} + ${months.length * 3.5}rem)` }}>
          {/* season bands */}
          <div />
          {seasonBands(months).map((b, i) => (
            <div
              key={i}
              style={{ gridColumn: `span ${b.span}` }}
              className={`mx-0.5 rounded-md border py-1 text-center text-xs font-medium ${
                b.vacation ? "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200" : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
              }`}
            >
              {b.label}
            </div>
          ))}

          {/* month header */}
          <div className="rounded-md bg-emerald-950 px-2 py-1.5 text-xs font-semibold text-white">트랙 / 목표</div>
          {months.map((m, i) => (
            <div key={m} className={`mx-0.5 rounded-md py-1.5 text-center text-xs font-semibold text-white ${m === today.slice(0, 7) ? "bg-emerald-600" : "bg-emerald-900"}`}>
              {i === 0 || m.endsWith("-01") ? `${m.slice(2, 4)}.${m.slice(5)}` : `${m.slice(5)}월`}
            </div>
          ))}

          {/* rows */}
          {rows(plans).map((row) => (
            <div key={row.label + row.bars[0].bar.id} className="contents">
              <div className="flex items-center rounded-md bg-muted/50 px-2 py-1 font-medium leading-tight">{row.label}</div>
              <div className="relative rounded-md" style={{ ...lines, height: `${row.lanes * LANE_H + 0.5}rem` }}>
                {/* month cells, vacation shaded */}
                <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }} aria-hidden>
                  {months.map((m) => (
                    <div key={m} className={`border-l border-border/60 ${seasonBands([m])[0].vacation ? "bg-amber-50/60 dark:bg-amber-950/30" : ""}`} />
                  ))}
                </div>
                {row.bars.map(({ bar, lane }) => {
                  const pos = place(bar, span);
                  if (!pos) return null;
                  const r = rate(bar.id);
                  return (
                    <div
                      key={bar.id}
                      title={`${bar.title} · ${bar.start_date} ~ ${bar.end_date}${r === null ? "" : ` · ${r}%`}`}
                      className="absolute flex items-center justify-center overflow-hidden rounded-full px-2 text-xs font-semibold whitespace-nowrap shadow-sm"
                      style={{
                        left: `${pos.left}%`,
                        width: `${pos.width}%`,
                        top: `${lane * LANE_H + 0.25}rem`,
                        height: `${LANE_H - 0.35}rem`,
                        backgroundColor: bar.color,
                        color: textOn(bar.color),
                      }}
                    >
                      <span className="truncate">
                        {bar.title}
                        {r !== null && <span className="ml-1 opacity-80">{r}%</span>}
                      </span>
                    </div>
                  );
                })}
                {todayPos && (
                  <div className="absolute inset-y-0 w-0.5 bg-red-500/70" style={{ left: `${todayPos.left}%` }} aria-hidden />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        <span className="mr-1 inline-block h-3 w-0.5 bg-red-500/70 align-middle" aria-hidden />
        오늘 · 막대의 %는 할 일 달성률 · 노란 칸은 방학
      </p>

      <section aria-label="병목 구간" className="flex flex-col gap-2 rounded-xl bg-emerald-950 p-4 text-sm text-emerald-50 sm:flex-row sm:items-center sm:gap-4">
        <span className="shrink-0 self-start rounded-full bg-amber-500 px-4 py-1.5 font-semibold text-emerald-950">핵심 병목 관리</span>
        {crunch.length === 0 ? (
          <p>동시에 3개 이상 겹치는 달이 없습니다. 일정이 고르게 분산되어 있어요.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {crunch.map((c) => (
              <li key={c.month}>
                <span className="font-semibold">{+c.month.slice(5)}월 ({c.titles.length}개 겹침)</span> {c.titles.join(" · ")}
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
