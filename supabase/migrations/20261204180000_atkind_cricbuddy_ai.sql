-- Separate paid text AI queue for Atkind Play V1. Disabled until adult provider review.
create table public.v1_ai_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  max_request_paise integer not null default 100 check (max_request_paise between 1 and 1000),
  daily_budget_paise integer not null default 10000 check (daily_budget_paise >= 0),
  max_inflight integer not null default 10 check (max_inflight between 1 and 100),
  updated_at timestamptz not null default now()
);
insert into public.v1_ai_settings(id) values(true);

create table public.v1_ai_requests (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete restrict,
  period_id uuid not null references public.v1_pass_periods(id),
  question text not null check (char_length(btrim(question)) between 2 and 1200),
  status text not null default 'queued' check (status in ('queued','processing','completed','unknown','released')),
  max_cost_paise integer not null check (max_cost_paise between 1 and 1000),
  attempts integer not null default 0 check (attempts between 0 and 3),
  lease_until timestamptz,
  answer text,
  provider text,
  model text,
  billable_units integer check (billable_units >= 0),
  cost_paise integer check (cost_paise >= 0),
  pricing_version text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  deleted_at timestamptz,
  check ((status='completed' and answer is not null and cost_paise is not null and completed_at is not null) or status<>'completed')
);
create index v1_ai_owner_created on public.v1_ai_requests(user_id,created_at desc);
create index v1_ai_claimable on public.v1_ai_requests(status,lease_until,created_at) where status in ('queued','processing');
alter table public.v1_ai_requests enable row level security;
alter table public.v1_ai_settings enable row level security;
create policy v1_ai_own_read on public.v1_ai_requests for select to authenticated using (user_id=(select auth.uid()) and deleted_at is null);
grant select on public.v1_ai_requests to authenticated;

create or replace function public.v1_ai_enqueue(p_user uuid,p_id uuid,p_question text)
returns public.v1_ai_requests language plpgsql security definer set search_path=public,pg_temp as $$
declare v_existing public.v1_ai_requests%rowtype; v_settings public.v1_ai_settings%rowtype; v_period uuid; v_spend integer; v_inflight integer;
begin
  if p_id is null or p_question is null or char_length(btrim(p_question)) not between 2 and 1200 then raise exception 'Invalid text request'; end if;
  select * into v_existing from public.v1_ai_requests where id=p_id for update;
  if found then
    if v_existing.user_id<>p_user or v_existing.question<>btrim(p_question) then raise exception 'Request key mismatch'; end if;
    return v_existing;
  end if;
  select * into v_settings from public.v1_ai_settings where id=true for update;
  if not found or not v_settings.enabled then raise exception 'Text AI is paused'; end if;
  select coalesce(sum(cost_paise),0) into v_spend from public.v1_ai_requests
  where status='completed' and created_at>=date_trunc('day',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'
    and created_at<(date_trunc('day',now() at time zone 'Asia/Kolkata')+interval '1 day') at time zone 'Asia/Kolkata';
  select count(*) into v_inflight from public.v1_ai_requests where status in ('queued','processing','unknown');
  if v_inflight>=v_settings.max_inflight or v_spend+(v_inflight+1)*v_settings.max_request_paise>v_settings.daily_budget_paise then raise exception 'Text AI spending cap reached'; end if;
  v_period:=public.v1_pass_reserve_credit(p_user,p_id);
  insert into public.v1_ai_requests(id,user_id,period_id,question,max_cost_paise)
  values(p_id,p_user,v_period,btrim(p_question),v_settings.max_request_paise) returning * into v_existing;
  return v_existing;
end $$;

create or replace function public.v1_ai_claim()
returns public.v1_ai_requests language plpgsql security definer set search_path=public,pg_temp as $$
declare v_request public.v1_ai_requests%rowtype;
begin
  if not exists(select 1 from public.v1_ai_settings where id=true and enabled) then return null; end if;
  select r.* into v_request from public.v1_ai_requests r
  join public.v1_pass_periods p on p.id=r.period_id and p.status<>'revoked'
  where (r.status='queued' or (r.status='processing' and r.lease_until<now())) and r.attempts<3
  order by r.created_at for update of r skip locked limit 1;
  if not found then return null; end if;
  update public.v1_ai_requests set status='processing',attempts=attempts+1,lease_until=now()+interval '2 minutes'
  where id=v_request.id returning * into v_request;
  return v_request;
end $$;

create or replace function public.v1_ai_complete(p_id uuid,p_answer text,p_provider text,p_model text,p_units integer,p_cost integer,p_price_version text)
returns public.v1_ai_requests language plpgsql security definer set search_path=public,pg_temp as $$
declare v_request public.v1_ai_requests%rowtype;
begin
  select * into v_request from public.v1_ai_requests where id=p_id for update;
  if not found then raise exception 'Request unavailable'; end if;
  if v_request.status='completed' then return v_request; end if;
  if v_request.status<>'processing' or p_answer is null or length(p_answer) not between 1 and 6000 or p_provider is null or p_model is null or p_price_version is null or p_units<0 or p_cost<0 or p_cost>v_request.max_cost_paise then raise exception 'Invalid provider result'; end if;
  update public.v1_ai_requests set status='completed',answer=p_answer,provider=p_provider,model=p_model,billable_units=p_units,cost_paise=p_cost,pricing_version=p_price_version,completed_at=now(),lease_until=null
  where id=p_id returning * into v_request;
  return v_request;
end $$;

create or replace function public.v1_ai_retry_or_unknown(p_id uuid)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v_request public.v1_ai_requests%rowtype;
begin
  select * into v_request from public.v1_ai_requests where id=p_id for update;
  if not found then raise exception 'Request unavailable'; end if;
  if v_request.status<>'processing' then return v_request.status; end if;
  if v_request.attempts>=3 then
    update public.v1_ai_requests set status='unknown',lease_until=null where id=p_id;
    return 'unknown';
  end if;
  update public.v1_ai_requests set status='queued',lease_until=null where id=p_id;
  return 'queued';
end $$;

-- Only a verified operator may call this after proving the provider never accepted the request.
create or replace function public.v1_ai_release_unaccepted(p_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_request public.v1_ai_requests%rowtype;
begin
  select * into v_request from public.v1_ai_requests where id=p_id for update;
  if not found or v_request.status not in ('queued','unknown') then return false; end if;
  perform public.v1_pass_release_credit(v_request.user_id,p_id);
  update public.v1_ai_requests set status='released',lease_until=null where id=p_id;
  return true;
end $$;

revoke all on function public.v1_ai_enqueue(uuid,uuid,text),public.v1_ai_claim(),public.v1_ai_complete(uuid,text,text,text,integer,integer,text),public.v1_ai_retry_or_unknown(uuid),public.v1_ai_release_unaccepted(uuid) from public,anon,authenticated;
grant execute on function public.v1_ai_enqueue(uuid,uuid,text),public.v1_ai_claim(),public.v1_ai_complete(uuid,text,text,text,integer,integer,text),public.v1_ai_retry_or_unknown(uuid),public.v1_ai_release_unaccepted(uuid) to service_role;
