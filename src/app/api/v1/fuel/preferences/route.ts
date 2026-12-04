import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { adultContext, isFailure, privateHeaders } from '../../_guidance';

const input=z.object({diet:z.enum(['any','vegetarian','eggetarian','nonvegetarian','vegan']),exclusions:z.array(z.string().trim().min(1).max(40)).max(12),budgetBand:z.enum(['low','moderate']),prepMax:z.number().int().min(5).max(90),clearPlan:z.boolean()}).strict();
export async function PUT(request:NextRequest){
  if(!sameOrigin(request))return jsonError('Invalid origin.',403);
  const parsed=input.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Check your food preferences.',400);
  const context=await adultContext();if(isFailure(context))return context;
  const {data,error}=await context.admin.rpc('v1_fuel_save_preferences',{p_user:context.userId,p_diet:parsed.data.diet,p_exclusions:[...new Set(parsed.data.exclusions.map(tag=>tag.toLowerCase()))],p_budget:parsed.data.budgetBand,p_prep:parsed.data.prepMax,p_clear:parsed.data.clearPlan});
  if(error)return jsonError(error.message?.includes('Confirm clearing saved meals')?'Changing food preferences clears saved meals. Confirm that change first.':'Could not save your food preferences.',error.message?.includes('Confirm clearing saved meals')?409:503);
  return NextResponse.json({preferences:data},{headers:privateHeaders});
}
