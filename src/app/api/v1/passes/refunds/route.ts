import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { sameOrigin, jsonError } from '@/lib/http';

const input = z.object({ orderId: z.uuid(), reason: z.string().trim().min(5).max(1000) }).strict();
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Explain your refund request in at least five characters.', 400);
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in to request a refund.', 401);
  let admin;
  try { admin = adminDb(); } catch { return jsonError('Refund requests are temporarily unavailable.', 503); }
  const { data, error } = await admin.rpc('v1_pass_refund_request', { p_user: user.id, p_order: parsed.data.orderId, p_reason: parsed.data.reason });
  if (error) return jsonError('This order is not eligible for a new refund request.', 409);
  return NextResponse.json({ orderId: parsed.data.orderId, refundState: data }, { headers: { 'cache-control': 'no-store' } });
}
