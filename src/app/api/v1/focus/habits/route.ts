import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, focusFailure, noStore, paidFocusUnavailable } from '../_lib';

const input = z.object({ title: z.string().trim().min(1).max(120), restDays: z.array(z.number().int().min(0).max(6)).max(7).default([]) });

export async function GET() {
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  if (context.tier === 'free') return paidFocusUnavailable();
  const { data, error } = await context.admin.from('v1_focus_habits').select('*').eq('user_id', context.userId).is('archived_at', null).order('created_at');
  if (error) return jsonError('Could not load habits. Try again.', 503);
  return NextResponse.json({ habits: data }, { headers: noStore });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Check the habit and try again.', 400);
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  if (context.tier === 'free') return paidFocusUnavailable();
  const { data, error } = await context.admin.rpc('v1_focus_habit_write', {
    p_user: context.userId, p_id: null, p_title: parsed.data.title, p_rest_days: [...new Set(parsed.data.restDays)],
  });
  if (error) return focusFailure(error.message, 'Could not save the habit. Try again.');
  return NextResponse.json({ habit: data }, { status: 201, headers: noStore });
}
