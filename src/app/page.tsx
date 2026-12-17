import Link from "next/link";
import { redirect } from "next/navigation";
import { PushToggle } from "@/components/push-toggle";
import { getCurrentProfile } from "@/lib/supabase/server";
import { kstToday } from "@/lib/kst";

export default async function Home() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-6 p-4">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-10 items-center justify-center rounded-full font-bold text-white"
            style={{ backgroundColor: profile.avatar_color }}
          >
            {profile.display_name.slice(0, 1)}
          </span>
          <div>
            <p className="font-semibold">Hallo, {profile.display_name}!</p>
            <p className="text-xs text-muted-foreground">{kstToday()} (KST)</p>
          </div>
        </div>
        <Link href="/settings" className="text-sm underline">설정</Link>
      </header>
      <PushToggle />
      <p className="text-muted-foreground">대시보드는 다음 단계에서 준비됩니다.</p>
    </main>
  );
}
