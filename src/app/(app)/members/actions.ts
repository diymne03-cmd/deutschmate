"use server";

// Reflections (own day, read by the professor) and perspectives (the professor's note on a student's day).
// Both stay between the student and the professor. RLS enforces who may write/read;
// these validate input and send a gentle push.
import { revalidatePath } from "next/cache";
import { isValidDate } from "@/lib/kst";
import { sendPushToUsers } from "@/lib/push";
import { REFLECTION_VISIBILITY } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function date(fd: FormData) {
  const d = text(fd, "date");
  if (!isValidDate(d)) throw new Error("invalid date");
  return d;
}

/** Upsert the caller's reflection for a day; an empty text deletes it. */
export async function saveReflection(fd: FormData) {
  const kst_date = date(fd);
  const content = text(fd, "content").slice(0, 500);
  const visibility = text(fd, "visibility");
  if (!(visibility in REFLECTION_VISIBILITY)) throw new Error("invalid visibility");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("unauthenticated");
  const { error } = content
    ? await supabase
        .from("reflections")
        .upsert({ user_id: user.id, kst_date, content, visibility, updated_at: new Date().toISOString() })
    : await supabase.from("reflections").delete().match({ user_id: user.id, kst_date });
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function addPerspective(fd: FormData) {
  const kst_date = date(fd);
  const owner_id = text(fd, "owner_id");
  const content = text(fd, "content");
  if (content.length < 1 || content.length > 300) throw new Error("1~300자");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("unauthenticated");
  const { error } = await supabase.from("perspectives").insert({ owner_id, kst_date, content });
  if (error) throw new Error(error.message);

  const { data: me } = await supabase.from("profiles").select("display_name").eq("id", user.id).single();
  await sendPushToUsers(
    [owner_id],
    { title: `💬 ${me?.display_name ? `${me.display_name}님` : "교수님"}이 다른 시선을 남겼어요`, body: content, url: `/today?date=${kst_date}`, tag: `perspective-${kst_date}` },
    { respectQuietHours: true },
  );
  revalidatePath("/", "layout");
}

export async function deletePerspective(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("perspectives").delete().eq("id", text(fd, "id"));
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
