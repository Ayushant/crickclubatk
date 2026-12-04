import { NextResponse } from 'next/server';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { jsonError } from '@/lib/http';
import { v1CheckoutReady } from '@/lib/v1-passes';

export async function GET() {
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in to view your pass.', 401);
  let admin;
  try { admin = adminDb(); } catch { return jsonError('Pass information is temporarily unavailable.', 503); }
  const now = new Date().toISOString();
  const [{ data: periods, error: periodError }, { data: orders, error: orderError }] = await Promise.all([
    admin.from('v1_pass_periods').select('id,tier,starts_at,ends_at,status,version').eq('user_id', user.id).neq('status', 'revoked').gt('ends_at', now).order('starts_at'),
    admin.from('v1_pass_orders').select('id,purpose,target_tier,amount_paise,state,refund_state,created_at,captured_at,provider_order_id').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
  ]);
  if (periodError || orderError) return jsonError('Could not load your pass. Try again.', 503);
  const current = periods?.find(period => period.starts_at <= now && period.ends_at > now) ?? null;
  const upcoming = periods?.find(period => period.starts_at > now) ?? null;
  let credits = 0;
  if (current) {
    const { data: entries, error } = await admin.from('v1_pass_credit_entries').select('delta').eq('user_id', user.id).eq('period_id', current.id);
    if (error) return jsonError('Could not load your credits. Try again.', 503);
    credits = (entries ?? []).reduce((total, entry) => total + entry.delta, 0);
  }
  return NextResponse.json({ tier: current?.tier ?? 'free', current, upcoming, credits, orders, checkoutAvailable: v1CheckoutReady() }, { headers: { 'cache-control': 'private, no-store' } });
}
