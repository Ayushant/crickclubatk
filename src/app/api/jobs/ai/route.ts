import { NextRequest,NextResponse } from 'next/server';
import { adminDb } from '@/lib/supabase/admin';
import { jsonError } from '@/lib/http';
import { askCricBuddy,cricbuddyReady } from '@/lib/cricbuddy-adapter';

export async function POST(request:NextRequest){
  if(!process.env.JOB_SECRET||request.headers.get('authorization')!==`Bearer ${process.env.JOB_SECRET}`)return jsonError('Unauthorized.',401);
  if(!cricbuddyReady())return jsonError('Adult CricBuddy contract unavailable.',503);
  const admin=adminDb();const {data:job,error}=await admin.rpc('claim_ai_job');
  if(error)return jsonError('Queue unavailable.',503);
  if(!job)return NextResponse.json({processed:0});
  const {data:ai}=await admin.from('ai_requests').select('id,question,max_cost_paise,status').eq('id',job.requestId).maybeSingle();
  if(!ai)return jsonError('Request unavailable.',409);
  try{
    const answer=await askCricBuddy(ai.id,ai.question,ai.max_cost_paise);
    if(answer.cost_paise>ai.max_cost_paise)throw new Error('Provider exceeded cost ceiling');
    const {error:finishError}=await admin.rpc('finish_ai_job',{p_job:job.jobId,p_request:ai.id,p_answer:answer.answer,p_provider:answer.provider,p_model:answer.model,p_units:answer.billable_units,p_cost:answer.cost_paise,p_price_version:answer.pricing_version,p_error:null});
    if(finishError)throw finishError;
    return NextResponse.json({processed:1,status:'completed'});
  }catch{
    // An accepted request may have incurred provider cost. Keep its member credit reserved.
    if(job.attempts>=3)await admin.rpc('mark_ai_unknown',{p_job:job.jobId,p_request:ai.id});
    return NextResponse.json({processed:0,status:'reconciliation_required'},{status:503});
  }
}
