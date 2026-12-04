'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import './focus.css';
import FocusHabits from './focus-habits';

type Task = { id: string; title: string; day: string; planned_start_at: string | null; duration_minutes: number; priority: number; status: 'open' | 'completed' };
type Session = { id: string; task_id: string | null; duration_seconds: number; accumulated_seconds: number; segment_started_at: string | null; status: 'running' | 'paused' };
type TaskDraft = { title: string; time: string; duration: number; priority: number; allowOverlap: boolean };
const blank: TaskDraft = { title: '', time: '', duration: 25, priority: 2, allowOverlap: false };
const tz = 'Asia/Kolkata';
const longFormatter = new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' });
const timeFormatter = new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
function indiaISO(day: string, time: string) { return new Date(`${day}T${time}:00+05:30`).toISOString(); }
function remaining(session: Session, now: number) {
  const live = session.status === 'running' && session.segment_started_at ? Math.max(0, Math.floor((now - Date.parse(session.segment_started_at)) / 1000)) : 0;
  return Math.max(0, session.duration_seconds - session.accumulated_seconds - live);
}
function clock(seconds: number) { return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`; }
async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(path, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Could not save your change. Try again.');
  return result as T;
}

export default function FocusClient({ initialDay }: { initialDay: string }) {
  const day = initialDay;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tier, setTier] = useState<'free' | 'plus' | 'pro'>('free');
  const [session, setSession] = useState<Session | null>(null);
  const [draft, setDraft] = useState<TaskDraft>(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [timerTask, setTimerTask] = useState('');
  const [timerDuration, setTimerDuration] = useState<15 | 25 | 50>(25);
  const [now, setNow] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async (selectedDay: string) => {
    try {
      const [taskResult, sessionResult] = await Promise.all([
        request<{ tasks: Task[]; tier: 'free' | 'plus' | 'pro' }>(`/api/v1/focus/tasks?day=${encodeURIComponent(selectedDay)}`),
        request<{ sessions: Session[] }>('/api/v1/focus/sessions'),
      ]);
      setTasks(taskResult.tasks);
      setTier(taskResult.tier);
      setSession(sessionResult.sessions[0] ?? null);
      setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load Focus.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { const id = window.setTimeout(() => { void load(day); }, 0); return () => window.clearTimeout(id); }, [day, load]);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);

  async function mutate(action: () => Promise<void>, success: string) {
    setBusy(true); setError(''); setMessage('');
    try { await action(); await load(day); setMessage(success); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save your change.'); }
    finally { setBusy(false); }
  }
  function edit(task: Task) {
    setEditing(task.id);
    setDraft({ title: task.title, time: task.planned_start_at ? new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(task.planned_start_at)) : '', duration: task.duration_minutes, priority: task.priority, allowOverlap: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function saveTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = { title: draft.title.trim(), day, plannedStart: draft.time ? indiaISO(day, draft.time) : null, durationMinutes: draft.duration, priority: draft.priority, allowOverlap: draft.allowOverlap };
    await mutate(async () => {
      await request(editing ? `/api/v1/focus/tasks/${editing}` : '/api/v1/focus/tasks', editing ? 'PATCH' : 'POST', body);
      setDraft(blank); setEditing(null);
    }, editing ? 'Task updated.' : 'Task added.');
  }
  const seconds = session ? remaining(session, now) : 0;
  const openTasks = tasks.filter(task => task.status === 'open');
  return <div className="focus-page">
    <header className="focus-header"><div className="focus-header-inner"><Link className="focus-brand" href="/">atkind <strong>play</strong></Link><nav aria-label="Focus navigation"><Link href="/">Home</Link><span aria-current="page">Focus</span><Link href="/account/membership">Account</Link></nav></div></header>
    <main className="focus-main">
      <div className="focus-intro"><div><Link className="focus-back" href="/tools">← All tools</Link><h1>Focus</h1><p>Give one thing your full attention. Your plan and timer stay saved to your account.</p></div><div className="focus-date"><span>{tier === 'free' ? 'Free' : tier === 'plus' ? 'Plus' : 'Pro'} Pass</span><strong>{longFormatter.format(new Date(`${day}T12:00:00+05:30`))}</strong><small>{tier === 'free' ? 'Up to 3 tasks today' : 'Full planner and daily habits'}</small></div></div>
      {loading && <p className="focus-note" role="status">Loading your plan…</p>}
      {error && <p className="focus-alert" role="alert">{error} <button type="button" onClick={() => void load(day)}>Retry</button></p>}
      {message && <p className="focus-note" role="status">{message}</p>}
      <div className="focus-grid">
        <section className="focus-panel" aria-labelledby="plan-title"><div className="focus-panel-head"><div><p className="focus-kicker">Daily plan</p><h2 id="plan-title">Today</h2></div><span className="focus-count">{tasks.filter(task => task.status === 'completed').length} of {tasks.length}{tier === 'free' ? ' · 3 max' : ''}</span></div>
          {tasks.length ? <ul className="focus-tasks">{tasks.map(task => <li key={task.id} className={task.status === 'completed' ? 'is-done' : ''}><button className="focus-check" type="button" disabled={busy} aria-label={`${task.status === 'completed' ? 'Reopen' : 'Complete'} ${task.title}`} onClick={() => void mutate(async () => { await request(`/api/v1/focus/tasks/${task.id}`, 'PATCH', { action: task.status === 'completed' ? 'reopen' : 'complete' }); }, task.status === 'completed' ? 'Task reopened.' : 'Task completed.')}>{task.status === 'completed' ? '✓' : ''}</button><div className="focus-task-copy"><strong>{task.title}</strong><small>{task.planned_start_at ? `${timeFormatter.format(new Date(task.planned_start_at))} · ` : ''}{task.duration_minutes} min · Priority {task.priority}</small></div><div className="focus-task-actions"><button type="button" disabled={busy} onClick={() => edit(task)}>Edit</button><button type="button" disabled={busy} onClick={() => { if (window.confirm(`Remove “${task.title}”?`)) void mutate(async () => { await request(`/api/v1/focus/tasks/${task.id}`, 'DELETE'); }, 'Task removed.'); }}>Remove</button></div></li>)}</ul> : !loading && !error ? <p className="focus-empty">A short plan is easier to start. Add your first task below.</p> : null}
          <form className="focus-form" onSubmit={saveTask}><h3>{editing ? 'Edit task' : 'Add a task'}</h3><label>What will you do?<input value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} maxLength={160} required placeholder="For example, practise front foot drives" /></label><div className="focus-form-row"><label>Start time <span>(optional)</span><input type="time" value={draft.time} onChange={event => setDraft({ ...draft, time: event.target.value })} /></label><label>Minutes<input type="number" min={15} max={180} value={draft.duration} onChange={event => setDraft({ ...draft, duration: Number(event.target.value) })} required /></label><label>Priority<select value={draft.priority} onChange={event => setDraft({ ...draft, priority: Number(event.target.value) })}><option value={1}>1 · Highest</option><option value={2}>2 · Medium</option><option value={3}>3 · Lower</option></select></label></div><label className="focus-overlap"><input type="checkbox" checked={draft.allowOverlap} onChange={event => setDraft({ ...draft, allowOverlap: event.target.checked })} />Allow overlap with another scheduled task</label><div className="focus-form-actions"><button className="focus-primary" disabled={busy || !day || (!editing && tier === 'free' && tasks.length >= 3)}>{editing ? 'Save changes' : 'Add task'}</button>{editing && <button className="focus-quiet" type="button" onClick={() => { setEditing(null); setDraft(blank); }}>Cancel</button>}</div></form>
        </section>
        <section className="focus-timer-panel" aria-labelledby="timer-title"><p className="focus-kicker">One thing at a time</p><h2 id="timer-title">Focus timer</h2>{session ? <><div className="focus-clock" aria-label={`${clock(seconds)} remaining`}>{clock(seconds)}</div><p className="focus-timer-status">{session.status === 'paused' ? 'Paused' : seconds === 0 ? 'Time is up. Finish your session.' : 'Focus in progress'}</p><div className="focus-timer-actions"><button className="focus-primary" disabled={busy} onClick={() => void mutate(async () => { await request(`/api/v1/focus/sessions/${session.id}`, 'PATCH', { action: seconds === 0 ? 'complete' : session.status === 'paused' ? 'resume' : 'pause' }); }, seconds === 0 ? 'Session completed.' : session.status === 'paused' ? 'Timer resumed.' : 'Timer paused.')}>{seconds === 0 ? 'Finish session' : session.status === 'paused' ? 'Resume' : 'Pause'}</button><button className="focus-quiet" disabled={busy} onClick={() => { if (window.confirm('Stop this session without marking it complete?')) void mutate(async () => { await request(`/api/v1/focus/sessions/${session.id}`, 'PATCH', { action: 'stop' }); }, 'Session stopped.'); }}>Stop</button></div><p className="focus-timer-hint">Your timer is saved. You can leave and return.</p></> : <><div className="focus-clock focus-clock-ready" aria-label={clock(timerDuration * 60) + " ready"}>{clock(timerDuration * 60)}</div><p className="focus-timer-copy">Choose a length, then start. The timer stays saved if you refresh.</p><div className="focus-duration" role="group" aria-label="Timer length">{([15, 25, 50] as const).map(minutes => <button type="button" className={timerDuration === minutes ? 'active' : ''} aria-pressed={timerDuration === minutes} key={minutes} onClick={() => setTimerDuration(minutes)}>{minutes} min</button>)}</div><label className="focus-task-choice">Work on<select value={timerTask} onChange={event => setTimerTask(event.target.value)}><option value="">Focus without a task</option>{openTasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label><button className="focus-primary" disabled={busy} onClick={() => void mutate(async () => { await request('/api/v1/focus/sessions', 'POST', { durationMinutes: timerDuration, taskId: timerTask || null }); }, 'Focus timer started.')}>Start focus</button></>}</section>
      </div><FocusHabits day={day} tier={tier}/><p className="focus-footnote">{tier === 'free' ? 'Free includes the full timer and up to 3 Today tasks.' : 'Your active pass unlocks extended planning.'}</p>
    </main>
  </div>;
}
