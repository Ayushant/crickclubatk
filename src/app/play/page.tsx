import Link from 'next/link';
import { redirect } from 'next/navigation';
import { V1Shell } from '@/components/v1-shell';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import './play.css';

const toolLinks = [
  ['CricBuddy', '/tools/cricbuddy', 'Plan cricket practice'],
  ['FitCoach', '/tools/fitcoach', 'Move with a short routine'],
  ['Fuel', '/tools/fuel', 'Plan a useful meal'],
  ['Focus', '/tools/focus', 'Make time for one task'],
  ['Cricket IQ', '/tools/cricket-iq', 'Learn and test a cricket idea'],
  ['Matchroom', '/tools/matchroom', 'Try today’s match decision'],
];

export default async function PlayHome() {
  const { user } = await verifiedUser();
  if (!user) redirect('/login?next=/play');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  let tasks: { id: string; title: string; status: string; planned_start_at: string | null }[] = [];
  let name = '';
  let unavailable = false;
  try {
    const admin = adminDb();
    const [profile, plan] = await Promise.all([
      admin.from('profiles').select('display_name').eq('user_id', user.id).maybeSingle(),
      admin.from('v1_focus_tasks').select('id,title,status,planned_start_at').eq('user_id', user.id).eq('day', today).is('deleted_at', null).order('priority').order('created_at').limit(3),
    ]);
    if (profile.error || plan.error) unavailable = true;
    else { name = profile.data?.display_name?.trim() || ''; tasks = plan.data ?? []; }
  } catch { unavailable = true; }
  return <V1Shell active="home"><main><p className="v1-kicker">Today in India</p><h1 className="v1-page-title">{name ? `Good to see you, ${name}.` : 'Make time to play.'}</h1><p className="v1-lede">A few useful actions are enough. Choose one and start.</p><hr className="v1-divider"/><div className="v1-grid"><section className="v1-panel"><h2>Your plan today</h2>{unavailable ? <p role="alert">Your plan is temporarily unavailable. Try again shortly.</p> : tasks.length ? <ul className="v1-home-tasks">{tasks.map(task => <li key={task.id}><span aria-label={task.status === 'completed' ? 'Completed' : 'Open'}>{task.status === 'completed' ? '✓' : '○'}</span><div><strong>{task.title}</strong><small>{task.status === 'completed' ? 'Completed' : task.planned_start_at ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(task.planned_start_at)) : 'Any time today'}</small></div></li>)}</ul> : <p className="v1-muted">No tasks yet. Add up to three priorities on the Free plan.</p>}<Link className="v1-action" href="/tools/focus">{tasks.length ? 'Open your plan' : 'Plan your day'}</Link></section><section className="v1-panel"><h2>Pick a tool</h2><p>Each tool starts with a concrete action. Your saved work stays with your account.</p><div className="v1-home-tool-list">{toolLinks.map(([label, href, description]) => <Link key={href} href={href}><strong>{label}</strong><span>{description}</span></Link>)}</div></section></div></main></V1Shell>;
}
