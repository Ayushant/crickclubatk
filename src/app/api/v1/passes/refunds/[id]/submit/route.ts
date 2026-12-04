import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { staffContext } from '@/lib/staff';
import { razorpayApi } from '@/lib/razorpay';
type Params = { params: Promise<{ id: string }> };
export async function POST(request: NextRequest, { params }: Params) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return jsonError('Invalid order.', 400);
  const context = await staffContext(['admin', 'finance']).catch(() => null);
  if (!context) return jsonError('Finance role required.', 403);
  const { data: order } = await context.admin.from('v1_pass_orders').select('id,amount_paise,provider_payment_id,refund_state').eq('id', id).maybeSingle();
  if (!order || order.refund_state !== 'approved' || !order.provider_payment_id) return jsonError('Refund is not approved for submission.', 409);
  const { data: claimed, error: claimError } = await context.admin.rpc('v1_pass_refund_claim', { p_actor: context.user.id, p_order: id });
  if (claimError || !claimed) return jsonError('Refund is already submitted or unavailable.', 409);
  try {
    const refund = await razorpayApi(`/payments/${encodeURIComponent(order.provider_payment_id)}/refund`, { method: 'POST', body: JSON.stringify({ amount: order.amount_paise, notes: { atkind_v1_order_id: id } }) });
    if (refund.payment_id !== order.provider_payment_id || refund.amount !== order.amount_paise || !refund.id) throw new Error('Provider refund mismatch');
    const { error } = await context.admin.from('v1_pass_orders').update({ provider_refund_id: refund.id }).eq('id', id).eq('refund_state', 'submitted');
    if (error) throw error;
    return NextResponse.json({ orderId: id, refundState: 'submitted', providerRefundId: refund.id }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ orderId: id, refundState: 'submitted', message: 'Provider outcome needs reconciliation. Do not submit again.' }, { status: 202, headers: { 'cache-control': 'no-store' } });
  }
}
