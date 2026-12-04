import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError } from '@/lib/http';
import { adultContext, isFailure, privateHeaders } from '../../_guidance';

export async function GET(request: NextRequest) {
  const day = z.iso.date().safeParse(request.nextUrl.searchParams.get('day'));
  if (!day.success) return jsonError('Choose a valid day.', 400);
  const context = await adultContext(); if (isFailure(context)) return context;
  const [preferences, plan, shopping, hydration] = await Promise.all([
    context.admin.from('v1_fuel_preferences').select('*').eq('user_id',context.userId).maybeSingle(),
    context.admin.from('v1_fuel_plan').select('day,meal_slot,meal_id,v1_fuel_meals(name,ingredients,guidance,version)').eq('user_id',context.userId).eq('day',day.data),
    context.admin.from('v1_fuel_shopping').select('id,title,checked').eq('user_id',context.userId).order('created_at'),
    context.admin.from('v1_fuel_hydration').select('glasses').eq('user_id',context.userId).eq('day',day.data).maybeSingle(),
  ]);
  if (preferences.error || plan.error || shopping.error || hydration.error) return jsonError('Could not load your food plan. Try again.', 503);
  return NextResponse.json({ preferences: preferences.data ?? { diet:'any', exclusions:[], budget_band:'low', prep_max:30 }, plan: plan.data, shopping: shopping.data, glasses: hydration.data?.glasses ?? 0 }, { headers: privateHeaders });
}
