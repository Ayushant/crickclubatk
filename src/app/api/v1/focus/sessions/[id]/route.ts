import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, focusFailure, noStore } from '../../_lib';

const input = z.object({ action: z.enum(['pause', 'resume', 'complete', 'stop']) });
type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return jsonError('Invalid focus timer.', 400);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Choose a valid timer action.', 400);
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  const { data, error } = await context.admin.rpc('v1_focus_session_action', {
    p_user: context.userId, p_id: id, p_action: parsed.data.action,
  });
  if (error) return focusFailure(error.message, 'Could not update the timer. Try again.');
  return NextResponse.json({ session: data }, { headers: noStore });
}
