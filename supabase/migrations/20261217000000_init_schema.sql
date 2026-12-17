-- DeutschMate initial schema.
-- Every `date` column that means "a day" is a KST (Asia/Seoul) calendar date.
-- Writes that need server-side checks (signup, invites, nudges) go through the service role only.

create type public.user_role as enum ('student', 'professor');
create type public.plan_visibility as enum ('public', 'progress_only', 'professor_only', 'private');

-- ───────────────────────── tables ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null check (char_length(display_name) between 1 and 30),
  role public.user_role not null default 'student',
  is_content_admin boolean not null default false,
  avatar_color text not null default '#6366f1' check (avatar_color ~ '^#[0-9a-fA-F]{6}$'),
  quiet_start_hour int not null default 23 check (quiet_start_hour between 0 and 23),
  quiet_end_hour int not null default 8 check (quiet_end_hour between 0 and 23),
  created_at timestamptz not null default now()
);

create table public.invite_codes (
  code text primary key,
  assigned_role public.user_role not null,
  is_content_admin boolean not null default false,
  label text not null,
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);

create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  description text,
  start_date date not null,
  end_date date not null,
  visibility public.plan_visibility not null default 'public',
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index on public.study_plans (user_id);

create table public.plan_tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.study_plans (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  scheduled_date date not null,
  title text not null check (char_length(title) between 1 and 200),
  target_minutes int check (target_minutes >= 0),
  actual_minutes int check (actual_minutes >= 0),
  is_completed boolean not null default false,
  completed_at timestamptz,
  note text
);
create index on public.plan_tasks (user_id, scheduled_date);
create index on public.plan_tasks (plan_id);

create table public.nudges (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('nudge', 'cheer')),
  message text not null check (char_length(message) between 1 and 100),
  kst_date date not null default (now() at time zone 'Asia/Seoul')::date,
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index on public.nudges (sender_id, receiver_id, kst_date, kind);
create index on public.nudges (receiver_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  content text not null default '',
  category text not null default 'notice' check (category in ('notice', 'schedule')),
  event_date date,
  event_time text,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  session_number int not null unique check (session_number > 0),
  title text not null,
  session_date date not null,
  raw_notes text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid not null default auth.uid() references public.profiles (id),
  published_at timestamptz
);

create table public.session_attendance (
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  attended boolean not null,
  primary key (session_id, user_id)
);

create table public.study_materials (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.class_sessions (id) on delete cascade,
  structured_json jsonb not null,
  anki_storage_path text,
  pdf_storage_path text,
  audio_manifest jsonb not null default '{}'::jsonb,
  tts_voice text not null default 'de-DE-KatjaNeural',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.feedbacks (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  professor_id uuid not null default auth.uid() references public.profiles (id),
  period_start date not null,
  period_end date not null,
  metrics_snapshot jsonb not null default '{}'::jsonb,
  ai_draft text not null default '',
  final_content text,
  status text not null default 'draft' check (status in ('draft', 'sent')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);
create index on public.feedbacks (student_id, status);

-- ───────────────────────── role helpers ─────────────────────────
-- security definer so policies can read profiles without recursing through profiles' own RLS.

create function public.is_professor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'professor');
$$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and (role = 'professor' or is_content_admin)
  );
$$;

-- Students read only sent feedback, and never ai_draft (RLS cannot hide a column).
create function public.my_feedbacks()
returns table (id uuid, period_start date, period_end date, final_content text, sent_at timestamptz, professor_name text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.period_start, f.period_end, f.final_content, f.sent_at, p.display_name
  from public.feedbacks f
  join public.profiles p on p.id = f.professor_id
  where f.student_id = (select auth.uid()) and f.status = 'sent'
  order by f.sent_at desc;
$$;

revoke execute on function public.is_professor(), public.is_staff(), public.my_feedbacks() from public, anon;
grant execute on function public.is_professor(), public.is_staff(), public.my_feedbacks() to authenticated;

-- ───────────────────────── RLS ─────────────────────────

alter table public.profiles enable row level security;
alter table public.invite_codes enable row level security;
alter table public.study_plans enable row level security;
alter table public.plan_tasks enable row level security;
alter table public.nudges enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.announcements enable row level security;
alter table public.class_sessions enable row level security;
alter table public.session_attendance enable row level security;
alter table public.study_materials enable row level security;
alter table public.feedbacks enable row level security;

-- profiles: everyone in the study sees each other; you edit only your own safe columns.
create policy "profiles: members read" on public.profiles
  for select to authenticated using (true);
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_color, quiet_start_hour, quiet_end_hour) on public.profiles to authenticated;

-- invite_codes: no policies → service role only.

-- study_plans: owner full; professor sees all but private; students see public.
-- progress_only numbers for other students come from a security definer RPC (Phase 2).
create policy "plans: owner all" on public.study_plans
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "plans: public read" on public.study_plans
  for select to authenticated using (visibility = 'public');
create policy "plans: professor read" on public.study_plans
  for select to authenticated using (visibility <> 'private' and public.is_professor());

-- plan_tasks: visible exactly when the parent plan is visible to you (subquery runs under plans' RLS).
create policy "tasks: owner all" on public.plan_tasks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.study_plans p where p.id = plan_id and p.user_id = (select auth.uid()))
  );
create policy "tasks: read via visible plan" on public.plan_tasks
  for select to authenticated
  using (exists (select 1 from public.study_plans p where p.id = plan_id));

-- nudges: inserted by the API (daily limit + quiet hours); sender and receiver can read.
create policy "nudges: participants read" on public.nudges
  for select to authenticated
  using ((select auth.uid()) in (sender_id, receiver_id));

-- push_subscriptions: owner only (the API upserts with the service role).
create policy "push: owner all" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- announcements: all members read; professor / content admin write.
create policy "announcements: members read" on public.announcements
  for select to authenticated using (true);
create policy "announcements: staff insert" on public.announcements
  for insert to authenticated with check (public.is_staff() and author_id = (select auth.uid()));
create policy "announcements: staff update" on public.announcements
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "announcements: staff delete" on public.announcements
  for delete to authenticated using (public.is_staff());

-- class_sessions: published visible to all; drafts and writes for staff.
create policy "sessions: read published" on public.class_sessions
  for select to authenticated using (status = 'published' or public.is_staff());
create policy "sessions: staff write" on public.class_sessions
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- session_attendance: members read; you set only your own row on a session you can see.
create policy "attendance: members read" on public.session_attendance
  for select to authenticated using (true);
create policy "attendance: own write" on public.session_attendance
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.class_sessions s where s.id = session_id)
  );

-- study_materials: visible when the session is (published, or staff); staff write.
create policy "materials: read via visible session" on public.study_materials
  for select to authenticated
  using (exists (select 1 from public.class_sessions s where s.id = session_id));
create policy "materials: staff write" on public.study_materials
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- feedbacks: professor only; students use my_feedbacks().
create policy "feedbacks: professor all" on public.feedbacks
  for all to authenticated using (public.is_professor()) with check (public.is_professor());

-- Anonymous visitors (incl. /demo) never touch the database.
revoke all on all tables in schema public from anon;
