-- Independent Atkind Play rolling passes. Do not reuse dated Cricket Club cohorts.
create table public.v1_pass_plan_versions (
  id uuid primary key default gen_random_uuid(),
  tier text not null check (tier in ('plus','pro')),
  version integer not null check (version > 0),
  price_paise integer not null check (price_paise > 0),
  credits integer not null check (credits > 0),
  duration_seconds integer not null default 2592000 check (duration_seconds = 2592000),
  published_at timestamptz,
  retired_at timestamptz,
  created_at timestamptz not null default now(),
  unique(tier,version),
  check (retired_at is null or (published_at is not null and retired_at>=published_at)),
  check ((tier='plus' and price_paise=19900 and credits=10) or (tier='pro' and price_paise=39900 and credits=30))
);
insert into public.v1_pass_plan_versions(tier,version,price_paise,credits) values ('plus',1,19900,10),('pro',1,39900,30);
create unique index v1_one_published_plan_per_tier on public.v1_pass_plan_versions(tier) where published_at is not null and retired_at is null;
create function public.v1_plan_immutable() returns trigger language plpgsql as $$ begin
  if old.published_at is not null then
    if (to_jsonb(old)-'retired_at')<>(to_jsonb(new)-'retired_at') or old.retired_at is not null or new.retired_at is null then raise exception 'Published pass plan is immutable'; end if;
    return new;
  end if;
  if old.tier<>new.tier or old.version<>new.version or old.price_paise<>new.price_paise or old.credits<>new.credits or old.duration_seconds<>new.duration_seconds then raise exception 'Create a new pass plan version'; end if;
  return new;
end $$;
create trigger v1_plan_immutable_trigger before update on public.v1_pass_plan_versions for each row execute function public.v1_plan_immutable();

create table public.v1_pass_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  client_key uuid not null,
  purpose text not null check (purpose in ('base','renewal','upgrade')),
  target_tier text not null check (target_tier in ('plus','pro')),
  plan_version_id uuid references public.v1_pass_plan_versions(id),
  expected_period_id uuid,
  expected_period_version integer,
  amount_paise integer not null check (amount_paise in (19900,39900,20000)),
  credit_delta integer not null check (credit_delta in (10,20,30)),
  snapshot jsonb not null,
  state text not null default 'pending' check (state in ('pending','captured','refund_due','refunded')),
  provider_setup text not null default 'unclaimed' check (provider_setup in ('unclaimed','creating','ready')),
  provider_order_id text unique,
  provider_payment_id text unique,
  refund_state text check (refund_state in ('requested','approved','submitted','processed','failed')),
  provider_refund_id text unique,
  created_at timestamptz not null default now(),
  captured_at timestamptz,
  fulfilled_at timestamptz,
  refunded_at timestamptz,
  unique(user_id,client_key),
  check ((purpose='upgrade' and target_tier='pro' and amount_paise=20000 and credit_delta=20 and expected_period_id is not null) or
         (purpose in ('base','renewal') and plan_version_id is not null))
);
create index v1_orders_user_created on public.v1_pass_orders(user_id,created_at desc);
create unique index v1_one_open_order_per_user on public.v1_pass_orders(user_id) where state='pending';
create table public.v1_pass_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  base_order_id uuid not null unique references public.v1_pass_orders(id),
  tier text not null check (tier in ('plus','pro')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null check (status in ('active','scheduled','revoked')),
  version integer not null default 1,
  upgraded_by_order_id uuid unique references public.v1_pass_orders(id),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at=starts_at+interval '30 days'),
  check (ends_at>starts_at)
);
alter table public.v1_pass_orders add constraint v1_orders_expected_period_fk foreign key(expected_period_id) references public.v1_pass_periods(id);
create index v1_pass_periods_user_window on public.v1_pass_periods(user_id,starts_at,ends_at) where status<>'revoked';
create table public.v1_pass_credit_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  period_id uuid not null references public.v1_pass_periods(id),
  order_id uuid not null references public.v1_pass_orders(id),
  kind text not null check (kind in ('grant','upgrade','spend','release','reversal')),
  delta integer not null check (delta <> 0),
  source_key text not null,
  created_at timestamptz not null default now(),
  unique(period_id,source_key),
  check ((kind in ('grant','upgrade','release') and delta>0) or (kind in ('spend','reversal') and delta<0))
);
create index v1_pass_credits_period on public.v1_pass_credit_entries(period_id,created_at);
create table public.v1_pass_webhook_events (
  event_id text primary key,
  event_type text not null,
  order_id uuid references public.v1_pass_orders(id),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);
create table public.v1_pass_refund_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.v1_pass_orders(id),
  actor_id uuid references auth.users(id),
  state text not null check (state in ('requested','approved','submitted','processed','failed')),
  reason text,
  created_at timestamptz not null default now()
);
create index v1_pass_refund_events_order on public.v1_pass_refund_events(order_id,created_at);

alter table public.v1_pass_plan_versions enable row level security;
alter table public.v1_pass_orders enable row level security;
alter table public.v1_pass_periods enable row level security;
alter table public.v1_pass_credit_entries enable row level security;
alter table public.v1_pass_webhook_events enable row level security;
alter table public.v1_pass_refund_events enable row level security;
create policy v1_pass_published_plans on public.v1_pass_plan_versions for select to anon,authenticated using (published_at is not null and retired_at is null);
create policy v1_pass_own_orders on public.v1_pass_orders for select to authenticated using (user_id=(select auth.uid()));
create policy v1_pass_own_periods on public.v1_pass_periods for select to authenticated using (user_id=(select auth.uid()));
create policy v1_pass_own_credits on public.v1_pass_credit_entries for select to authenticated using (user_id=(select auth.uid()));
create policy v1_pass_own_refund_events on public.v1_pass_refund_events for select to authenticated using (exists(select 1 from public.v1_pass_orders o where o.id=order_id and o.user_id=(select auth.uid())));
grant select on public.v1_pass_plan_versions to anon,authenticated;
grant select on public.v1_pass_orders,public.v1_pass_periods,public.v1_pass_credit_entries to authenticated;
grant select on public.v1_pass_refund_events to authenticated;

create or replace function public.v1_pass_reserve(p_user uuid,p_key uuid,p_purpose text,p_tier text)
returns public.v1_pass_orders language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.v1_pass_orders%rowtype; v_current public.v1_pass_periods%rowtype; v_plan public.v1_pass_plan_versions%rowtype; v_price integer; v_credits integer; v_snapshot jsonb;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  select * into v_order from public.v1_pass_orders where user_id=p_user and client_key=p_key;
  if found then
    if v_order.purpose<>p_purpose or v_order.target_tier<>p_tier then raise exception 'Idempotency key mismatch'; end if;
    return v_order;
  end if;
  if p_purpose not in ('base','renewal','upgrade') or p_tier not in ('plus','pro') then raise exception 'Invalid pass choice'; end if;
  select * into v_current from public.v1_pass_periods where user_id=p_user and status<>'revoked' and starts_at<=now() and ends_at>now() order by starts_at desc limit 1;
  if p_purpose='base' and v_current.id is not null then raise exception 'Active pass already exists'; end if;
  if p_purpose='base' and exists(select 1 from public.v1_pass_periods where user_id=p_user and status='scheduled' and ends_at>now()) then raise exception 'Scheduled pass already exists'; end if;
  if p_purpose='renewal' and v_current.id is null then raise exception 'Active pass required'; end if;
  if p_purpose='renewal' and (v_current.tier<>p_tier or exists(select 1 from public.v1_pass_periods where user_id=p_user and status='scheduled' and starts_at>=v_current.ends_at)) then raise exception 'Renewal unavailable'; end if;
  if p_purpose='upgrade' and (v_current.id is null or v_current.tier<>'plus' or p_tier<>'pro' or v_current.upgraded_by_order_id is not null) then raise exception 'Upgrade unavailable'; end if;
  if p_purpose='upgrade' then
    v_price:=20000; v_credits:=20;
    v_snapshot:=jsonb_build_object('purpose',p_purpose,'tier',p_tier,'price_paise',v_price,'credit_delta',v_credits,'period_id',v_current.id,'period_ends_at',v_current.ends_at);
  else
    select * into v_plan from public.v1_pass_plan_versions where tier=p_tier and published_at is not null and retired_at is null;
    if not found then raise exception 'Published plan unavailable'; end if;
    v_price:=v_plan.price_paise; v_credits:=v_plan.credits;
    v_snapshot:=jsonb_build_object('purpose',p_purpose,'tier',p_tier,'plan_version_id',v_plan.id,'price_paise',v_price,'credit_delta',v_credits,'duration_seconds',v_plan.duration_seconds,'current_period_id',v_current.id,'current_ends_at',v_current.ends_at);
  end if;
  insert into public.v1_pass_orders(user_id,client_key,purpose,target_tier,plan_version_id,expected_period_id,expected_period_version,amount_paise,credit_delta,snapshot)
  values(p_user,p_key,p_purpose,p_tier,v_plan.id,v_current.id,v_current.version,v_price,v_credits,v_snapshot) returning * into v_order;
  return v_order;
end $$;

create or replace function public.v1_pass_claim_provider(p_order uuid) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
  update public.v1_pass_orders set provider_setup='creating' where id=p_order and state='pending' and provider_setup='unclaimed';
  return found;
end $$;
create or replace function public.v1_pass_provider_ready(p_order uuid,p_provider text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  update public.v1_pass_orders set provider_setup='ready',provider_order_id=p_provider where id=p_order and state='pending' and provider_setup='creating' and provider_order_id is null;
  if not found then raise exception 'Order provisioning conflict'; end if;
end $$;

create or replace function public.v1_pass_fulfil(p_order uuid,p_payment text,p_amount integer,p_currency text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.v1_pass_orders%rowtype; v_current public.v1_pass_periods%rowtype; v_period public.v1_pass_periods%rowtype; v_start timestamptz;
begin
  select * into v_order from public.v1_pass_orders where id=p_order for update;
  if not found then raise exception 'Order unavailable'; end if;
  perform 1 from public.profiles where user_id=v_order.user_id for update;
  if v_order.state='captured' then
    if v_order.provider_payment_id<>p_payment then raise exception 'Payment mismatch'; end if;
    return 'captured';
  end if;
  if v_order.state in ('refunded','refund_due') or v_order.refund_state in ('submitted','processed') then return 'refund_due'; end if;
  if v_order.provider_order_id is null or p_payment is null or p_amount<>v_order.amount_paise or p_currency<>'INR' then raise exception 'Payment mismatch'; end if;
  select * into v_current from public.v1_pass_periods where user_id=v_order.user_id and status<>'revoked' and starts_at<=now() and ends_at>now() order by starts_at desc limit 1;
  if v_order.purpose='base' then
    if v_current.id is not null or exists(select 1 from public.v1_pass_periods where user_id=v_order.user_id and status='scheduled' and ends_at>now()) then
      update public.v1_pass_orders set state='refund_due',provider_payment_id=p_payment,captured_at=now() where id=p_order; return 'refund_due';
    end if;
    v_start:=now();
  elsif v_order.purpose='renewal' then
    if v_current.id is distinct from v_order.expected_period_id or v_current.version is distinct from v_order.expected_period_version or v_current.tier<>v_order.target_tier or exists(select 1 from public.v1_pass_periods where user_id=v_order.user_id and status='scheduled' and starts_at>=v_current.ends_at) then
      update public.v1_pass_orders set state='refund_due',provider_payment_id=p_payment,captured_at=now() where id=p_order; return 'refund_due';
    end if;
    v_start:=v_current.ends_at;
  else
    if v_current.id is distinct from v_order.expected_period_id or v_current.version is distinct from v_order.expected_period_version or v_current.tier<>'plus' then
      update public.v1_pass_orders set state='refund_due',provider_payment_id=p_payment,captured_at=now() where id=p_order; return 'refund_due';
    end if;
    update public.v1_pass_periods set tier='pro',version=version+1,upgraded_by_order_id=p_order where id=v_current.id returning * into v_period;
    insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key) values(v_order.user_id,v_period.id,p_order,'upgrade',20,'upgrade:'||p_order);
  end if;
  if v_order.purpose in ('base','renewal') then
    insert into public.v1_pass_periods(user_id,base_order_id,tier,starts_at,ends_at,status)
    values(v_order.user_id,p_order,v_order.target_tier,v_start,v_start+interval '30 days',case when v_start>now() then 'scheduled' else 'active' end) returning * into v_period;
    insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key) values(v_order.user_id,v_period.id,p_order,'grant',v_order.credit_delta,'grant:'||p_order);
  end if;
  update public.v1_pass_orders set state='captured',provider_payment_id=p_payment,captured_at=now(),fulfilled_at=now() where id=p_order;
  return 'captured';
end $$;

create or replace function public.v1_pass_refund_processed(p_order uuid,p_refund text) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.v1_pass_orders%rowtype; v_period public.v1_pass_periods%rowtype; v_balance integer;
begin
  select * into v_order from public.v1_pass_orders where id=p_order for update;
  if not found then raise exception 'Order unavailable'; end if;
  perform 1 from public.profiles where user_id=v_order.user_id for update;
  if v_order.refund_state='processed' then
    if v_order.provider_refund_id<>p_refund then raise exception 'Refund mismatch'; end if;
    return 'processed';
  end if;
  if p_refund is null or length(p_refund)<4 then raise exception 'Invalid refund'; end if;
  if v_order.purpose='upgrade' and v_order.state<>'refund_due' then raise exception 'Upgrade refund needs dependent pass review'; end if;
  select * into v_period from public.v1_pass_periods where base_order_id=p_order for update;
  if v_period.id is not null then
    if v_period.upgraded_by_order_id is not null or exists(select 1 from public.v1_pass_periods where user_id=v_order.user_id and starts_at>=v_period.ends_at and status<>'revoked') then raise exception 'Dependent pass needs review'; end if;
    select coalesce(sum(delta),0) into v_balance from public.v1_pass_credit_entries where period_id=v_period.id;
    if v_balance>0 then insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key) values(v_order.user_id,v_period.id,p_order,'reversal',-v_balance,'refund:'||p_order); end if;
    update public.v1_pass_periods set status='revoked',revoked_at=now(),version=version+1 where id=v_period.id;
  end if;
  update public.v1_pass_orders set state='refunded',refund_state='processed',provider_refund_id=p_refund,refunded_at=now() where id=p_order;
  insert into public.v1_pass_refund_events(order_id,state,reason) values(p_order,'processed','Provider-confirmed full refund');
  return 'processed';
end $$;

create or replace function public.v1_pass_refund_request(p_user uuid,p_order uuid,p_reason text) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.v1_pass_orders%rowtype;
begin
  if p_reason is null or length(btrim(p_reason))<5 or length(p_reason)>1000 then raise exception 'Refund reason required'; end if;
  select * into v_order from public.v1_pass_orders where id=p_order and user_id=p_user for update;
  if not found then raise exception 'Order unavailable'; end if;
  if v_order.state<>'captured' or v_order.refund_state is not null then raise exception 'Refund request unavailable'; end if;
  update public.v1_pass_orders set refund_state='requested' where id=p_order;
  insert into public.v1_pass_refund_events(order_id,actor_id,state,reason) values(p_order,p_user,'requested',btrim(p_reason));
  return 'requested';
end $$;

create or replace function public.v1_pass_refund_approve(p_actor uuid,p_order uuid) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.v1_pass_orders%rowtype; v_period public.v1_pass_periods%rowtype;
begin
  if not exists(select 1 from public.staff_roles where user_id=p_actor and role in ('admin','finance') and revoked_at is null) then raise exception 'Finance role required'; end if;
  select * into v_order from public.v1_pass_orders where id=p_order for update;
  if not found or not ((v_order.state='captured' and v_order.refund_state='requested') or (v_order.state='refund_due' and v_order.refund_state is null)) then raise exception 'Refund approval unavailable'; end if;
  if v_order.purpose='upgrade' and v_order.state<>'refund_due' then raise exception 'Dependent upgrade needs review'; end if;
  select * into v_period from public.v1_pass_periods where base_order_id=p_order;
  if v_period.id is not null and (v_period.upgraded_by_order_id is not null or exists(select 1 from public.v1_pass_periods where user_id=v_order.user_id and starts_at>=v_period.ends_at and status<>'revoked')) then raise exception 'Dependent pass needs review'; end if;
  update public.v1_pass_orders set refund_state='approved' where id=p_order;
  insert into public.v1_pass_refund_events(order_id,actor_id,state,reason) values(p_order,p_actor,'approved','Finance approval');
  return 'approved';
end $$;

create or replace function public.v1_pass_refund_claim(p_actor uuid,p_order uuid) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not exists(select 1 from public.staff_roles where user_id=p_actor and role in ('admin','finance') and revoked_at is null) then raise exception 'Finance role required'; end if;
  update public.v1_pass_orders set refund_state='submitted' where id=p_order and refund_state='approved' and provider_payment_id is not null and state in ('captured','refund_due');
  if not found then return false; end if;
  insert into public.v1_pass_refund_events(order_id,actor_id,state,reason) values(p_order,p_actor,'submitted','Provider submission claimed');
  return true;
end $$;

create or replace function public.v1_pass_refund_failed(p_order uuid,p_refund text) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order public.v1_pass_orders%rowtype;
begin
  select * into v_order from public.v1_pass_orders where id=p_order for update;
  if not found then raise exception 'Order unavailable'; end if;
  if v_order.refund_state='failed' then return 'failed'; end if;
  if v_order.refund_state<>'submitted' or v_order.state='refunded' or p_refund is null then raise exception 'Refund failure conflict'; end if;
  update public.v1_pass_orders set refund_state='failed',provider_refund_id=p_refund where id=p_order;
  insert into public.v1_pass_refund_events(order_id,state,reason) values(p_order,'failed','Provider-confirmed refund failure');
  return 'failed';
end $$;

-- One-credit text AI reservation. The caller must own the durable AI request.
create or replace function public.v1_pass_reserve_credit(p_user uuid,p_request uuid)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_period public.v1_pass_periods%rowtype; v_spend public.v1_pass_credit_entries%rowtype; v_balance integer;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  select * into v_spend from public.v1_pass_credit_entries where user_id=p_user and source_key='ai:'||p_request and kind='spend';
  if found then return v_spend.period_id; end if;
  select * into v_period from public.v1_pass_periods where user_id=p_user and status<>'revoked' and starts_at<=now() and ends_at>now() order by starts_at desc limit 1;
  if not found then raise exception 'Active paid pass required'; end if;
  select coalesce(sum(delta),0) into v_balance from public.v1_pass_credit_entries where period_id=v_period.id;
  if v_balance<1 then raise exception 'No text credits remain'; end if;
  insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key)
  values(p_user,v_period.id,v_period.base_order_id,'spend',-1,'ai:'||p_request);
  return v_period.id;
end $$;

create or replace function public.v1_pass_release_credit(p_user uuid,p_request uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_spend public.v1_pass_credit_entries%rowtype;
begin
  perform 1 from public.profiles where user_id=p_user for update;
  select * into v_spend from public.v1_pass_credit_entries where user_id=p_user and source_key='ai:'||p_request and kind='spend';
  if not found then return false; end if;
  if exists(select 1 from public.v1_pass_periods where id=v_spend.period_id and status='revoked') then return false; end if;
  insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key)
  values(p_user,v_spend.period_id,v_spend.order_id,'release',1,'release:'||p_request)
  on conflict(period_id,source_key) do nothing;
  return true;
end $$;

revoke all on function public.v1_pass_reserve(uuid,uuid,text,text),public.v1_pass_claim_provider(uuid),public.v1_pass_provider_ready(uuid,text),public.v1_pass_fulfil(uuid,text,integer,text),public.v1_pass_refund_processed(uuid,text),public.v1_pass_refund_request(uuid,uuid,text),public.v1_pass_refund_approve(uuid,uuid),public.v1_pass_refund_claim(uuid,uuid),public.v1_pass_refund_failed(uuid,text),public.v1_pass_reserve_credit(uuid,uuid),public.v1_pass_release_credit(uuid,uuid) from public,anon,authenticated;
grant execute on function public.v1_pass_reserve(uuid,uuid,text,text),public.v1_pass_claim_provider(uuid),public.v1_pass_provider_ready(uuid,text),public.v1_pass_fulfil(uuid,text,integer,text),public.v1_pass_refund_processed(uuid,text),public.v1_pass_refund_request(uuid,uuid,text),public.v1_pass_refund_approve(uuid,uuid),public.v1_pass_refund_claim(uuid,uuid),public.v1_pass_refund_failed(uuid,text),public.v1_pass_reserve_credit(uuid,uuid),public.v1_pass_release_credit(uuid,uuid) to service_role;
