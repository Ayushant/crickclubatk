import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { reconcileOrder } from '@/lib/payments';
import { jsonError } from '@/lib/http';
export async function GET(request:NextRequest){const id=z.uuid().safeParse(request.nextUrl.searchParams.get('order'));if(!id.success)return jsonError('Invalid order.',400);const {user}=await verifiedUser();if(!user)return jsonError('Sign in to check your order.',401);const admin=adminDb();const {data:order}=await admin.from('orders').select('user_id,state').eq('id',id.data).maybeSingle();if(!order||order.user_id!==user.id)return jsonError('Order unavailable.',404);try{const state=await reconcileOrder(id.data);return NextResponse.json({state},{headers:{'cache-control':'no-store'}})}catch{return NextResponse.json({state:order.state==='fulfilled'?'fulfilled':'pending'},{headers:{'cache-control':'no-store'}})}}
