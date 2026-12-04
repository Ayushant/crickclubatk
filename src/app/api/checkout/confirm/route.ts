import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { sameOrigin,jsonError } from '@/lib/http';
import { verifyCheckout } from '@/lib/razorpay';
import { reconcileOrder } from '@/lib/payments';
const schema=z.object({orderId:z.uuid(),paymentId:z.string().startsWith('pay_').max(100),signature:z.string().regex(/^[a-f0-9]{64}$/)});
export async function POST(request:NextRequest){if(!sameOrigin(request))return jsonError('Invalid origin.',403);const body=schema.safeParse(await request.json().catch(()=>null));if(!body.success)return jsonError('Invalid payment response.',400);const {user}=await verifiedUser();if(!user)return jsonError('Sign in to check your payment.',401);const admin=adminDb();const {data:order}=await admin.from('orders').select('id,user_id,provider_order_id').eq('id',body.data.orderId).maybeSingle();if(!order||order.user_id!==user.id||!order.provider_order_id)return jsonError('Order unavailable.',404);if(!verifyCheckout(order.provider_order_id,body.data.paymentId,body.data.signature))return jsonError('Payment signature could not be verified.',403);try{const state=await reconcileOrder(order.id);return NextResponse.json({state},{headers:{'cache-control':'no-store'}})}catch{return jsonError('Payment confirmation is pending. We will check this original order again.',503)}}
