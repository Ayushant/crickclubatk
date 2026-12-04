import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { adultContext, isFailure, privateHeaders } from '../../_guidance';

const input=z.object({day:z.iso.date(),slot:z.enum(['breakfast','lunch','snack','dinner']),mealId:z.uuid()}).strict();
export async function PUT(request:NextRequest){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Choose a valid day and meal.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {data,error}=await context.admin.rpc('v1_fuel_choose_meal',{p_user:context.userId,p_day:parsed.data.day,p_slot:parsed.data.slot,p_meal:parsed.data.mealId});
  if(error){const known=['Meal unavailable','Meal does not match preferences'];const message=known.find(item=>error.message?.includes(item));return jsonError(message??'Could not save this meal.',message==='Meal unavailable'?404:message?409:503);}
  return NextResponse.json({plan:data},{headers:privateHeaders});
}
export async function DELETE(request:NextRequest){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const parsed=z.object({day:z.iso.date(),slot:z.enum(['breakfast','lunch','snack','dinner'])}).strict().safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return jsonError('Choose a valid day and meal slot.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {error}=await context.admin.from('v1_fuel_plan').delete().eq('user_id',context.userId).eq('day',parsed.data.day).eq('meal_slot',parsed.data.slot);
  if(error)return jsonError('Could not remove this meal.',503);
  return NextResponse.json({deleted:true},{headers:privateHeaders});
}
