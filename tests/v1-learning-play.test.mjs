import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const alice='11111111-1111-4111-8111-111111111111';
const bob='22222222-2222-4222-8222-222222222222';
async function database(){
  const db=new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
  await db.exec(fs.readFileSync('supabase/migrations/20261203211245_launch_core.sql','utf8').replace('create extension if not exists pgcrypto;',''));
  await db.exec(fs.readFileSync('supabase/migrations/20261204150000_atkind_learning_play.sql','utf8'));
  await db.query('insert into auth.users(id) values($1),($2)',[alice,bob]);
  await db.query('insert into public.profiles(user_id,adult_declared_at) values($1,now()),($2,now())',[alice,bob]);
  return db;
}
const questions=[
  {prompt:'What should a batter do before calling for a run?',options:['Look for the ball and partner','Close their eyes','Leave the crease without a call'],correct:0,explanation:'A clear call and awareness help partners decide together.'},
  {prompt:'What is a useful practice goal?',options:['A specific repeatable skill','Only a final score','No feedback at all'],correct:0,explanation:'A repeatable skill gives a practice session a clear purpose.'},
];
async function lesson(db,{slug='calling',version=1,starter=true,published=true}={}){
  const {rows}=await db.query(`insert into public.v1_iq_lessons(slug,version,title,summary,body,questions,reviewer,approved_at,published_at,is_starter)
    values($1,$2,'Calling between wickets','A short practice lesson','Use clear calls and watch your partner.',$3::jsonb,
    case when $5 then 'Test reviewer' else null end,case when $5 then now() else null end,case when $5 then now() else null end,$4) returning id`,
    [slug,version,JSON.stringify(questions),starter,published]);
  return rows[0].id;
}
async function challenge(db){
  const day=(await db.query("select (now() at time zone 'Asia/Kolkata')::date::text as day")).rows[0].day;
  const pool=[
    {id:'a',name:'A',role:'keeper',cost:3},{id:'b',name:'B',role:'bat',cost:3},{id:'c',name:'C',role:'bowl',cost:3},
    {id:'d',name:'D',role:'bat',cost:2},{id:'e',name:'E',role:'bowl',cost:2},{id:'f',name:'F',role:'bat',cost:9},
  ];
  const trivia=[{prompt:'How many players in this fictional squad?',options:['Five','Six'],correct:0,explanation:'This game asks for five.'},{prompt:'What is this game?',options:['A fictional practice challenge','A prize contest'],correct:0,explanation:'No real-money prize.'}];
  const {rows}=await db.query(`insert into public.v1_match_challenges(challenge_day,version,title,scenario,captain_options,captain_correct,captain_explanation,trivia,squad_pool,squad_budget,reviewer,approved_at,published_at)
    values($1,1,'A final over','A fictional team needs a calm decision.',$2::jsonb,0,'Protect the boundary in this scenario.',$3::jsonb,$4::jsonb,14,'Test reviewer',now(),now()) returning id`,
    [day,JSON.stringify(['Set a boundary fielder','Leave a gap']),JSON.stringify(trivia),JSON.stringify(pool)]);
  return rows[0].id;
}

test('draft lessons stay unpublished and attempts retain lesson version and scored history',async()=>{
  const db=await database();
  try{
    const draft=await lesson(db,{slug:'draft',published:false});
    await assert.rejects(()=>db.query('select public.v1_iq_submit($1,$2,$3::jsonb)',[alice,draft,'[0,0]']),/Lesson unavailable/);
    const first=await lesson(db);
    const {rows}=await db.query('select (public.v1_iq_submit($1,$2,$3::jsonb)).correct_count as score',[alice,first,'[0,1]']);
    assert.equal(rows[0].score,1);
    await lesson(db,{version:2});
    const {rows:history}=await db.query('select lesson_version,correct_count from public.v1_iq_attempts where user_id=$1',[alice]);
    assert.deepEqual(history.map(item=>[item.lesson_version,item.correct_count]),[[1,1]]);
    await assert.rejects(()=>db.query('select public.v1_iq_submit($1,$2,$3::jsonb)',[bob,first,'[0]']),/Invalid quiz answers/);
  }finally{await db.close()}
});

test('three editorial lesson drafts and one fictional challenge seed without publication',async()=>{
  const db=await database();
  try{
    await db.exec(fs.readFileSync('supabase/seed_v1_learning_drafts.sql','utf8'));
    const lessons=await db.query('select count(*)::integer as n from public.v1_iq_lessons where is_starter and approved_at is null and published_at is null');
    assert.equal(lessons.rows[0].n,3);
    const games=await db.query('select count(*)::integer as n from public.v1_match_challenges where approved_at is null and published_at is null');
    assert.equal(games.rows[0].n,1);
  }finally{await db.close()}
});

test('premium lessons and undeclared adults cannot submit on Free',async()=>{
  const db=await database();
  try{
    const paid=await lesson(db,{slug:'paid',starter:false});
    await assert.rejects(()=>db.query('select public.v1_iq_submit($1,$2,$3::jsonb)',[alice,paid,'[0,0]']),/Paid lesson unavailable/);
    const starter=await lesson(db);
    await db.query('update public.profiles set adult_declared_at=null where user_id=$1',[bob]);
    await assert.rejects(()=>db.query('select public.v1_iq_submit($1,$2,$3::jsonb)',[bob,starter,'[0,0]']),/Adult account required/);
  }finally{await db.close()}
});

test('Captain decision and trivia are server scored; first attempt remains ranking basis',async()=>{
  const db=await database();
  try{
    const id=await challenge(db);
    const first=await db.query("select (public.v1_match_submit($1,$2,'trivia',$3::jsonb)).score as score",[alice,id,'[1,1]']);
    const retry=await db.query("select (public.v1_match_submit($1,$2,'trivia',$3::jsonb)).score as score",[alice,id,'[0,0]']);
    assert.equal(first.rows[0].score,0);assert.equal(retry.rows[0].score,2);
    const {rows}=await db.query("select attempt_no,score from public.v1_match_attempts where user_id=$1 and kind='trivia' order by attempt_no",[alice]);
    assert.deepEqual(rows.map(item=>[item.attempt_no,item.score]),[[1,0],[2,2]]);
    const captain=await db.query("select (public.v1_match_submit($1,$2,'captain',$3::jsonb)).feedback as feedback",[alice,id,'1']);
    assert.equal(captain.rows[0].feedback.correct,false);
  }finally{await db.close()}
});

test('squad requires five unique known players, within budget, with keeper/bat/bowl',async()=>{
  const db=await database();
  try{
    const id=await challenge(db);
    const submit=answer=>db.query("select (public.v1_match_submit($1,$2,'squad',$3::jsonb)).score as score",[alice,id,JSON.stringify(answer)]);
    await assert.rejects(()=>submit(['a','b','c','d','d']),/Duplicate squad player/);
    await assert.rejects(()=>submit(['a','b','c','d','unknown']),/Unknown squad player/);
    await assert.rejects(()=>submit(['a','b','c','d','f']),/Squad budget exceeded/);
    const {rows}=await submit(['a','b','c','d','e']);
    assert.equal(rows[0].score,1);
  }finally{await db.close()}
});

test('leaderboard opt-in is explicit, removable and adult only',async()=>{
  const db=await database();
  try{
    await assert.rejects(()=>db.query('select public.v1_match_optin($1,$2,true)',[alice,'bad name']),/Invalid pseudonym/);
    await db.query('select public.v1_match_optin($1,$2,true)',[alice,'CricketFan_1']);
    let result=await db.query('select pseudonym from public.v1_match_leaderboard_optins where user_id=$1',[alice]);
    assert.equal(result.rows[0].pseudonym,'CricketFan_1');
    await db.query('select public.v1_match_optin($1,null,false)',[alice]);
    result=await db.query('select count(*)::integer as n from public.v1_match_leaderboard_optins where user_id=$1',[alice]);
    assert.equal(result.rows[0].n,0);
  }finally{await db.close()}
});

test('authenticated database role cannot call privileged scorers or read private attempts',async()=>{
  const db=await database();
  try{
    const id=await lesson(db);
    await db.query('select public.v1_iq_submit($1,$2,$3::jsonb)',[alice,id,'[0,0]']);
    await db.exec('set role authenticated');
    const result=await db.query('select count(*)::integer as n from public.v1_iq_attempts');
    assert.equal(result.rows[0].n,0);
    await assert.rejects(()=>db.query('select questions from public.v1_iq_lessons'),/permission denied/);
    await assert.rejects(()=>db.query('select user_id from public.v1_match_leaderboard_optins'),/permission denied/);
    await assert.rejects(()=>db.query('select public.v1_iq_submit($1,$2,$3::jsonb)',[alice,id,'[0,0]']),/permission denied for function/);
  }finally{await db.close()}
});
