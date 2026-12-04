import { NextResponse } from 'next/server';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
export async function GET(){
  const {user}=await verifiedUser();if(!user)return new NextResponse('Sign in again.',{status:401});
  const admin=adminDb();const result:Record<string,unknown>={exported_at:new Date().toISOString(),account_id:user.id,email:user.email};
  for(const table of ['profiles','memberships','orders','refunds','credit_grants','credit_ledger','activity_records','ai_requests','posts','notifications','privacy_requests'] as const){const {data}=await admin.from(table).select('*').eq('user_id',user.id);result[table]=data||[]}
  const orderIds=(result.orders as {id:string}[]).map(o=>o.id);if(orderIds.length){const {data}=await admin.from('payments').select('*').in('order_id',orderIds);result.payments=data||[]}
  const memberIds=(result.memberships as {id:string}[]).map(m=>m.id);if(memberIds.length){const {data}=await admin.from('reviews').select('*').in('membership_id',memberIds);result.reviews=data||[]}
  const {data:bookings}=await admin.from('bookings').select('*').eq('user_id',user.id);result.bookings=bookings||[];
  const {data:reports}=await admin.from('reports').select('*').eq('reporter_id',user.id);result.reports=reports||[];
  return new NextResponse(JSON.stringify(result,null,2),{headers:{'content-type':'application/json; charset=utf-8','content-disposition':'attachment; filename="atkind-play-data.json"','cache-control':'private, no-store'}});
}
