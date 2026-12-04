import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, noStore } from '../../../focus/_lib';
type Params={params:Promise<{id:string}>};
export async function GET(_request:NextRequest,{params}:Params){
  const {id}=await params;if(!z.uuid().safeParse(id).success)return jsonError('Invalid request.',400);
  const context=await focusContext();if(context instanceof NextResponse)return context;
  const {data,error}=await context.admin.from('v1_ai_requests').select('id,question,status,answer,provider,model,billable_units,cost_paise,created_at,completed_at')
    .eq('id',id).eq('user_id',context.userId).is('deleted_at',null).maybeSingle();
  if(error)return jsonError('Could not load this request. Try again.',503);
  if(!data)return jsonError('Request unavailable.',404);
  return NextResponse.json({request:data},{headers:noStore});
}
export async function DELETE(request:NextRequest,{params}:Params){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const {id}=await params;if(!z.uuid().safeParse(id).success)return jsonError('Invalid request.',400);
  const context=await focusContext();if(context instanceof NextResponse)return context;
  const {error}=await context.admin.from('v1_ai_requests').update({deleted_at:new Date().toISOString()}).eq('id',id).eq('user_id',context.userId);
  if(error)return jsonError('Could not remove this history item. Try again.',503);
  return NextResponse.json({deleted:true},{headers:noStore});
}
