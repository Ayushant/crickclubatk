'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MilestoneKey } from '@/lib/milestones';
export function MilestoneAction({cohortId,milestoneKey}:{cohortId:string;milestoneKey:MilestoneKey}){const [busy,setBusy]=useState(false),[message,setMessage]=useState('');const router=useRouter();async function generate(){setBusy(true);try{const res=await fetch('/api/ai/milestones',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({cohortId,milestoneKey})});const data=await res.json();if(!res.ok)throw new Error(data.error);setMessage('Queued. Reopen this page for the result.');router.refresh()}catch(e){setMessage(e instanceof Error?e.message:'Could not queue.')}finally{setBusy(false)}}return <div><button className="button secondary small" disabled={busy} onClick={generate}>{busy?'Queuing…':'Generate for 1 reserved credit'}</button><span role="status">{message}</span></div>}
