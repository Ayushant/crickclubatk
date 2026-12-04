import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, focusFailure, noStore } from '../../_lib';

const fields = z.object({
  title: z.string().trim().min(1).max(160),
  day: z.iso.date(),
  plannedStart: z.iso.datetime({ offset: true }).nullable(),
  durationMinutes: z.number().int().min(15).max(180),
  priority: z.number().int().min(1).max(3),
  allowOverlap: z.boolean(),
}).partial().strict().refine(value => Object.keys(value).length > 0);
const input = z.union([z.object({ action: z.enum(['complete', 'reopen']) }).strict(), fields]);
type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return jsonError('Invalid task.', 400);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Check the task details and try again.', 400);
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  if ('action' in parsed.data) {
    const { data, error } = await context.admin.rpc('v1_focus_task_action', { p_user: context.userId, p_id: id, p_action: parsed.data.action });
    if (error) return focusFailure(error.message, 'Could not update the task. Try again.');
    return NextResponse.json({ task: data }, { headers: noStore });
  }
  const { data: existing, error: readError } = await context.admin.from('v1_focus_tasks').select('*')
    .eq('id', id).eq('user_id', context.userId).is('deleted_at', null).maybeSingle();
  if (readError) return jsonError('Could not load the task. Try again.', 503);
  if (!existing) return jsonError('Task unavailable.', 404);
  const update = parsed.data;
  const { data, error } = await context.admin.rpc('v1_focus_task_write', {
    p_user: context.userId, p_id: id, p_title: update.title ?? existing.title,
    p_day: update.day ?? existing.day,
    p_planned_start: update.plannedStart === undefined ? existing.planned_start_at : update.plannedStart,
    p_duration: update.durationMinutes ?? existing.duration_minutes,
    p_priority: update.priority ?? existing.priority,
    p_allow_overlap: update.allowOverlap ?? false,
  });
  if (error) return focusFailure(error.message, 'Could not update the task. Try again.');
  return NextResponse.json({ task: data }, { headers: noStore });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return jsonError('Invalid task.', 400);
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  const { error } = await context.admin.rpc('v1_focus_task_action', { p_user: context.userId, p_id: id, p_action: 'delete' });
  if (error) return focusFailure(error.message, 'Could not remove the task. Try again.');
  return NextResponse.json({ deleted: true }, { headers: noStore });
}
