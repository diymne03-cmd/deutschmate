-- Perspectives are the professor's: only the professor writes them, only the student they're about reads them
-- (the professor can see and take back what they wrote). Other students see nothing.
alter policy "perspectives: groupmates write" on public.perspectives
  with check (author_id = (select auth.uid()) and public.is_professor() and public.same_group(owner_id));
alter policy "perspectives: groupmates write" on public.perspectives rename to "perspectives: professor writes";
