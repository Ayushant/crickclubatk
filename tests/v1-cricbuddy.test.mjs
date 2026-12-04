import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { practicePlan } from '../src/lib/v1-cricbuddy-catalogue.ts';

test('practice plans fill each selected time without an AI call',()=>{
  for(const role of ['batter','bowler','fielder'])for(const goal of ['technique','consistency','match-ready'])for(const minutes of [15,25,40]){
    const plan=practicePlan(role,goal,minutes);
    assert.equal(plan.drills.reduce((sum,drill)=>sum+drill.minutes,0),minutes);
    assert.equal(new Set(plan.drills.map(drill=>drill.id)).size,plan.drills.length);
    assert.equal(plan.checklist.length,3);
  }
});

test('CricBuddy practice plans migrate with owner, version and progress constraints',async()=>{
  const db=new PGlite();
  try{
    await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
    await db.exec(fs.readFileSync('supabase/migrations/20261203211245_launch_core.sql','utf8').replace('create extension if not exists pgcrypto;',''));
    await db.exec(fs.readFileSync('supabase/migrations/20261204140100_atkind_cricbuddy_plans.sql','utf8'));
    const user='11111111-1111-4111-8111-111111111111';
    await db.query('insert into auth.users(id) values($1)',[user]);
    await db.query("insert into public.v1_cricbuddy_plans(user_id,role,goal,available_minutes,catalogue_version,drills,checklist) values($1,'batter','technique',25,'draft-1','[]','[]')",[user]);
    await assert.rejects(()=>db.query("insert into public.v1_cricbuddy_plans(user_id,role,goal,available_minutes,catalogue_version,drills,checklist) values($1,'batter','technique',0,'draft-1','[]','[]')",[user]),/check constraint/);
    const {rows}=await db.query('select user_id,completed_drill_ids from public.v1_cricbuddy_plans');
    assert.equal(rows[0].user_id,user);
    assert.deepEqual(rows[0].completed_drill_ids,[]);
  }finally{await db.close();}
});
