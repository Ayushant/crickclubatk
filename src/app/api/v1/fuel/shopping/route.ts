import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { adultContext, isFailure, privateHeaders } from '../../_guidance';

const input = z.object({ title:z.string().trim().min(1).max(120) }).strict();
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.',403);
  const parsed=input.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return jsonError('Enter a shopping item.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {data,error}=await context.admin.from('v1_fuel_shopping').insert({user_id:context.userId,title:parsed.data.title}).select('id,title,checked').single();
  if(error)return jsonError('Could not add the item.',503);
  return NextResponse.json({item:data},{status:201,headers:privateHeaders});
}
