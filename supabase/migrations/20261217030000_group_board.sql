-- Daily board: one row per member of the caller's group for a KST date, disclosing per plan visibility:
--   numbers (counts, streak dates): own plans, public + progress_only, and professor_only/… for professors (never private)
--   task titles:                     own plans, public, and non-private for professors
-- security definer because progress_only numbers must be readable while the plans/tasks themselves are not.
create function public.group_board(p_date date)
returns table (
  user_id uuid,
  display_name text,
  avatar_color text,
  member_role public.user_role,
  has_plans boolean,
  numbers_visible boolean,
  total int,
  completed int,
  tasks jsonb,
  active_dates date[]
)
language sql stable security definer set search_path = '' as $$
  with me as (
    select (select auth.uid()) as uid, public.is_professor() as prof
  ),
  members as (
    select gm.user_id, gm.member_role, p.display_name, p.avatar_color
    from public.group_members gm
    join public.profiles p on p.id = gm.user_id
    where gm.group_id = public.my_group_id()
  ),
  plans as (
    select sp.id, sp.user_id,
      (sp.user_id = me.uid or sp.visibility in ('public', 'progress_only') or (me.prof and sp.visibility <> 'private')) as nums,
      (sp.user_id = me.uid or sp.visibility = 'public' or (me.prof and sp.visibility <> 'private')) as titles
    from public.study_plans sp, me
    where sp.user_id in (select m.user_id from members m)
  )
  select
    m.user_id, m.display_name, m.avatar_color, m.member_role,
    count(distinct pl.id) > 0,
    coalesce(bool_or(pl.nums), false),
    (count(t.id) filter (where pl.nums and t.scheduled_date = p_date))::int,
    (count(t.id) filter (where pl.nums and t.scheduled_date = p_date and t.is_completed))::int,
    coalesce(
      jsonb_agg(jsonb_build_object('title', t.title, 'done', t.is_completed) order by t.title)
        filter (where pl.titles and t.scheduled_date = p_date),
      '[]'::jsonb
    ),
    coalesce(
      array_agg(distinct t.scheduled_date)
        filter (where pl.nums and t.is_completed and t.scheduled_date between p_date - 120 and p_date),
      '{}'::date[]
    )
  from members m
  left join plans pl on pl.user_id = m.user_id
  left join public.plan_tasks t on t.plan_id = pl.id
  group by m.user_id, m.display_name, m.avatar_color, m.member_role
  order by m.display_name;
$$;

revoke execute on function public.group_board(date) from public, anon;
grant execute on function public.group_board(date) to authenticated;
