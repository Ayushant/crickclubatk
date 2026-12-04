import Link from 'next/link';
import { redirect } from 'next/navigation';
import { V1Shell } from '@/components/v1-shell';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { getV1Entitlement } from '@/lib/v1-entitlements';
import { signOut } from '@/app/login/actions';

export default async function ProfilePage(){
  const {user}=await verifiedUser();
  if(!user)redirect('/login?next=/profile');
  let displayName='';let adult=false;let tier='Free';let expiry='';let credits=0;let unavailable=false;
  try{
    const [profile,entitlement]=await Promise.all([adminDb().from('profiles').select('display_name,adult_declared_at').eq('user_id',user.id).maybeSingle(),getV1Entitlement(user.id)]);
    if(profile.error)throw profile.error;
    displayName=profile.data?.display_name?.trim()||'';
    adult=Boolean(profile.data?.adult_declared_at);
    tier=entitlement.tier==='free'?'Free':entitlement.tier==='plus'?'Plus':'Pro';
    credits=entitlement.credits;
    expiry=entitlement.endsAt?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(entitlement.endsAt)):'';
  }catch{unavailable=true;}
  return <V1Shell active="profile"><main><p className="v1-kicker">Your account</p><h1 className="v1-page-title">Profile</h1><p className="v1-lede">Your details, pass and saved activity belong to this account.</p><hr className="v1-divider"/>{unavailable?<p role="alert" className="v1-panel">Account details are temporarily unavailable. Try again shortly.</p>:<div className="v1-grid"><section className="v1-panel"><h2>Account</h2><div className="v1-row"><span>Name</span><strong>{displayName||'Not added'}</strong></div><div className="v1-row"><span>Email</span><strong>{user.email||'Unavailable'}</strong></div><div className="v1-row"><span>Adult declaration</span><strong>{adult?'Recorded':'Needed before using tools'}</strong></div></section><section className="v1-panel"><h2>Atkind Play pass</h2><div className="v1-row"><span>Current level</span><strong>{tier}</strong></div><div className="v1-row"><span>Text AI credits</span><strong>{credits}</strong></div>{expiry&&<div className="v1-row"><span>Valid until</span><strong>{expiry} IST</strong></div>}<p className="v1-muted">Paid passes run for 30 days from verified payment capture. There is no automatic renewal.</p><Link className="v1-link" href="/passes">Compare passes</Link></section></div>}<div className="v1-grid" style={{marginTop:20}}><section className="v1-panel"><h2>Your record</h2><p>Progress shows saved activity from the V1 tools.</p><Link className="v1-link" href="/progress">View progress</Link></section><section className="v1-panel"><h2>Help and privacy</h2><p>Contact support if you need help with your account or data.</p><Link className="v1-link" href="/support">Contact support</Link></section></div><form action={signOut} style={{marginTop:26}}><button className="v1-action">Sign out</button></form></main></V1Shell>;
}
