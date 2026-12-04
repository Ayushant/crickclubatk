import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, noStore } from '../../focus/_lib';
import { catalogueVersion, practicePlan } from '@/lib/v1-cricbuddy-catalogue';

const input = z.object({ role: z.enum(['batter','bowler','fielder']), goal: z.enum(['technique','consistency','match-ready']), availableMinutes: z.union([z.literal(15),z.literal(25),z.literal(40)]) });
export async function GET() {
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  const { data, error } = await context.admin.from('v1_cricbuddy_plans').select('*').eq('user_id',context.userId).is('deleted_at',null).order('created_at',{ascending:false}).limit(30);
  if (error) return jsonError('Could not load practice plans. Try again.',503);
  return NextResponse.json({ plans:data },{headers:noStore});
}
export async function POST(request:NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.',403);
  const parsed=input.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return jsonError('Choose a role, goal and practice time.',400);
  const context=await focusContext();
  if (context instanceof NextResponse) return context;
  const plan=practicePlan(parsed.data.role,parsed.data.goal,parsed.data.availableMinutes);
  const {data,error}=await context.admin.from('v1_cricbuddy_plans').insert({user_id:context.userId,role:parsed.data.role,goal:parsed.data.goal,available_minutes:parsed.data.availableMinutes,catalogue_version:catalogueVersion,drills:plan.drills,checklist:plan.checklist}).select('*').single();
  if (error) return jsonError('Could not save your practice plan. Try again.',503);
  return NextResponse.json({plan:data},{status:201,headers:noStore});
}
