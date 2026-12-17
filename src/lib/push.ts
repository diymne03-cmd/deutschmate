import "server-only";
import * as webpush from "web-push"; // CJS module: a default import is undefined once bundled
import { isQuietNow } from "@/lib/kst";
import { createAdminClient } from "@/lib/supabase/admin";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;
function configure() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT!,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  configured = true;
}

/**
 * Sends to every device of the given users. With respectQuietHours, users inside their KST quiet hours are skipped
 * (callers keep the in-app record, e.g. the nudges row). Dead subscriptions (404/410) are deleted.
 */
export async function sendPushToUsers(
  userIds: string[],
  payload: PushPayload,
  { respectQuietHours = false }: { respectQuietHours?: boolean } = {},
) {
  if (userIds.length === 0) return { sent: 0, failed: 0, skippedQuiet: 0 };
  configure();
  const admin = createAdminClient();

  let targets = userIds;
  if (respectQuietHours) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, quiet_start_hour, quiet_end_hour")
      .in("id", userIds);
    targets = (profiles ?? []).filter((p) => !isQuietNow(p)).map((p) => p.id);
  }
  const skippedQuiet = userIds.length - targets.length;
  if (targets.length === 0) return { sent: 0, failed: 0, skippedQuiet };

  const { data: subs } = await admin.from("push_subscriptions").select("*").in("user_id", targets);
  const results = await Promise.allSettled(
    (subs ?? []).map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
        TTL: 60 * 60 * 12,
      }),
    ),
  );

  const dead = (subs ?? []).filter((_, i) => {
    const r = results[i];
    return r.status === "rejected" && [404, 410].includes((r.reason as { statusCode?: number })?.statusCode ?? 0);
  });
  if (dead.length) await admin.from("push_subscriptions").delete().in("id", dead.map((s) => s.id));

  const sent = results.filter((r) => r.status === "fulfilled").length;
  return { sent, failed: results.length - sent, skippedQuiet };
}
