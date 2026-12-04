import Link from 'next/link';
import { redirect } from 'next/navigation';
import { V1Shell } from '@/components/v1-shell';
import { verifiedUser } from '@/lib/supabase/server';
import { v1Progress } from '@/lib/v1-progress';

const date=(value:string)=>new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
export default async function ProgressPage(){
  const {user}=await verifiedUser();if(!user)redirect('/login?next=/progress');
  let record:Awaited<ReturnType<typeof v1Progress>>|null=null;
  try{record=await v1Progress(user.id);}catch{}
  const empty=record&&!record.focus.length&&!record.lessons.length&&!record.matches.length;
  return <V1Shell active="progress"><main><p className="v1-kicker">Private record</p><h1 className="v1-page-title">Progress</h1><p className="v1-lede">Your saved completions and attempts. These are activity records, not a performance score.</p><hr className="v1-divider"/>{!record?<div className="v1-panel" role="alert">Progress is temporarily unavailable. Try again shortly.</div>:empty?<div className="v1-panel"><h2>Start with one action</h2><p>Nothing is recorded yet. A completed Focus task or a published lesson attempt will appear here.</p><Link className="v1-action" href="/tools">Explore tools</Link></div>:<div className="v1-grid"><section className="v1-panel"><h2>Focus</h2>{record.focus.length?record.focus.map(event=><div className="v1-row" key={`${event.source_type}:${event.source_id}`}><div><strong>{event.source_type==='task'?'Task completed':'Timer completed'}</strong><p>{date(event.completed_at)}</p></div>{event.source_type==='session'&&<span>{Math.round(event.actual_seconds/60)} min</span>}</div>):<p className="v1-muted">No completed Focus work yet.</p>}</section><section className="v1-panel"><h2>Learning and play</h2>{record.lessons.map((attempt,index)=><div className="v1-row" key={`iq:${index}:${attempt.created_at}`}><div><strong>Cricket IQ attempt</strong><p>{date(attempt.created_at)} · lesson version {attempt.lesson_version}</p></div><span>{attempt.correct_count}/{attempt.question_count}</span></div>)}{record.matches.map((attempt,index)=><div className="v1-row" key={`match:${index}:${attempt.created_at}`}><div><strong>Matchroom {attempt.kind}</strong><p>{date(attempt.created_at)}</p></div><span>{attempt.score} points</span></div>)}{!record.lessons.length&&!record.matches.length&&<p className="v1-muted">No lesson or Matchroom attempts yet.</p>}</section></div>}{record&&<p style={{marginTop:24}}><a className="v1-link" href="/api/v1/progress/export" download>Download this activity summary</a></p>}</main></V1Shell>;
}
