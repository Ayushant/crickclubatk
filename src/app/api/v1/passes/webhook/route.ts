import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/supabase/admin';
import { jsonError } from '@/lib/http';
import { verifyWebhook, razorpayApi } from '@/lib/razorpay';
import { reconcileV1Order } from '@/lib/v1-passes';

type Payload = { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string } }; order?: { entity?: { id?: string } }; refund?: { entity?: { id?: string; payment_id?: string } } } };
export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  const eventId = request.headers.get('x-razorpay-event-id') ?? '';
  if (!eventId || eventId.length > 160 || !verifyWebhook(raw, signature)) return jsonError('Invalid webhook.', 401);
  let payload: Payload;
  try { payload = JSON.parse(raw) as Payload; } catch { return jsonError('Invalid webhook body.', 400); }
  let admin;
  try { admin = adminDb(); } catch { return jsonError('Webhook processing is temporarily unavailable.', 503); }
  const event = payload.event ?? '';
  const { error: insertError } = await admin.from('v1_pass_webhook_events').upsert({ event_id: eventId, event_type: event }, { onConflict: 'event_id', ignoreDuplicates: true });
  if (insertError) return jsonError('Webhook storage failed.', 503);
  const { data: stored } = await admin.from('v1_pass_webhook_events').select('processed_at').eq('event_id', eventId).maybeSingle();
  if (stored?.processed_at) return NextResponse.json({ received: true });
  try {
    let orderId: string | null = null;
    if (event === 'payment.captured' || event === 'order.paid') {
      const providerOrderId = payload.payload?.payment?.entity?.order_id ?? payload.payload?.order?.entity?.id;
      if (providerOrderId) {
        const { data: order } = await admin.from('v1_pass_orders').select('id').eq('provider_order_id', providerOrderId).maybeSingle();
        if (order) { orderId = order.id; await reconcileV1Order(order.id); }
      }
    } else if (event === 'refund.processed' || event === 'refund.failed') {
      const refundId = payload.payload?.refund?.entity?.id;
      const paymentId = payload.payload?.refund?.entity?.payment_id;
      if (refundId && paymentId) {
        const { data: order } = await admin.from('v1_pass_orders').select('id,amount_paise,provider_payment_id').eq('provider_payment_id', paymentId).maybeSingle();
        if (order) {
          const providerRefund = await razorpayApi(`/payments/${encodeURIComponent(paymentId)}/refunds/${encodeURIComponent(refundId)}`);
          const expectedStatus = event === 'refund.processed' ? 'processed' : 'failed';
          if (providerRefund.id !== refundId || providerRefund.payment_id !== paymentId || providerRefund.status !== expectedStatus || providerRefund.amount !== order.amount_paise) throw new Error('Refund verification failed');
          if (expectedStatus === 'processed') {
            const { error } = await admin.rpc('v1_pass_refund_processed', { p_order: order.id, p_refund: refundId });
            if (error) throw error;
          } else {
            const { error } = await admin.rpc('v1_pass_refund_failed', { p_order: order.id, p_refund: refundId });
            if (error) throw error;
          }
          orderId = order.id;
        }
      }
    }
    await admin.from('v1_pass_webhook_events').update({ processed_at: new Date().toISOString(), order_id: orderId, error: null }).eq('event_id', eventId);
    return NextResponse.json({ received: true });
  } catch {
    await admin.from('v1_pass_webhook_events').update({ error: 'Reconciliation pending' }).eq('event_id', eventId);
    return jsonError('Reconciliation pending.', 503);
  }
}
