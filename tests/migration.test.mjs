import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('launch schema and 42 draft activities apply to fresh PostgreSQL', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as 'select null::uuid';`);
    const core=fs.readFileSync('supabase/migrations/20261203211245_launch_core.sql','utf8').replace('create extension if not exists pgcrypto;','');
    await db.exec(core);
    await db.exec(fs.readFileSync('supabase/migrations/20261203212224_draft_activities.sql','utf8'));
    const {rows}=await db.query('select route,count(*)::integer as n, count(*) filter(where status=\'draft\')::integer as drafts from public.activities group by route order by route');
    assert.deepEqual(rows.map(r=>[r.route,r.n,r.drafts]),[['cricket_at_home',14,14],['matchroom',14,14],['play_better',14,14]]);
  } finally { await db.close(); }
});
