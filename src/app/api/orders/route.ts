import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { sameOrigin,jsonError } from '@/lib/http';
import { paymentReady,razorpayApi } from '@/lib/razorpay';
const schema=z.object({cohortId:z.uuid(),purpose:z.enum(['base','upgrade','topup']).default('base'),tier:z.enum(['club','player','circle']).optional(),adult:z.boolean().optional(),terms:z.boolean().optional(),refunds:z.boolean().optional()});
type PlanRow={tier:string;price_paise:number;programme_credits:number;flexible_credits:number};
export async function POST(request:NextRequest){
  if(!sameOrigin(request))return jsonError('Please start checkout from this site.',403);
  const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Check your purchase choices.',400);
  const {user}=await verifiedUser();if(!user)return jsonError('Sign in to continue.',401);
  if(!paymentReady())return jsonError('Checkout is temporarily unavailable.',503);
  const admin=adminDb();const {cohortId,purpose}=parsed.data;
  const [{data:cohort},{data:versions},{data:membership}]=await Promise.all([
    admin.from('cohorts').select('*').eq('id',cohortId).maybeSingle(),
    admin.from('plan_versions').select('tier,price_paise,programme_credits,flexible_credits,published_at').eq('cohort_id',cohortId).not('published_at','is',null),
    admin.from('memberships').select('id,tier,status,version,ends_at').eq('user_id',user.id).eq('cohort_id',cohortId).maybeSingle(),
  ]);
  if(!cohort||cohort.status!=='published'||!versions)return jsonError('This offer is not ready for checkout.',409);
  let tier=parsed.data.tier;let amount=0;let programme=0;let flexible=0;
  const get=(t:string)=>versions.find(p=>p.tier===t) as PlanRow|undefined;
  if(purpose==='base'){
    if(!tier||!parsed.data.adult||!parsed.data.terms||!parsed.data.refunds||membership)return jsonError('Check the adult declaration, policy acceptance and membership.',409);
    const plan=get(tier);if(!plan)return jsonError('Plan unavailable.',409);
    const {data:policies}=await admin.from('policy_versions').select('id,kind,version').not('approved_at','is',null).in('kind',['terms','privacy','refunds']);
    const accepted=['terms','privacy','refunds'].map(kind=>policies?.find(p=>p.kind===kind&&(kind!=='refunds'||p.version===cohort.refund_policy_version)));
    if(accepted.some(x=>!x))return jsonError('Current policies are unavailable.',409);
    const {error:profileError}=await admin.from('profiles').upsert({user_id:user.id,adult_declared_at:new Date().toISOString()},{onConflict:'user_id'});
    if(profileError)return jsonError('Could not save your declaration.',503);
    for(const p of accepted){const {error}=await admin.from('policy_acceptances').upsert({user_id:user.id,policy_id:p!.id},{onConflict:'user_id,policy_id'});if(error)return jsonError('Could not record policy acceptance.',503)}
    amount=plan.price_paise;programme=plan.programme_credits;flexible=plan.flexible_credits;
  } else {
    if(!membership||membership.status!=='active'||Date.parse(membership.ends_at)<=Date.now())return jsonError('An active membership is required.',409);
    if(purpose==='upgrade'){
      if(!tier||!((membership.tier==='club'&&['player','circle'].includes(tier))||(membership.tier==='player'&&tier==='circle')))return jsonError('This upgrade is not available.',409);
      const current=get(membership.tier),target=get(tier);if(!current||!target)return jsonError('Plan version unavailable.',409);
      amount=target.price_paise-current.price_paise;programme=target.programme_credits-current.programme_credits;flexible=target.flexible_credits-current.flexible_credits;
    }else{tier=membership.tier;amount=9900;programme=0;flexible=15}
  }
  if(amount<=0||programme<0||flexible<0)return jsonError('Purchase configuration is invalid.',409);
  const snapshot={purpose,tier,from_tier:membership?.tier||null,price_paise:amount,programme_delta:programme,flexible_delta:flexible,cohort_starts_at:cohort.starts_at,cohort_ends_at:cohort.ends_at,refund_policy_version:cohort.refund_policy_version};
  const {data:orderId,error}=await admin.rpc('reserve_purchase',{p_user:user.id,p_cohort:cohortId,p_purpose:purpose,p_tier:tier,p_amount:amount,p_programme:programme,p_flexible:flexible,p_snapshot:snapshot});
  if(error||!orderId)return jsonError('A place or credit purchase could not be reserved. Check availability and try again.',409);
  try{
    const provider=await razorpayApi('/orders',{method:'POST',body:JSON.stringify({amount,currency:'INR',receipt:orderId,notes:{internal_order_id:orderId}})});
    const {error:updateError}=await admin.from('orders').update({provider_order_id:provider.id}).eq('id',orderId).eq('state','pending');if(updateError)throw updateError;
    return NextResponse.json({orderId},{headers:{'cache-control':'no-store'}});
  }catch{return jsonError('Payment setup failed. No charge was made; try again shortly.',503)}
}
