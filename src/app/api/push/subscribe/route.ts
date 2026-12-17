import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Body = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };

async function currentUserId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Body | null;
  const endpoint = body?.endpoint;
  const p256dh = body?.keys?.p256dh;
  const auth = body?.keys?.auth;
  if (
    typeof endpoint !== "string" ||
    !endpoint.startsWith("https://") ||
    endpoint.length > 1000 ||
    typeof p256dh !== "string" ||
    typeof auth !== "string"
  ) {
    return Response.json({ error: "invalid subscription" }, { status: 400 });
  }

  // Service role so a device that switched accounts moves to the current user (RLS would block that update).
  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .upsert(
      { endpoint, p256dh, auth, user_id: userId, user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null },
      { onConflict: "endpoint" },
    );
  if (error) return Response.json({ error: "save failed" }, { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Body | null;
  if (typeof body?.endpoint !== "string") return Response.json({ error: "invalid" }, { status: 400 });

  await createAdminClient().from("push_subscriptions").delete().eq("endpoint", body.endpoint).eq("user_id", userId);
  return Response.json({ ok: true });
}
