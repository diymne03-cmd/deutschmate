import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Tables } from "@/lib/database.types";
import { kstToday } from "@/lib/kst";
import { createClient, requireMember } from "@/lib/supabase/server";
import { deleteAnnouncement, togglePin } from "./actions";
import { AnnouncementForm } from "./announcement-form";

type Item = Tables<"announcements"> & { author: { display_name: string } | null };
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string; cat?: string }>;
}) {
  const { isStaff } = await requireMember();
  const sp = await searchParams;
  const today = kstToday();
  const view = sp.view === "calendar" ? "calendar" : "list";
  const month = sp.month && MONTH_RE.test(sp.month) ? sp.month : today.slice(0, 7);
  const cat = sp.cat === "notice" || sp.cat === "schedule" ? sp.cat : "all";

  const supabase = await createClient();
  const { data } = await supabase
    .from("announcements")
    .select("*, author:profiles!announcements_author_id_fkey(display_name)")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });
  const items = (data ?? []) as Item[];
  const listed = items.filter((a) => cat === "all" || a.category === cat);

  const tab = (href: string, label: string, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined} className={`rounded-full px-3 py-1 text-sm ${active ? "bg-foreground text-background" : "bg-muted"}`}>
      {label}
    </Link>
  );

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 p-4">
      <h1 className="text-xl font-bold">공지 · 일정</h1>
      <nav aria-label="보기 전환" className="flex flex-wrap gap-2">
        {tab("/announcements", "전체", view === "list" && cat === "all")}
        {tab("/announcements?cat=notice", "공지", view === "list" && cat === "notice")}
        {tab("/announcements?cat=schedule", "일정", view === "list" && cat === "schedule")}
        {tab(`/announcements?view=calendar&month=${month}`, "📅 월간", view === "calendar")}
      </nav>

      {view === "calendar" ? (
        <MonthCalendar month={month} today={today} items={items.filter((a) => a.event_date?.startsWith(month))} />
      ) : (
        <ul className="flex flex-col gap-3">
          {listed.map((a) => (
            <li key={a.id}>
              <Card className={a.is_pinned ? "border-amber-400" : undefined}>
                <CardHeader>
                  <CardTitle className="text-base">
                    {a.is_pinned && <span aria-label="고정됨">📌 </span>}
                    {a.category === "schedule" ? "📅 " : ""}
                    {a.title}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {a.author?.display_name} · {new Date(a.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}
                    {a.event_date && ` · 일시 ${a.event_date}${a.event_time ? ` ${a.event_time}` : ""}`}
                  </p>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {a.content && <p className="whitespace-pre-wrap text-sm">{a.content}</p>}
                  {isStaff && (
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={togglePin}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="pinned" value={a.is_pinned ? "1" : "0"} />
                        <Button type="submit" size="sm" variant="outline">{a.is_pinned ? "고정 해제" : "📌 고정"}</Button>
                      </form>
                      <form action={deleteAnnouncement}>
                        <input type="hidden" name="id" value={a.id} />
                        <ConfirmButton size="sm" variant="ghost" className="text-destructive" message={`"${a.title}"을(를) 삭제할까요?`}>삭제</ConfirmButton>
                      </form>
                      <details className="w-full">
                        <summary className="cursor-pointer text-sm underline">수정</summary>
                        <div className="mt-3">
                          <AnnouncementForm item={a} />
                        </div>
                      </details>
                    </div>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
          {listed.length === 0 && <li className="text-sm text-muted-foreground">아직 등록된 글이 없습니다.</li>}
        </ul>
      )}

      {isStaff && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">새 공지 · 일정</CardTitle>
          </CardHeader>
          <CardContent>
            <AnnouncementForm />
          </CardContent>
        </Card>
      )}
    </main>
  );
}

function MonthCalendar({ month, today, items }: { month: string; today: string; items: Item[] }) {
  const [y, m] = month.split("-").map(Number);
  const startDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array<null>(startDow).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];

  return (
    <section aria-label={`${y}년 ${m}월 일정`} className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <Link href={`/announcements?view=calendar&month=${shiftMonth(month, -1)}`} className="px-2 text-sm">← 이전 달</Link>
        <p className="font-semibold">{y}년 {m}월</p>
        <Link href={`/announcements?view=calendar&month=${shiftMonth(month, 1)}`} className="px-2 text-sm">다음 달 →</Link>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground" aria-hidden>
        {["일", "월", "화", "수", "목", "금", "토"].map((d) => <span key={d}>{d}</span>)}
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (d === null) return <li key={`pad-${i}`} aria-hidden />;
          const date = `${month}-${String(d).padStart(2, "0")}`;
          const events = items.filter((a) => a.event_date === date);
          return (
            <li key={date} className={`min-h-16 rounded-md border p-1 text-left text-[11px] ${date === today ? "border-foreground" : ""}`}>
              <span className="font-medium">{d}</span>
              {events.map((e) => (
                <p key={e.id} className="truncate rounded bg-sky-100 px-1 dark:bg-sky-900" title={`${e.event_time ?? ""} ${e.title}`}>
                  {e.event_time && `${e.event_time} `}
                  {e.title}
                </p>
              ))}
            </li>
          );
        })}
      </ol>
      {items.length === 0 && <p className="text-sm text-muted-foreground">이 달에는 일정이 없습니다.</p>}
    </section>
  );
}
