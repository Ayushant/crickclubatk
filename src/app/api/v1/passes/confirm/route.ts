import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { jsonError, sameOrigin } from '@/lib/http';
import { verifyCheckout } from '@/lib/razorpay';
import { reconcileV1Order } from '@/lib/v1-passes';
const input = z.object({ orderId: z.uuid(), paymentId: z.string().startsWith('pay_').max(100), signature: z.string().regex(/^[0-9a-f]{64}$/) }).strict();
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Invalid payment response.', 400);
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in to confirm payment.', 401);
  let admin;
  try { admin = adminDb(); } catch { return jsonError('Confirmation is temporarily unavailable.', 503); }
  const { data: order } = await admin.from('v1_pass_orders').select('id,user_id,provider_order_id').eq('id', parsed.data.orderId).maybeSingle();
  if (!order || order.user_id !== user.id || !order.provider_order_id) return jsonError('Order unavailable.', 404);
  if (!verifyCheckout(order.provider_order_id, parsed.data.paymentId, parsed.data.signature)) return jsonError('Payment signature could not be verified.', 403);
  try {
    const state = await reconcileV1Order(order.id);
    return NextResponse.json({ orderId: order.id, state }, { headers: { 'cache-control': 'no-store' } });
  } catch { return NextResponse.json({ orderId: order.id, state: 'pending', message: 'Confirmation is pending. Check this original order again.' }, { status: 202, headers: { 'cache-control': 'no-store' } }); }
}
