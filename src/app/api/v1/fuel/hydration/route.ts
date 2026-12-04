import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { adultContext, isFailure, privateHeaders } from '../../_guidance';

const input = z.object({ day: z.iso.date(), glasses: z.number().int().min(0).max(30) }).strict();
export async function PATCH(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Choose a valid day and number of glasses.', 400);
  const context = await adultContext(); if (isFailure(context)) return context;
  const { data, error } = await context.admin.from('v1_fuel_hydration').upsert({ user_id:context.userId, day:parsed.data.day, glasses:parsed.data.glasses, updated_at:new Date().toISOString() },{onConflict:'user_id,day'}).select('day,glasses').single();
  if (error) return jsonError('Could not update your hydration log.', 503);
  return NextResponse.json({ hydration:data },{headers:privateHeaders});
}
