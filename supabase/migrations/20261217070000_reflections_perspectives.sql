-- "함께 본다": a one-line reflection per day, and perspectives others leave on someone's day —
-- an angle they saw, not advice. Nothing here is required of anyone.

create table public.reflections (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kst_date date not null,
  content text not null check (char_length(content) between 1 and 500),
  -- group = groupmates + professor, professor = professor only, private = owner only
  visibility text not null default 'professor' check (visibility in ('group', 'professor', 'private')),
  updated_at timestamptz not null default now(),
  primary key (user_id, kst_date)
);
alter table public.reflections enable row level security;
revoke all on public.reflections from anon;

create policy "reflections: owner all" on public.reflections for all
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "reflections: group read" on public.reflections for select
  using (visibility = 'group' and public.same_group(user_id));
create policy "reflections: professor read" on public.reflections for select
  using (visibility <> 'private' and public.is_professor() and public.same_group(user_id));

-- Perspectives are 1:1 — only the day's owner and the author see one.
create table public.perspectives (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kst_date date not null,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 300),
  created_at timestamptz not null default now(),
  check (author_id <> owner_id)
);
create index on public.perspectives (owner_id, kst_date);
alter table public.perspectives enable row level security;
revoke all on public.perspectives from anon;

create policy "perspectives: owner or author read" on public.perspectives for select
  using (owner_id = (select auth.uid()) or author_id = (select auth.uid()));
create policy "perspectives: groupmates write" on public.perspectives for insert
  with check (author_id = (select auth.uid()) and public.same_group(owner_id));
-- Authors take theirs back; owners can remove what they'd rather not keep. No editing.
create policy "perspectives: owner or author delete" on public.perspectives for delete
  using (owner_id = (select auth.uid()) or author_id = (select auth.uid()));
