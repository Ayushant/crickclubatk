import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('Explore requires approved source and post before public read, and rejects unsafe URLs',async()=>{
  const db=new PGlite();
  try{
    await db.exec('create role anon; create role authenticated;');
    await db.exec(fs.readFileSync('supabase/migrations/20261204170000_atkind_explore.sql','utf8'));
    await db.query("insert into public.v1_explore_sources(host,label) values('example.com','Example source')");
    await assert.rejects(()=>db.query("insert into public.v1_explore_posts(source_host,source_url,title,summary,category,rights_label,reviewer,approved_at,published_at) values('example.com','javascript:alert(1)','Unsafe','Summary','news','Licensed link','Editor',now(),now())"),/check constraint/);
    await db.query("insert into public.v1_explore_posts(source_host,source_url,title,summary,category,rights_label,reviewer,approved_at,published_at) values('example.com','https://example.com/story','Reviewed story','Summary','news','Licensed link','Editor',now(),now())");
    await db.exec('set role anon');
    let result=await db.query('select count(*)::integer as n from public.v1_explore_posts');
    assert.equal(result.rows[0].n,0);
    await db.exec('reset role');
    await db.query("update public.v1_explore_sources set reviewer='Editor',approved_at=now() where host='example.com'");
    await db.query("insert into public.v1_explore_posts(source_host,source_url,title,summary,category,rights_label) values('example.com','https://example.com/draft','Draft','Summary','learn','Licensed link')");
    await db.query("insert into public.v1_explore_posts(source_host,source_url,title,summary,category,rights_label,reviewer,approved_at,published_at,hidden_at) values('example.com','https://example.com/hidden','Hidden','Summary','news','Licensed link','Editor',now(),now(),now())");
    await db.query("insert into public.v1_explore_posts(source_host,source_url,title,summary,category,rights_label,reviewer,approved_at,published_at) values('example.com','https://example.com/future','Scheduled','Summary','watch','Licensed link','Editor',now(),now()+interval '1 day')");
    await db.exec('set role anon');
    result=await db.query('select count(*)::integer as n from public.v1_explore_posts');
    assert.equal(result.rows[0].n,1);
  }finally{await db.close();}
});
