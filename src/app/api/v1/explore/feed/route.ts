import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb } from '@/lib/supabase/admin';
import { jsonError } from '@/lib/http';

const categories=['news','learn','watch','community'] as const;
export async function GET(request:NextRequest){
  const page=z.coerce.number().int().min(1).max(100).safeParse(request.nextUrl.searchParams.get('page')??'1');
  const category=request.nextUrl.searchParams.get('category');
  if(!page.success||category&&!categories.includes(category as typeof categories[number]))return jsonError('Choose a valid feed page or category.',400);
  try{
    const admin=adminDb();
    const {data:sources,error:sourceError}=await admin.from('v1_explore_sources').select('host,label').not('approved_at','is',null);
    if(sourceError)throw sourceError;
    const hosts=(sources??[]).map(source=>source.host);
    if(!hosts.length)return NextResponse.json({posts:[],page:page.data,hasMore:false},{headers:{'cache-control':'public, max-age=30'}});
    const now=new Date().toISOString();
    let query=admin.from('v1_explore_posts').select('id,title,summary,category,language,source_host,source_url,rights_label,published_at',{count:'exact'})
      .in('source_host',hosts).not('approved_at','is',null).lte('published_at',now).is('hidden_at',null);
    if(category)query=query.eq('category',category);
    const offset=(page.data-1)*10;
    const {data,error,count}=await query.order('published_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+9);
    if(error)throw error;
    const labels=new Map((sources??[]).map(source=>[source.host,source.label]));
    const posts=(data??[]).filter(post=>{
      try{const url=new URL(post.source_url);return url.protocol==='https:'&&url.hostname.toLowerCase()===post.source_host;}catch{return false;}
    }).map(post=>({...post,source_name:labels.get(post.source_host)}));
    return NextResponse.json({posts,page:page.data,hasMore:(count??0)>offset+10},{headers:{'cache-control':'public, max-age=30'}});
  }catch{return jsonError('Explore is temporarily unavailable. Try again.',503);}
}
