import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const user='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
const request='33333333-3333-4333-8333-333333333333';
async function setup(){
  const db=new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
  await db.exec(fs.readFileSync('supabase/migrations/20261203211245_launch_core.sql','utf8').replace('create extension if not exists pgcrypto;',''));
  await db.exec(fs.readFileSync('supabase/migrations/20261204140000_atkind_passes.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/migrations/20261204180000_atkind_cricbuddy_ai.sql','utf8'));
  await db.query('insert into auth.users(id) values($1),($2)',[user,other]);
  await db.query('insert into public.profiles(user_id,adult_declared_at) values($1,now()),($2,now())',[user,other]);
  const plan=(await db.query("select id from public.v1_pass_plan_versions where tier='plus'")).rows[0].id;
  const order=(await db.query("insert into public.v1_pass_orders(user_id,client_key,purpose,target_tier,plan_version_id,amount_paise,credit_delta,snapshot,state) values($1,gen_random_uuid(),'base','plus',$2,19900,10,'{}','captured') returning id",[user,plan])).rows[0].id;
  const period=(await db.query("insert into public.v1_pass_periods(user_id,base_order_id,tier,starts_at,ends_at,status) values($1,$2,'plus',now()-interval '1 day',now()+interval '29 days','active') returning id",[user,order])).rows[0].id;
  await db.query("insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key) values($1,$2,$3,'grant',10,'grant')",[user,period,order]);
  await db.query('update public.v1_ai_settings set enabled=true where id=true');
  return db;
}
async function enqueue(db,id=request,question='How can I practise my front foot drive?'){
  return (await db.query('select (public.v1_ai_enqueue($1,$2,$3)).status as status',[user,id,question])).rows[0].status;
}
async function credits(db){return (await db.query('select sum(delta)::integer as balance from public.v1_pass_credit_entries where user_id=$1',[user])).rows[0].balance;}

test('V1 AI enqueue reserves exactly one credit and replays the same request ID',async()=>{
  const db=await setup();try{
    assert.equal(await enqueue(db),'queued');
    assert.equal(await enqueue(db),'queued');
    assert.equal(await credits(db),9);
    await assert.rejects(()=>enqueue(db,request,'A different question'),/Request key mismatch/);
    await assert.rejects(()=>db.query('select public.v1_ai_enqueue($1,$2,$3)',[other,request,'How can I practise my front foot drive?']),/Request key mismatch/);
    await db.query('update public.v1_ai_settings set enabled=false where id=true');
    await assert.rejects(()=>enqueue(db,'44444444-4444-4444-8444-444444444444'),/Text AI is paused/);
    assert.equal(await credits(db),9);
  }finally{await db.close();}
});

test('claim retries with one durable ID and holds an ambiguous outcome for reconciliation',async()=>{
  const db=await setup();try{
    await enqueue(db);
    for(let attempt=1;attempt<=3;attempt++){
      const {rows}=await db.query('select (public.v1_ai_claim()).attempts as attempts');
      assert.equal(rows[0].attempts,attempt);
      const result=(await db.query('select public.v1_ai_retry_or_unknown($1) as status',[request])).rows[0].status;
      assert.equal(result,attempt===3?'unknown':'queued');
    }
    assert.equal(await credits(db),9);
    const count=(await db.query("select count(*)::integer as n from public.v1_pass_credit_entries where source_key='ai:'||$1",[request])).rows[0].n;
    assert.equal(count,1);
    assert.equal((await db.query('select public.v1_ai_claim() as job')).rows[0].job,null);
  }finally{await db.close();}
});

test('completed answers persist provider cost once; proven unaccepted requests release once',async()=>{
  const db=await setup();try{
    await enqueue(db);
    await db.query('select public.v1_ai_claim()');
    const complete=()=>db.query('select (public.v1_ai_complete($1,$2,$3,$4,$5,$6,$7)).status as status',[request,'Keep your head still.','provider','model',42,35,'v1']);
    assert.equal((await complete()).rows[0].status,'completed');
    assert.equal((await complete()).rows[0].status,'completed');
    assert.equal((await db.query('select cost_paise from public.v1_ai_requests where id=$1',[request])).rows[0].cost_paise,35);
    assert.equal(await credits(db),9);
    assert.equal((await db.query('select public.v1_ai_release_unaccepted($1) as released',[request])).rows[0].released,false);
    const second='55555555-5555-4555-8555-555555555555';
    await enqueue(db,second,'How do I set a practice target?');
    assert.equal(await credits(db),8);
    assert.equal((await db.query('select public.v1_ai_release_unaccepted($1) as released',[second])).rows[0].released,true);
    assert.equal((await db.query('select public.v1_ai_release_unaccepted($1) as released',[second])).rows[0].released,false);
    assert.equal(await credits(db),9);
  }finally{await db.close();}
});

test('global budget stops new reservations and revoked passes are never sent to provider',async()=>{
  const db=await setup();try{
    await db.query('update public.v1_ai_settings set daily_budget_paise=50 where id=true');
    await assert.rejects(()=>enqueue(db),/Text AI spending cap reached/);
    assert.equal(await credits(db),10);
    await db.query('update public.v1_ai_settings set daily_budget_paise=10000 where id=true');
    await enqueue(db);
    await db.query("update public.v1_pass_periods set status='revoked',revoked_at=now() where user_id=$1",[user]);
    assert.equal((await db.query('select public.v1_ai_claim() as job')).rows[0].job,null);
    assert.equal(await credits(db),9);
  }finally{await db.close();}
});
