-- Communication with the professor is between the two of them: a reflection is read only by its
-- author and the professor of their group. No visibility choice (plans keep theirs).
drop policy if exists "reflections: group read" on public.reflections;
drop policy if exists "reflections: professor read" on public.reflections;
alter table public.reflections drop column if exists visibility;
create policy "reflections: professor read" on public.reflections for select
  using (public.is_professor() and public.same_group(user_id));
