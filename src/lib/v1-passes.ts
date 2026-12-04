import 'server-only';
import { adminDb } from '@/lib/supabase/admin';
import { razorpayApi } from '@/lib/razorpay';

export function v1CheckoutReady() {
  return process.env.ATKIND_V1_PAYMENTS_ENABLED === 'true' &&
    Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET &&
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID === process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_WEBHOOK_SECRET);
}

type V1Order = { id: string; user_id: string; amount_paise: number; provider_order_id: string | null; provider_payment_id: string | null; state: string; refund_state: string | null };
type ProviderPayment = { id: string; order_id: string; amount: number; currency: string; status: string };

// Both the checkout callback and webhook use this path. The browser never supplies capture truth.
export async function reconcileV1Order(id: string): Promise<string> {
  const admin = adminDb();
  const { data: order, error } = await admin.from('v1_pass_orders').select('*').eq('id', id).maybeSingle();
  if (error || !order) throw new Error('Order unavailable');
  const row = order as V1Order;
  if (row.state === 'captured' || row.state === 'refunded' || row.state === 'refund_due') return row.state;
  if (!row.provider_order_id) return 'pending';
  const providerOrder = await razorpayApi(`/orders/${encodeURIComponent(row.provider_order_id)}`);
  if (providerOrder.id !== row.provider_order_id || providerOrder.amount !== row.amount_paise || providerOrder.currency !== 'INR') throw new Error('Provider order mismatch');
  if (providerOrder.status !== 'paid') return 'pending';
  const collection = await razorpayApi(`/orders/${encodeURIComponent(row.provider_order_id)}/payments`);
  const payment = (collection.items as ProviderPayment[] | undefined)?.find(item => item.status === 'captured' && item.order_id === row.provider_order_id && item.amount === row.amount_paise && item.currency === 'INR');
  if (!payment) return 'pending';
  const { data, error: fulfilError } = await admin.rpc('v1_pass_fulfil', { p_order: id, p_payment: payment.id, p_amount: payment.amount, p_currency: payment.currency });
  if (fulfilError) throw fulfilError;
  return data as string;
}
