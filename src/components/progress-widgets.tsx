import type { HeatCell } from "@/lib/progress";

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border p-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xl font-bold tabular-nums">{value}</span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  );
}

export const pct = (v: number | null) => (v === null ? "–" : `${v}%`);

export function ProgressBar({ value, label, color }: { value: number | null; label: string; color?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value ?? 0}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${value ?? 0}%`, backgroundColor: color }} />
    </div>
  );
}

// Empty day = muted; otherwise 4 green steps by completion rate.
function cellClass(c: HeatCell) {
  if (c.rate === null) return "bg-muted";
  if (c.rate === 0) return "bg-emerald-100 dark:bg-emerald-950";
  if (c.rate < 50) return "bg-emerald-300 dark:bg-emerald-800";
  if (c.rate < 100) return "bg-emerald-500";
  return "bg-emerald-700 dark:bg-emerald-400";
}

/** 14-day grass: 2 rows × 7, oldest first. */
export function Heatmap({ cells }: { cells: HeatCell[] }) {
  return (
    <div>
      <ul className="grid grid-cols-7 gap-1.5" aria-label="최근 14일 학습 기록">
        {cells.map((c) => {
          const text = c.rate === null ? `${c.date}: 할 일 없음` : `${c.date}: ${c.done}/${c.total} 완료 (${c.rate}%)`;
          return (
            <li key={c.date} title={text} className={`flex aspect-square items-end justify-end rounded-md p-1 ${cellClass(c)}`}>
              <span className="sr-only">{text}</span>
              <span aria-hidden className="text-[10px] leading-none text-foreground/60">{Number(c.date.slice(8))}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-right text-[10px] text-muted-foreground">진할수록 달성률이 높습니다</p>
    </div>
  );
}
