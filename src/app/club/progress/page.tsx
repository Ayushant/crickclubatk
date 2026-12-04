import Link from 'next/link';
import { memberContext } from '@/lib/membership';
export default async function Progress(){
  const {db,user,membership}=await memberContext();
  const {data:latest}=membership?{data:null}:await db!.from('memberships').select('id,cohort_id,ends_at').eq('user_id',user!.id).order('ends_at',{ascending:false}).limit(1).maybeSingle();
  const target=membership||latest;
  if(!target)return <div className="empty"><h1>Progress</h1><p>Your private adult activity record appears after you join a cohort.</p><Link className="button" href="/membership">View membership</Link></div>;
  const [{data:records},{data:answers},{data:reviews}]=await Promise.all([
    db!.from('activity_records').select('id,activity_id,status,reflection,completed_at').eq('user_id',user!.id).eq('cohort_id',target.cohort_id).order('updated_at',{ascending:false}),
    db!.from('ai_requests').select('id,question,answer,status,created_at').eq('user_id',user!.id).eq('cohort_id',target.cohort_id).eq('status','completed').order('created_at',{ascending:false}),
    db!.from('reviews').select('id,status,feedback,delivered_at').eq('membership_id',target.id).limit(10),
  ]);
  return <><span className="eyebrow">Private adult record</span><h1>Progress</h1><p>Your actual completed activities and saved answers. No fictional performance score is generated.</p>{!membership&&<p className="status">This cohort has ended. Your record is read-only.</p>}{!records?.length&&!answers?.length&&!reviews?.length?<div className="empty"><h3>No saved record yet</h3><p>{membership?'Open My Plan, try an activity and save a reflection.':'You can download your account data from Privacy.'}</p>{membership&&<Link className="button" href="/club/plan">Open My Plan</Link>}</div>:<><section className="panel" style={{marginBottom:20}}><h2 style={{fontSize:30}}>Activities</h2>{records?.map(r=><div className="row" key={r.id}><div><strong>{r.status==='completed'?'Completed':'Draft'}</strong><p style={{margin:0}}>{r.reflection||'No reflection yet.'}</p></div>{membership&&<Link className="button secondary small" href={`/club/plan/${r.activity_id}`}>Open</Link>}</div>)}</section><section className="panel" style={{marginBottom:20}}><h2 style={{fontSize:30}}>Saved CricBuddy answers</h2>{answers?.map(a=><div className="row" key={a.id}><div><strong>{a.question}</strong><p>{a.answer}</p></div></div>)}</section><section className="panel"><h2 style={{fontSize:30}}>Human reviews</h2>{reviews?.map(r=><div className="row" key={r.id}><span>{r.status}</span><p>{r.status==='delivered'?JSON.stringify(r.feedback):'Awaiting delivery'}</p></div>)}</section></>}</>;
}
