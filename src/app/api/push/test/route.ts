import { sendPushToUsers } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";

// Diagnostic: sends a push to the caller's own devices (ignores quiet hours) and reports the delivery count.
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const result = await sendPushToUsers([user.id], {
    title: "테스트 알림 🔔",
    body: "Hallo! 알림이 잘 도착했어요.",
    url: "/settings",
    tag: "test",
  });
  return Response.json(result);
}
