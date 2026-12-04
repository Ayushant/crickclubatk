-- Independent V1 deterministic practice plans. Editorial review is required before public launch.
create table public.v1_cricbuddy_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('batter','bowler','fielder')),
  goal text not null check (goal in ('technique','consistency','match-ready')),
  available_minutes integer not null check (available_minutes in (15,25,40)),
  catalogue_version text not null,
  drills jsonb not null,
  checklist jsonb not null,
  completed_drill_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index v1_cricbuddy_owner_created on public.v1_cricbuddy_plans(user_id,created_at desc) where deleted_at is null;
alter table public.v1_cricbuddy_plans enable row level security;
create policy v1_cricbuddy_own_select on public.v1_cricbuddy_plans for select to authenticated using (user_id=(select auth.uid()));
grant select on public.v1_cricbuddy_plans to authenticated;
