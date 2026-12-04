import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const alice='11111111-1111-4111-8111-111111111111';
const bob='22222222-2222-4222-8222-222222222222';
const day='2026-12-06';
const start='2026-12-06T04:00:00Z'; // 09:30 IST

async function database(){
  const db=new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
  await db.exec(fs.readFileSync('supabase/migrations/20261203211245_launch_core.sql','utf8').replace('create extension if not exists pgcrypto;',''));
  await db.exec(fs.readFileSync('supabase/migrations/20261204130000_atkind_focus.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/migrations/20261204140000_atkind_passes.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/migrations/20261204160000_atkind_focus_pass_integration.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/migrations/20261205100000_atkind_home_skips.sql','utf8'));
  await db.query('insert into auth.users(id) values($1),($2)',[alice,bob]);
  await db.query('insert into public.profiles(user_id,adult_declared_at) values($1,now()),($2,now())',[alice,bob]);
  return db;
}
async function writeTask(db,user,title,planned=null,allow=false,id=null,targetDay=day){
  const {rows}=await db.query('select (public.v1_focus_task_write($1,$2,$3,$4,$5,$6,$7,$8)).id as id',
    [user,id,title,targetDay,planned,25,2,allow]);
  return rows[0].id;
}
async function taskAction(db,user,id,action){
  return db.query('select (public.v1_focus_task_action($1,$2,$3)).status as status',[user,id,action]);
}

test('Free plan allows three tasks per IST day, rejects a fourth and serialises overlaps',async()=>{
  const db=await database();
  try{
    await writeTask(db,alice,'Study a tactical decision',start);
    await assert.rejects(()=>writeTask(db,alice,'Overlapping task','2026-12-06T04:10:00Z'),/Schedule overlap/);
    await writeTask(db,alice,'Intentional overlap','2026-12-06T04:10:00Z',true);
    await writeTask(db,alice,'Training review');
    await assert.rejects(()=>writeTask(db,alice,'Fourth task'),/Free daily task limit/);
    await writeTask(db,alice,'Tomorrow is separate',null,false,null,'2026-12-07');
    await assert.rejects(()=>writeTask(db,alice,'Wrong IST day','2026-12-07T04:00:00Z'),/Start must fall on task day/);
    const {rows}=await db.query('select count(*)::integer as n from public.v1_focus_tasks where user_id=$1 and day=$2',[alice,day]);
    assert.equal(rows[0].n,3);
  }finally{await db.close()}
});

test('an active independent V1 pass unlocks extended Focus planning until expiry',async()=>{
  const db=await database();
  try{
    const plan=(await db.query("select id from public.v1_pass_plan_versions where tier='plus' limit 1")).rows[0].id;
    const {rows:orders}=await db.query("insert into public.v1_pass_orders(user_id,client_key,purpose,target_tier,plan_version_id,amount_paise,credit_delta,snapshot,state) values($1,gen_random_uuid(),'base','plus',$2,19900,10,'{}','captured') returning id",[alice,plan]);
    const {rows:periods}=await db.query("insert into public.v1_pass_periods(user_id,base_order_id,tier,starts_at,ends_at,status) values($1,$2,'plus',now()-interval '1 day',now()+interval '29 days','active') returning id",[alice,orders[0].id]);
    for(let n=0;n<4;n++)await writeTask(db,alice,`Paid task ${n}`);
    await db.query("update public.v1_pass_periods set status='revoked',revoked_at=now() where id=$1",[periods[0].id]);
    await assert.rejects(()=>writeTask(db,alice,'Fifth after expiry'),/Free daily task limit/);
  }finally{await db.close();}
});

test('adult declaration and ownership are checked inside write functions',async()=>{
  const db=await database();
  try{
    const task=await writeTask(db,alice,'Private task');
    await assert.rejects(()=>taskAction(db,bob,task,'complete'),/Task unavailable/);
    await assert.rejects(()=>writeTask(db,bob,'Another user update',null,false,task),/Task unavailable/);
    await db.query('update public.profiles set adult_declared_at=null where user_id=$1',[bob]);
    await assert.rejects(()=>writeTask(db,bob,'No adult declaration'),/Adult account required/);
  }finally{await db.close()}
});

test('task completion is idempotent and reopening removes the current completion',async()=>{
  const db=await database();
  try{
    const task=await writeTask(db,alice,'Finish practice notes');
    await taskAction(db,alice,task,'complete');
    await taskAction(db,alice,task,'complete');
    let {rows}=await db.query("select count(*)::integer as n from public.v1_focus_completion_events where source_type='task' and source_id=$1",[task]);
    assert.equal(rows[0].n,1);
    await taskAction(db,alice,task,'reopen');
    ({rows}=await db.query("select count(*)::integer as n from public.v1_focus_completion_events where source_type='task' and source_id=$1",[task]));
    assert.equal(rows[0].n,0);
  }finally{await db.close()}
});

test('focus timer survives persisted pause/resume and completed replay counts once',async()=>{
  const db=await database();
  try{
    const {rows:started}=await db.query('select (public.v1_focus_session_start($1,$2,$3)).id as id',[alice,null,15]);
    const id=started[0].id;
    await assert.rejects(()=>db.query('select public.v1_focus_session_start($1,$2,$3)',[alice,null,25]),/Finish the current focus session/);
    await db.query("update public.v1_focus_sessions set segment_started_at=now()-interval '12 seconds' where id=$1",[id]);
    const {rows:paused}=await db.query('select (public.v1_focus_session_action($1,$2,$3)).accumulated_seconds as elapsed',[alice,id,'pause']);
    assert.ok(paused[0].elapsed>=12);
    const {rows:again}=await db.query('select (public.v1_focus_session_action($1,$2,$3)).accumulated_seconds as elapsed',[alice,id,'pause']);
    assert.equal(again[0].elapsed,paused[0].elapsed);
    await db.query('select public.v1_focus_session_action($1,$2,$3)',[alice,id,'resume']);
    await assert.rejects(()=>db.query('select public.v1_focus_session_action($1,$2,$3)',[alice,id,'complete']),/Focus timer has not finished/);
    await db.query("update public.v1_focus_sessions set segment_started_at=now()-interval '20 minutes' where id=$1",[id]);
    await db.query('select public.v1_focus_session_action($1,$2,$3)',[alice,id,'complete']);
    await db.query('select public.v1_focus_session_action($1,$2,$3)',[alice,id,'complete']);
    const {rows}=await db.query("select count(*)::integer as n from public.v1_focus_completion_events where source_type='session' and source_id=$1",[id]);
    assert.equal(rows[0].n,1);
    const {rows:duration}=await db.query("select actual_seconds from public.v1_focus_completion_events where source_type='session' and source_id=$1",[id]);
    assert.equal(duration[0].actual_seconds,900);
    const {rows:next}=await db.query('select (public.v1_focus_session_start($1,$2,$3)).status as status',[alice,null,25]);
    assert.equal(next[0].status,'running');
  }finally{await db.close()}
});

test('habit mark and undo are idempotent for an authorised owner',async()=>{
  const db=await database();
  try{
    const {rows}=await db.query('select (public.v1_focus_habit_write($1,$2,$3,$4)).id as id',[alice,null,'Read cricket rules',[0,6]]);
    const id=rows[0].id;
    await assert.rejects(()=>db.query('select public.v1_focus_habit_mark($1,$2,$3,$4)',[bob,id,day,true]),/Habit unavailable/);
    await db.query('select public.v1_focus_habit_mark($1,$2,$3,$4)',[alice,id,day,true]);
    await db.query('select public.v1_focus_habit_mark($1,$2,$3,$4)',[alice,id,day,true]);
    let result=await db.query('select count(*)::integer as n from public.v1_focus_habit_logs where habit_id=$1',[id]);
    assert.equal(result.rows[0].n,1);
    await db.query('select public.v1_focus_habit_mark($1,$2,$3,$4)',[alice,id,day,false]);
    result=await db.query('select count(*)::integer as n from public.v1_focus_habit_logs where habit_id=$1',[id]);
    assert.equal(result.rows[0].n,0);
  }finally{await db.close()}
});

test('authenticated clients cannot call privileged Focus writes or read another owner',async()=>{
  const db=await database();
  try{
    await writeTask(db,alice,'A private plan');
    await db.exec('set role authenticated');
    const {rows}=await db.query('select count(*)::integer as n from public.v1_focus_tasks');
    assert.equal(rows[0].n,0);
    await assert.rejects(()=>db.query("select public.v1_focus_task_write(null,null,'bypass',current_date,null,25,2,false)"),/permission denied for function/);
  }finally{await db.close()}
});

test('Home skip is private and completing a task clears it without changing completion counts',async()=>{
  const db=await database();
  try{
    const id=await writeTask(db,alice,'Review batting notes');
    await db.query('insert into public.v1_home_task_skips(task_id,user_id) values($1,$2)',[id,alice]);
    let result=await db.query('select count(*)::integer as n from public.v1_focus_completion_events where source_id=$1',[id]);
    assert.equal(result.rows[0].n,0);
    await taskAction(db,alice,id,'complete');
    result=await db.query('select count(*)::integer as n from public.v1_home_task_skips where task_id=$1',[id]);
    assert.equal(result.rows[0].n,0);
    await db.exec('set role authenticated');
    result=await db.query('select count(*)::integer as n from public.v1_home_task_skips');
    assert.equal(result.rows[0].n,0);
    await assert.rejects(()=>db.query('insert into public.v1_home_task_skips(task_id,user_id) values($1,$2)',[id,bob]),/permission denied/);
  }finally{await db.close()}
});
