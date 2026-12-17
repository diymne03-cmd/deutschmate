"use server";

// Leader actions. Permission is enforced by RLS / column grants / transfer_leadership();
// these only validate input. A non-leader's call changes 0 rows.
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// 32 symbols divide 256 evenly → no modulo bias; no 0/O/1/I to avoid misreading.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
function uuid(fd: FormData, k: string) {
  const v = text(fd, k);
  if (!UUID_RE.test(v)) throw new Error("invalid id");
  return v;
}
function role(fd: FormData) {
  const v = text(fd, "member_role");
  if (v !== "student" && v !== "professor") throw new Error("invalid role");
  return v;
}
function must<T extends { error: { message: string } | null }>(res: T) {
  if (res.error) throw new Error(res.error.message);
  revalidatePath("/group");
}

export async function renameGroup(fd: FormData) {
  const name = text(fd, "name");
  if (name.length < 1 || name.length > 40) throw new Error("그룹 이름은 1~40자");
  const supabase = await createClient();
  must(await supabase.from("study_groups").update({ name }).eq("id", uuid(fd, "group_id")));
  revalidatePath("/", "layout");
}

export async function createInvite(fd: FormData) {
  const supabase = await createClient();
  const { data: groupId } = await supabase.rpc("my_group_id");
  if (!groupId) throw new Error("no group");
  must(
    await supabase.from("invite_codes").insert({
      code: Array.from(randomBytes(10), (b) => ALPHABET[b % 32]).join(""),
      group_id: groupId,
      assigned_role: role(fd),
      is_content_admin: fd.get("is_content_admin") === "on",
      label: text(fd, "label").slice(0, 40) || "초대",
    }),
  );
}

export async function revokeInvite(fd: FormData) {
  const supabase = await createClient();
  must(await supabase.from("invite_codes").delete().eq("code", text(fd, "code")));
}

export async function updateMember(fd: FormData) {
  const supabase = await createClient();
  must(
    await supabase
      .from("group_members")
      .update({ member_role: role(fd), is_content_admin: fd.get("is_content_admin") === "on" })
      .eq("user_id", uuid(fd, "user_id")),
  );
}

export async function removeMember(fd: FormData) {
  const supabase = await createClient();
  must(await supabase.from("group_members").delete().eq("user_id", uuid(fd, "user_id")));
}

export async function transferLeadership(fd: FormData) {
  const supabase = await createClient();
  must(await supabase.rpc("transfer_leadership", { p_new_leader: uuid(fd, "user_id") }));
}
