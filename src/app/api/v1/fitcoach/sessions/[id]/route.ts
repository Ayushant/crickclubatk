import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { adultContext, isFailure, privateHeaders } from '../../../_guidance';

type Params={params:Promise<{id:string}>};
const input=z.object({action:z.enum(['start','pause','resume','complete','stop'])}).strict();
export async function PATCH(request:NextRequest,{params}:Params){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const {id}=await params;if(!z.uuid().safeParse(id).success)return jsonError('Invalid workout.',400);
  const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Choose a valid workout action.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {data,error}=await context.admin.rpc('v1_fit_action',{p_user:context.userId,p_id:id,p_action:parsed.data.action});
  if(error){const known=['Workout unavailable','Finish current workout first','Workout timer has not finished','Invalid workout action'];const message=known.find(item=>error.message?.includes(item));return jsonError(message??'Could not update workout.',message==='Workout unavailable'?404:message?409:503);}
  return NextResponse.json({session:data},{headers:privateHeaders});
}
