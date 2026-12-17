// Creates the 4 single-use invite codes (run once: `npm run seed:invites`).
// Re-running prints the existing codes and their status instead of creating more.
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing (.env.local)");

// 32 symbols divide 256 evenly → no modulo bias; no 0/O/1/I to avoid misreading.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(randomBytes(10), (b) => ALPHABET[b % 32]).join("");

const SEEDS = [
  { label: "교수님", assigned_role: "professor", is_content_admin: false },
  { label: "학생1 (자료 관리자)", assigned_role: "student", is_content_admin: true },
  { label: "학생2", assigned_role: "student", is_content_admin: false },
  { label: "학생3", assigned_role: "student", is_content_admin: false },
] as const;

const admin = createClient(url, key, { auth: { persistSession: false } });

const { data: existing, error } = await admin.from("invite_codes").select("code, label, used_at");
if (error) throw error;

if (existing.length === 0) {
  const { error: insertError } = await admin.from("invite_codes").insert(SEEDS.map((s) => ({ ...s, code: newCode() })));
  if (insertError) throw insertError;
  console.log("Created invite codes:");
} else {
  console.log("Invite codes already exist (nothing created):");
}

const { data: rows } = await admin.from("invite_codes").select("code, label, used_at").order("label");
console.table((rows ?? []).map((r) => ({ label: r.label, code: r.code, used: r.used_at ? "yes" : "no" })));
