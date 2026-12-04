import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, focusFailure, noStore, paidFocusUnavailable } from '../../_lib';

const input = z.union([
  z.object({ action: z.literal('mark'), day: z.iso.date(), marked: z.boolean() }),
  z.object({ action: z.literal('edit'), title: z.string().trim().min(1).max(120), restDays: z.array(z.number().int().min(0).max(6)).max(7) }),
]);
type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return jsonError('Invalid habit.', 400);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Check the habit action and try again.', 400);
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  if (context.tier === 'free') return paidFocusUnavailable();
  if (parsed.data.action === 'mark') {
    const { data, error } = await context.admin.rpc('v1_focus_habit_mark', { p_user: context.userId, p_habit: id, p_day: parsed.data.day, p_mark: parsed.data.marked });
    if (error) return focusFailure(error.message, 'Could not update the habit. Try again.');
    return NextResponse.json({ marked: data }, { headers: noStore });
  }
  const { data, error } = await context.admin.rpc('v1_focus_habit_write', {
    p_user: context.userId, p_id: id, p_title: parsed.data.title, p_rest_days: [...new Set(parsed.data.restDays)],
  });
  if (error) return focusFailure(error.message, 'Could not update the habit. Try again.');
  return NextResponse.json({ habit: data }, { headers: noStore });
}
