import { verifiedUser } from '@/lib/supabase/server';
import { v1Progress } from '@/lib/v1-progress';
import { jsonError } from '@/lib/http';

export async function GET(){
  const {user}=await verifiedUser();
  if(!user)return jsonError('Sign in again.',401);
  try{
    const record=await v1Progress(user.id);
    const body=JSON.stringify({version:1,generatedAt:new Date().toISOString(),focus:record.focus.map(item=>({type:item.source_type,minutes:item.source_type==='session'?Math.round(item.actual_seconds/60):undefined,completedAt:item.completed_at})),cricketIq:record.lessons.map(item=>({lessonVersion:item.lesson_version,correct:item.correct_count,total:item.question_count,attemptedAt:item.created_at})),matchroom:record.matches.map(item=>({kind:item.kind,score:item.score,attemptedAt:item.created_at}))},null,2);
    return new Response(body,{headers:{'content-type':'application/json; charset=utf-8','content-disposition':'attachment; filename="atkind-play-activity.json"','cache-control':'private, no-store'}});
  }catch{return jsonError('Could not export your activity summary. Try again.',503);}
}
