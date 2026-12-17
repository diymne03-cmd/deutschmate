-- Task timer: one row per start→stop stretch. plan_tasks.actual_minutes is recomputed from these on stop/complete.
create table public.task_sessions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.plan_tasks (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  check (ended_at is null or ended_at >= started_at)
);
create index on public.task_sessions (task_id);
-- At most one running timer per person.
create unique index task_sessions_one_running on public.task_sessions (user_id) where ended_at is null;

alter table public.task_sessions enable row level security;
revoke all on public.task_sessions from anon;

-- Private journal: owner only, and only on their own tasks.
create policy "sessions: owner all" on public.task_sessions for all
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.plan_tasks t where t.id = task_id and t.user_id = (select auth.uid()))
  );
