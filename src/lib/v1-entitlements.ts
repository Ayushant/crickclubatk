import 'server-only';
import { adminDb } from '@/lib/supabase/admin';

export type V1Entitlement = {
  tier: 'free' | 'plus' | 'pro';
  periodId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  credits: number;
};

// Resolve at request time. Never treat old cohort memberships as V1 passes.
export async function getV1Entitlement(userId: string): Promise<V1Entitlement> {
  const admin = adminDb();
  const now = new Date().toISOString();
  const { data: period, error } = await admin.from('v1_pass_periods')
    .select('id,tier,starts_at,ends_at').eq('user_id', userId).neq('status', 'revoked')
    .lte('starts_at', now).gt('ends_at', now).order('starts_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  if (!period) return { tier: 'free', periodId: null, startsAt: null, endsAt: null, credits: 0 };
  const { data: entries, error: creditError } = await admin.from('v1_pass_credit_entries').select('delta')
    .eq('user_id', userId).eq('period_id', period.id);
  if (creditError) throw creditError;
  return { tier: period.tier as 'plus' | 'pro', periodId: period.id, startsAt: period.starts_at, endsAt: period.ends_at, credits: (entries ?? []).reduce((sum, entry) => sum + entry.delta, 0) };
}
