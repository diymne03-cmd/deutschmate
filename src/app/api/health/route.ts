import { createAdminClient } from "@/lib/supabase/admin";

// Deployment check + keepalive target. Reports only booleans, never secret values.
export const dynamic = "force-dynamic";

const REQUIRED_ENV = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GEMINI_API_KEY",
  "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
] as const;

export async function GET() {
  const env = Object.fromEntries(REQUIRED_ENV.map((k) => [k, Boolean(process.env[k])]));

  // A real DB read, so the keepalive cron counts as project activity.
  let supabase = false;
  if (env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    const { error } = await createAdminClient().from("invite_codes").select("code", { head: true, count: "exact" });
    supabase = !error;
  }

  const ok = supabase && Object.values(env).every(Boolean);
  return Response.json({ ok, supabase, env, at: new Date().toISOString() }, { status: ok ? 200 : 503 });
}
