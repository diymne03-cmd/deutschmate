-- 1) Announcements: only the professor and content admins post/edit/delete (leaders no longer by role alone;
--    a leader can grant themself content admin on /group).
create function public.can_announce() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where user_id = (select auth.uid()) and (member_role = 'professor' or is_content_admin)
  );
$$;

alter policy "announcements: staff insert" on public.announcements
  with check (public.can_announce() and author_id = (select auth.uid()) and group_id = public.my_group_id());
alter policy "announcements: staff update" on public.announcements
  using (public.can_announce() and group_id = public.my_group_id())
  with check (public.can_announce() and group_id = public.my_group_id());
alter policy "announcements: staff delete" on public.announcements
  using (public.can_announce() and group_id = public.my_group_id());

-- 2) Comments on announcements. Visibility rides on the announcements RLS (own group only).
create table public.announcement_comments (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.announcement_comments (announcement_id, created_at);
alter table public.announcement_comments enable row level security;
revoke all on public.announcement_comments from anon;

create policy "comments: read via visible announcement" on public.announcement_comments for select
  using (exists (select 1 from public.announcements a where a.id = announcement_id));
create policy "comments: members write own" on public.announcement_comments for insert
  with check (author_id = (select auth.uid()) and exists (select 1 from public.announcements a where a.id = announcement_id));
-- Authors delete their own; announcers moderate their group's threads. No editing.
create policy "comments: author or announcer delete" on public.announcement_comments for delete
  using (
    author_id = (select auth.uid())
    or (public.can_announce() and exists (select 1 from public.announcements a where a.id = announcement_id))
  );

-- 3) Plan color (owner-chosen, shown on plan cards and task labels).
alter table public.study_plans
  add column color text not null default '#10b981' check (color ~ '^#[0-9a-f]{6}$');
