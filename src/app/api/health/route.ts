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

  let supabase = false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anon) {
    // shortcut: auth health only, swap for a cheap DB query once Phase 1 tables exist (keepalive needs DB activity)
    const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: anon }, cache: "no-store" }).catch(() => null);
    supabase = res?.ok ?? false;
  }

  const ok = supabase && Object.values(env).every(Boolean);
  return Response.json({ ok, supabase, env, at: new Date().toISOString() }, { status: ok ? 200 : 503 });
}
