"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { REMEMBER_COOKIE } from "@/lib/supabase/remember";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVALID_CODE = "유효하지 않거나 이미 사용된 초대 코드입니다.";
const NEED_GROUP_NAME = "새 그룹을 만드는 코드입니다. 그룹 이름을 입력하세요.";

const field = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();

/** Cheap pre-check so a wrong code never creates an auth user; redeem_invite re-checks atomically. */
async function checkCode(code: string, groupName: string): Promise<string | null> {
  if (!code) return "초대 코드를 입력하세요.";
  if (groupName.length > 40) return "그룹 이름은 40자 이하로 입력하세요.";
  const { data: invite } = await createAdminClient()
    .from("invite_codes")
    .select("group_id")
    .eq("code", code)
    .is("used_at", null)
    .maybeSingle();
  if (!invite) return INVALID_CODE;
  if (!invite.group_id && !groupName) return NEED_GROUP_NAME;
  return null;
}

function redeemError(message: string) {
  if (message.includes("invalid_code")) return INVALID_CODE;
  if (message.includes("group_name_required")) return NEED_GROUP_NAME;
  if (message.includes("group_members_user_id_key")) return "이미 다른 그룹에 속해 있습니다.";
  return "처리에 실패했습니다. 잠시 후 다시 시도하세요.";
}

async function signupInner(fd: FormData): Promise<FormState> {
  const code = field(fd, "code").toUpperCase();
  const groupName = field(fd, "group_name");
  const displayName = field(fd, "display_name");
  const email = field(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");

  if (displayName.length < 1 || displayName.length > 30) return { error: "이름은 1~30자로 입력하세요." };
  if (!EMAIL_RE.test(email)) return { error: "이메일 형식이 올바르지 않습니다." };
  if (password.length < 8) return { error: "비밀번호는 8자 이상이어야 합니다." };
  const codeError = await checkCode(code, groupName);
  if (codeError) return { error: codeError };

  const admin = createAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (createError || !created.user) {
    const taken = createError?.code === "email_exists" || /already/i.test(createError?.message ?? "");
    return { error: taken ? "이미 가입된 이메일입니다." : "가입에 실패했습니다. 잠시 후 다시 시도하세요." };
  }

  // One transaction: claim code, create profile (+ group for a creation code), add membership.
  const { error } = await admin.rpc("redeem_invite", {
    p_user_id: created.user.id,
    p_email: email,
    p_code: code,
    p_display_name: displayName,
    p_group_name: groupName,
  });
  if (error) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: redeemError(error.message) };
  }

  await setRemember(fd);
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email, password });
  redirect("/");
}

/** An existing account without a group (e.g. removed by a leader) joins or creates one with a new code. */
async function joinWithCodeInner(fd: FormData): Promise<FormState> {
  const code = field(fd, "code").toUpperCase();
  const groupName = field(fd, "group_name");
  const codeError = await checkCode(code, groupName);
  if (codeError) return { error: codeError };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: "로그인이 필요합니다." };
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();

  const { error } = await createAdminClient().rpc("redeem_invite", {
    p_user_id: user.id,
    p_email: user.email,
    p_code: code,
    p_display_name: profile?.display_name ?? user.email.split("@")[0].slice(0, 30),
    p_group_name: groupName,
  });
  if (error) return { error: redeemError(error.message) };
  revalidatePath("/", "layout");
  redirect("/");
}

/** Sets the marker before signing in so the new auth cookies get the right lifetime. */
async function setRemember(fd: FormData) {
  const store = await cookies();
  if (fd.get("remember") === "on") store.delete(REMEMBER_COOKIE);
  else store.set(REMEMBER_COOKIE, "0", { path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}

async function loginInner(fd: FormData): Promise<FormState> {
  await setRemember(fd);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: field(fd, "email").toLowerCase(),
    password: String(fd.get("password") ?? ""),
  });
  if (error) return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };
  redirect("/");
}

const KEEP = ["code", "group_name", "display_name", "email"] as const;
/** React 19 resets a form after its action; echo the non-secret fields back so an error doesn't wipe them. */
const keepValues = (fd: FormData, state: FormState): FormState =>
  state && { ...state, values: Object.fromEntries(KEEP.map((k) => [k, String(fd.get(k) ?? "")])) };

export async function signup(_: FormState, fd: FormData) {
  return keepValues(fd, await signupInner(fd));
}
export async function joinWithCode(_: FormState, fd: FormData) {
  return keepValues(fd, await joinWithCodeInner(fd));
}
export async function login(_: FormState, fd: FormData) {
  return keepValues(fd, await loginInner(fd));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(REMEMBER_COOKIE);
  redirect("/login");
}
