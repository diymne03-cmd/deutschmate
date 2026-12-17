import { deletePerspective } from "@/app/(app)/members/actions";
import { ConfirmButton } from "@/components/confirm-button";

export type Perspective = { id: string; content: string; created_at: string; author_id: string; author: { display_name: string } | null };

const when = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** Perspectives on a day (professor → that student only). The owner and the author may remove one (RLS enforces the same). */
export function PerspectiveList({ items, viewerId }: { items: Perspective[]; viewerId: string }) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((p) => (
        <li key={p.id} className="flex items-start gap-2 rounded-lg border-l-4 border-emerald-300 bg-emerald-50/60 px-3 py-2 text-sm dark:border-emerald-700 dark:bg-emerald-950/40">
          <div className="min-w-0 flex-1">
            <p className="whitespace-pre-wrap break-words">{p.content}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {p.author?.display_name} · {when(p.created_at)}
            </p>
          </div>
          <form action={deletePerspective}>
            <input type="hidden" name="id" value={p.id} />
            <ConfirmButton size="sm" variant="ghost" className="h-auto px-1 py-0 text-xs text-muted-foreground" message="이 시선을 지울까요?">
              {p.author_id === viewerId ? "거두기" : "지우기"}
            </ConfirmButton>
          </form>
        </li>
      ))}
    </ul>
  );
}
