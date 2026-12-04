create extension if not exists pgcrypto;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  adult_declared_at timestamptz,
  route text check(route in ('play_better','cricket_at_home','matchroom')),
  goal text,
  context text,
  language text not null default 'en' check(language in ('en','hi')),
  created_at timestamptz not null default now()
);
create table public.staff_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check(role in ('admin','finance','coach','moderator')),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key(user_id,role)
);
create table public.policy_versions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('terms','privacy','refunds')),
  version text not null,
  approved_at timestamptz,
  body text not null,
  unique(kind,version)
);
create table public.policy_acceptances (
  user_id uuid not null references auth.users(id) on delete cascade,
  policy_id uuid not null references public.policy_versions(id),
  accepted_at timestamptz not null default now(),
  primary key(user_id,policy_id)
);
create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  status text not null default 'draft' check(status in ('draft','published','cancelled','completed')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  sales_open_at timestamptz not null,
  sales_close_at timestamptz not null,
  capacity integer not null default 300 check(capacity between 1 and 300),
  circle_capacity integer not null default 40 check(circle_capacity between 0 and 40),
  host_summary text,
  refund_policy_version text,
  tax_treatment text,
  check(starts_at < ends_at and sales_open_at < sales_close_at and sales_close_at <= ends_at)
);
create table public.plan_versions (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id),
  tier text not null check(tier in ('club','player','circle')),
  price_paise integer not null check(price_paise > 0),
  programme_credits integer not null check(programme_credits >= 0),
  flexible_credits integer not null check(flexible_credits >= 0),
  published_at timestamptz,
  unique(cohort_id,tier)
);
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id),
  kind text not null check(kind in ('club','clinic')),
  title text not null,
  agenda text not null default '',
  host_name text not null,
  host_verified_at timestamptz,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check(capacity > 0),
  status text not null default 'draft' check(status in ('draft','scheduled','cancelled','completed')),
  private_join_url text,
  check(starts_at < ends_at)
);
create table public.clinic_groups (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id),
  label text not null,
  capacity integer not null default 20 check(capacity between 1 and 20),
  unique(cohort_id,label)
);
alter table public.sessions add column clinic_group_id uuid references public.clinic_groups(id);
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  cohort_id uuid not null references public.cohorts(id),
  tier text not null check(tier in ('club','player','circle')),
  clinic_group_id uuid references public.clinic_groups(id),
  status text not null default 'active' check(status in ('active','suspended','revoked')),
  fulfilled_order_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  unique(user_id,cohort_id)
);
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  cohort_id uuid not null references public.cohorts(id),
  purpose text not null check(purpose in ('base','upgrade','topup')),
  from_tier text,
  tier text check(tier in ('club','player','circle')),
  amount_paise integer not null check(amount_paise > 0),
  currency text not null default 'INR' check(currency='INR'),
  programme_delta integer not null default 0,
  flexible_delta integer not null default 0,
  membership_version integer,
  provider_order_id text unique,
  provider_payment_id text unique,
  state text not null default 'pending' check(state in ('pending','captured','fulfilled','refund_due','refunded','failed')),
  hold_expires_at timestamptz,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  fulfilled_at timestamptz
);
alter table public.memberships add constraint membership_order_fk foreign key(fulfilled_order_id) references public.orders(id);
create index orders_owner_created_idx on public.orders(user_id,created_at desc);
create index orders_cohort_state_idx on public.orders(cohort_id,state);
create table public.seat_holds (
  order_id uuid primary key references public.orders(id) on delete cascade,
  cohort_id uuid not null references public.cohorts(id),
  circle boolean not null default false,
  clinic_group_id uuid references public.clinic_groups(id),
  expires_at timestamptz not null
);
create index seat_holds_cohort_idx on public.seat_holds(cohort_id,expires_at);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  provider_payment_id text not null unique,
  amount_paise integer not null,
  currency text not null,
  status text not null,
  observed_at timestamptz not null default now()
);
create table public.webhook_events (
  provider_event_id text primary key,
  event_type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);
create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  user_id uuid not null references auth.users(id),
  amount_paise integer not null check(amount_paise > 0),
  reason text not null,
  status text not null default 'requested' check(status in ('requested','rejected','approved','submitted','pending','processed','failed')),
  provider_refund_id text unique,
  idempotency_key text unique not null default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create table public.credit_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  cohort_id uuid not null references public.cohorts(id),
  order_id uuid references public.orders(id),
  kind text not null check(kind in ('programme','flexible')),
  amount integer not null check(amount > 0),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  unique(order_id,kind)
);
create table public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  grant_id uuid not null references public.credit_grants(id),
  user_id uuid not null references auth.users(id),
  amount integer not null check(amount <> 0),
  reason text not null,
  reference_id uuid not null,
  created_at timestamptz not null default now(),
  unique(grant_id,reason,reference_id)
);
create index credit_ledger_grant_idx on public.credit_ledger(grant_id);
create table public.ai_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  cohort_id uuid not null references public.cohorts(id),
  kind text not null check(kind in ('programme','flexible')),
  milestone_key text,
  question text not null,
  answer text,
  status text not null default 'queued' check(status in ('queued','processing','completed','failed','cancelled','unknown')),
  reserved_grant_id uuid references public.credit_grants(id),
  max_cost_paise integer not null default 100,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(user_id,cohort_id,milestone_key)
);
create table public.ai_attempts (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.ai_requests(id),
  provider text not null,
  model text,
  billable_units integer,
  pricing_version text,
  cost_paise integer not null default 0,
  status text not null,
  created_at timestamptz not null default now()
);
create table public.ai_settings (
  id boolean primary key default true check(id),
  enabled boolean not null default false,
  global_budget_paise integer not null default 0,
  per_account_budget_paise integer not null default 0,
  max_request_cost_paise integer not null default 100,
  max_concurrent_per_account integer not null default 1,
  updated_at timestamptz not null default now()
);
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  payload jsonb not null,
  status text not null default 'queued' check(status in ('queued','leased','done','dead')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  unique(kind,payload)
);
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  route text not null check(route in ('play_better','cricket_at_home','matchroom')),
  week integer not null check(week between 0 and 5),
  position integer not null,
  title text not null,
  purpose text not null,
  action text not null,
  observation text not null,
  next_step text not null,
  minutes integer not null,
  status text not null default 'draft' check(status in ('draft','reviewed','published','archived')),
  reviewer_id uuid references auth.users(id),
  reviewed_at timestamptz,
  unique(route,week,position)
);
create table public.activity_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  cohort_id uuid not null references public.cohorts(id),
  activity_id uuid not null references public.activities(id),
  status text not null default 'started' check(status in ('started','completed')),
  reflection text not null default '',
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(user_id,cohort_id,activity_id)
);
create table public.bookings (
  user_id uuid not null references auth.users(id),
  session_id uuid not null references public.sessions(id),
  status text not null default 'booked' check(status in ('booked','cancelled','attended','missed')),
  created_at timestamptz not null default now(),
  primary key(user_id,session_id)
);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id),
  user_id uuid not null references auth.users(id),
  parent_id uuid references public.posts(id),
  body text not null check(length(body) between 1 and 2000),
  status text not null default 'visible' check(status in ('visible','hidden','deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index posts_feed_idx on public.posts(cohort_id,created_at desc);
create table public.blocks (blocker_id uuid not null references auth.users(id), blocked_id uuid not null references auth.users(id), primary key(blocker_id,blocked_id), check(blocker_id<>blocked_id));
create table public.reports (id uuid primary key default gen_random_uuid(), post_id uuid not null references public.posts(id), reporter_id uuid not null references auth.users(id), reason text not null, status text not null default 'open', created_at timestamptz not null default now(), unique(post_id,reporter_id));
create table public.reviews (id uuid primary key default gen_random_uuid(), membership_id uuid not null unique references public.memberships(id), assigned_coach_id uuid references auth.users(id), status text not null default 'submitted' check(status in ('submitted','needs_information','queued','in_review','delivered')), submission_text text, feedback jsonb, due_at timestamptz, delivered_at timestamptz);
create table public.notifications (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), kind text not null, subject text not null, body text not null, status text not null default 'queued', created_at timestamptz not null default now());
create table public.privacy_requests (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), kind text not null check(kind in ('deletion')), status text not null default 'requested' check(status in ('requested','in_review','processing','completed','rejected')), reason text, created_at timestamptz not null default now(), completed_at timestamptz);
create table public.audit_events (id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users(id), action text not null, target_type text not null, target_id uuid, reason text, created_at timestamptz not null default now());

create or replace function public.has_active_membership(p_user uuid,p_cohort uuid,p_tier text default null) returns boolean language sql stable security invoker as $$
  select exists(select 1 from public.memberships m join public.orders o on o.id=m.fulfilled_order_id where m.user_id=p_user and m.cohort_id=p_cohort and m.status='active' and o.state='fulfilled' and m.starts_at<=now() and now()<m.ends_at and (p_tier is null or m.tier=p_tier or (p_tier='club' and m.tier in ('player','circle')) or (p_tier='player' and m.tier='circle')));
$$;

-- Every exposed table uses RLS. Privileged writes go through service-role-only server routes.
do $$ declare t text; begin
  foreach t in array array['profiles','staff_roles','policy_versions','policy_acceptances','cohorts','plan_versions','sessions','clinic_groups','memberships','orders','seat_holds','payments','webhook_events','refunds','credit_grants','credit_ledger','ai_requests','ai_attempts','jobs','activities','activity_records','bookings','posts','blocks','reports','reviews','notifications','privacy_requests','audit_events'] loop
    execute format('alter table public.%I enable row level security',t);
  end loop;
end $$;
alter table public.ai_settings enable row level security;
create policy profiles_own_read on public.profiles for select to authenticated using ((select auth.uid())=user_id);
create policy cohorts_public on public.cohorts for select to anon,authenticated using (status='published');
create policy plans_public on public.plan_versions for select to anon,authenticated using (published_at is not null and exists(select 1 from public.cohorts c where c.id=cohort_id and c.status='published'));
create policy sessions_public on public.sessions for select to anon,authenticated using (status='scheduled' and host_verified_at is not null and exists(select 1 from public.cohorts c where c.id=cohort_id and c.status='published'));
create policy activities_published on public.activities for select to authenticated using (status='published');
create policy memberships_own on public.memberships for select to authenticated using ((select auth.uid())=user_id);
create policy orders_own on public.orders for select to authenticated using ((select auth.uid())=user_id);
create policy payments_own on public.payments for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and o.user_id=(select auth.uid())));
create policy refunds_own on public.refunds for select to authenticated using ((select auth.uid())=user_id);
create policy grants_own on public.credit_grants for select to authenticated using ((select auth.uid())=user_id);
create policy ledger_own on public.credit_ledger for select to authenticated using ((select auth.uid())=user_id);
create policy ai_own on public.ai_requests for select to authenticated using ((select auth.uid())=user_id);
create policy records_own on public.activity_records for select to authenticated using ((select auth.uid())=user_id);
create policy bookings_own on public.bookings for select to authenticated using ((select auth.uid())=user_id);
create policy posts_active_read on public.posts for select to authenticated using (status='visible' and public.has_active_membership((select auth.uid()),cohort_id) and not exists(select 1 from public.blocks b where (b.blocker_id=(select auth.uid()) and b.blocked_id=user_id) or (b.blocked_id=(select auth.uid()) and b.blocker_id=user_id)));
create policy blocks_own on public.blocks for select to authenticated using ((select auth.uid())=blocker_id);
create policy blocks_reciprocal on public.blocks for select to authenticated using ((select auth.uid())=blocked_id);
create policy reviews_own on public.reviews for select to authenticated using (exists(select 1 from public.memberships m where m.id=membership_id and m.user_id=(select auth.uid())));
create policy notifications_own on public.notifications for select to authenticated using ((select auth.uid())=user_id);
create policy privacy_own on public.privacy_requests for select to authenticated using ((select auth.uid())=user_id);
-- Narrow public projection: the base table (including private_join_url) has no client grant.
create view public.public_sessions as
  select s.id,s.cohort_id,s.kind,s.title,s.agenda,s.host_name,s.starts_at,s.ends_at,s.capacity,s.status
  from public.sessions s join public.cohorts c on c.id=s.cohort_id
  where s.status='scheduled' and s.host_verified_at is not null and c.status='published';
grant select on public.cohorts,public.plan_versions,public.public_sessions to anon;
grant select on public.profiles,public.cohorts,public.plan_versions,public.public_sessions,public.memberships,public.orders,public.payments,public.refunds,public.credit_grants,public.credit_ledger,public.ai_requests,public.activities,public.activity_records,public.bookings,public.posts,public.blocks,public.reviews,public.notifications,public.privacy_requests to authenticated;

create or replace function public.save_activity_record(p_user uuid,p_activity uuid,p_reflection text,p_complete boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_activity public.activities%rowtype; v_member public.memberships%rowtype; v_route text; v_status text;
begin
  if length(p_reflection)>3000 then raise exception 'Reflection too long'; end if;
  select * into v_activity from public.activities where id=p_activity and status='published';
  if not found then raise exception 'Activity unavailable'; end if;
  select route into v_route from public.profiles where user_id=p_user;
  if v_route is distinct from v_activity.route then raise exception 'Wrong route'; end if;
  select m.* into v_member from public.memberships m join public.orders o on o.id=m.fulfilled_order_id where m.user_id=p_user and m.status='active' and o.state='fulfilled' and m.starts_at<=now() and now()<m.ends_at order by m.ends_at desc limit 1;
  if not found then raise exception 'No active membership'; end if;
  insert into public.activity_records(user_id,cohort_id,activity_id,status,reflection,completed_at)
  values(p_user,v_member.cohort_id,p_activity,case when p_complete then 'completed' else 'started' end,p_reflection,case when p_complete then now() end)
  on conflict(user_id,cohort_id,activity_id) do update set
    reflection=excluded.reflection,
    status=case when public.activity_records.status='completed' or excluded.status='completed' then 'completed' else 'started' end,
    completed_at=coalesce(public.activity_records.completed_at,excluded.completed_at),updated_at=now()
  returning status into v_status;
  return jsonb_build_object('status',v_status);
end $$;

create or replace function public.reserve_purchase(p_user uuid,p_cohort uuid,p_purpose text,p_tier text,p_amount integer,p_programme integer,p_flexible integer,p_snapshot jsonb)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare c public.cohorts%rowtype; m public.memberships%rowtype; v_id uuid; v_group uuid; v_from text; v_version integer; v_circle boolean; v_total integer; v_circle_count integer;
begin
  select * into c from public.cohorts where id=p_cohort for update;
  if not found or c.status<>'published' or now()<c.sales_open_at or now()>=c.sales_close_at or now()>=c.ends_at or c.refund_policy_version is null or c.tax_treatment is null then raise exception 'Offer unavailable'; end if;
  if not exists(select 1 from public.profiles where user_id=p_user and adult_declared_at is not null) then raise exception 'Adult declaration required'; end if;
  if not exists(select 1 from public.policy_acceptances a join public.policy_versions v on v.id=a.policy_id where a.user_id=p_user and v.kind='terms' and v.approved_at is not null)
    or not exists(select 1 from public.policy_acceptances a join public.policy_versions v on v.id=a.policy_id where a.user_id=p_user and v.kind='refunds' and v.version=c.refund_policy_version and v.approved_at is not null) then raise exception 'Policy acceptance required'; end if;
  select * into m from public.memberships where user_id=p_user and cohort_id=p_cohort for update;
  if p_purpose='base' then
    if found or p_tier not in ('club','player','circle') then raise exception 'Membership already exists'; end if;
  elsif p_purpose='upgrade' then
    if not found or m.status<>'active' or now()>=m.ends_at or not ((m.tier='club' and p_tier in ('player','circle')) or (m.tier='player' and p_tier='circle')) then raise exception 'Upgrade unavailable'; end if;
    v_from:=m.tier;v_version:=m.version;
  elsif p_purpose='topup' then
    if not found or m.status<>'active' or now()>=m.ends_at then raise exception 'Top-up unavailable'; end if;
    v_from:=m.tier;v_version:=m.version;
  else raise exception 'Invalid purpose'; end if;
  v_circle:=p_tier='circle' and (p_purpose='base' or m.tier<>'circle');
  if p_purpose='base' then
    select count(*) into v_total from public.memberships where cohort_id=p_cohort and status='active';
    v_total:=v_total+(select count(*) from public.seat_holds where cohort_id=p_cohort and expires_at>now() and order_id in (select id from public.orders where purpose='base' and state='pending'));
    if v_total>=c.capacity then raise exception 'Cohort full'; end if;
  end if;
  if v_circle then
    select count(*) into v_circle_count from public.memberships where cohort_id=p_cohort and tier='circle' and status='active';
    v_circle_count:=v_circle_count+(select count(*) from public.seat_holds where cohort_id=p_cohort and circle and expires_at>now() and order_id in (select id from public.orders where state='pending'));
    if v_circle_count>=c.circle_capacity then raise exception 'Circle full'; end if;
    select g.id into v_group from public.clinic_groups g where g.cohort_id=p_cohort and
      (select count(*) from public.memberships mm where mm.clinic_group_id=g.id and mm.status='active')+
      (select count(*) from public.seat_holds hh where hh.clinic_group_id=g.id and hh.expires_at>now())<g.capacity order by g.label limit 1;
    if v_group is null then raise exception 'Clinic groups full'; end if;
    if (select count(*) from public.sessions where cohort_id=p_cohort and kind='clinic' and status='scheduled' and host_verified_at is not null and starts_at>now())<2 then raise exception 'Clinics unavailable'; end if;
  end if;
  insert into public.orders(user_id,cohort_id,purpose,from_tier,tier,amount_paise,programme_delta,flexible_delta,membership_version,snapshot,hold_expires_at)
  values(p_user,p_cohort,p_purpose,v_from,p_tier,p_amount,p_programme,p_flexible,v_version,p_snapshot,now()+interval '10 minutes') returning id into v_id;
  insert into public.seat_holds(order_id,cohort_id,circle,clinic_group_id,expires_at) values(v_id,p_cohort,v_circle,v_group,now()+interval '10 minutes');
  return v_id;
end $$;

create or replace function public.fulfil_captured_order(p_order uuid,p_payment text,p_amount integer,p_currency text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders%rowtype;c public.cohorts%rowtype;m public.memberships%rowtype;h public.seat_holds%rowtype;v_grant uuid;v_total integer;
begin
  select * into o from public.orders where id=p_order for update;
  if not found then raise exception 'Unknown order'; end if;
  if o.state='fulfilled' then return 'fulfilled'; end if;
  if o.state in ('refund_due','refunded') or exists(select 1 from public.refunds where order_id=o.id and status in ('approved','submitted','pending','processed')) then return 'refund_due'; end if;
  if o.amount_paise<>p_amount or o.currency<>p_currency or p_currency<>'INR' or p_payment is null then raise exception 'Payment mismatch'; end if;
  select * into c from public.cohorts where id=o.cohort_id for update;
  select * into h from public.seat_holds where order_id=o.id;
  if c.status='cancelled' or now()>=c.ends_at then update public.orders set state='refund_due',provider_payment_id=p_payment where id=o.id; return 'refund_due'; end if;
  if o.purpose='base' then
    if exists(select 1 from public.memberships where user_id=o.user_id and cohort_id=o.cohort_id) then update public.orders set state='refund_due',provider_payment_id=p_payment where id=o.id;return 'refund_due';end if;
    select count(*) into v_total from public.memberships where cohort_id=o.cohort_id and status='active';
    v_total:=v_total+(select count(*) from public.seat_holds where cohort_id=o.cohort_id and order_id<>o.id and expires_at>now() and order_id in (select id from public.orders where purpose='base' and state='pending'));
    if v_total>=c.capacity then update public.orders set state='refund_due',provider_payment_id=p_payment where id=o.id;return 'refund_due';end if;
    if o.tier='circle' and ((select count(*) from public.memberships where cohort_id=o.cohort_id and tier='circle' and status='active')+(select count(*) from public.seat_holds where cohort_id=o.cohort_id and order_id<>o.id and circle and expires_at>now())>=c.circle_capacity or h.clinic_group_id is null or (select count(*) from public.memberships where clinic_group_id=h.clinic_group_id and status='active') + (select count(*) from public.seat_holds where clinic_group_id=h.clinic_group_id and order_id<>o.id and expires_at>now()) >= (select capacity from public.clinic_groups where id=h.clinic_group_id)) then update public.orders set state='refund_due',provider_payment_id=p_payment where id=o.id;return 'refund_due';end if;
    insert into public.memberships(user_id,cohort_id,tier,clinic_group_id,fulfilled_order_id,starts_at,ends_at) values(o.user_id,o.cohort_id,o.tier,h.clinic_group_id,o.id,c.starts_at,c.ends_at);
  elsif o.purpose='upgrade' then
    select * into m from public.memberships where user_id=o.user_id and cohort_id=o.cohort_id for update;
    if not found or m.status<>'active' or m.version<>o.membership_version or m.tier<>o.from_tier then update public.orders set state='refund_due',provider_payment_id=p_payment where id=o.id;return 'refund_due';end if;
    if o.tier='circle' and ((select count(*) from public.memberships where cohort_id=o.cohort_id and tier='circle' and status='active')+(select count(*) from public.seat_holds where cohort_id=o.cohort_id and order_id<>o.id and circle and expires_at>now())>=c.circle_capacity or h.clinic_group_id is null or (select count(*) from public.memberships where clinic_group_id=h.clinic_group_id and status='active') + (select count(*) from public.seat_holds where clinic_group_id=h.clinic_group_id and order_id<>o.id and expires_at>now()) >= (select capacity from public.clinic_groups where id=h.clinic_group_id)) then update public.orders set state='refund_due',provider_payment_id=p_payment where id=o.id;return 'refund_due';end if;
    update public.memberships set tier=o.tier,clinic_group_id=coalesce(h.clinic_group_id,m.clinic_group_id),version=version+1 where id=m.id;
  elsif o.purpose='topup' then
    select * into m from public.memberships where user_id=o.user_id and cohort_id=o.cohort_id for update;
    if not found or m.status<>'active' then update public.orders set state='refund_due',provider_payment_id=p_payment where id=o.id;return 'refund_due';end if;
  end if;
  if o.programme_delta>0 then insert into public.credit_grants(user_id,cohort_id,order_id,kind,amount,expires_at) values(o.user_id,o.cohort_id,o.id,'programme',o.programme_delta,c.ends_at) returning id into v_grant;
    insert into public.credit_ledger(grant_id,user_id,amount,reason,reference_id) values(v_grant,o.user_id,o.programme_delta,'grant',o.id);end if;
  if o.flexible_delta>0 then insert into public.credit_grants(user_id,cohort_id,order_id,kind,amount,expires_at) values(o.user_id,o.cohort_id,o.id,'flexible',o.flexible_delta,c.ends_at) returning id into v_grant;
    insert into public.credit_ledger(grant_id,user_id,amount,reason,reference_id) values(v_grant,o.user_id,o.flexible_delta,'grant',o.id);end if;
  insert into public.payments(order_id,provider_payment_id,amount_paise,currency,status) values(o.id,p_payment,p_amount,p_currency,'captured') on conflict(provider_payment_id) do nothing;
  delete from public.seat_holds where order_id=o.id;
  update public.orders set state='fulfilled',provider_payment_id=p_payment,fulfilled_at=now() where id=o.id;
  return 'fulfilled';
end $$;

revoke execute on function public.save_activity_record(uuid,uuid,text,boolean) from public,anon,authenticated;
revoke execute on function public.reserve_purchase(uuid,uuid,text,text,integer,integer,integer,jsonb) from public,anon,authenticated;
revoke execute on function public.fulfil_captured_order(uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.save_activity_record(uuid,uuid,text,boolean) to service_role;
grant execute on function public.reserve_purchase(uuid,uuid,text,text,integer,integer,integer,jsonb) to service_role;
grant execute on function public.fulfil_captured_order(uuid,text,integer,text) to service_role;

create or replace function public.reserve_ai_text(p_user uuid,p_cohort uuid,p_question text,p_milestone text default null)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare s public.ai_settings%rowtype;g public.credit_grants%rowtype;v_kind text;v_id uuid;v_balance integer;
begin
  select * into s from public.ai_settings where id=true for update;
  if not found or not s.enabled or s.global_budget_paise<=0 or s.per_account_budget_paise<=0 then raise exception 'AI unavailable';end if;
  if length(trim(p_question))<2 or length(p_question)>1200 then raise exception 'Question length invalid';end if;
  if not public.has_active_membership(p_user,p_cohort) then raise exception 'No active membership';end if;
  if (select count(*) from public.ai_requests where user_id=p_user and status in ('queued','processing','unknown'))>=s.max_concurrent_per_account then raise exception 'Another request is in progress';end if;
  if (select coalesce(sum(cost_paise),0) from public.ai_attempts)>=s.global_budget_paise-s.max_request_cost_paise then raise exception 'Global budget exhausted';end if;
  if (select coalesce(sum(a.cost_paise),0) from public.ai_attempts a join public.ai_requests r on r.id=a.request_id where r.user_id=p_user)>=s.per_account_budget_paise-s.max_request_cost_paise then raise exception 'Account budget exhausted';end if;
  v_kind:=case when p_milestone is null then 'flexible' else 'programme' end;
  if p_milestone is not null and exists(select 1 from public.ai_requests where user_id=p_user and cohort_id=p_cohort and milestone_key=p_milestone) then
    select id into v_id from public.ai_requests where user_id=p_user and cohort_id=p_cohort and milestone_key=p_milestone;return v_id;
  end if;
  for g in select * from public.credit_grants where user_id=p_user and cohort_id=p_cohort and kind=v_kind and revoked_at is null and expires_at>now() order by expires_at,id for update loop
    select coalesce(sum(amount),0) into v_balance from public.credit_ledger where grant_id=g.id;
    if v_balance>0 then exit;end if;
  end loop;
  if g.id is null or v_balance<=0 then raise exception 'Credits exhausted';end if;
  insert into public.ai_requests(user_id,cohort_id,kind,milestone_key,question,reserved_grant_id,max_cost_paise) values(p_user,p_cohort,v_kind,p_milestone,p_question,g.id,s.max_request_cost_paise) returning id into v_id;
  insert into public.credit_ledger(grant_id,user_id,amount,reason,reference_id) values(g.id,p_user,-1,'reserve',v_id);
  insert into public.jobs(kind,payload) values('ai_text',jsonb_build_object('requestId',v_id));
  return v_id;
end $$;
revoke execute on function public.reserve_ai_text(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.reserve_ai_text(uuid,uuid,text,text) to service_role;

create or replace function public.claim_ai_job() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare j public.jobs%rowtype;
begin
  select * into j from public.jobs where kind='ai_text' and ((status='queued' and available_at<=now()) or (status='leased' and lease_until<now())) and attempts<3 order by available_at for update skip locked limit 1;
  if not found then return null;end if;
  update public.jobs set status='leased',attempts=attempts+1,lease_until=now()+interval '2 minutes' where id=j.id;
  update public.ai_requests set status='processing' where id=(j.payload->>'requestId')::uuid and status='queued';
  return jsonb_build_object('jobId',j.id,'requestId',j.payload->>'requestId','attempts',j.attempts+1);
end $$;
revoke execute on function public.claim_ai_job() from public,anon,authenticated;
grant execute on function public.claim_ai_job() to service_role;

create or replace function public.finish_ai_job(p_job uuid,p_request uuid,p_answer text,p_provider text,p_model text,p_units integer,p_cost integer,p_price_version text,p_error text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.ai_requests%rowtype;
begin
  select * into r from public.ai_requests where id=p_request for update;
  if not found or r.status in ('completed','failed','cancelled') then return;end if;
  insert into public.ai_attempts(request_id,provider,model,billable_units,pricing_version,cost_paise,status) values(p_request,p_provider,p_model,p_units,p_price_version,coalesce(p_cost,0),case when p_error is null then 'completed' else 'failed' end);
  if p_error is null then
    update public.ai_requests set answer=p_answer,status='completed',completed_at=now() where id=p_request;
    update public.jobs set status='done',lease_until=null where id=p_job;
  else
    update public.ai_requests set status='failed',completed_at=now() where id=p_request;
    if exists(select 1 from public.credit_grants where id=r.reserved_grant_id and revoked_at is null and expires_at>now()) then
      insert into public.credit_ledger(grant_id,user_id,amount,reason,reference_id) values(r.reserved_grant_id,r.user_id,1,'release',p_request) on conflict do nothing;
    end if;
    update public.jobs set status='dead',lease_until=null where id=p_job;
  end if;
end $$;
revoke execute on function public.finish_ai_job(uuid,uuid,text,text,text,integer,integer,text,text) from public,anon,authenticated;
grant execute on function public.finish_ai_job(uuid,uuid,text,text,text,integer,integer,text,text) to service_role;

create or replace function public.set_booking(p_user uuid,p_session uuid,p_book boolean)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare s public.sessions%rowtype;m public.memberships%rowtype;v_count integer;
begin
  select * into s from public.sessions where id=p_session for update;
  if not found or s.status<>'scheduled' or s.starts_at<=now() then raise exception 'Session unavailable';end if;
  select mm.* into m from public.memberships mm join public.orders o on o.id=mm.fulfilled_order_id where mm.user_id=p_user and mm.cohort_id=s.cohort_id and mm.status='active' and o.state='fulfilled' and mm.starts_at<=now() and now()<mm.ends_at;
  if not found then raise exception 'Membership unavailable';end if;
  if s.kind='clinic' and (m.tier<>'circle' or s.clinic_group_id is distinct from m.clinic_group_id) then raise exception 'Clinic unavailable';end if;
  if p_book then
    select count(*) into v_count from public.bookings where session_id=p_session and status='booked';
    if v_count>=s.capacity then raise exception 'Session full';end if;
    insert into public.bookings(user_id,session_id,status) values(p_user,p_session,'booked') on conflict(user_id,session_id) do update set status='booked';
    return 'booked';
  else
    update public.bookings set status='cancelled' where user_id=p_user and session_id=p_session and status='booked';
    return 'cancelled';
  end if;
end $$;
revoke execute on function public.set_booking(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.set_booking(uuid,uuid,boolean) to service_role;

create or replace function public.mark_ai_unknown(p_job uuid,p_request uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  update public.jobs set status='dead',lease_until=null where id=p_job and status='leased';
  update public.ai_requests set status='unknown' where id=p_request and status='processing';
end $$;
revoke execute on function public.mark_ai_unknown(uuid,uuid) from public,anon,authenticated;
grant execute on function public.mark_ai_unknown(uuid,uuid) to service_role;
