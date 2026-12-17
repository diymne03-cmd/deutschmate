// Gantt math for the plan roadmap. Dates are KST "YYYY-MM-DD"; months are "YYYY-MM".
import { addDays } from "@/lib/kst";

export type Bar = { id: string; title: string; track: string | null; start_date: string; end_date: string; color: string };

const dayNum = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000;

export function monthsBetween(from: string, to: string, max = 24): string[] {
  const out: string[] = [];
  let y = +from.slice(0, 4);
  let m = +from.slice(5, 7);
  while (out.length < max) {
    const ym = `${y}-${String(m).padStart(2, "0")}`;
    if (ym > to.slice(0, 7)) break;
    out.push(ym);
    if (++m > 12) [y, m] = [y + 1, 1];
  }
  return out;
}

/** First day of the first month … last day of the last month. */
export function monthSpan(months: string[]) {
  const last = months[months.length - 1];
  const [y, m] = last.split("-").map(Number);
  return { start: `${months[0]}-01`, end: addDays(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`, -1) };
}

/** Left/width in % of [start, end] (inclusive days), clipped to the span. null when outside it. */
export function place(bar: { start_date: string; end_date: string }, span: { start: string; end: string }) {
  const total = dayNum(span.end) - dayNum(span.start) + 1;
  const a = Math.max(dayNum(bar.start_date), dayNum(span.start));
  const b = Math.min(dayNum(bar.end_date), dayNum(span.end));
  if (b < a) return null;
  return { left: ((a - dayNum(span.start)) / total) * 100, width: ((b - a + 1) / total) * 100 };
}

/** Rows by track (untracked plans get their own row), each with bars stacked into non-overlapping lanes. */
export function rows<B extends Bar>(bars: B[]) {
  const byTrack = new Map<string, B[]>();
  for (const b of [...bars].sort((x, y) => x.start_date.localeCompare(y.start_date))) {
    const key = b.track?.trim() || `\u0000${b.id}`;
    byTrack.set(key, [...(byTrack.get(key) ?? []), b]);
  }
  return [...byTrack.values()].map((list) => {
    const laneEnds: string[] = [];
    const placed = list.map((b) => {
      let lane = laneEnds.findIndex((end) => end < b.start_date);
      if (lane === -1) lane = laneEnds.push("") - 1;
      laneEnds[lane] = b.end_date;
      return { bar: b, lane };
    });
    return { label: list[0].track?.trim() || list[0].title, bars: placed, lanes: laneEnds.length };
  });
}

/** Korean academic seasons by month; vacation months are shaded. */
export function season(month: string): { label: string; vacation: boolean } {
  const m = +month.slice(5, 7);
  if (m === 12 || m <= 2) return { label: "겨울방학", vacation: true };
  if (m <= 6) return { label: "1학기", vacation: false };
  if (m <= 8) return { label: "여름방학", vacation: true };
  return { label: "2학기", vacation: false };
}

/** Consecutive months with the same season → header bands. */
export function seasonBands(months: string[]) {
  const bands: { label: string; vacation: boolean; span: number }[] = [];
  for (const m of months) {
    const s = season(m);
    const last = bands[bands.length - 1];
    if (last && last.label === s.label) last.span++;
    else bands.push({ ...s, span: 1 });
  }
  return bands;
}

/** The `top` busiest months with at least `min` plans running at once, in calendar order. */
export function bottlenecks<B extends Bar>(bars: B[], months: string[], min = 3, top = 3) {
  return months
    .map((m) => {
      const { start, end } = monthSpan([m]);
      return { month: m, titles: bars.filter((b) => b.start_date <= end && b.end_date >= start).map((b) => b.title) };
    })
    .filter((x) => x.titles.length >= min)
    .sort((a, b) => b.titles.length - a.titles.length || a.month.localeCompare(b.month))
    .slice(0, top)
    .sort((a, b) => a.month.localeCompare(b.month));
}

/** Dark or white text for a hex background. */
export function textOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6 ? "#052e16" : "#ffffff";
}
