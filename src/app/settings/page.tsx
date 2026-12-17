import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/auth-actions";
import { PushToggle } from "@/components/push-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile, ROLE_LABEL } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";

export default async function SettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const member = profile.group_members;

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm underline">← 홈</Link>
        <form action={logout}>
          <Button variant="outline" size="sm" type="submit">로그아웃</Button>
        </form>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>프로필</CardTitle>
          <p className="text-sm text-muted-foreground">
            {profile.email}
            {member && ` · ${member.study_groups?.name} · ${ROLE_LABEL[member.member_role]}`}
            {member?.is_leader && " · 그룹장"}
            {member?.is_content_admin && " · 자료 관리자"}
          </p>
        </CardHeader>
        <CardContent>
          <ProfileForm profile={profile} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>알림</CardTitle>
        </CardHeader>
        <CardContent>
          <PushToggle showTest />
        </CardContent>
      </Card>
    </main>
  );
}
