import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/supabase/admin';
import { verifiedUser } from '@/lib/supabase/server';
import { jsonError } from '@/lib/http';

export const privateHeaders = { 'cache-control': 'private, no-store' };
export async function adultContext() {
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in again.', 401);
  let admin: ReturnType<typeof adminDb>;
  try { admin = adminDb(); } catch { return jsonError('This tool is temporarily unavailable.', 503); }
  const { data, error } = await admin.from('profiles').select('adult_declared_at').eq('user_id', user.id).maybeSingle();
  if (error) return jsonError('Could not check your account. Try again.', 503);
  if (!data?.adult_declared_at) return jsonError('This tool is for adult accounts after the age declaration.', 403);
  return { admin, userId: user.id };
}
export function isFailure(context: unknown): context is NextResponse { return context instanceof NextResponse; }
