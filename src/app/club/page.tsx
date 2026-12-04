import Link from 'next/link';
import { memberContext } from '@/lib/membership';
import { indiaDate } from '@/lib/cohorts';
import { serverNow } from '@/lib/time';

export default async function Today(){
  const {membership,profile,db,user}=await memberContext();
  if(!membership){
    const {data:upcoming}=db&&user?await db.from('memberships').select('starts_at,fulfilled_order_id').eq('user_id',user.id).eq('status','active').gt('starts_at',new Date(serverNow()).toISOString()).order('starts_at').limit(1).maybeSingle():{data:null};
    if(upcoming){const {data:order}=await db!.from('orders').select('state').eq('id',upcoming.fulfilled_order_id).eq('state','fulfilled').maybeSingle();if(order)return <><span className="eyebrow">Getting ready</span><h1>Your cohort begins soon.</h1><div className="empty"><h3>Starts {indiaDate(upcoming.starts_at)}</h3><p>Your paid place is confirmed. Activities and paid AI open when the cohort starts.</p><Link className="button secondary" href="/account/membership">View membership</Link></div></>}
    return <><span className="eyebrow">Today</span><h1>Your club starts here.</h1><div className="empty"><h3>No active membership</h3><p>Explore a published cohort or try the sample. An unpaid account is never treated as a paid member.</p><Link className="button" href="/membership">View membership</Link></div></>;
  }
  if(!profile?.route)return <><span className="eyebrow">Welcome</span><h1>Set your route.</h1><div className="empty"><h3>One quick step before your plan</h3><p>Tell us what you want from your cricket weeks. Then your first published activity will open.</p><Link className="button" href="/club/onboarding">Choose your route</Link></div></>;
  const {data:activity}=await db!.from('activities').select('id,title,purpose,minutes').eq('route',profile.route).eq('status','published').order('week').order('position').limit(1).maybeSingle();
  return <><span className="eyebrow">Today · {membership.tier}</span><h1>One good next step.</h1><p className="muted">Your cohort runs until {indiaDate(membership.ends_at)}.</p>{activity?<div className="panel"><span className="pill">Next activity · {activity.minutes} min</span><h2 style={{fontSize:36,marginTop:18}}>{activity.title}</h2><p>{activity.purpose}</p><Link className="button" href={`/club/plan/${activity.id}`}>Open activity</Link></div>:<div className="empty"><h3>Activities are being reviewed</h3><p>Published activities will appear here. Your membership and billing records remain available.</p><Link className="button secondary" href="/account/membership">View membership</Link></div>}</>;
}
