import { kstToday } from "@/lib/kst";
import { sendPushToUsers } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const DAILY_LIMIT = 2; // per (sender, receiver, KST day, kind)
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Nudges are inserted only here (no INSERT policy for users), so the limit and group check can't be bypassed.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { receiver_id?: unknown; kind?: unknown; message?: unknown } | null;
  const receiverId = body?.receiver_id;
  const kind = body?.kind;
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (typeof receiverId !== "string" || !UUID_RE.test(receiverId) || receiverId === user.id)
    return Response.json({ error: "받는 사람이 올바르지 않습니다." }, { status: 400 });
  if (kind !== "nudge" && kind !== "cheer") return Response.json({ error: "종류가 올바르지 않습니다." }, { status: 400 });
  if (message.length < 1 || message.length > 100) return Response.json({ error: "메시지는 1~100자입니다." }, { status: 400 });

  const admin = createAdminClient();
  const { data: members } = await admin.from("group_members").select("user_id, group_id").in("user_id", [user.id, receiverId]);
  if (members?.length !== 2 || members[0].group_id !== members[1].group_id)
    return Response.json({ error: "같은 그룹 멤버에게만 보낼 수 있습니다." }, { status: 403 });

  const today = kstToday();
  // shortcut: count-then-insert can let a double-click race past the limit by one; fine at this scale (move into SQL if abused).
  const { count } = await admin
    .from("nudges")
    .select("id", { count: "exact", head: true })
    .match({ sender_id: user.id, receiver_id: receiverId, kind, kst_date: today });
  if ((count ?? 0) >= DAILY_LIMIT)
    return Response.json({ error: `오늘은 이미 ${DAILY_LIMIT}번 보냈어요. 내일 다시 보낼 수 있어요.` }, { status: 429 });

  const { error } = await admin.from("nudges").insert({ sender_id: user.id, receiver_id: receiverId, kind, message, kst_date: today });
  if (error) return Response.json({ error: "보내지 못했습니다." }, { status: 500 });

  const { data: me } = await admin.from("profiles").select("display_name").eq("id", user.id).single();
  const name = me?.display_name ?? "스터디원";
  // Quiet hours: the row above is the in-app record; only the push is held back.
  const push = await sendPushToUsers(
    [receiverId],
    { title: kind === "nudge" ? `👉 ${name}님이 콕 찔렀어요` : `👏 ${name}님의 응원`, body: message, url: "/", tag: `${kind}-${user.id}` },
    { respectQuietHours: true },
  );

  return Response.json({ ok: true, remaining: DAILY_LIMIT - (count ?? 0) - 1, quiet: push.skippedQuiet > 0 });
}
