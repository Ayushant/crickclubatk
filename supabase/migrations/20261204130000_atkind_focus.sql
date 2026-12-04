-- Additive Atkind Play V1 Focus data. The earlier Cricket Club tables remain untouched.
create table public.v1_focus_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  day date not null,
  planned_start_at timestamptz,
  duration_minutes integer not null check (duration_minutes between 15 and 180),
  priority integer not null default 2 check (priority between 1 and 3),
  status text not null default 'open' check (status in ('open','completed')),
  completed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (planned_start_at is null or (planned_start_at at time zone 'Asia/Kolkata')::date = day)
);
create index v1_focus_tasks_owner_day on public.v1_focus_tasks(user_id,day,created_at) where deleted_at is null;

create table public.v1_focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.v1_focus_tasks(id) on delete set null,
  duration_seconds integer not null check (duration_seconds in (900,1500,3000)),
  accumulated_seconds integer not null default 0 check (accumulated_seconds >= 0),
  segment_started_at timestamptz,
  status text not null default 'running' check (status in ('running','paused','completed','stopped')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  check ((status='running' and segment_started_at is not null and ended_at is null) or
         (status='paused' and segment_started_at is null and ended_at is null) or
         (status in ('completed','stopped') and segment_started_at is null and ended_at is not null))
);
create unique index v1_focus_one_active_session on public.v1_focus_sessions(user_id) where status in ('running','paused');
create index v1_focus_sessions_owner_started on public.v1_focus_sessions(user_id,started_at desc);

create table public.v1_focus_completion_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null check (source_type in ('task','session')),
  source_id uuid not null,
  actual_seconds integer not null default 0 check (actual_seconds >= 0),
  completed_at timestamptz not null default now(),
  unique (source_type,source_id)
);
create index v1_focus_completion_owner_time on public.v1_focus_completion_events(user_id,completed_at desc);

create table public.v1_focus_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  rest_days integer[] not null default '{}',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  check (rest_days <@ array[0,1,2,3,4,5,6])
);
create index v1_focus_habits_owner on public.v1_focus_habits(user_id) where archived_at is null;
create table public.v1_focus_habit_logs (
  habit_id uuid not null references public.v1_focus_habits(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  marked_at timestamptz not null default now(),
  primary key (habit_id,day)
);
create index v1_focus_habit_logs_owner_day on public.v1_focus_habit_logs(user_id,day desc);

alter table public.v1_focus_tasks enable row level security;
alter table public.v1_focus_sessions enable row level security;
alter table public.v1_focus_completion_events enable row level security;
alter table public.v1_focus_habits enable row level security;
alter table public.v1_focus_habit_logs enable row level security;
create policy v1_focus_tasks_own on public.v1_focus_tasks for select to authenticated using (user_id=(select auth.uid()));
create policy v1_focus_sessions_own on public.v1_focus_sessions for select to authenticated using (user_id=(select auth.uid()));
create policy v1_focus_events_own on public.v1_focus_completion_events for select to authenticated using (user_id=(select auth.uid()));
create policy v1_focus_habits_own on public.v1_focus_habits for select to authenticated using (user_id=(select auth.uid()));
create policy v1_focus_habit_logs_own on public.v1_focus_habit_logs for select to authenticated using (user_id=(select auth.uid()));
grant select on public.v1_focus_tasks,public.v1_focus_sessions,public.v1_focus_completion_events,public.v1_focus_habits,public.v1_focus_habit_logs to authenticated;

-- Locking the adult profile serialises same-account plan and timer writes.
create or replace function public.v1_focus_task_write(
  p_user uuid,p_id uuid,p_title text,p_day date,p_planned_start timestamptz,
  p_duration integer,p_priority integer,p_allow_overlap boolean default false
) returns public.v1_focus_tasks language plpgsql security definer set search_path=public,pg_temp as $$
declare v_task public.v1_focus_tasks%rowtype; v_count integer;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 160 or p_day is null or p_duration not between 15 and 180 or p_priority not between 1 and 3 then raise exception 'Invalid task'; end if;
  if p_planned_start is not null and (p_planned_start at time zone 'Asia/Kolkata')::date<>p_day then raise exception 'Start must fall on task day in India'; end if;
  if p_id is not null then
    select * into v_task from public.v1_focus_tasks where id=p_id and user_id=p_user and deleted_at is null for update;
    if not found then raise exception 'Task unavailable'; end if;
  end if;
  select count(*) into v_count from public.v1_focus_tasks
  where user_id=p_user and day=p_day and deleted_at is null and (p_id is null or id<>p_id);
  if v_count>=3 then raise exception 'Free daily task limit reached'; end if;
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
revoke execute on function public.v1_focus_task_write(uuid,uuid,text,date,timestamptz,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.v1_focus_task_write(uuid,uuid,text,date,timestamptz,integer,integer,boolean) to service_role;

create or replace function public.v1_focus_task_action(p_user uuid,p_id uuid,p_action text)
returns public.v1_focus_tasks language plpgsql security definer set search_path=public,pg_temp as $$
declare v_task public.v1_focus_tasks%rowtype;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  select * into v_task from public.v1_focus_tasks where id=p_id and user_id=p_user and deleted_at is null for update;
  if not found then raise exception 'Task unavailable'; end if;
  if p_action='complete' then
    update public.v1_focus_tasks set status='completed',completed_at=coalesce(completed_at,now()),updated_at=now() where id=p_id returning * into v_task;
    insert into public.v1_focus_completion_events(user_id,source_type,source_id) values(p_user,'task',p_id) on conflict(source_type,source_id) do nothing;
  elsif p_action='reopen' then
    update public.v1_focus_tasks set status='open',completed_at=null,updated_at=now() where id=p_id returning * into v_task;
    delete from public.v1_focus_completion_events where source_type='task' and source_id=p_id and user_id=p_user;
  elsif p_action='delete' then
    update public.v1_focus_tasks set deleted_at=now(),updated_at=now() where id=p_id returning * into v_task;
  else raise exception 'Invalid task action'; end if;
  return v_task;
end $$;
revoke execute on function public.v1_focus_task_action(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.v1_focus_task_action(uuid,uuid,text) to service_role;

create or replace function public.v1_focus_session_start(p_user uuid,p_task uuid,p_duration_minutes integer)
returns public.v1_focus_sessions language plpgsql security definer set search_path=public,pg_temp as $$
declare v_session public.v1_focus_sessions%rowtype;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  if p_duration_minutes not in (15,25,50) then raise exception 'Invalid focus duration'; end if;
  if p_task is not null and not exists(select 1 from public.v1_focus_tasks where id=p_task and user_id=p_user and deleted_at is null) then raise exception 'Task unavailable'; end if;
  select * into v_session from public.v1_focus_sessions where user_id=p_user and status in ('running','paused') limit 1;
  if found then raise exception 'Finish the current focus session first'; end if;
  insert into public.v1_focus_sessions(user_id,task_id,duration_seconds,segment_started_at)
  values(p_user,p_task,p_duration_minutes*60,now()) returning * into v_session;
  return v_session;
end $$;
revoke execute on function public.v1_focus_session_start(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.v1_focus_session_start(uuid,uuid,integer) to service_role;

create or replace function public.v1_focus_session_action(p_user uuid,p_id uuid,p_action text)
returns public.v1_focus_sessions language plpgsql security definer set search_path=public,pg_temp as $$
declare v_session public.v1_focus_sessions%rowtype; v_seconds integer;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  select * into v_session from public.v1_focus_sessions where id=p_id and user_id=p_user for update;
  if not found then raise exception 'Focus session unavailable'; end if;
  if v_session.status in ('completed','stopped') then
    if (p_action='complete' and v_session.status='completed') or (p_action='stop' and v_session.status='stopped') then return v_session; end if;
    raise exception 'Focus session already ended';
  end if;
  v_seconds:=least(v_session.duration_seconds,v_session.accumulated_seconds+
    case when v_session.status='running' then greatest(0,floor(extract(epoch from now()-v_session.segment_started_at))::integer) else 0 end);
  if p_action='pause' then
    if v_session.status='paused' then return v_session; end if;
    update public.v1_focus_sessions set accumulated_seconds=v_seconds,segment_started_at=null,status='paused' where id=p_id returning * into v_session;
  elsif p_action='resume' then
    if v_session.status='running' then return v_session; end if;
    if v_seconds>=v_session.duration_seconds then raise exception 'Complete the finished session'; end if;
    update public.v1_focus_sessions set segment_started_at=now(),status='running' where id=p_id returning * into v_session;
  elsif p_action in ('complete','stop') then
    if p_action='complete' and v_seconds<v_session.duration_seconds then raise exception 'Focus timer has not finished'; end if;
    update public.v1_focus_sessions set accumulated_seconds=v_seconds,segment_started_at=null,
      status=case when p_action='complete' then 'completed' else 'stopped' end,ended_at=now()
      where id=p_id returning * into v_session;
    if p_action='complete' then
      insert into public.v1_focus_completion_events(user_id,source_type,source_id,actual_seconds)
      values(p_user,'session',p_id,v_seconds) on conflict(source_type,source_id) do nothing;
    end if;
  else raise exception 'Invalid focus action'; end if;
  return v_session;
end $$;
revoke execute on function public.v1_focus_session_action(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.v1_focus_session_action(uuid,uuid,text) to service_role;

create or replace function public.v1_focus_habit_write(p_user uuid,p_id uuid,p_title text,p_rest_days integer[])
returns public.v1_focus_habits language plpgsql security definer set search_path=public,pg_temp as $$
declare v_habit public.v1_focus_habits%rowtype;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 or p_rest_days is null or not p_rest_days <@ array[0,1,2,3,4,5,6] then raise exception 'Invalid habit'; end if;
  if p_id is null then
    insert into public.v1_focus_habits(user_id,title,rest_days) values(p_user,btrim(p_title),p_rest_days) returning * into v_habit;
  else
    update public.v1_focus_habits set title=btrim(p_title),rest_days=p_rest_days where id=p_id and user_id=p_user and archived_at is null returning * into v_habit;
    if not found then raise exception 'Habit unavailable'; end if;
  end if;
  return v_habit;
end $$;
revoke execute on function public.v1_focus_habit_write(uuid,uuid,text,integer[]) from public,anon,authenticated;
grant execute on function public.v1_focus_habit_write(uuid,uuid,text,integer[]) to service_role;

create or replace function public.v1_focus_habit_mark(p_user uuid,p_habit uuid,p_day date,p_mark boolean)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  if p_day is null or not exists(select 1 from public.v1_focus_habits where id=p_habit and user_id=p_user and archived_at is null) then raise exception 'Habit unavailable'; end if;
  if p_mark then
    insert into public.v1_focus_habit_logs(habit_id,user_id,day) values(p_habit,p_user,p_day) on conflict(habit_id,day) do nothing;
  else
    delete from public.v1_focus_habit_logs where habit_id=p_habit and user_id=p_user and day=p_day;
  end if;
  return p_mark;
end $$;
revoke execute on function public.v1_focus_habit_mark(uuid,uuid,date,boolean) from public,anon,authenticated;
grant execute on function public.v1_focus_habit_mark(uuid,uuid,date,boolean) to service_role;
