"use server";

// Staff-only writes are enforced by RLS (professor / content admin / leader, own group); this validates and sends push.
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/auth-actions";
import { isValidDate } from "@/lib/kst";
import { sendPushToUsers } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function parse(fd: FormData) {
  const title = text(fd, "title");
  const content = text(fd, "content");
  const category = text(fd, "category");
  const event_date = text(fd, "event_date") || null;
  const event_time = text(fd, "event_time") || null;
  if (title.length < 1 || title.length > 200) return { error: "제목은 1~200자로 입력하세요." };
  if (content.length > 5000) return { error: "내용은 5000자 이하로 입력하세요." };
  if (category !== "notice" && category !== "schedule") return { error: "분류를 선택하세요." };
  if (event_date && !isValidDate(event_date)) return { error: "날짜를 확인하세요." };
  if (event_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(event_time)) return { error: "시간을 확인하세요." };
  if (category === "schedule" && !event_date) return { error: "일정에는 날짜가 필요합니다." };
  return { row: { title, content, category, event_date, event_time, is_pinned: fd.get("is_pinned") === "on" } };
}

export async function saveAnnouncement(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = parse(fd);
  // React 19 resets the form after an action; echo the input so the user doesn't retype it.
  if (!parsed.row) return { error: parsed.error, values: Object.fromEntries([...fd].map(([k, v]) => [k, String(v)])) };
  const id = text(fd, "id");
  const supabase = await createClient();

  if (id) {
    const { data, error } = await supabase.from("announcements").update(parsed.row).eq("id", id).select("id");
    if (error || !data?.length) return { error: "수정 권한이 없거나 실패했습니다." };
    revalidatePath("/announcements");
    return { ok: "수정했습니다." };
  }

  const { error } = await supabase.from("announcements").insert(parsed.row);
  if (error) return { error: "등록 권한이 없거나 실패했습니다." };
  revalidatePath("/announcements");

  if (fd.get("push") !== "on") return { ok: "등록했습니다." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: groupId } = await supabase.rpc("my_group_id");
  const { data: members } = await createAdminClient().from("group_members").select("user_id").eq("group_id", groupId!);
  const urgent = fd.get("urgent") === "on";
  const r = await sendPushToUsers(
    (members ?? []).map((m) => m.user_id).filter((uid) => uid !== user?.id),
    {
      title: `${parsed.row.category === "schedule" ? "📅 새 일정" : "📢 새 공지"}${urgent ? " (긴급)" : ""}`,
      body: parsed.row.title,
      url: "/announcements",
      tag: "announcement",
    },
    { respectQuietHours: !urgent },
  );
  return { ok: `등록하고 알림을 보냈습니다 (기기 ${r.sent}대${r.skippedQuiet ? `, 방해금지 ${r.skippedQuiet}명 제외` : ""}).` };
}

export async function deleteAnnouncement(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("announcements").delete().eq("id", text(fd, "id"));
  if (error) throw new Error(error.message);
  revalidatePath("/announcements");
}

export async function addComment(fd: FormData) {
  const content = text(fd, "content");
  if (content.length < 1 || content.length > 1000) throw new Error("댓글은 1~1000자");
  const supabase = await createClient();
  // RLS: only on announcements of the caller's own group, as themself.
  const { error } = await supabase.from("announcement_comments").insert({ announcement_id: text(fd, "announcement_id"), content });
  if (error) throw new Error(error.message);
  revalidatePath("/announcements");
}

export async function deleteComment(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("announcement_comments").delete().eq("id", text(fd, "id"));
  if (error) throw new Error(error.message);
  revalidatePath("/announcements");
}

export async function togglePin(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("announcements")
    .update({ is_pinned: text(fd, "pinned") !== "1" })
    .eq("id", text(fd, "id"));
  if (error) throw new Error(error.message);
  revalidatePath("/announcements");
}
