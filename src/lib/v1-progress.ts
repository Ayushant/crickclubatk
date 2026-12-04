import 'server-only';
import { adminDb } from '@/lib/supabase/admin';

export async function v1Progress(userId: string) {
  const admin=adminDb();
  const [focus,lessons,matches]=await Promise.all([
    admin.from('v1_focus_completion_events').select('source_type,source_id,actual_seconds,completed_at').eq('user_id',userId).order('completed_at',{ascending:false}).limit(30),
    admin.from('v1_iq_attempts').select('lesson_version,correct_count,question_count,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(30),
    admin.from('v1_match_attempts').select('kind,score,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(30),
  ]);
  if(focus.error||lessons.error||matches.error)throw new Error('Progress unavailable');
  return {focus:focus.data??[],lessons:lessons.data??[],matches:matches.data??[]};
}
