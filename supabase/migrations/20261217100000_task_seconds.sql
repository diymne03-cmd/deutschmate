-- Record actual time to the second. actual_seconds is the source of truth; actual_minutes stays only so the
-- previous app version keeps working until the new one is deployed. A trigger keeps the two in step:
-- writing seconds sets minutes (rounded), writing only minutes (old app) sets seconds = minutes * 60.
alter table public.plan_tasks add column actual_seconds int check (actual_seconds >= 0);

-- Backfill: timed tasks from their finished sessions (exact), others from the hand-entered minutes.
update public.plan_tasks p
set actual_seconds = coalesce(
  (select round(extract(epoch from sum(s.ended_at - s.started_at)))::int
   from public.task_sessions s where s.task_id = p.id and s.ended_at is not null),
  p.actual_minutes * 60);

create function public.plan_tasks_sync_time() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.actual_seconds is not null then
      new.actual_minutes := round(new.actual_seconds / 60.0)::int;
    elsif new.actual_minutes is not null then
      new.actual_seconds := new.actual_minutes * 60;
    end if;
  elsif new.actual_seconds is distinct from old.actual_seconds then
    new.actual_minutes := round(new.actual_seconds / 60.0)::int;
  elsif new.actual_minutes is distinct from old.actual_minutes then
    new.actual_seconds := new.actual_minutes * 60;
  end if;
  return new;
end $$;

create trigger plan_tasks_sync_time before insert or update on public.plan_tasks
  for each row execute function public.plan_tasks_sync_time();
