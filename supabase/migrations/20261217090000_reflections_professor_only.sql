-- Communication with the professor is between the two of them. A reflection is either shared with the
-- professor of the author's group ('professor', default) or kept to the author alone ('private' —
-- the professor can't read it either). Groupmates never read reflections. (Plans keep their own levels.)
drop policy if exists "reflections: group read" on public.reflections;
drop policy if exists "reflections: professor read" on public.reflections;
update public.reflections set visibility = 'professor' where visibility = 'group';
alter table public.reflections drop constraint if exists reflections_visibility_check;
alter table public.reflections add constraint reflections_visibility_check check (visibility in ('professor', 'private'));
create policy "reflections: professor read" on public.reflections for select
  using (visibility = 'professor' and public.is_professor() and public.same_group(user_id));
