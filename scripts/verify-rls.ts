// Live RLS check against the linked Supabase project: `npm run verify:rls`.
// Builds two throwaway groups through the real redeem_invite path, asserts who can see/do what, then deletes everything.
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

const userIds: string[] = [];
const groupIds: string[] = [];
const codes: string[] = [];
const rnd = () => randomBytes(6).toString("hex").toUpperCase();

type User = { id: string; email: string; db: SupabaseClient };

/** Auth user + signed-in client. Without redeem() it has no profile: someone who signed up around the invite flow. */
async function makeUser(label: string): Promise<User> {
  const email = `rls-${label}-${rnd().toLowerCase()}@example.com`;
  const password = randomBytes(16).toString("hex");
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  userIds.push(data.user.id);
  const db = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error: sErr } = await db.auth.signInWithPassword({ email, password });
  if (sErr) throw sErr;
  return { id: data.user.id, email, db };
}

async function adminCode(role: "student" | "professor" = "student") {
  const code = `RLS${rnd()}`;
  codes.push(code);
  const { error } = await admin.from("invite_codes").insert({ code, assigned_role: role, label: "rls", group_id: null });
  if (error) throw error;
  return code;
}

const redeem = (u: User, code: string, groupName = "") =>
  admin.rpc("redeem_invite", { p_user_id: u.id, p_email: u.email, p_code: code, p_display_name: u.email.slice(4, 10), p_group_name: groupName });

async function joinCode(leader: User, role: "student" | "professor") {
  const code = `RLS${rnd()}`;
  codes.push(code);
  const { data: gid } = await leader.db.rpc("my_group_id");
  const { error } = await leader.db.from("invite_codes").insert({ code, assigned_role: role, label: role, group_id: gid });
  if (error) throw error;
  return code;
}

const rows = async (q: PromiseLike<{ data: unknown[] | null }>) => ((await q).data ?? []).length;
const titles = (r: { title: string }[] | null) => (r ?? []).map((x) => x.title).sort().join(",");

try {
  // ── group 1 via a group-creation code; leader issues join codes ──
  const leader = await makeUser("leader");
  const createCode = await adminCode();
  const { data: g1, error: g1Err } = await redeem(leader, createCode, "RLS 그룹1");
  if (g1Err) throw g1Err;
  groupIds.push(g1 as string);
  check("redeeming a used code fails", (await redeem(leader, createCode, "again")).error !== null);

  const noName = await adminCode();
  const outsiderForName = await makeUser("noname");
  check("group-creation code requires a group name", (await redeem(outsiderForName, noName, "  ")).error !== null);
  const { data: stillUnused } = await admin.from("invite_codes").select("used_at").eq("code", noName).single();
  check("failed redeem rolls back (code still unused)", stillUnused?.used_at === null);

  const prof = await makeUser("prof");
  const a = await makeUser("a");
  const b = await makeUser("b");
  for (const [u, role] of [[prof, "professor"], [a, "student"], [b, "student"]] as const) {
    const { error } = await redeem(u, await joinCode(leader, role));
    if (error) throw error;
  }
  const { data: memberRows } = await admin.from("group_members").select("user_id, is_leader, member_role").eq("group_id", g1 as string);
  check("group 1 has 4 members, 1 leader", memberRows?.length === 4 && memberRows.filter((m) => m.is_leader).length === 1);

  // ── group 2 ──
  const c = await makeUser("c");
  const { data: g2, error: g2Err } = await redeem(c, await adminCode(), "RLS 그룹2");
  if (g2Err) throw g2Err;
  groupIds.push(g2 as string);

  // ── invite codes ──
  check("leader sees own group's codes only", (await rows(leader.db.from("invite_codes").select("code"))) === 3);
  check("member cannot see invite codes", (await rows(a.db.from("invite_codes").select("code"))) === 0);
  check(
    "member cannot issue codes",
    (await a.db.from("invite_codes").insert({ code: `RLS${rnd()}`, assigned_role: "student", label: "x", group_id: g1 as string })).error !== null,
  );
  check(
    "leader cannot issue group-creation codes",
    (await leader.db.from("invite_codes").insert({ code: `RLS${rnd()}`, assigned_role: "student", label: "x", group_id: null })).error !== null,
  );
  check(
    "leader cannot issue codes for another group",
    (await leader.db.from("invite_codes").insert({ code: `RLS${rnd()}`, assigned_role: "student", label: "x", group_id: g2 as string })).error !== null,
  );

  // ── plans ──
  for (const visibility of ["public", "progress_only", "professor_only", "private"] as const) {
    const { data: plan, error } = await a.db
      .from("study_plans")
      .insert({ title: visibility, start_date: "2026-12-01", end_date: "2027-02-28", visibility })
      .select()
      .single();
    if (error) throw error;
    const { error: tErr } = await a.db.from("plan_tasks").insert({ plan_id: plan.id, scheduled_date: "2026-12-17", title: `task-${visibility}` });
    if (tErr) throw tErr;
  }
  const plansSeenBy = async (u: User) => titles((await u.db.from("study_plans").select("title").eq("user_id", a.id)).data);
  check("owner sees all 4 plans", (await plansSeenBy(a)) === "private,professor_only,progress_only,public");
  check("groupmate sees only public plan", (await plansSeenBy(b)) === "public");
  check("professor sees all but private", (await plansSeenBy(prof)) === "professor_only,progress_only,public");
  check("other group sees none of the plans", (await plansSeenBy(c)) === "");
  check("groupmate sees only public plan's tasks", titles((await b.db.from("plan_tasks").select("title").eq("user_id", a.id)).data) === "task-public");
  const { data: pub } = await b.db.from("study_plans").select("id").eq("user_id", a.id).single();
  check(
    "cannot add tasks to another's plan",
    (await b.db.from("plan_tasks").insert({ plan_id: pub!.id, scheduled_date: "2026-12-17", title: "hijack" })).error !== null,
  );

  // ── daily board (group_board RPC) ──
  await a.db.from("plan_tasks").update({ is_completed: true }).eq("title", "task-progress_only");
  await a.db.from("plan_tasks").update({ is_completed: true }).eq("title", "task-private");
  type Row = { user_id: string; total: number; completed: number; tasks: { title: string }[]; active_dates: string[]; numbers_visible: boolean };
  const boardRow = async (u: User) =>
    ((await u.db.rpc("group_board", { p_date: "2026-12-17" })).data as Row[] | null)?.find((r) => r.user_id === a.id);
  const bView = await boardRow(b);
  check("board: groupmate counts public + progress_only (2, 1 done)", bView?.total === 2 && bView.completed === 1);
  check("board: groupmate sees only public task titles", JSON.stringify(bView?.tasks.map((t) => t.title)) === '["task-public"]');
  check("board: private completion not in groupmate's streak dates", bView?.active_dates.length === 1);
  const profView = await boardRow(prof);
  check("board: professor counts all but private (3)", profView?.total === 3 && profView.tasks.length === 3);
  const selfView = await boardRow(a);
  check("board: owner counts everything (4, 2 done)", selfView?.total === 4 && selfView.completed === 2);
  check("board: other group gets no row for a", (await boardRow(c)) === undefined);
  check("board: profile-less/anon get nothing", (await rows(createClient(url, anonKey).rpc("group_board", { p_date: "2026-12-17" }))) === 0);

  // ── profiles & roles ──
  check("groupmates see each other (4)", (await rows(a.db.from("profiles").select("id"))) === 4);
  check("other group sees only itself", (await rows(c.db.from("profiles").select("id"))) === 1);
  check("member can rename self", (await a.db.from("profiles").update({ display_name: "A2" }).eq("id", a.id)).error === null);
  check("member cannot edit another profile", (await rows(a.db.from("profiles").update({ display_name: "x" }).eq("id", b.id).select())) === 0);
  check("member cannot make self content admin", (await rows(a.db.from("group_members").update({ is_content_admin: true }).eq("user_id", a.id).select())) === 0);
  check("nobody can set is_leader directly", (await leader.db.from("group_members").update({ is_leader: true }).eq("user_id", a.id)).error !== null);
  check("member cannot rename group", (await rows(a.db.from("study_groups").update({ name: "x" }).eq("id", g1 as string).select())) === 0);
  check("leader can rename group", (await rows(leader.db.from("study_groups").update({ name: "RLS 그룹1!" }).eq("id", g1 as string).select())) === 1);
  check("other group cannot see group 1", (await rows(c.db.from("study_groups").select("id").eq("id", g1 as string))) === 0);

  // ── announcements: professor / content admin only ──
  check("student cannot post announcement", (await b.db.from("announcements").insert({ title: "x" })).error !== null);
  check("leader (not admin) cannot post announcement", (await leader.db.from("announcements").insert({ title: "리더 공지" })).error !== null);
  check("professor can post announcement", (await prof.db.from("announcements").insert({ title: "교수 공지" })).error === null);
  check("leader can make a member content admin", (await rows(leader.db.from("group_members").update({ is_content_admin: true }).eq("user_id", a.id).select())) === 1);
  check("content admin can post announcement", (await a.db.from("announcements").insert({ title: "관리자 공지" })).error === null);
  check("groupmate reads group announcements", (await rows(b.db.from("announcements").select("id"))) === 2);
  check("other group reads none", (await rows(c.db.from("announcements").select("id"))) === 0);
  check("student cannot delete announcement", (await rows(b.db.from("announcements").delete().eq("title", "교수 공지").select())) === 0);

  // ── announcement comments ──
  const { data: ann } = await admin.from("announcements").select("id").eq("title", "교수 공지").single();
  const annId = ann!.id;
  check("student comments on own group's notice", (await b.db.from("announcement_comments").insert({ announcement_id: annId, content: "질문 있어요" })).error === null);
  check("other group cannot comment", (await c.db.from("announcement_comments").insert({ announcement_id: annId, content: "x" })).error !== null);
  check("cannot comment as someone else", (await b.db.from("announcement_comments").insert({ announcement_id: annId, content: "x", author_id: a.id })).error !== null);
  check("groupmate reads comments", (await rows(leader.db.from("announcement_comments").select("id"))) === 1);
  check("other group reads no comments", (await rows(c.db.from("announcement_comments").select("id"))) === 0);
  check("student cannot delete another's comment", (await rows(leader.db.from("announcement_comments").delete().eq("announcement_id", annId).select())) === 0);
  check("cannot edit comments", (await rows(b.db.from("announcement_comments").update({ content: "수정" }).eq("announcement_id", annId).select())) === 0);
  check("professor moderates (deletes) a comment", (await rows(prof.db.from("announcement_comments").delete().eq("announcement_id", annId).select())) === 1);

  // ── task timer sessions ──
  const { data: aTask } = await admin.from("plan_tasks").select("id").eq("user_id", a.id).limit(1).single();
  const { data: bTask } = await admin.from("plan_tasks").select("id").eq("user_id", b.id).limit(1).maybeSingle();
  check("owner starts a timer on own task", (await a.db.from("task_sessions").insert({ task_id: aTask!.id })).error === null);
  check("only one running timer per person", (await a.db.from("task_sessions").insert({ task_id: aTask!.id })).error !== null);
  if (bTask) check("cannot time someone else's task", (await a.db.from("task_sessions").insert({ task_id: bTask.id })).error !== null);
  check("cannot insert a session as someone else", (await b.db.from("task_sessions").insert({ task_id: aTask!.id, user_id: a.id })).error !== null);
  check("groupmate/professor cannot read timer sessions", (await rows(b.db.from("task_sessions").select("id"))) === 0 && (await rows(prof.db.from("task_sessions").select("id"))) === 0);
  check("owner reads own sessions", (await rows(a.db.from("task_sessions").select("id"))) === 1);

  // ── reflections: shared with the professor (default) or private (author only) ──
  const D = "2026-12-17";
  await a.db.from("reflections").insert({ kst_date: D, content: "교수님과 공유" }); // default: professor
  await a.db.from("reflections").insert({ kst_date: "2026-12-16", content: "나만 보기", visibility: "private" });
  const reads = async (u: User) => ((await u.db.from("reflections").select("content").eq("user_id", a.id)).data ?? []).map((r) => r.content).sort().join(",");
  check("owner reads all own reflections", (await reads(a)) === "교수님과 공유,나만 보기");
  check("professor reads only shared reflections", (await reads(prof)) === "교수님과 공유");
  check("groupmate reads no reflections", (await reads(b)) === "");
  check("leader reads no reflections", (await reads(leader)) === "");
  check("other group reads no reflections", (await reads(c)) === "");
  check("'group' visibility no longer allowed", (await a.db.from("reflections").insert({ kst_date: "2026-12-14", content: "x", visibility: "group" })).error !== null);
  check("cannot write a reflection as someone else", (await b.db.from("reflections").insert({ user_id: a.id, kst_date: D, content: "x" })).error !== null);
  check("professor cannot edit a student's reflection", (await rows(prof.db.from("reflections").update({ content: "수정" }).eq("user_id", a.id).select())) === 0);

  // ── perspectives: professor writes, only the student it's about reads ──
  check("professor leaves a perspective on a student's day", (await prof.db.from("perspectives").insert({ owner_id: a.id, kst_date: D, content: "이렇게도 보였어요" })).error === null);
  check("professor leaves another on a different day", (await prof.db.from("perspectives").insert({ owner_id: a.id, kst_date: "2026-12-16", content: "둘째 날" })).error === null);
  check("student cannot leave one on a groupmate's day", (await b.db.from("perspectives").insert({ owner_id: a.id, kst_date: D, content: "나는 이렇게 봤어" })).error !== null);
  check("leader cannot leave one", (await leader.db.from("perspectives").insert({ owner_id: a.id, kst_date: D, content: "x" })).error !== null);
  check("cannot leave one on own day", (await prof.db.from("perspectives").insert({ owner_id: prof.id, kst_date: D, content: "x" })).error !== null);
  check("other group cannot leave one", (await c.db.from("perspectives").insert({ owner_id: a.id, kst_date: D, content: "x" })).error !== null);
  check("cannot post as the professor", (await b.db.from("perspectives").insert({ owner_id: a.id, kst_date: D, content: "x", author_id: prof.id })).error !== null);
  check("student reads perspectives on own days", (await rows(a.db.from("perspectives").select("id"))) === 2);
  check("other students read none", (await rows(b.db.from("perspectives").select("id"))) === 0 && (await rows(leader.db.from("perspectives").select("id"))) === 0);
  check("cannot edit a perspective", (await rows(prof.db.from("perspectives").update({ content: "수정" }).eq("owner_id", a.id).select())) === 0);
  check("professor takes one back", (await rows(prof.db.from("perspectives").delete().eq("kst_date", "2026-12-16").select())) === 1);
  check("student removes one", (await rows(a.db.from("perspectives").delete().eq("kst_date", D).select())) === 1);

  // ── actual time in seconds; minutes kept in step for the previous app version ──
  {
    const { data: tp } = await a.db.from("study_plans").select("id").eq("user_id", a.id).eq("title", "public").single();
    const { data: tt } = await a.db.from("plan_tasks").insert({ plan_id: tp!.id, scheduled_date: "2026-12-16", title: "secs", actual_seconds: 125 }).select("id, actual_seconds, actual_minutes").single();
    check("seconds saved exactly, minutes rounded", tt?.actual_seconds === 125 && tt?.actual_minutes === 2);
    const { data: up } = await a.db.from("plan_tasks").update({ actual_minutes: 7 }).eq("id", tt!.id).select("actual_seconds").single();
    check("old app writing minutes updates seconds", up?.actual_seconds === 420);
    check("negative seconds rejected", (await a.db.from("plan_tasks").update({ actual_seconds: -1 }).eq("id", tt!.id)).error !== null);
    await a.db.from("plan_tasks").delete().eq("id", tt!.id);
  }

  // ── plan color ──
  check("plan color rejects non-hex", (await a.db.from("study_plans").insert({ title: "c", start_date: "2026-12-01", end_date: "2026-12-02", color: "red" })).error !== null);

  // ── sessions ──
  const { error: sessErr } = await prof.db.from("class_sessions").insert({ session_number: 1, title: "rls", session_date: "2026-12-17", status: "published" });
  check("professor can create session", sessErr === null);
  check("other group can reuse session number 1", (await c.db.from("class_sessions").insert({ session_number: 1, title: "g2", session_date: "2026-12-17" })).error === null);
  check("groupmate sees published session", (await rows(b.db.from("class_sessions").select("id"))) === 1);
  check("other group cannot see it", (await rows(c.db.from("class_sessions").select("id").eq("title", "rls"))) === 0);

  // ── feedback ──
  const { data: fb, error: fbErr } = await prof.db
    .from("feedbacks")
    .insert({ student_id: a.id, period_start: "2026-12-10", period_end: "2026-12-16", ai_draft: "SECRET DRAFT" })
    .select()
    .single();
  check("professor can draft feedback for own student", fbErr === null);
  check(
    "professor cannot draft for another group's student",
    (await prof.db.from("feedbacks").insert({ student_id: c.id, period_start: "2026-12-10", period_end: "2026-12-16" })).error !== null,
  );
  check("student cannot read feedbacks table", (await rows(a.db.from("feedbacks").select("id"))) === 0);
  check("draft not in my_feedbacks", (await rows(a.db.rpc("my_feedbacks"))) === 0);
  await prof.db.from("feedbacks").update({ status: "sent", final_content: "잘했어요", sent_at: new Date().toISOString() }).eq("id", fb!.id);
  const mine = (await a.db.rpc("my_feedbacks")).data ?? [];
  check("sent feedback visible via my_feedbacks", mine.length === 1 && mine[0].final_content === "잘했어요");
  check("ai_draft never exposed to student", !JSON.stringify(mine).includes("SECRET DRAFT"));

  // ── leadership & removal ──
  check("member cannot transfer leadership", (await a.db.rpc("transfer_leadership", { p_new_leader: a.id })).error !== null);
  check("leader cannot hand leadership to another group", (await leader.db.rpc("transfer_leadership", { p_new_leader: c.id })).error !== null);
  check("leader transfers to b", (await leader.db.rpc("transfer_leadership", { p_new_leader: b.id })).error === null);
  const { data: lead } = await admin.from("group_members").select("user_id").eq("group_id", g1 as string).eq("is_leader", true);
  check("exactly b is leader now", lead?.length === 1 && lead[0].user_id === b.id);
  check("leader cannot remove self", (await rows(b.db.from("group_members").delete().eq("user_id", b.id).select())) === 0);
  check("leader cannot remove other group's member", (await rows(b.db.from("group_members").delete().eq("user_id", c.id).select())) === 0);
  check("leader removes former leader", (await rows(b.db.from("group_members").delete().eq("user_id", leader.id).select())) === 1);
  check("removed member sees no group data", (await rows(leader.db.from("announcements").select("id"))) === 0 && (await rows(leader.db.from("profiles").select("id"))) === 1);

  // ── outsiders ──
  const outsider = await makeUser("outsider");
  for (const table of ["profiles", "study_groups", "group_members", "study_plans", "plan_tasks", "announcements", "class_sessions"] as const) {
    check(`profile-less user cannot read ${table}`, (await rows(outsider.db.from(table).select("*").limit(1))) === 0);
  }
  const anon = createClient(url, anonKey, { auth: { persistSession: false } });
  check("anonymous cannot read profiles", (await rows(anon.from("profiles").select("id"))) === 0);
  check("users cannot call redeem_invite", (await a.db.rpc("redeem_invite", { p_user_id: a.id, p_email: "x", p_code: noName, p_display_name: "x", p_group_name: "x" })).error !== null);
  check("users cannot insert nudges directly", (await a.db.from("nudges").insert({ sender_id: a.id, receiver_id: b.id, kind: "nudge", message: "hi" })).error !== null);
} finally {
  // Groups first (cascades members, codes, sessions, announcements), then users; students before the professor.
  if (groupIds.length) await admin.from("study_groups").delete().in("id", groupIds);
  if (codes.length) await admin.from("invite_codes").delete().in("code", codes);
  for (const id of userIds.reverse()) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.error(`cleanup failed for ${id}: ${error.message}`);
  }
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll RLS checks passed");
process.exit(failures ? 1 : 0);
