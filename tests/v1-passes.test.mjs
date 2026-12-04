import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const alice = '11111111-1111-4111-8111-111111111111';
const bob = '22222222-2222-4222-8222-222222222222';
async function database(publish = true) {
  const db = new PGlite();
  await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as 'select null::uuid';");
  await db.exec(fs.readFileSync('supabase/migrations/20261203211245_launch_core.sql', 'utf8').replace('create extension if not exists pgcrypto;', ''));
  await db.exec(fs.readFileSync('supabase/migrations/20261204140000_atkind_passes.sql', 'utf8'));
  await db.query('insert into auth.users(id) values($1),($2)', [alice, bob]);
  await db.query('insert into public.profiles(user_id,adult_declared_at) values($1,now()),($2,now())', [alice, bob]);
  if (publish) await db.exec('update public.v1_pass_plan_versions set published_at=now()');
  return db;
}
async function reserve(db, user, purpose, tier, key = randomUUID()) {
  const { rows } = await db.query('select (public.v1_pass_reserve($1,$2,$3,$4)).id as id', [user, key, purpose, tier]);
  return { id: rows[0].id, key };
}
async function ready(db, order) {
  const provider = `order_${randomUUID().replaceAll('-', '')}`;
  const { rows } = await db.query('select public.v1_pass_claim_provider($1) as claimed', [order.id]);
  assert.equal(rows[0].claimed, true);
  await db.query('select public.v1_pass_provider_ready($1,$2)', [order.id, provider]);
  return provider;
}
async function capture(db, order, payment = `pay_${randomUUID().replaceAll('-', '')}`) {
  const { rows: found } = await db.query('select amount_paise from public.v1_pass_orders where id=$1', [order.id]);
  const { rows } = await db.query("select public.v1_pass_fulfil($1,$2,$3,'INR') as state", [order.id, payment, found[0].amount_paise]);
  return { state: rows[0].state, payment };
}

test('V1 draft prices stay closed until explicitly published and adult declared', async () => {
  const db = await database(false);
  try {
    await assert.rejects(() => reserve(db, alice, 'base', 'plus'), /Published plan unavailable/);
    await db.exec('update public.v1_pass_plan_versions set published_at=now()');
    await db.query('update public.profiles set adult_declared_at=null where user_id=$1', [bob]);
    await assert.rejects(() => reserve(db, bob, 'base', 'plus'), /Adult account required/);
    await assert.rejects(() => db.exec("update public.v1_pass_plan_versions set price_paise=9900 where tier='plus'"), /Published pass plan is immutable/);
  } finally { await db.close(); }
});

test('Plus purchase is idempotent and grants a 30-day term with ten credits', async () => {
  const db = await database();
  try {
    const key = randomUUID();
    const order = await reserve(db, alice, 'base', 'plus', key);
    assert.equal((await reserve(db, alice, 'base', 'plus', key)).id, order.id);
    await assert.rejects(() => reserve(db, alice, 'base', 'pro', key), /Idempotency key mismatch/);
    await assert.rejects(() => reserve(db, alice, 'base', 'pro'), /duplicate key value/);
    const provider = await ready(db, order);
    assert.ok(provider.startsWith('order_'));
    await assert.rejects(() => db.query("select public.v1_pass_fulfil($1,'pay_wrong',1,'INR')", [order.id]), /Payment mismatch/);
    assert.equal((await capture(db, order)).state, 'captured');
    const { rows } = await db.query('select tier,extract(epoch from ends_at-starts_at)::integer as duration from public.v1_pass_periods where base_order_id=$1', [order.id]);
    assert.deepEqual(rows[0], { tier: 'plus', duration: 2592000 });
    const { rows: balance } = await db.query('select sum(delta)::integer as balance from public.v1_pass_credit_entries where order_id=$1', [order.id]);
    assert.equal(balance[0].balance, 10);
  } finally { await db.close(); }
});

test('Plus upgrade costs 20000 paise, adds exactly twenty and preserves expiry and spend', async () => {
  const db = await database();
  try {
    const base = await reserve(db, alice, 'base', 'plus');
    await ready(db, base); await capture(db, base);
    const { rows: periods } = await db.query('select id,ends_at from public.v1_pass_periods where base_order_id=$1', [base.id]);
    const period = periods[0];
    await db.query("insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key) values($1,$2,$3,'spend',-3,'test:spend')", [alice, period.id, base.id]);
    const upgrade = await reserve(db, alice, 'upgrade', 'pro');
    const { rows: pending } = await db.query('select amount_paise,credit_delta from public.v1_pass_orders where id=$1', [upgrade.id]);
    assert.deepEqual(pending[0], { amount_paise: 20000, credit_delta: 20 });
    await ready(db, upgrade);
    const payment = await capture(db, upgrade);
    assert.equal(payment.state, 'captured');
    assert.equal((await capture(db, upgrade, payment.payment)).state, 'captured');
    const { rows: result } = await db.query('select tier,ends_at from public.v1_pass_periods where id=$1', [period.id]);
    assert.equal(result[0].tier, 'pro');
    assert.equal(result[0].ends_at.toISOString(), period.ends_at.toISOString());
    const { rows: balance } = await db.query('select sum(delta)::integer as balance,count(*)::integer as entries from public.v1_pass_credit_entries where period_id=$1', [period.id]);
    assert.equal(balance[0].balance, 27);
    assert.equal(balance[0].entries, 3);
  } finally { await db.close(); }
});

test('renewal starts at prior expiry and its credits stay in the future period', async () => {
  const db = await database();
  try {
    const base = await reserve(db, alice, 'base', 'pro'); await ready(db, base); await capture(db, base);
    const renewal = await reserve(db, alice, 'renewal', 'pro'); await ready(db, renewal); await capture(db, renewal);
    const { rows } = await db.query('select tier,status,starts_at,ends_at,id from public.v1_pass_periods where user_id=$1 order by starts_at', [alice]);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].tier, 'pro');
    assert.equal(rows[1].status, 'scheduled');
    assert.equal(rows[1].starts_at.toISOString(), rows[0].ends_at.toISOString());
    const { rows: credits } = await db.query('select period_id,sum(delta)::integer as balance from public.v1_pass_credit_entries where user_id=$1 group by period_id', [alice]);
    assert.equal(credits.length, 2);
    assert.ok(credits.every(item => item.balance === 30));
    await assert.rejects(() => reserve(db, alice, 'renewal', 'pro'), /Renewal unavailable/);
  } finally { await db.close(); }
});

test('stale paid upgrade becomes refund due and cannot change entitlement', async () => {
  const db = await database();
  try {
    const base = await reserve(db, alice, 'base', 'plus'); await ready(db, base); await capture(db, base);
    const stale = await reserve(db, alice, 'upgrade', 'pro'); await ready(db, stale);
    const current = await db.query('select id from public.v1_pass_periods where base_order_id=$1', [base.id]);
    await db.query('update public.v1_pass_periods set version=version+1 where id=$1', [current.rows[0].id]);
    assert.equal((await capture(db, stale)).state, 'refund_due');
    const { rows } = await db.query('select tier from public.v1_pass_periods where id=$1', [current.rows[0].id]);
    assert.equal(rows[0].tier, 'plus');
    await db.query("insert into public.staff_roles(user_id,role) values($1,'finance')", [bob]);
    await db.query('select public.v1_pass_refund_approve($1,$2)', [bob, stale.id]);
    await db.query('select public.v1_pass_refund_claim($1,$2)', [bob, stale.id]);
    await db.query('select public.v1_pass_refund_processed($1,$2)', [stale.id, 'rfnd_stale_upgrade']);
    const { rows: refunded } = await db.query('select state from public.v1_pass_orders where id=$1', [stale.id]);
    assert.equal(refunded[0].state, 'refunded');
  } finally { await db.close(); }
});

test('provider-confirmed base refund revokes access and unused credits; replay does not restore it', async () => {
  const db = await database();
  try {
    const base = await reserve(db, alice, 'base', 'plus'); await ready(db, base);
    const payment = await capture(db, base);
    await db.query('select public.v1_pass_refund_processed($1,$2)', [base.id, 'rfnd_123456']);
    await db.query('select public.v1_pass_refund_processed($1,$2)', [base.id, 'rfnd_123456']);
    assert.equal((await capture(db, base, payment.payment)).state, 'refund_due');
    const { rows } = await db.query('select state,refund_state from public.v1_pass_orders where id=$1', [base.id]);
    assert.deepEqual(rows[0], { state: 'refunded', refund_state: 'processed' });
    const { rows: period } = await db.query('select status,id from public.v1_pass_periods where base_order_id=$1', [base.id]);
    assert.equal(period[0].status, 'revoked');
    const { rows: balance } = await db.query('select sum(delta)::integer as balance from public.v1_pass_credit_entries where period_id=$1', [period[0].id]);
    assert.equal(balance[0].balance, 0);
  } finally { await db.close(); }
});

test('last text credit is reserved once and a terminal failure releases once', async () => {
  const db = await database();
  try {
    const base = await reserve(db, alice, 'base', 'plus'); await ready(db, base); await capture(db, base);
    const { rows: periodRows } = await db.query('select id from public.v1_pass_periods where base_order_id=$1', [base.id]);
    const period = periodRows[0].id;
    await db.query("insert into public.v1_pass_credit_entries(user_id,period_id,order_id,kind,delta,source_key) values($1,$2,$3,'spend',-9,'test:prior')", [alice, period, base.id]);
    const request = randomUUID();
    const { rows } = await db.query('select public.v1_pass_reserve_credit($1,$2) as period', [alice, request]);
    assert.equal(rows[0].period, period);
    await db.query('select public.v1_pass_reserve_credit($1,$2)', [alice, request]);
    await assert.rejects(() => db.query('select public.v1_pass_reserve_credit($1,$2)', [alice, randomUUID()]), /No text credits remain/);
    await db.query('select public.v1_pass_release_credit($1,$2)', [alice, request]);
    await db.query('select public.v1_pass_release_credit($1,$2)', [alice, request]);
    const { rows: balance } = await db.query('select sum(delta)::integer as balance from public.v1_pass_credit_entries where period_id=$1', [period]);
    assert.equal(balance[0].balance, 1);
  } finally { await db.close(); }
});

test('refund request, finance approval and submission are distinct audited states', async () => {
  const db = await database();
  try {
    const base = await reserve(db, alice, 'base', 'plus'); await ready(db, base); await capture(db, base);
    await assert.rejects(() => db.query('select public.v1_pass_refund_request($1,$2,$3)', [bob, base.id, 'Please refund']), /Order unavailable/);
    await db.query('select public.v1_pass_refund_request($1,$2,$3)', [alice, base.id, 'I changed my mind']);
    await assert.rejects(() => db.query('select public.v1_pass_refund_request($1,$2,$3)', [alice, base.id, 'Again please']), /Refund request unavailable/);
    await assert.rejects(() => db.query('select public.v1_pass_refund_approve($1,$2)', [bob, base.id]), /Finance role required/);
    await db.query("insert into public.staff_roles(user_id,role) values($1,'finance')", [bob]);
    await db.query('select public.v1_pass_refund_approve($1,$2)', [bob, base.id]);
    const { rows: claimed } = await db.query('select public.v1_pass_refund_claim($1,$2) as claimed', [bob, base.id]);
    assert.equal(claimed[0].claimed, true);
    const { rows: duplicate } = await db.query('select public.v1_pass_refund_claim($1,$2) as claimed', [bob, base.id]);
    assert.equal(duplicate[0].claimed, false);
    await db.query('select public.v1_pass_refund_processed($1,$2)', [base.id, 'rfnd_finance']);
    const { rows: events } = await db.query('select state from public.v1_pass_refund_events where order_id=$1 order by created_at,id', [base.id]);
    assert.deepEqual(events.map(item => item.state).sort(), ['approved', 'processed', 'requested', 'submitted']);
  } finally { await db.close(); }
});

test('provider refund failure is recorded without revoking a captured pass or resubmitting', async () => {
  const db = await database();
  try {
    const base = await reserve(db, alice, 'base', 'plus'); await ready(db, base); await capture(db, base);
    await db.query("insert into public.staff_roles(user_id,role) values($1,'finance')", [bob]);
    await db.query('select public.v1_pass_refund_request($1,$2,$3)', [alice, base.id, 'Service did not work']);
    await db.query('select public.v1_pass_refund_approve($1,$2)', [bob, base.id]);
    await db.query('select public.v1_pass_refund_claim($1,$2)', [bob, base.id]);
    await db.query('select public.v1_pass_refund_failed($1,$2)', [base.id, 'rfnd_failed']);
    await assert.rejects(() => db.query('select public.v1_pass_refund_approve($1,$2)', [bob, base.id]), /Refund approval unavailable/);
    const { rows: order } = await db.query('select state,refund_state from public.v1_pass_orders where id=$1', [base.id]);
    assert.deepEqual(order[0], { state: 'captured', refund_state: 'failed' });
    const { rows: pass } = await db.query('select status from public.v1_pass_periods where base_order_id=$1', [base.id]);
    assert.equal(pass[0].status, 'active');
  } finally { await db.close(); }
});

test('authenticated clients cannot read another pass or call privileged writes', async () => {
  const db = await database();
  try {
    const base = await reserve(db, alice, 'base', 'plus'); await ready(db, base); await capture(db, base);
    await db.exec('set role authenticated');
    const { rows } = await db.query('select count(*)::integer as n from public.v1_pass_periods');
    assert.equal(rows[0].n, 0);
    await assert.rejects(() => db.query("select public.v1_pass_reserve($1,$2,'base','pro')", [bob, randomUUID()]), /permission denied for function/);
  } finally { await db.close(); }
});
