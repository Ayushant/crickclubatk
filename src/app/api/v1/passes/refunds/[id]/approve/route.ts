import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, jsonError } from '@/lib/http';
import { staffContext } from '@/lib/staff';
type Params = { params: Promise<{ id: string }> };
export async function POST(request: NextRequest, { params }: Params) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return jsonError('Invalid order.', 400);
  const context = await staffContext(['admin', 'finance']).catch(() => null);
  if (!context) return jsonError('Finance role required.', 403);
  const { data, error } = await context.admin.rpc('v1_pass_refund_approve', { p_actor: context.user.id, p_order: id });
  if (error) return jsonError(error.message.includes('Dependent') ? 'This refund has a dependent pass and needs manual review.' : 'Refund approval unavailable.', 409);
  return NextResponse.json({ orderId: id, refundState: data }, { headers: { 'cache-control': 'no-store' } });
}
