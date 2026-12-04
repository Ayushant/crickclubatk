-- Connect Focus planning limits to independent Atkind Play passes.
create or replace function public.v1_focus_task_write(
  p_user uuid,p_id uuid,p_title text,p_day date,p_planned_start timestamptz,
  p_duration integer,p_priority integer,p_allow_overlap boolean default false
) returns public.v1_focus_tasks language plpgsql security definer set search_path=public,pg_temp as $$
declare v_task public.v1_focus_tasks%rowtype; v_count integer; v_paid boolean;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 160 or p_day is null or p_duration not between 15 and 180 or p_priority not between 1 and 3 then raise exception 'Invalid task'; end if;
  if p_planned_start is not null and (p_planned_start at time zone 'Asia/Kolkata')::date<>p_day then raise exception 'Start must fall on task day in India'; end if;
  if p_id is not null then
    select * into v_task from public.v1_focus_tasks where id=p_id and user_id=p_user and deleted_at is null for update;
    if not found then raise exception 'Task unavailable'; end if;
  end if;
  select exists(select 1 from public.v1_pass_periods where user_id=p_user and status<>'revoked' and starts_at<=now() and ends_at>now()) into v_paid;
  if not v_paid then
    select count(*) into v_count from public.v1_focus_tasks
    where user_id=p_user and day=p_day and deleted_at is null and (p_id is null or id<>p_id);
    if v_count>=3 then raise exception 'Free daily task limit reached'; end if;
  end if;
  if p_planned_start is not null and not coalesce(p_allow_overlap,false) and exists (
    select 1 from public.v1_focus_tasks t where t.user_id=p_user and t.day=p_day and t.deleted_at is null
    and (p_id is null or t.id<>p_id) and t.planned_start_at is not null
    and tstzrange(t.planned_start_at,t.planned_start_at+t.duration_minutes*interval '1 minute','[)')
        && tstzrange(p_planned_start,p_planned_start+p_duration*interval '1 minute','[)')
  ) then raise exception 'Schedule overlap; explicit override required'; end if;
  if p_id is null then
    insert into public.v1_focus_tasks(user_id,title,day,planned_start_at,duration_minutes,priority)
    values(p_user,btrim(p_title),p_day,p_planned_start,p_duration,p_priority) returning * into v_task;
  else
    update public.v1_focus_tasks set title=btrim(p_title),day=p_day,planned_start_at=p_planned_start,
      duration_minutes=p_duration,priority=p_priority,updated_at=now() where id=p_id returning * into v_task;
  end if;
  return v_task;
end $$;
revoke all on function public.v1_focus_task_write(uuid,uuid,text,date,timestamptz,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.v1_focus_task_write(uuid,uuid,text,date,timestamptz,integer,integer,boolean) to service_role;
