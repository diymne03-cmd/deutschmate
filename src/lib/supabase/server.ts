import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Database } from "@/lib/database.types";
import { authCookieOptions, REMEMBER_COOKIE, remembers } from "@/lib/supabase/remember";

/** Per-request client acting as the signed-in user (RLS applies). */
export async function createClient() {
  const cookieStore = await cookies();
  const remember = remembers(cookieStore.get(REMEMBER_COOKIE)?.value);
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, authCookieOptions(options, remember)));
          } catch {
            // Called from a Server Component: cookies are read-only there; middleware refreshes the session.
          }
        },
      },
    },
  );
}

/** The signed-in user's profile with their group membership (`group_members` is null when in no group), or null. */
export async function getCurrentProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("*, group_members(group_id, member_role, is_content_admin, is_leader, study_groups(name))")
    .eq("id", user.id)
    .maybeSingle();
  return data;
}

export const ROLE_LABEL = { student: "학생", professor: "교수님" } as const;

/** For pages that need a group: redirects to /login (signed out) or / (no group, home shows the join form). */
export async function requireMember() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const member = profile.group_members;
  if (!member) redirect("/");
  // Mirrors can_announce() in SQL (RLS is the real gate; this only hides controls).
  const canAnnounce = member.member_role === "professor" || member.is_content_admin;
  return { profile, member, canAnnounce };
}
