// Operator tool: issues one single-use GROUP-CREATION code. Whoever signs up with it names a new group and
// becomes its leader; the leader then issues join codes for members on the /group page.
//   npm run seed:invites                 → leader joins as student + content admin (default)
//   npm run seed:invites -- professor    → leader joins as professor
// Also lists unused group-creation codes so a lost code can be found again.
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing (.env.local)");

// 32 symbols divide 256 evenly → no modulo bias; no 0/O/1/I to avoid misreading.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = Array.from(randomBytes(10), (b) => ALPHABET[b % 32]).join("");
const professor = process.argv[2] === "professor";

const admin = createClient(url, key, { auth: { persistSession: false } });
const { error } = await admin.from("invite_codes").insert({
  code,
  group_id: null,
  assigned_role: professor ? "professor" : "student",
  is_content_admin: !professor,
  label: professor ? "그룹 생성 (교수님)" : "그룹 생성 (학생 겸 자료 관리자)",
});
if (error) throw error;

const { data: open } = await admin
  .from("invite_codes")
  .select("code, label, created_at")
  .is("group_id", null)
  .is("used_at", null)
  .order("created_at");
console.log("Unused group-creation codes (newest last):");
console.table(open);
