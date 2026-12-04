import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { jsonError, sameOrigin } from '@/lib/http';

type Params = { params: Promise<{ id: string }> };
async function change(request: NextRequest, { params }: Params, skip: boolean) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return jsonError('Invalid task.', 400);
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in again.', 401);
  let admin;
  try { admin = adminDb(); } catch { return jsonError('Your plan is temporarily unavailable.', 503); }
  const { data: task, error } = await admin.from('v1_focus_tasks').select('id,status')
    .eq('id', id).eq('user_id', user.id).is('deleted_at', null).maybeSingle();
  if (error) return jsonError('Could not check the task. Try again.', 503);
  if (!task) return jsonError('Task unavailable.', 404);
  if (skip && task.status !== 'open') return jsonError('Only open tasks can be skipped.', 409);
  const result = skip
    ? await admin.from('v1_home_task_skips').upsert({ task_id: id, user_id: user.id, skipped_at: new Date().toISOString() }, { onConflict: 'task_id' })
    : await admin.from('v1_home_task_skips').delete().eq('task_id', id).eq('user_id', user.id);
  if (result.error) return jsonError('Could not update Today. Try again.', 503);
  return NextResponse.json({ skipped: skip }, { headers: { 'cache-control': 'private, no-store' } });
}
export async function POST(request: NextRequest, context: Params) { return change(request, context, true); }
export async function DELETE(request: NextRequest, context: Params) { return change(request, context, false); }
