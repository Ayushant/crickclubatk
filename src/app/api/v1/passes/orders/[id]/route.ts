import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { jsonError } from '@/lib/http';
import { reconcileV1Order } from '@/lib/v1-passes';
type Params = { params: Promise<{ id: string }> };
export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return jsonError('Invalid order.', 400);
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in to check your order.', 401);
  let admin;
  try { admin = adminDb(); } catch { return jsonError('Order status is temporarily unavailable.', 503); }
  const { data: order, error } = await admin.from('v1_pass_orders').select('id,user_id,state,refund_state,provider_order_id,amount_paise,target_tier,purpose,created_at').eq('id', id).maybeSingle();
  if (error || !order || order.user_id !== user.id) return jsonError('Order unavailable.', 404);
  let state = order.state;
  if (state === 'pending' && order.provider_order_id) {
    try { state = await reconcileV1Order(id); } catch { /* Preserve original order for later reconciliation. */ }
  }
  return NextResponse.json({ orderId: id, state, refundState: order.refund_state, providerOrderId: order.provider_order_id, amountPaise: order.amount_paise, tier: order.target_tier, purpose: order.purpose, createdAt: order.created_at }, { headers: { 'cache-control': 'private, no-store' } });
}
