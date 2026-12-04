import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/supabase/admin';
import { askCricBuddy, cricbuddyReady } from '@/lib/cricbuddy-adapter';
import { jsonError } from '@/lib/http';

export async function POST(request:NextRequest){
  if(!process.env.JOB_SECRET||request.headers.get('authorization')!==`Bearer ${process.env.JOB_SECRET}`)return jsonError('Unauthorized.',401);
  if(process.env.ATKIND_V1_AI_ENABLED!=='true'||!cricbuddyReady())return jsonError('Adult CricBuddy contract unavailable.',503);
  let admin;try{admin=adminDb();}catch{return jsonError('Queue unavailable.',503);}
  const {data:job,error}=await admin.rpc('v1_ai_claim');
  if(error)return jsonError('Queue unavailable.',503);
  if(!job)return NextResponse.json({processed:0},{headers:{'cache-control':'no-store'}});
  try{
    const answer=await askCricBuddy(job.id,job.question,job.max_cost_paise);
    const {error:finishError}=await admin.rpc('v1_ai_complete',{p_id:job.id,p_answer:answer.answer,p_provider:answer.provider,p_model:answer.model,p_units:answer.billable_units,p_cost:answer.cost_paise,p_price_version:answer.pricing_version});
    if(finishError)throw finishError;
    return NextResponse.json({processed:1,status:'completed'},{headers:{'cache-control':'no-store'}});
  }catch{
    const {data:next,error:retryError}=await admin.rpc('v1_ai_retry_or_unknown',{p_id:job.id});
    if(retryError)return jsonError('Request needs operator reconciliation.',503);
    return NextResponse.json({processed:0,status:next},{status:503,headers:{'cache-control':'no-store'}});
  }
}
