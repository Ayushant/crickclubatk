import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { jsonError, sameOrigin } from '@/lib/http';
import { razorpayApi } from '@/lib/razorpay';
import { v1CheckoutReady } from '@/lib/v1-passes';

const input = z.object({ clientKey: z.uuid(), purpose: z.enum(['base', 'renewal', 'upgrade']), tier: z.enum(['plus', 'pro']) }).strict();
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Choose a valid pass.', 400);
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in to buy a pass.', 401);
  if (!v1CheckoutReady()) return jsonError('Atkind Play checkout is not open yet.', 503);
  let admin;
  try { admin = adminDb(); } catch { return jsonError('Checkout is temporarily unavailable.', 503); }
  const { data: order, error } = await admin.rpc('v1_pass_reserve', { p_user: user.id, p_key: parsed.data.clientKey, p_purpose: parsed.data.purpose, p_tier: parsed.data.tier });
  if (error || !order) return jsonError(error?.message?.includes('Published plan unavailable') ? 'This pass is not open for checkout yet.' : 'This purchase is unavailable. Check your existing pass or order.', 409);
  if (order.state !== 'pending') return NextResponse.json({ orderId: order.id, state: order.state }, { headers: { 'cache-control': 'no-store' } });
  if (order.provider_order_id) return NextResponse.json({ orderId: order.id, providerOrderId: order.provider_order_id, keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, amountPaise: order.amount_paise, state: 'ready' }, { headers: { 'cache-control': 'no-store' } });
  const { data: claimed, error: claimError } = await admin.rpc('v1_pass_claim_provider', { p_order: order.id });
  if (claimError || !claimed) return NextResponse.json({ orderId: order.id, state: 'preparing' }, { status: 202, headers: { 'cache-control': 'no-store' } });
  try {
    const provider = await razorpayApi('/orders', { method: 'POST', body: JSON.stringify({ amount: order.amount_paise, currency: 'INR', receipt: order.id, notes: { atkind_v1_order_id: order.id } }) });
    if (!provider.id || provider.amount !== order.amount_paise || provider.currency !== 'INR') throw new Error('Provider order mismatch');
    const { error: readyError } = await admin.rpc('v1_pass_provider_ready', { p_order: order.id, p_provider: provider.id });
    if (readyError) throw readyError;
    return NextResponse.json({ orderId: order.id, providerOrderId: provider.id, keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, amountPaise: order.amount_paise, state: 'ready' }, { status: 201, headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ orderId: order.id, state: 'preparing', message: 'Order setup needs reconciliation. Do not create another order.' }, { status: 202, headers: { 'cache-control': 'no-store' } });
  }
}
