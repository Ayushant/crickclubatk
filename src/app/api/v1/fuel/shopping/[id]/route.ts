import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { adultContext, isFailure, privateHeaders } from '../../../_guidance';

type Params={params:Promise<{id:string}>};
const input=z.object({title:z.string().trim().min(1).max(120).optional(),checked:z.boolean().optional()}).strict().refine(value=>Object.keys(value).length>0);
export async function PATCH(request:NextRequest,{params}:Params){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const {id}=await params;if(!z.uuid().safeParse(id).success)return jsonError('Invalid item.',400);
  const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Check the item details.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {data,error}=await context.admin.from('v1_fuel_shopping').update(parsed.data).eq('id',id).eq('user_id',context.userId).select('id,title,checked').maybeSingle();
  if(error)return jsonError('Could not update the item.',503);if(!data)return jsonError('Item unavailable.',404);
  return NextResponse.json({item:data},{headers:privateHeaders});
}
export async function DELETE(request:NextRequest,{params}:Params){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const {id}=await params;if(!z.uuid().safeParse(id).success)return jsonError('Invalid item.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {data,error}=await context.admin.from('v1_fuel_shopping').delete().eq('id',id).eq('user_id',context.userId).select('id').maybeSingle();
  if(error)return jsonError('Could not remove the item.',503);if(!data)return jsonError('Item unavailable.',404);
  return NextResponse.json({deleted:true},{headers:privateHeaders});
}
