import { saveReflection } from "@/app/(app)/members/actions";
import { PerspectiveList, type Perspective } from "@/components/perspective-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { REFLECTION_VISIBILITY } from "@/lib/labels";

type Props = {
  date: string;
  viewerId: string;
  reflection: { content: string; visibility: string } | null;
  perspectives: Perspective[];
};

/** Own day: one-line reflection + the professor's perspectives on it. The reflection is shared with the professor or kept private; perspectives are professor ↔ student only. */
export function ReflectionCard({ date, viewerId, reflection, perspectives }: Props) {
  const current = reflection?.visibility ?? "professor";
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">한 줄 회고</CardTitle>
        <p className="text-xs text-muted-foreground">잘한 점·막힌 점·느낀 점, 무엇이든 한 줄이면 충분해요. 스터디원에게는 보이지 않아요. 비워서 저장하면 지워집니다.</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form action={saveReflection} className="flex flex-col gap-2">
          <input type="hidden" name="date" value={date} />
          <textarea
            name="content"
            defaultValue={reflection?.content ?? ""}
            rows={2}
            maxLength={500}
            placeholder="예: 듣기는 집중이 잘 됐는데 단어는 자꾸 미루게 된다."
            aria-label="한 줄 회고"
            className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <fieldset className="flex flex-wrap gap-3 text-xs">
              <legend className="sr-only">회고 공개 범위</legend>
              {Object.entries(REFLECTION_VISIBILITY).map(([value, label]) => (
                <label key={value} className="flex items-center gap-1">
                  <input type="radio" name="visibility" value={value} defaultChecked={current === value} />
                  {label}
                </label>
              ))}
            </fieldset>
            <Button type="submit" size="sm" variant="outline">저장</Button>
          </div>
        </form>

        {perspectives.length > 0 && (
          <section aria-label="받은 다른 시선" className="flex flex-col gap-2">
            <p className="text-sm font-medium">💬 받은 다른 시선</p>
            <PerspectiveList items={perspectives} viewerId={viewerId} />
          </section>
        )}
      </CardContent>
    </Card>
  );
}
