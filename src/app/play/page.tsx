import { redirect } from 'next/navigation';
import { V1Shell } from '@/components/v1-shell';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { getV1Entitlement } from '@/lib/v1-entitlements';
import HomeToday from './home-today';
import './play.css';

export type HomeTask = { id: string; title: string; status: 'open' | 'completed'; planned_start_at: string | null; duration_minutes: number };
export default async function PlayHome() {
  const { user } = await verifiedUser();
  if (!user) redirect('/login?next=/play');
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const start = new Date(day + 'T00:00:00+05:30');
  let data: { name: string; tasks: HomeTask[]; skipped: string[]; tier: 'free' | 'plus' | 'pro'; credits: number; completions: number } =
    { name: '', tasks: [], skipped: [], tier: 'free', credits: 0, completions: 0 };
  let unavailable = false;
  try {
    const db = adminDb();
    const [profile, tasks, skipped, completions, pass] = await Promise.all([
      db.from('profiles').select('display_name').eq('user_id', user.id).maybeSingle(),
      db.from('v1_focus_tasks').select('id,title,status,planned_start_at,duration_minutes').eq('user_id', user.id).eq('day', day).is('deleted_at', null).order('priority').order('created_at').limit(30),
      db.from('v1_home_task_skips').select('task_id').eq('user_id', user.id),
      db.from('v1_focus_completion_events').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('completed_at', start.toISOString()).lt('completed_at', new Date(start.getTime() + 86_400_000).toISOString()),
      getV1Entitlement(user.id),
    ]);
    if (profile.error || tasks.error || skipped.error || completions.error) throw new Error('Home data unavailable');
    data = { name: profile.data?.display_name?.trim() || '', tasks: (tasks.data || []) as HomeTask[],
      skipped: (skipped.data || []).map(row => row.task_id), tier: pass.tier, credits: pass.credits, completions: completions.count || 0 };
  } catch { unavailable = true; }
  return <V1Shell active="home"><HomeToday day={day} {...data} unavailable={unavailable}/></V1Shell>;
}
