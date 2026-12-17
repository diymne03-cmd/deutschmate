"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string } | undefined;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const field = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  const code = field(fd, "code").toUpperCase();
  const displayName = field(fd, "display_name");
  const email = field(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");

  if (!code) return { error: "초대 코드를 입력하세요." };
  if (displayName.length < 1 || displayName.length > 30) return { error: "이름은 1~30자로 입력하세요." };
  if (!EMAIL_RE.test(email)) return { error: "이메일 형식이 올바르지 않습니다." };
  if (password.length < 8) return { error: "비밀번호는 8자 이상이어야 합니다." };

  const admin = createAdminClient();

  // Claim the code atomically first, so one code can never create two accounts.
  const { data: invite } = await admin
    .from("invite_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("code", code)
    .is("used_at", null)
    .select()
    .maybeSingle();
  if (!invite) return { error: "유효하지 않거나 이미 사용된 초대 코드입니다." };

  const release = () => admin.from("invite_codes").update({ used_at: null, used_by: null }).eq("code", code);

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    await release();
    const taken = createError?.code === "email_exists" || /already/i.test(createError?.message ?? "");
    return { error: taken ? "이미 가입된 이메일입니다." : "가입에 실패했습니다. 잠시 후 다시 시도하세요." };
  }

  const userId = created.user.id;
  const { error: profileError } = await admin.from("profiles").insert({
    id: userId,
    email,
    display_name: displayName,
    role: invite.assigned_role,
    is_content_admin: invite.is_content_admin,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(userId);
    await release();
    return { error: "프로필 생성에 실패했습니다. 다시 시도하세요." };
  }
  await admin.from("invite_codes").update({ used_by: userId }).eq("code", code);

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email, password });
  redirect("/");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: field(fd, "email").toLowerCase(),
    password: String(fd.get("password") ?? ""),
  });
  if (error) return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
