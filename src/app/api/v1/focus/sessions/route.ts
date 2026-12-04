import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, focusFailure, noStore } from '../_lib';

const input = z.object({ durationMinutes: z.union([z.literal(15), z.literal(25), z.literal(50)]), taskId: z.uuid().nullable().optional() });

export async function GET() {
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  const { data, error } = await context.admin.from('v1_focus_sessions').select('*')
    .eq('user_id', context.userId).in('status', ['running', 'paused']).limit(1);
  if (error) return jsonError('Could not load your focus timer. Try again.', 503);
  return NextResponse.json({ tier: context.tier, sessions: data }, { headers: noStore });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Choose a 15, 25 or 50 minute timer.', 400);
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  const { data, error } = await context.admin.rpc('v1_focus_session_start', {
    p_user: context.userId, p_task: parsed.data.taskId ?? null, p_duration_minutes: parsed.data.durationMinutes,
  });
  if (error) return focusFailure(error.message, 'Could not start the timer. Try again.');
  return NextResponse.json({ session: data }, { status: 201, headers: noStore });
}
