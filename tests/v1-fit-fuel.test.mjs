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
  await db.exec(fs.readFileSync('supabase/migrations/20261204140200_atkind_fit_fuel.sql','utf8'));
  await db.query('insert into auth.users(id) values($1),($2)',[alice,bob]);
  await db.query('insert into public.profiles(user_id,adult_declared_at) values($1,now()),($2,now())',[alice,bob]);
  return db;
}
async function routine(db,status='published'){
  const {rows}=await db.query("insert into public.v1_fit_routines(slug,title,summary,duration_minutes,experience,exercises,status,reviewer,reviewed_at,published_at) values('warmup','Reviewed warm-up','Low impact',10,'beginner','[]'::jsonb,$1,'Editor',now(),now()) returning id",[status]);
  return rows[0].id;
}

test('unreviewed FitCoach and Fuel entries cannot be marked published',async()=>{
  const db=await database();try{
    await assert.rejects(()=>db.query("insert into public.v1_fit_routines(slug,title,summary,duration_minutes,experience,exercises,status) values('bad','Bad routine','No review',10,'beginner','[]','published')"),/check constraint/);
    await assert.rejects(()=>db.query("insert into public.v1_fuel_meals(slug,name,meal_slot,budget_band,prep_minutes,ingredients,guidance,status) values('bad','Bad meal','lunch','low',15,'[]','No review','published')"),/check constraint/);
    const id=await routine(db,'draft');
    await assert.rejects(()=>db.query('select public.v1_fit_schedule($1,$2,$3)',[alice,id,'2026-12-06']),/Reviewed routine unavailable/);
  }finally{await db.close()}
});

test('workout start, pause, resume and completion survive persisted timer state',async()=>{
  const db=await database();try{
    const id=await routine(db);
    const {rows}=await db.query('select (public.v1_fit_schedule($1,$2,$3)).id as id',[alice,id,'2026-12-06']);
    const session=rows[0].id;
    await assert.rejects(()=>db.query('select public.v1_fit_action($1,$2,$3)',[bob,session,'start']),/Workout unavailable/);
    await db.query('select public.v1_fit_action($1,$2,$3)',[alice,session,'start']);
    const {rows:second}=await db.query('select (public.v1_fit_schedule($1,$2,$3)).id as id',[alice,id,'2026-12-07']);
    await assert.rejects(()=>db.query('select public.v1_fit_action($1,$2,$3)',[alice,second[0].id,'start']),/Finish current workout first/);
    await db.query("update public.v1_fit_sessions set segment_started_at=now()-interval '12 seconds' where id=$1",[session]);
    const {rows:paused}=await db.query('select (public.v1_fit_action($1,$2,$3)).accumulated_seconds as seconds',[alice,session,'pause']);
    assert.ok(paused[0].seconds>=12);
    await db.query('select public.v1_fit_action($1,$2,$3)',[alice,session,'resume']);
    await assert.rejects(()=>db.query('select public.v1_fit_action($1,$2,$3)',[alice,session,'complete']),/Workout timer has not finished/);
    await db.query("update public.v1_fit_sessions set segment_started_at=now()-interval '12 minutes' where id=$1",[session]);
    await db.query('select public.v1_fit_action($1,$2,$3)',[alice,session,'complete']);
    const {rows:done}=await db.query('select status,accumulated_seconds from public.v1_fit_sessions where id=$1',[session]);
    assert.equal(done[0].status,'completed');assert.equal(done[0].accumulated_seconds,600);
    await db.query('select public.v1_fit_action($1,$2,$3)',[alice,session,'complete']);
  }finally{await db.close()}
});

test('private Fuel and FitCoach tables have no client write grants',async()=>{
  const db=await database();try{
    await routine(db);
    await db.exec('set role authenticated');
    const {rows}=await db.query('select count(*)::integer as n from public.v1_fit_routines');
    assert.equal(rows[0].n,1);
    await assert.rejects(()=>db.query("insert into public.v1_fuel_shopping(user_id,title) values($1,'Milk')",[alice]),/permission denied/);
    await assert.rejects(()=>db.query("select public.v1_fit_schedule(null,null,current_date)"),/permission denied/);
  }finally{await db.close()}
});

test('Fuel selection enforces published status and saved filters in one transaction',async()=>{
  const db=await database();try{
    const {rows}=await db.query("insert into public.v1_fuel_meals(slug,name,meal_slot,dietary_tags,exclusion_tags,budget_band,prep_minutes,ingredients,guidance,status,reviewer,reviewed_at,published_at) values('dal-rice','Dal and rice','lunch',array['vegan'],array['lentils'],'low',20,'[]','General meal','published','Editor',now(),now()) returning id");
    const meal=rows[0].id;
    await db.query('select public.v1_fuel_save_preferences($1,$2,$3,$4,$5,$6)',[alice,'vegetarian',[], 'low',30,false]);
    await db.query('select public.v1_fuel_choose_meal($1,$2,$3,$4)',[alice,'2026-12-06','lunch',meal]);
    await assert.rejects(()=>db.query('select public.v1_fuel_save_preferences($1,$2,$3,$4,$5,$6)',[alice,'vegan',['lentils'],'low',30,false]),/Confirm clearing saved meals/);
    await db.query('select public.v1_fuel_save_preferences($1,$2,$3,$4,$5,$6)',[alice,'vegan',['lentils'],'low',30,true]);
    const {rows:plans}=await db.query('select count(*)::integer as n from public.v1_fuel_plan where user_id=$1',[alice]);
    assert.equal(plans[0].n,0);
    await assert.rejects(()=>db.query('select public.v1_fuel_choose_meal($1,$2,$3,$4)',[alice,'2026-12-06','lunch',meal]),/Meal does not match preferences/);
    await db.query('select public.v1_fuel_save_preferences($1,$2,$3,$4,$5,$6)',[alice,'eggetarian',[], 'low',30,false]);
    await db.query('select public.v1_fuel_choose_meal($1,$2,$3,$4)',[alice,'2026-12-06','lunch',meal]);
    await assert.rejects(()=>db.query('select public.v1_fuel_choose_meal($1,$2,$3,$4)',[bob,'2026-12-06','dinner',meal]),/Meal unavailable/);
  }finally{await db.close()}
});
