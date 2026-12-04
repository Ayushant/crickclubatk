import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { focusContext, focusFailure, noStore } from '../_lib';

const day = z.iso.date();
const taskInput = z.object({
  title: z.string().trim().min(1).max(160),
  day,
  plannedStart: z.iso.datetime({ offset: true }).nullable().optional(),
  durationMinutes: z.number().int().min(15).max(180),
  priority: z.number().int().min(1).max(3).default(2),
  allowOverlap: z.boolean().default(false),
});

export async function GET(request: NextRequest) {
  const parsed = day.safeParse(request.nextUrl.searchParams.get('day'));
  if (!parsed.success) return jsonError('Choose a valid day.', 400);
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  const { data, error } = await context.admin.from('v1_focus_tasks').select('*')
    .eq('user_id', context.userId).eq('day', parsed.data).is('deleted_at', null)
    .order('priority').order('planned_start_at', { ascending: true, nullsFirst: false }).order('created_at');
  if (error) return jsonError('Could not load your tasks. Try again.', 503);
  return NextResponse.json({ tier: context.tier, tasks: data }, { headers: noStore });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = taskInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Check the task details and try again.', 400);
  const context = await focusContext();
  if (context instanceof NextResponse) return context;
  const { data, error } = await context.admin.rpc('v1_focus_task_write', {
    p_user: context.userId, p_id: null, p_title: parsed.data.title, p_day: parsed.data.day,
    p_planned_start: parsed.data.plannedStart ?? null, p_duration: parsed.data.durationMinutes,
    p_priority: parsed.data.priority, p_allow_overlap: parsed.data.allowOverlap,
  });
  if (error) return focusFailure(error.message, 'Could not save the task. Try again.');
  return NextResponse.json({ task: data }, { status: 201, headers: noStore });
}
