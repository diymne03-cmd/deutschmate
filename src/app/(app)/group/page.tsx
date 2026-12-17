import Link from "next/link";
import { redirect } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient, getCurrentProfile, ROLE_LABEL } from "@/lib/supabase/server";
import { createInvite, removeMember, renameGroup, revokeInvite, transferLeadership, updateMember } from "./actions";

const selectClass = "h-9 rounded-md border border-input bg-transparent px-2 text-sm";

function RoleSelect({ defaultValue }: { defaultValue?: string }) {
  return (
    <select name="member_role" aria-label="역할" defaultValue={defaultValue ?? "student"} className={selectClass}>
      <option value="student">학생</option>
      <option value="professor">교수님</option>
    </select>
  );
}

export default async function GroupPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const me = profile.group_members;
  if (!me) redirect("/");

  const supabase = await createClient();
  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase
      .from("group_members")
      .select("user_id, member_role, is_content_admin, is_leader, joined_at, profiles(display_name, avatar_color)")
      .order("joined_at"),
    me.is_leader
      ? supabase.from("invite_codes").select("code, label, assigned_role, is_content_admin, used_at, created_at").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 p-4">
      <Link href="/" className="text-sm underline">← 홈</Link>

      <Card>
        <CardHeader>
          <CardTitle>{me.study_groups?.name}</CardTitle>
          <p className="text-sm text-muted-foreground">멤버 {members?.length ?? 0}명</p>
        </CardHeader>
        {me.is_leader && (
          <CardContent>
            <form action={renameGroup} className="flex gap-2">
              <input type="hidden" name="group_id" value={me.group_id} />
              <Input name="name" aria-label="그룹 이름" defaultValue={me.study_groups?.name} maxLength={40} required />
              <Button type="submit" variant="outline">이름 변경</Button>
            </form>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>멤버</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {members?.map((m) => {
            const isMe = m.user_id === profile.id;
            return (
              <div key={m.user_id} className="flex flex-col gap-2 py-3">
                <div className="flex items-center gap-2">
                  <span aria-hidden className="size-6 rounded-full" style={{ backgroundColor: m.profiles?.avatar_color }} />
                  <span className="font-medium">{m.profiles?.display_name}</span>
                  {isMe && <span className="text-xs text-muted-foreground">(나)</span>}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {ROLE_LABEL[m.member_role]}
                    {m.is_leader && " · 👑 그룹장"}
                    {m.is_content_admin && " · 자료 관리자"}
                  </span>
                </div>
                {me.is_leader && (
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={updateMember} className="flex items-center gap-2">
                      <input type="hidden" name="user_id" value={m.user_id} />
                      <RoleSelect defaultValue={m.member_role} />
                      <label className="flex items-center gap-1 text-sm">
                        <input type="checkbox" name="is_content_admin" defaultChecked={m.is_content_admin} />
                        자료 관리자
                      </label>
                      <Button type="submit" size="sm" variant="outline">저장</Button>
                    </form>
                    {!isMe && (
                      <>
                        <form action={transferLeadership}>
                          <input type="hidden" name="user_id" value={m.user_id} />
                          <ConfirmButton size="sm" variant="secondary" message={`${m.profiles?.display_name}님에게 그룹장을 넘길까요? 나는 일반 멤버가 됩니다.`}>
                            그룹장 위임
                          </ConfirmButton>
                        </form>
                        <form action={removeMember}>
                          <input type="hidden" name="user_id" value={m.user_id} />
                          <ConfirmButton size="sm" variant="destructive" message={`${m.profiles?.display_name}님을 그룹에서 내보낼까요?`}>
                            내보내기
                          </ConfirmButton>
                        </form>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {me.is_leader && (
        <Card>
          <CardHeader>
            <CardTitle>초대 코드</CardTitle>
            <p className="text-sm text-muted-foreground">코드는 한 번만 쓸 수 있습니다. 받는 사람의 역할을 정해서 발급하세요.</p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form action={createInvite} className="flex flex-wrap items-center gap-2">
              <Input name="label" aria-label="메모" placeholder="메모 (예: 학생2)" maxLength={40} className="w-36" />
              <RoleSelect />
              <label className="flex items-center gap-1 text-sm">
                <input type="checkbox" name="is_content_admin" />
                자료 관리자
              </label>
              <Button type="submit" size="sm">코드 발급</Button>
            </form>
            <ul className="flex flex-col divide-y">
              {invites?.map((inv) => (
                <li key={inv.code} className="flex items-center gap-2 py-2 text-sm">
                  <code className={`rounded bg-muted px-2 py-1 font-mono select-all ${inv.used_at ? "line-through opacity-50" : ""}`}>
                    {inv.code}
                  </code>
                  <span className="text-muted-foreground">
                    {inv.label} · {ROLE_LABEL[inv.assigned_role]}
                    {inv.is_content_admin && " · 관리자"}
                    {inv.used_at && " · 사용됨"}
                  </span>
                  {!inv.used_at && (
                    <form action={revokeInvite} className="ml-auto">
                      <input type="hidden" name="code" value={inv.code} />
                      <Button type="submit" size="sm" variant="ghost">취소</Button>
                    </form>
                  )}
                </li>
              ))}
              {invites?.length === 0 && <li className="py-2 text-sm text-muted-foreground">발급한 코드가 없습니다.</li>}
            </ul>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
