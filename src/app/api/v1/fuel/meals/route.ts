import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { adultContext, isFailure, privateHeaders } from '../../_guidance';
import { jsonError } from '@/lib/http';

const query = z.object({ slot: z.enum(['breakfast','lunch','snack','dinner']).optional() });
export async function GET(request: NextRequest) {
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return jsonError('Choose a valid meal slot.', 400);
  const context = await adultContext(); if (isFailure(context)) return context;
  let lookup = context.admin.from('v1_fuel_meals').select('id,slug,version,name,meal_slot,dietary_tags,exclusion_tags,budget_band,prep_minutes,ingredients,guidance,reviewer,reviewed_at').eq('status','published').order('meal_slot').order('name');
  if (parsed.data.slot) lookup = lookup.eq('meal_slot', parsed.data.slot);
  const { data, error } = await lookup;
  if (error) return jsonError('Could not load reviewed meals.', 503);
  return NextResponse.json({ meals: data, note: 'Ingredient and allergen information must be checked on actual packaging. This is general food guidance, not a medical diet.' }, { headers: privateHeaders });
}
