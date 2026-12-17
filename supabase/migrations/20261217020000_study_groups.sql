-- Study groups. Roles (professor/student, content admin, leader) now live on the group membership.
-- Accounts are still invite-only: a group-creation code (group_id null, issued by the operator script) makes the
-- redeemer a new group's leader; leaders issue join codes for their own group in the app.
-- shortcut: one group per user (group_members.user_id unique); drop the unique and add a group switcher if users ever need several.

create table public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  member_role public.user_role not null default 'student',
  is_content_admin boolean not null default false,
  is_leader boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create unique index group_members_one_leader on public.group_members (group_id) where is_leader;

-- The unused pre-group seed codes would otherwise turn into group-creation codes.
delete from public.invite_codes where used_at is null;
alter table public.invite_codes
  add column group_id uuid references public.study_groups (id) on delete cascade, -- null = creates a new group
  add column created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  add column created_at timestamptz not null default now();

-- ───────────── helpers (security definer: read memberships without recursing through RLS) ─────────────

create function public.my_group_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select group_id from public.group_members where user_id = (select auth.uid());
$$;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where user_id = (select auth.uid()));
$$;

create or replace function public.is_professor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where user_id = (select auth.uid()) and member_role = 'professor');
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where user_id = (select auth.uid()) and (member_role = 'professor' or is_content_admin or is_leader)
  );
$$;

create function public.is_leader() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where user_id = (select auth.uid()) and is_leader);
$$;

create function public.same_group(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members me
    join public.group_members them on them.group_id = me.group_id
    where me.user_id = (select auth.uid()) and them.user_id = other
  );
$$;

-- Redeems a code for an existing auth user in one transaction (claim code, profile, group, membership).
-- Called by the server with the service role only; any failure rolls everything back.
create function public.redeem_invite(p_user_id uuid, p_email text, p_code text, p_display_name text, p_group_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invite_codes;
  gid uuid;
begin
  update public.invite_codes set used_at = now(), used_by = p_user_id
  where code = p_code and used_at is null
  returning * into inv;
  if not found then raise exception 'invalid_code'; end if;

  insert into public.profiles (id, email, display_name)
  values (p_user_id, p_email, p_display_name)
  on conflict (id) do nothing;

  if inv.group_id is null then
    if coalesce(btrim(p_group_name), '') = '' then raise exception 'group_name_required'; end if;
    insert into public.study_groups (name, created_by) values (btrim(p_group_name), p_user_id) returning id into gid;
  else
    gid := inv.group_id;
  end if;

  insert into public.group_members (group_id, user_id, member_role, is_content_admin, is_leader)
  values (gid, p_user_id, inv.assigned_role, inv.is_content_admin, inv.group_id is null);
  return gid;
end;
$$;

create function public.transfer_leadership(p_new_leader uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_leader() then raise exception 'not_leader'; end if;
  if p_new_leader = (select auth.uid()) or not public.same_group(p_new_leader) then raise exception 'invalid_target'; end if;
  update public.group_members set is_leader = false where user_id = (select auth.uid());
  update public.group_members set is_leader = true where user_id = p_new_leader;
end;
$$;

revoke execute on function public.my_group_id(), public.is_leader(), public.same_group(uuid),
  public.transfer_leadership(uuid) from public, anon;
grant execute on function public.my_group_id(), public.is_leader(), public.same_group(uuid),
  public.transfer_leadership(uuid) to authenticated;
revoke execute on function public.redeem_invite(uuid, text, text, text, text) from public, anon, authenticated;

-- Roles moved to group_members.
alter table public.profiles drop column role, drop column is_content_admin;

-- Group-owned content.
alter table public.announcements
  add column group_id uuid not null default public.my_group_id() references public.study_groups (id) on delete cascade;
alter table public.class_sessions
  add column group_id uuid not null default public.my_group_id() references public.study_groups (id) on delete cascade,
  drop constraint class_sessions_session_number_key,
  add constraint class_sessions_group_session_number_key unique (group_id, session_number);

-- ───────────────────────── RLS ─────────────────────────

alter table public.study_groups enable row level security;
alter table public.group_members enable row level security;

create policy "groups: members read" on public.study_groups
  for select to authenticated using (id = public.my_group_id());
create policy "groups: leader rename" on public.study_groups
  for update to authenticated
  using (id = public.my_group_id() and public.is_leader()) with check (id = public.my_group_id());
revoke update on public.study_groups from authenticated;
grant update (name) on public.study_groups to authenticated;

create policy "members: group read" on public.group_members
  for select to authenticated using (group_id = public.my_group_id());
create policy "members: leader update" on public.group_members
  for update to authenticated
  using (group_id = public.my_group_id() and public.is_leader()) with check (group_id = public.my_group_id());
create policy "members: leader removes others" on public.group_members
  for delete to authenticated
  using (group_id = public.my_group_id() and public.is_leader() and user_id <> (select auth.uid()));
revoke update on public.group_members from authenticated;
grant update (member_role, is_content_admin) on public.group_members to authenticated; -- is_leader only via transfer_leadership

-- invite_codes: leaders manage unused join codes of their own group (never group-creation codes).
create policy "invites: leader read" on public.invite_codes
  for select to authenticated using (group_id = public.my_group_id() and public.is_leader());
create policy "invites: leader create" on public.invite_codes
  for insert to authenticated
  with check (
    group_id = public.my_group_id() and public.is_leader()
    and used_at is null and used_by is null and created_by = (select auth.uid())
  );
create policy "invites: leader revoke unused" on public.invite_codes
  for delete to authenticated using (group_id = public.my_group_id() and public.is_leader() and used_at is null);

alter policy "profiles: members read" on public.profiles
  using (id = (select auth.uid()) or public.same_group(id));

alter policy "plans: public read" on public.study_plans
  using (visibility = 'public' and public.same_group(user_id));
alter policy "plans: professor read" on public.study_plans
  using (visibility <> 'private' and public.is_professor() and public.same_group(user_id));

alter policy "announcements: members read" on public.announcements using (group_id = public.my_group_id());
alter policy "announcements: staff insert" on public.announcements
  with check (public.is_staff() and author_id = (select auth.uid()) and group_id = public.my_group_id());
alter policy "announcements: staff update" on public.announcements
  using (public.is_staff() and group_id = public.my_group_id())
  with check (public.is_staff() and group_id = public.my_group_id());
alter policy "announcements: staff delete" on public.announcements
  using (public.is_staff() and group_id = public.my_group_id());

alter policy "sessions: read published" on public.class_sessions
  using (group_id = public.my_group_id() and (status = 'published' or public.is_staff()));
alter policy "sessions: staff write" on public.class_sessions
  using (public.is_staff() and group_id = public.my_group_id())
  with check (public.is_staff() and group_id = public.my_group_id());

alter policy "attendance: members read" on public.session_attendance
  using (exists (select 1 from public.class_sessions s where s.id = session_id));

alter policy "materials: staff write" on public.study_materials
  using (public.is_staff() and exists (select 1 from public.class_sessions s where s.id = session_id))
  with check (public.is_staff() and exists (select 1 from public.class_sessions s where s.id = session_id));

alter policy "feedbacks: professor all" on public.feedbacks
  using (public.is_professor() and public.same_group(student_id))
  with check (public.is_professor() and public.same_group(student_id));

revoke all on public.study_groups, public.group_members from anon;
