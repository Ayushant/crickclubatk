import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { adultContext, isFailure, privateHeaders } from '../../_guidance';

const input=z.object({routineId:z.uuid(),day:z.iso.date(),noSafetyConcerns:z.literal(true)}).strict();
export async function GET(request:NextRequest){
  const day=z.iso.date().safeParse(request.nextUrl.searchParams.get('day'));
  if(!day.success)return jsonError('Choose a valid day.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {data,error}=await context.admin.from('v1_fit_sessions').select('id,routine_id,planned_day,status,accumulated_seconds,segment_started_at,started_at,ended_at,v1_fit_routines(title,duration_minutes,exercises,version)').eq('user_id',context.userId).eq('planned_day',day.data).order('created_at');
  if(error)return jsonError('Could not load workouts.',503);
  return NextResponse.json({sessions:data},{headers:privateHeaders});
}
export async function POST(request:NextRequest){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Choose a routine and day.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {data,error}=await context.admin.rpc('v1_fit_schedule',{p_user:context.userId,p_routine:parsed.data.routineId,p_day:parsed.data.day});
  if(error)return jsonError(error.message?.includes('Reviewed routine unavailable')?'Reviewed routine unavailable.':'Could not schedule this workout.',error.message?.includes('Reviewed routine unavailable')?404:503);
  return NextResponse.json({session:data},{status:201,headers:privateHeaders});
}
