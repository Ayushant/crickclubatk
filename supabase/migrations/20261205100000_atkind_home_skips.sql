-- A skipped Home reminder is a view preference, not a completed Focus task.
create table public.v1_home_task_skips (
  task_id uuid primary key references public.v1_focus_tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  skipped_at timestamptz not null default now()
);
create index v1_home_task_skips_owner on public.v1_home_task_skips(user_id);
alter table public.v1_home_task_skips enable row level security;
create policy v1_home_task_skips_own on public.v1_home_task_skips
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.v1_home_task_skips to authenticated;

create function public.v1_home_clear_task_skip() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.status <> 'open' or new.deleted_at is not null then
    delete from public.v1_home_task_skips where task_id = new.id;
  end if;
  return new;
end $$;
create trigger v1_home_clear_task_skip_after_update
after update of status,deleted_at on public.v1_focus_tasks
for each row execute function public.v1_home_clear_task_skip();
revoke all on function public.v1_home_clear_task_skip() from public,anon,authenticated;
