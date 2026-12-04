'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
type Habit = { id: string; title: string };
type Tier = 'free' | 'plus' | 'pro';
export default function FocusHabits({ day, tier }: { day: string; tier: Tier }) {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [marked, setMarked] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch('/api/v1/focus/habits?day=' + encodeURIComponent(day), { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load habits.');
    setHabits(result.habits ?? []); setMarked(result.markedIds ?? []);
  }, [day]);
  useEffect(() => {
    if (tier === 'free') return;
    const id = window.setTimeout(() => { void load().catch(cause => setError(cause instanceof Error ? cause.message : 'Could not load habits.')); }, 0);
    return () => window.clearTimeout(id);
  }, [load, tier]);
  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch('/api/v1/focus/habits', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: title.trim(), restDays: [] }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not add habit.');
      setTitle(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not add habit.'); }
    finally { setBusy(false); }
  }
  async function toggle(habit: Habit) {
    setBusy(true); setError('');
    const next = !marked.includes(habit.id);
    try {
      const response = await fetch('/api/v1/focus/habits/' + habit.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'mark', day, marked: next }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save habit.');
      setMarked(current => next ? [...current, habit.id] : current.filter(id => id !== habit.id));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save habit.'); }
    finally { setBusy(false); }
  }
  return <section className="focus-habits" aria-labelledby="habits-title"><div><p className="focus-kicker">Daily practice</p><h2 id="habits-title">Daily habits</h2>{tier === 'free' ? <p>Build recurring focus habits alongside your training. Available with Plus and Pro 30-day passes.</p> : <p>Mark the small actions you want to repeat.</p>}</div>{tier === 'free' ? <Link className="focus-primary" href="/passes">View passes</Link> : <div className="focus-habit-work">{error && <p className="focus-alert" role="alert">{error}</p>}{habits.length ? <ul>{habits.map(habit => <li key={habit.id}><label><input type="checkbox" checked={marked.includes(habit.id)} disabled={busy} onChange={() => void toggle(habit)}/>{habit.title}</label></li>)}</ul> : <p className="focus-empty">No habits yet. Add one you can repeat.</p>}<form onSubmit={add}><label htmlFor="habit-title">New habit</label><input id="habit-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={120} required placeholder="For example, review tomorrow’s plan"/><button className="focus-primary" disabled={busy || !title.trim()}>Add habit</button></form></div>}</section>;
}
