'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Activity, ArrowRight, Brain, Check, ChevronRight, Clock3, Droplets, Dumbbell, Users, WandSparkles } from 'lucide-react';
import type { HomeTask } from './page';

const tools = [
  { label: 'CricBuddy', href: '/tools/cricbuddy', detail: 'Net logs & drills', icon: Activity },
  { label: 'FitCoach', href: '/tools/fitcoach', detail: 'Mobility blocks', icon: Dumbbell },
  { label: 'Fuel', href: '/tools/fuel', detail: 'Meals & hydration', icon: Droplets },
  { label: 'Focus', href: '/tools/focus', detail: 'Deep work blocks', icon: Clock3 },
  { label: 'Cricket IQ', href: '/tools/cricket-iq', detail: 'Learn the game', icon: Brain },
  { label: 'Matchroom', href: '/tools/matchroom', detail: 'Daily decisions', icon: Users },
];
const formatTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
type Props = { day: string; name: string; tasks: HomeTask[]; skipped: string[]; tier: 'free' | 'plus' | 'pro'; credits: number; completions: number; unavailable: boolean };
export default function HomeToday({ day, name, tasks: initialTasks, skipped: initialSkipped, tier, credits, completions, unavailable }: Props) {
  const [tasks, setTasks] = useState(initialTasks);
  const [skipped, setSkipped] = useState(initialSkipped);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const next = tasks.find(task => task.status === 'open' && !skipped.includes(task.id));
  const completed = tasks.filter(task => task.status === 'completed').length;
  async function change(task: HomeTask, action: 'complete' | 'reopen' | 'skip' | 'undo') {
    setBusy(task.id); setError('');
    const skipAction = action === 'skip' || action === 'undo';
    const response = await fetch(skipAction ? '/api/v1/home/tasks/' + task.id + '/skip' : '/api/v1/focus/tasks/' + task.id, {
      method: action === 'skip' ? 'POST' : action === 'undo' ? 'DELETE' : 'PATCH',
      headers: skipAction ? undefined : { 'content-type': 'application/json' },
      body: skipAction ? undefined : JSON.stringify({ action }), cache: 'no-store',
    }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    if (!response?.ok) setError(result?.error || 'Today could not be updated. Try again.');
    else if (skipAction) setSkipped(current => action === 'skip' ? [...new Set([...current, task.id])] : current.filter(id => id !== task.id));
    else { setTasks(current => current.map(item => item.id === task.id ? { ...item, status: action === 'complete' ? 'completed' : 'open' } : item)); setSkipped(current => current.filter(id => id !== task.id)); }
    setBusy(null);
  }
  return <main className="home-page">
    <header className="home-welcome"><div><p className="home-date">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(day + 'T12:00:00+05:30'))}</p><h1>Good morning{name ? ', ' + name : ''}</h1><p>One useful action is a good start.</p></div><Link className="home-pass" href="/passes">{tier === 'free' ? 'Free' : tier === 'plus' ? 'Plus' : 'Pro'} Pass <ChevronRight size={16}/></Link></header>
    <section className="home-next" aria-labelledby="next-title"><div><span className="home-next-label">Next up <span>· {next ? 'Focus' : 'Cricket practice'}</span></span><h2 id="next-title">{next ? next.title : 'Log your next net session'}</h2><p>{next ? 'Set aside ' + next.duration_minutes + ' minutes for this task.' : 'Capture what you practised and what to work on next in CricBuddy.'}</p><Link className="home-primary" href={next ? '/tools/focus' : '/tools/cricbuddy'}>{next ? 'Open Focus' : 'Open CricBuddy'} <ArrowRight size={17}/></Link></div><aside className="home-pitch-art" aria-hidden="true"><i/><b/></aside></section>
    {error && <p className="home-alert" role="alert">{error}</p>}
    <div className="home-columns"><section className="home-card" aria-labelledby="today-title"><div className="home-section-head"><div><span className="home-label">Your plan</span><h2 id="today-title">Today</h2></div><Link href="/tools/focus">Edit plan</Link></div>{unavailable ? <p role="alert">Today is temporarily unavailable. Try again shortly.</p> : tasks.length ? <><p className="home-count">{completed} of {tasks.length} tasks complete</p><ul className="home-task-list">{tasks.map(task => { const isSkipped = task.status === 'open' && skipped.includes(task.id); return <li key={task.id} className={isSkipped || task.status === 'completed' ? 'home-task-muted' : ''}><button type="button" className={'home-check ' + (task.status === 'completed' ? 'checked' : '')} disabled={busy === task.id || isSkipped} aria-label={(task.status === 'completed' ? 'Reopen ' : 'Complete ') + task.title} onClick={() => void change(task, task.status === 'completed' ? 'reopen' : 'complete')}>{task.status === 'completed' && <Check size={15}/>}</button><div className="home-task-copy"><strong>{task.title}</strong><small>{isSkipped ? 'Skipped for today' : task.planned_start_at ? 'Focus · ' + formatTime.format(new Date(task.planned_start_at)) : 'Focus · ' + task.duration_minutes + ' min'}</small></div>{task.status === 'open' && <button className="home-skip" type="button" disabled={busy === task.id} onClick={() => void change(task, isSkipped ? 'undo' : 'skip')}>{isSkipped ? 'Undo' : 'Skip'}</button>}</li>; })}</ul></> : <div className="home-empty"><p>No tasks planned yet. Choose up to three priorities on Free.</p><Link href="/tools/focus">Add a task <ArrowRight size={16}/></Link></div>}</section>
    <section className="home-card home-progress" aria-labelledby="progress-title"><span className="home-label">Your record</span><h2 id="progress-title">Quiet progress</h2><strong className="home-progress-number">{completions}</strong><p>{completions ? completions + ' Focus ' + (completions === 1 ? 'completion' : 'completions') + ' recorded today.' : 'No Focus completions logged yet today. Finish a task or timer to see progress here.'}</p><Link href="/progress">View your progress <ArrowRight size={16}/></Link><div className="home-credit"><WandSparkles size={18}/><span>{tier === 'free' ? 'Text AI comes with a paid pass when available.' : credits + ' text AI credits remaining.'}</span></div></section></div>
    <section className="home-tools" aria-labelledby="tools-title"><div className="home-section-head"><div><span className="home-label">Six ways to begin</span><h2 id="tools-title">Your tools</h2></div><Link href="/tools">See all 6</Link></div><div className="home-tools-grid">{tools.map(({ label, href, detail, icon: Icon }) => <Link href={href} key={label}><span className="home-tool-icon"><Icon size={23} strokeWidth={1.7}/></span><strong>{label}</strong><small>{detail}</small><ChevronRight className="home-tool-arrow" size={16}/></Link>)}</div></section>
    <footer className="home-footer"><p>You’re on {tier === 'free' ? 'the Free Pass' : 'a ' + (tier === 'plus' ? 'Plus' : 'Pro') + ' Pass'}. Plus (₹199) and Pro (₹399) run for 30 days with no automatic renewal.</p><Link href="/passes">View passes <ArrowRight size={16}/></Link></footer>
  </main>;
}
