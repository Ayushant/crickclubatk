-- Atkind Play V1 learning and fictional play. Content is unpublished until reviewed.
create table public.v1_iq_lessons (
  id uuid primary key default gen_random_uuid(), slug text not null,
  version integer not null check(version>0), title text not null,
  summary text not null, body text not null, questions jsonb not null,
  source_url text, reviewer text, approved_at timestamptz,
  published_at timestamptz, archived_at timestamptz,
  is_starter boolean not null default false,
  unique(slug,version),
  check(jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 2 and 3),
  check(published_at is null or approved_at is not null)
);
create table public.v1_iq_attempts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.v1_iq_lessons(id), lesson_version integer not null,
  answers jsonb not null, correct_count integer not null,
  question_count integer not null, created_at timestamptz not null default now(),
  check(correct_count between 0 and question_count), check(question_count between 2 and 3)
);
create index v1_iq_attempts_owner on public.v1_iq_attempts(user_id,lesson_id,created_at desc);
create table public.v1_match_challenges (
  id uuid primary key default gen_random_uuid(), challenge_day date not null,
  version integer not null check(version>0), title text not null,
  scenario text not null, captain_options jsonb not null,
  captain_correct integer not null, captain_explanation text not null,
  trivia jsonb not null, squad_pool jsonb not null, squad_budget integer not null,
  source_url text, reviewer text, approved_at timestamptz,
  published_at timestamptz, archived_at timestamptz,
  unique(challenge_day,version),
  check(jsonb_array_length(captain_options) between 2 and 4),
  check(jsonb_array_length(trivia) between 2 and 3),
  check(squad_budget>0),
  check(published_at is null or approved_at is not null)
);
create table public.v1_match_attempts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid not null references public.v1_match_challenges(id),
  challenge_version integer not null, kind text not null check(kind in ('captain','trivia','squad')),
  attempt_no integer not null check(attempt_no>0), answer jsonb not null,
  score integer not null check(score>=0), feedback jsonb not null,
  created_at timestamptz not null default now(),
  unique(user_id,challenge_id,kind,attempt_no)
);
create index v1_match_attempts_owner on public.v1_match_attempts(user_id,challenge_id,created_at desc);
create table public.v1_match_leaderboard_optins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pseudonym text not null, opted_in_at timestamptz not null default now(),
  check(pseudonym ~ '^[A-Za-z0-9_]{3,24}$')
);

alter table public.v1_iq_lessons enable row level security;
alter table public.v1_iq_attempts enable row level security;
alter table public.v1_match_challenges enable row level security;
alter table public.v1_match_attempts enable row level security;
alter table public.v1_match_leaderboard_optins enable row level security;
create policy v1_iq_lessons_public on public.v1_iq_lessons for select to authenticated using(approved_at is not null and published_at<=now() and archived_at is null);
create policy v1_iq_attempts_own on public.v1_iq_attempts for select to authenticated using(user_id=(select auth.uid()));
create policy v1_match_challenges_public on public.v1_match_challenges for select to authenticated using(approved_at is not null and published_at<=now() and archived_at is null);
create policy v1_match_attempts_own on public.v1_match_attempts for select to authenticated using(user_id=(select auth.uid()));
revoke all on public.v1_iq_lessons,public.v1_match_challenges,public.v1_match_leaderboard_optins from anon,authenticated;
grant select on public.v1_iq_attempts,public.v1_match_attempts to authenticated;
-- API reads catalogues with a server credential, strips answer keys and checks publication itself.

create or replace function public.v1_iq_submit(p_user uuid,p_lesson uuid,p_answers jsonb)
returns public.v1_iq_attempts language plpgsql security definer set search_path=public,pg_temp as $$
declare v_lesson public.v1_iq_lessons%rowtype; v_count integer; v_score integer:=0; v_index integer; v_answer integer; v_result public.v1_iq_attempts%rowtype;
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  select * into v_lesson from public.v1_iq_lessons where id=p_lesson and approved_at is not null and published_at<=now() and archived_at is null;
  if not found then raise exception 'Lesson unavailable'; end if;
  if not v_lesson.is_starter then raise exception 'Paid lesson unavailable'; end if;
  v_count:=jsonb_array_length(v_lesson.questions);
  if jsonb_typeof(p_answers)<>'array' or jsonb_array_length(p_answers)<>v_count then raise exception 'Invalid quiz answers'; end if;
  for v_index in 0..v_count-1 loop
    if jsonb_typeof(p_answers->v_index)<>'number' then raise exception 'Invalid quiz answers'; end if;
    v_answer:=(p_answers->>v_index)::integer;
    if v_answer<0 or v_answer>=jsonb_array_length(v_lesson.questions->v_index->'options') then raise exception 'Invalid quiz answers'; end if;
    if v_answer=(v_lesson.questions->v_index->>'correct')::integer then v_score:=v_score+1; end if;
  end loop;
  insert into public.v1_iq_attempts(user_id,lesson_id,lesson_version,answers,correct_count,question_count)
  values(p_user,p_lesson,v_lesson.version,p_answers,v_score,v_count) returning * into v_result;
  return v_result;
end $$;

create or replace function public.v1_match_submit(p_user uuid,p_challenge uuid,p_kind text,p_answer jsonb)
returns public.v1_match_attempts language plpgsql security definer set search_path=public,pg_temp as $$
declare v_challenge public.v1_match_challenges%rowtype; v_result public.v1_match_attempts%rowtype; v_no integer; v_score integer:=0; v_feedback jsonb:='{}'::jsonb; v_i integer; v_choice integer; v_key text; v_player jsonb; v_cost integer:=0; v_bat integer:=0; v_bowl integer:=0; v_keep integer:=0; v_seen text[]:='{}';
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  select * into v_challenge from public.v1_match_challenges where id=p_challenge and approved_at is not null and published_at<=now() and archived_at is null and challenge_day=(now() at time zone 'Asia/Kolkata')::date;
  if not found then raise exception 'Challenge unavailable'; end if;
  if p_kind not in ('captain','trivia','squad') then raise exception 'Invalid game'; end if;
  select coalesce(max(attempt_no),0)+1 into v_no from public.v1_match_attempts where user_id=p_user and challenge_id=p_challenge and kind=p_kind;
  if p_kind='captain' then
    if jsonb_typeof(p_answer)<>'number' or (p_answer::text)::integer<0 or (p_answer::text)::integer>=jsonb_array_length(v_challenge.captain_options) then raise exception 'Invalid captain answer'; end if;
    if (p_answer::text)::integer=v_challenge.captain_correct then v_score:=1; end if;
    v_feedback:=jsonb_build_object('correct',v_score=1,'explanation',v_challenge.captain_explanation,'correctIndex',v_challenge.captain_correct);
  elsif p_kind='trivia' then
    if jsonb_typeof(p_answer)<>'array' or jsonb_array_length(p_answer)<>jsonb_array_length(v_challenge.trivia) then raise exception 'Invalid trivia answers'; end if;
    for v_i in 0..jsonb_array_length(v_challenge.trivia)-1 loop
      if jsonb_typeof(p_answer->v_i)<>'number' or (p_answer->>v_i)::integer<0 or (p_answer->>v_i)::integer>=jsonb_array_length(v_challenge.trivia->v_i->'options') then raise exception 'Invalid trivia answers'; end if;
      if (p_answer->>v_i)::integer=(v_challenge.trivia->v_i->>'correct')::integer then v_score:=v_score+1; end if;
    end loop;
    v_feedback:=jsonb_build_object('correctCount',v_score,'questionCount',jsonb_array_length(v_challenge.trivia));
  else
    if jsonb_typeof(p_answer)<>'array' or jsonb_array_length(p_answer)<>5 then raise exception 'Choose exactly five players'; end if;
    for v_i in 0..4 loop
      if jsonb_typeof(p_answer->v_i)<>'string' then raise exception 'Invalid squad'; end if;
      v_key:=p_answer->>v_i;
      if v_key=any(v_seen) then raise exception 'Duplicate squad player'; end if;
      v_seen:=array_append(v_seen,v_key);
      select item into v_player from jsonb_array_elements(v_challenge.squad_pool) item where item->>'id'=v_key;
      if v_player is null then raise exception 'Unknown squad player'; end if;
      v_cost:=v_cost+(v_player->>'cost')::integer;
      if v_player->>'role'='bat' then v_bat:=v_bat+1; end if;
      if v_player->>'role'='bowl' then v_bowl:=v_bowl+1; end if;
      if v_player->>'role'='keeper' then v_keep:=v_keep+1; end if;
    end loop;
    if v_cost>v_challenge.squad_budget then raise exception 'Squad budget exceeded'; end if;
    if v_keep<>1 or v_bat<1 or v_bowl<1 then raise exception 'Squad needs one keeper, a batter and a bowler'; end if;
    v_score:=v_challenge.squad_budget-v_cost;
    v_feedback:=jsonb_build_object('cost',v_cost,'budget',v_challenge.squad_budget,'remaining',v_score,'roles',jsonb_build_object('bat',v_bat,'bowl',v_bowl,'keeper',v_keep));
  end if;
  insert into public.v1_match_attempts(user_id,challenge_id,challenge_version,kind,attempt_no,answer,score,feedback)
  values(p_user,p_challenge,v_challenge.version,p_kind,v_no,p_answer,v_score,v_feedback) returning * into v_result;
  return v_result;
end $$;

create or replace function public.v1_match_optin(p_user uuid,p_pseudonym text,p_enabled boolean)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  perform 1 from public.profiles where user_id=p_user and adult_declared_at is not null for update;
  if not found then raise exception 'Adult account required'; end if;
  if not p_enabled then delete from public.v1_match_leaderboard_optins where user_id=p_user; return; end if;
  if p_pseudonym is null or p_pseudonym !~ '^[A-Za-z0-9_]{3,24}$' then raise exception 'Invalid pseudonym'; end if;
  insert into public.v1_match_leaderboard_optins(user_id,pseudonym) values(p_user,p_pseudonym)
  on conflict(user_id) do update set pseudonym=excluded.pseudonym,opted_in_at=now();
end $$;
revoke all on function public.v1_iq_submit(uuid,uuid,jsonb),public.v1_match_submit(uuid,uuid,text,jsonb),public.v1_match_optin(uuid,text,boolean) from public,anon,authenticated;
