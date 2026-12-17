// Live RLS check against the linked Supabase project: `npm run verify:rls`.
// Creates three throwaway users (professor, student A, student B), asserts who can see/do what, then deletes them.
import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

let failures = 0;
function check(name: string, ok: boolean) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failures++;
}

const created: string[] = [];
// role null = an auth user with no profile (signed up around the invite flow).
async function makeUser(label: string, role: "student" | "professor" | null, isAdmin = false) {
  const email = `rls-${label}-${randomBytes(4).toString("hex")}@example.com`;
  const password = randomBytes(16).toString("hex");
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  created.push(data.user.id);
  if (role) {
    const { error: pErr } = await admin
      .from("profiles")
      .insert({ id: data.user.id, email, display_name: label, role, is_content_admin: isAdmin });
    if (pErr) throw pErr;
  }
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error: sErr } = await client.auth.signInWithPassword({ email, password });
  if (sErr) throw sErr;
  return { id: data.user.id, db: client };
}

const titles = (rows: { title: string }[] | null) => (rows ?? []).map((r) => r.title).sort().join(",");

try {
  const prof = await makeUser("prof", "professor");
  const a = await makeUser("a", "student");
  const b = await makeUser("b", "student");

  // A creates one plan per visibility, each with one task.
  for (const visibility of ["public", "progress_only", "professor_only", "private"] as const) {
    const { data: plan, error } = await a.db
      .from("study_plans")
      .insert({ title: visibility, start_date: "2026-12-01", end_date: "2027-02-28", visibility })
      .select()
      .single();
    if (error) throw error;
    const { error: tErr } = await a.db
      .from("plan_tasks")
      .insert({ plan_id: plan.id, scheduled_date: "2026-12-17", title: `task-${visibility}` });
    if (tErr) throw tErr;
  }

  const plansSeenBy = async (db: SupabaseClient) => titles((await db.from("study_plans").select("title").eq("user_id", a.id)).data);
  check("owner sees all 4 plans", (await plansSeenBy(a.db)) === "private,professor_only,progress_only,public");
  check("other student sees only public plan", (await plansSeenBy(b.db)) === "public");
  check("professor sees all but private", (await plansSeenBy(prof.db)) === "professor_only,progress_only,public");
  check(
    "other student sees only public plan's tasks",
    titles((await b.db.from("plan_tasks").select("title").eq("user_id", a.id)).data) === "task-public",
  );

  const { data: bPublicPlan } = await b.db.from("study_plans").select("id").eq("user_id", a.id).single();
  const { error: hijack } = await b.db
    .from("plan_tasks")
    .insert({ plan_id: bPublicPlan!.id, scheduled_date: "2026-12-17", title: "hijack" });
  check("student cannot add tasks to another's plan", hijack !== null);

  const { error: roleErr } = await a.db.from("profiles").update({ role: "professor" }).eq("id", a.id);
  check("student cannot change own role", roleErr !== null);
  const { error: nameErr } = await a.db.from("profiles").update({ display_name: "A2" }).eq("id", a.id);
  check("student can change own display name", nameErr === null);
  const { data: otherUpd } = await a.db.from("profiles").update({ display_name: "x" }).eq("id", b.id).select();
  check("student cannot edit another profile", (otherUpd ?? []).length === 0);

  check("invite codes hidden from users", ((await a.db.from("invite_codes").select("code")).data ?? []).length === 0);

  const { error: nudgeErr } = await a.db
    .from("nudges")
    .insert({ sender_id: a.id, receiver_id: b.id, kind: "nudge", message: "hi" });
  check("users cannot insert nudges directly (API only)", nudgeErr !== null);

  const { error: annStudent } = await b.db.from("announcements").insert({ title: "x" });
  check("student cannot post announcement", annStudent !== null);
  const { error: annProf } = await prof.db.from("announcements").insert({ title: "공지" });
  check("professor can post announcement", annProf === null);

  const { data: fb, error: fbErr } = await prof.db
    .from("feedbacks")
    .insert({ student_id: a.id, period_start: "2026-12-10", period_end: "2026-12-16", ai_draft: "SECRET DRAFT" })
    .select()
    .single();
  check("professor can create feedback draft", fbErr === null);
  check("student cannot read feedbacks table", ((await a.db.from("feedbacks").select("id")).data ?? []).length === 0);
  check("draft not in my_feedbacks", ((await a.db.rpc("my_feedbacks")).data ?? []).length === 0);
  await prof.db
    .from("feedbacks")
    .update({ status: "sent", final_content: "잘했어요", sent_at: new Date().toISOString() })
    .eq("id", fb!.id);
  const mine = (await a.db.rpc("my_feedbacks")).data ?? [];
  check("sent feedback visible via my_feedbacks", mine.length === 1 && mine[0].final_content === "잘했어요");
  check("ai_draft never exposed to student", !JSON.stringify(mine).includes("SECRET DRAFT"));
  check("other student cannot see it", ((await b.db.rpc("my_feedbacks")).data ?? []).length === 0);

  const anon = createClient(url, anonKey, { auth: { persistSession: false } });
  check("anonymous cannot read profiles", ((await anon.from("profiles").select("id")).data ?? []).length === 0);

  // An auth user without a profile (bypassed the invite flow) sees nothing.
  const { data: session, error: sessErr } = await prof.db
    .from("class_sessions")
    .insert({ session_number: 9000 + Math.floor(Math.random() * 900), title: "rls", session_date: "2026-12-17", status: "published" })
    .select()
    .single();
  if (sessErr) throw sessErr;
  await a.db.from("session_attendance").insert({ session_id: session.id, attended: true });
  check("member sees published session", ((await b.db.from("class_sessions").select("id")).data ?? []).length > 0);

  const outsider = await makeUser("outsider", null);
  for (const table of ["profiles", "study_plans", "plan_tasks", "announcements", "class_sessions", "session_attendance"] as const) {
    const { data } = await outsider.db.from(table).select("*").limit(1);
    check(`profile-less user cannot read ${table}`, (data ?? []).length === 0);
  }
  await admin.from("class_sessions").delete().eq("id", session.id); // created_by has no cascade
} finally {
  // Students first: their feedback rows cascade away, then the professor (feedbacks.professor_id has no cascade).
  for (const id of created.reverse()) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.error(`cleanup failed for ${id}: ${error.message}`);
  }
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll RLS checks passed");
process.exit(failures ? 1 : 0);
