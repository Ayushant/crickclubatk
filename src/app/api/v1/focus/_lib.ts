import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/supabase/admin';
import { verifiedUser } from '@/lib/supabase/server';
import { jsonError } from '@/lib/http';
import { getV1Entitlement } from '@/lib/v1-entitlements';

export const noStore = { 'cache-control': 'private, no-store' };
export type FocusTier = 'free' | 'plus' | 'pro';

export async function focusContext() {
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in again.', 401);
  let admin;
  try { admin = adminDb(); }
  catch { return jsonError('This tool is temporarily unavailable.', 503); }
  const { data: profile, error } = await admin.from('profiles').select('adult_declared_at').eq('user_id', user.id).maybeSingle();
  if (error) return jsonError('Could not check your account. Try again.', 503);
  if (!profile?.adult_declared_at) return jsonError('Focus is available to adult accounts after the age declaration.', 403);
  try {
    const entitlement = await getV1Entitlement(user.id);
    return { admin, userId: user.id, tier: entitlement.tier as FocusTier };
  } catch { return jsonError('Could not check your Atkind Play pass. Try again.', 503); }
}

export function focusFailure(message: string | undefined, fallback: string) {
  const known = [
    'Adult account required', 'Invalid task', 'Task unavailable',
    'Start must fall on task day in India', 'Free daily task limit reached',
    'Schedule overlap; explicit override required', 'Invalid task action',
    'Invalid focus duration', 'Finish the current focus session first',
    'Focus session unavailable', 'Focus session already ended',
    'Complete the finished session', 'Focus timer has not finished', 'Invalid focus action',
    'Invalid habit', 'Habit unavailable',
  ];
  const found = known.find(text => message?.includes(text));
  if (found) return jsonError(found, found.includes('unavailable') ? 404 : found.includes('Adult') ? 403 : 409);
  return jsonError(fallback, 503);
}

export function paidFocusUnavailable() {
  return NextResponse.json({ error: 'Habits and extended planning require an active Atkind Play Plus or Pro pass.' }, { status: 403, headers: noStore });
}
