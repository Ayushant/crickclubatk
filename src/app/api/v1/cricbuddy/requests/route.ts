import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { cricbuddyReady } from '@/lib/cricbuddy-adapter';
import { focusContext, noStore } from '../../focus/_lib';

const input=z.object({requestId:z.uuid(),question:z.string().trim().min(2).max(1200)});
const injuryQuestion=/\b(injury|injured|pain|fracture|concussion|diagnos|treat|medicine|medication|surgery)\b/i;

export async function GET(){
  const context=await focusContext();if(context instanceof NextResponse)return context;
  const {data,error}=await context.admin.from('v1_ai_requests').select('id,question,status,answer,provider,model,billable_units,cost_paise,created_at,completed_at')
    .eq('user_id',context.userId).is('deleted_at',null).order('created_at',{ascending:false}).limit(30);
  if(error)return jsonError('Could not load your CricBuddy history. Try again.',503);
  return NextResponse.json({requests:data},{headers:noStore});
}

export async function POST(request:NextRequest){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const parsed=input.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return jsonError('Enter a cricket question under 1,200 characters and a request ID.',400);
  if(injuryQuestion.test(parsed.data.question))return jsonError('For pain, injury or medical questions, speak with a qualified clinician. CricBuddy cannot assess or treat these conditions.',400);
  if(process.env.ATKIND_V1_AI_ENABLED!=='true'||!cricbuddyReady())return jsonError('CricBuddy text AI is temporarily unavailable. No credit was used.',503);
  const context=await focusContext();if(context instanceof NextResponse)return context;
  if(context.tier==='free')return jsonError('An active Plus or Pro pass is required for text AI.',403);
  const {data,error}=await context.admin.rpc('v1_ai_enqueue',{p_user:context.userId,p_id:parsed.data.requestId,p_question:parsed.data.question});
  if(error){
    const known=['No text credits remain','Text AI is paused','Text AI spending cap reached','Request key mismatch','Active paid pass required'];
    const detail=known.find(message=>error.message.includes(message));
    return jsonError(detail??'CricBuddy could not queue this request. No new credit was used.',detail==='No text credits remain'?409:detail==='Request key mismatch'?409:503);
  }
  return NextResponse.json({id:data.id,status:data.status},{status:data.status==='queued'?201:200,headers:noStore});
}
