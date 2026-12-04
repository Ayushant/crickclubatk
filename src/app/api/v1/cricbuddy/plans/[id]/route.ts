import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, noStore } from '../../../focus/_lib';
type Params={params:Promise<{id:string}>};
async function find(id:string) {
  const context=await focusContext();
  if (context instanceof NextResponse) return context;
  const {data,error}=await context.admin.from('v1_cricbuddy_plans').select('*').eq('id',id).eq('user_id',context.userId).is('deleted_at',null).maybeSingle();
  if (error) return jsonError('Could not load your plan. Try again.',503);
  if (!data) return jsonError('Plan unavailable.',404);
  return {context,plan:data};
}
export async function GET(_request:NextRequest,{params}:Params){const {id}=await params;if(!z.uuid().safeParse(id).success)return jsonError('Invalid plan.',400);const result=await find(id);if(result instanceof NextResponse)return result;return NextResponse.json({plan:result.plan},{headers:noStore});}
export async function PATCH(request:NextRequest,{params}:Params){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const {id}=await params;if(!z.uuid().safeParse(id).success)return jsonError('Invalid plan.',400);
  const parsed=z.object({completedDrillIds:z.array(z.string()).max(4)}).safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return jsonError('Choose completed drills from this plan.',400);
  const result=await find(id);if(result instanceof NextResponse)return result;
  const allowed=new Set((result.plan.drills as {id:string}[]).map(drill=>drill.id));
  if(parsed.data.completedDrillIds.some(value=>!allowed.has(value)))return jsonError('Unknown drill.',400);
  const {data,error}=await result.context.admin.from('v1_cricbuddy_plans').update({completed_drill_ids:[...new Set(parsed.data.completedDrillIds)]}).eq('id',id).eq('user_id',result.context.userId).select('*').single();
  if(error)return jsonError('Could not save drill progress. Try again.',503);
  return NextResponse.json({plan:data},{headers:noStore});
}
export async function DELETE(request:NextRequest,{params}:Params){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const {id}=await params;if(!z.uuid().safeParse(id).success)return jsonError('Invalid plan.',400);
  const result=await find(id);if(result instanceof NextResponse)return result;
  const {error}=await result.context.admin.from('v1_cricbuddy_plans').update({deleted_at:new Date().toISOString()}).eq('id',id).eq('user_id',result.context.userId);
  if(error)return jsonError('Could not remove your plan. Try again.',503);
  return NextResponse.json({deleted:true},{headers:noStore});
}
