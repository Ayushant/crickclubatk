-- Atkind Play V1 FitCoach and Fuel. Editorial content remains unpublished until reviewed.
create table public.v1_fit_routines (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  version integer not null default 1 check (version > 0),
  title text not null check (char_length(title) between 4 and 120),
  summary text not null,
  duration_minutes integer not null check (duration_minutes in (10,15,20)),
  goal text not null default 'general' check (goal in ('beginner','general','cricket')),
  experience text not null check (experience in ('beginner','regular')),
  equipment text[] not null default '{}',
  contraindications text[] not null default '{}',
  exercises jsonb not null check (jsonb_typeof(exercises)='array'),
  status text not null default 'draft' check (status in ('draft','published','retired')),
  reviewer text,
  reviewed_at timestamptz,
  published_at timestamptz,
  unique(slug,version),
  check (status <> 'published' or (reviewer is not null and reviewed_at is not null and published_at is not null))
);
create index v1_fit_published on public.v1_fit_routines(duration_minutes,experience) where status='published';
create table public.v1_fit_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null references public.v1_fit_routines(id),
  planned_day date not null,
  substitutions jsonb not null default '{}'::jsonb check (jsonb_typeof(substitutions)='object'),
  status text not null default 'scheduled' check (status in ('scheduled','running','paused','completed','stopped')),
  accumulated_seconds integer not null default 0 check (accumulated_seconds >= 0),
  segment_started_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id,routine_id,planned_day,created_at),
  check ((status='running' and segment_started_at is not null and started_at is not null and ended_at is null) or (status<>'running' and segment_started_at is null))
);
create unique index v1_fit_one_active on public.v1_fit_sessions(user_id) where status in ('running','paused');
create index v1_fit_sessions_owner_day on public.v1_fit_sessions(user_id,planned_day desc);
create table public.v1_fuel_meals (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  version integer not null default 1 check(version > 0),
  name text not null check(char_length(name) between 3 and 120),
  meal_slot text not null check(meal_slot in ('breakfast','lunch','snack','dinner')),
  dietary_tags text[] not null default '{}',
  exclusion_tags text[] not null default '{}',
  budget_band text not null check(budget_band in ('low','moderate')),
  prep_minutes integer not null check(prep_minutes between 0 and 90),
  ingredients jsonb not null check(jsonb_typeof(ingredients)='array'),
  guidance text not null,
  status text not null default 'draft' check(status in ('draft','published','retired')),
  reviewer text,
  reviewed_at timestamptz,
  published_at timestamptz,
  unique(slug,version),
  check(status <> 'published' or (reviewer is not null and reviewed_at is not null and published_at is not null))
);
create index v1_fuel_published on public.v1_fuel_meals(meal_slot,budget_band) where status='published';
create table public.v1_fuel_plan (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  meal_slot text not null check(meal_slot in ('breakfast','lunch','snack','dinner')),
  meal_id uuid not null references public.v1_fuel_meals(id),
  updated_at timestamptz not null default now(),
  primary key(user_id,day,meal_slot)
);
create table public.v1_fuel_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  diet text not null default 'any' check(diet in ('any','vegetarian','eggetarian','nonvegetarian','vegan')),
  exclusions text[] not null default '{}',
  budget_band text not null default 'low' check(budget_band in ('low','moderate')),
  prep_max integer not null default 30 check(prep_max between 5 and 90),
  updated_at timestamptz not null default now()
);
create table public.v1_fuel_shopping (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(btrim(title)) between 1 and 120),
  checked boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.v1_fuel_hydration (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  glasses integer not null default 0 check(glasses between 0 and 30),
  updated_at timestamptz not null default now(),
  primary key(user_id,day)
);
alter table public.v1_fit_routines enable row level security;
alter table public.v1_fit_sessions enable row level security;
alter table public.v1_fuel_meals enable row level security;
alter table public.v1_fuel_plan enable row level security;
alter table public.v1_fuel_preferences enable row level security;
alter table public.v1_fuel_shopping enable row level security;
alter table public.v1_fuel_hydration enable row level security;
create policy v1_fit_catalogue_read on public.v1_fit_routines for select to anon,authenticated using(status='published');
create policy v1_fit_sessions_read on public.v1_fit_sessions for select to authenticated using(user_id=(select auth.uid()));
create policy v1_fuel_catalogue_read on public.v1_fuel_meals for select to anon,authenticated using(status='published');
create policy v1_fuel_plan_read on public.v1_fuel_plan for select to authenticated using(user_id=(select auth.uid()));
create policy v1_fuel_preferences_read on public.v1_fuel_preferences for select to authenticated using(user_id=(select auth.uid()));
create policy v1_fuel_shopping_read on public.v1_fuel_shopping for select to authenticated using(user_id=(select auth.uid()));
create policy v1_fuel_hydration_read on public.v1_fuel_hydration for select to authenticated using(user_id=(select auth.uid()));
grant select on public.v1_fit_routines,public.v1_fuel_meals to anon,authenticated;
grant select on public.v1_fit_sessions,public.v1_fuel_plan,public.v1_fuel_preferences,public.v1_fuel_shopping,public.v1_fuel_hydration to authenticated;

create or replace function public.v1_fit_schedule(p_user uuid,p_routine uuid,p_day date)
returns public.v1_fit_sessions language plpgsql security definer set search_path=public,pg_temp as $$
declare result public.v1_fit_sessions%rowtype;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  perform 1 from public.v1_fit_routines where id=p_routine and status='published';
  if not found then raise exception 'Reviewed routine unavailable'; end if;
  if p_day is null then raise exception 'Invalid day'; end if;
  insert into public.v1_fit_sessions(user_id,routine_id,planned_day)
  values(p_user,p_routine,p_day) returning * into result;
  return result;
end $$;
create or replace function public.v1_fit_action(p_user uuid,p_id uuid,p_action text)
returns public.v1_fit_sessions language plpgsql security definer set search_path=public,pg_temp as $$
declare result public.v1_fit_sessions%rowtype; target_seconds integer; elapsed integer;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  select * into result from public.v1_fit_sessions where id=p_id and user_id=p_user for update;
  if not found then raise exception 'Workout unavailable'; end if;
  select duration_minutes*60 into target_seconds from public.v1_fit_routines where id=result.routine_id;
  if p_action='start' and result.status='scheduled' then
    if exists(select 1 from public.v1_fit_sessions where user_id=p_user and status in ('running','paused')) then raise exception 'Finish current workout first'; end if;
    update public.v1_fit_sessions set status='running',started_at=now(),segment_started_at=now() where id=p_id returning * into result;
  elsif p_action='pause' and result.status='running' then
    elapsed:=result.accumulated_seconds+greatest(0,floor(extract(epoch from now()-result.segment_started_at))::integer);
    update public.v1_fit_sessions set status='paused',segment_started_at=null,accumulated_seconds=least(elapsed,target_seconds) where id=p_id returning * into result;
  elsif p_action='resume' and result.status='paused' then
    update public.v1_fit_sessions set status='running',segment_started_at=now() where id=p_id returning * into result;
  elsif p_action='complete' and result.status in ('running','paused') then
    elapsed:=result.accumulated_seconds+case when result.segment_started_at is null then 0 else greatest(0,floor(extract(epoch from now()-result.segment_started_at))::integer) end;
    if elapsed<target_seconds then raise exception 'Workout timer has not finished'; end if;
    update public.v1_fit_sessions set status='completed',segment_started_at=null,accumulated_seconds=target_seconds,ended_at=now() where id=p_id returning * into result;
  elsif p_action='stop' and result.status in ('running','paused') then
    elapsed:=result.accumulated_seconds+case when result.segment_started_at is null then 0 else greatest(0,floor(extract(epoch from now()-result.segment_started_at))::integer) end;
    update public.v1_fit_sessions set status='stopped',segment_started_at=null,accumulated_seconds=least(elapsed,target_seconds),ended_at=now() where id=p_id returning * into result;
  elsif (p_action='complete' and result.status='completed') or (p_action='stop' and result.status='stopped') or (p_action='pause' and result.status='paused') or (p_action='start' and result.status='running') or (p_action='resume' and result.status='running') then
    return result;
  else
    raise exception 'Invalid workout action';
  end if;
  return result;
end $$;
revoke all on function public.v1_fit_schedule(uuid,uuid,date) from public,anon,authenticated;
revoke all on function public.v1_fit_action(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.v1_fit_schedule(uuid,uuid,date),public.v1_fit_action(uuid,uuid,text) to service_role;

create or replace function public.v1_fuel_choose_meal(p_user uuid,p_day date,p_slot text,p_meal uuid)
returns public.v1_fuel_plan language plpgsql security definer set search_path=public,pg_temp as $$
declare preferences public.v1_fuel_preferences%rowtype; meal public.v1_fuel_meals%rowtype; result public.v1_fuel_plan%rowtype;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  if p_day is null or p_slot not in ('breakfast','lunch','snack','dinner') then raise exception 'Invalid meal selection'; end if;
  select * into meal from public.v1_fuel_meals where id=p_meal and status='published';
  if not found or meal.meal_slot<>p_slot then raise exception 'Meal unavailable'; end if;
  select * into preferences from public.v1_fuel_preferences where user_id=p_user;
  if not found then preferences.diet:='any'; preferences.exclusions:='{}'; preferences.budget_band:='low'; preferences.prep_max:=30; end if;
  if (preferences.diet not in ('any','nonvegetarian') and not (preferences.diet=any(meal.dietary_tags) or (preferences.diet='vegetarian' and 'vegan'=any(meal.dietary_tags)) or (preferences.diet='eggetarian' and (meal.dietary_tags && array['vegetarian','vegan']))))
    or meal.exclusion_tags && preferences.exclusions
    or (preferences.budget_band='low' and meal.budget_band<>'low')
    or meal.prep_minutes>preferences.prep_max then
    raise exception 'Meal does not match preferences';
  end if;
  insert into public.v1_fuel_plan(user_id,day,meal_slot,meal_id) values(p_user,p_day,p_slot,p_meal)
  on conflict(user_id,day,meal_slot) do update set meal_id=excluded.meal_id,updated_at=now()
  returning * into result;
  return result;
end $$;
create or replace function public.v1_fuel_save_preferences(p_user uuid,p_diet text,p_exclusions text[],p_budget text,p_prep integer,p_clear boolean)
returns public.v1_fuel_preferences language plpgsql security definer set search_path=public,pg_temp as $$
declare result public.v1_fuel_preferences%rowtype;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  if p_diet not in ('any','vegetarian','eggetarian','nonvegetarian','vegan') or p_budget not in ('low','moderate') or p_prep not between 5 and 90 or cardinality(p_exclusions)>12 then raise exception 'Invalid food preferences'; end if;
  if exists(select 1 from public.v1_fuel_plan where user_id=p_user) and not coalesce(p_clear,false) then raise exception 'Confirm clearing saved meals'; end if;
  if coalesce(p_clear,false) then delete from public.v1_fuel_plan where user_id=p_user; end if;
  insert into public.v1_fuel_preferences(user_id,diet,exclusions,budget_band,prep_max)
  values(p_user,p_diet,p_exclusions,p_budget,p_prep)
  on conflict(user_id) do update set diet=excluded.diet,exclusions=excluded.exclusions,budget_band=excluded.budget_band,prep_max=excluded.prep_max,updated_at=now()
  returning * into result;
  return result;
end $$;
revoke all on function public.v1_fuel_choose_meal(uuid,date,text,uuid),public.v1_fuel_save_preferences(uuid,text,text[],text,integer,boolean) from public,anon,authenticated;
grant execute on function public.v1_fuel_choose_meal(uuid,date,text,uuid),public.v1_fuel_save_preferences(uuid,text,text[],text,integer,boolean) to service_role;
