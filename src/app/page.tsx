import Link from "next/link";
import { redirect } from "next/navigation";
import { JoinGroupForm } from "@/components/auth-form";
import { PushToggle } from "@/components/push-toggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/supabase/server";
import { kstToday } from "@/lib/kst";

export default async function Home() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const member = profile.group_members;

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
        <nav className="flex gap-3 text-sm">
          {member && <Link href="/group" className="underline">그룹</Link>}
          <Link href="/settings" className="underline">설정</Link>
        </nav>
      </header>

      {member ? (
        <>
          <PushToggle />
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{member.study_groups?.name}</span> 대시보드는 다음 단계에서 준비됩니다.
          </p>
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>참여 중인 그룹이 없습니다</CardTitle>
            <p className="text-sm text-muted-foreground">그룹장에게 받은 초대 코드나 그룹 생성 코드를 입력하세요.</p>
          </CardHeader>
          <CardContent>
            <JoinGroupForm />
          </CardContent>
        </Card>
      )}
    </main>
  );
}
