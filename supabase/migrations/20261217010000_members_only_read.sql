-- Defense in depth: an auth user with no profile (e.g. someone who signed up directly against Supabase Auth,
-- bypassing the invite flow) must see nothing. Profiles are only created by the invite signup.

create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()));
$$;

revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

alter policy "profiles: members read" on public.profiles using (public.is_member());
alter policy "plans: public read" on public.study_plans using (visibility = 'public' and public.is_member());
alter policy "announcements: members read" on public.announcements using (public.is_member());
alter policy "sessions: read published" on public.class_sessions
  using ((status = 'published' and public.is_member()) or public.is_staff());
alter policy "attendance: members read" on public.session_attendance using (public.is_member());
-- plan_tasks / study_materials inherit this through their parent-visibility subqueries;
-- owner policies need a profile row via FK; is_staff / is_professor are false without a profile.
