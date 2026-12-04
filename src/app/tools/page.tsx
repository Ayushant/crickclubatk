import Link from 'next/link';
import { V1Shell } from '@/components/v1-shell';
import { verifiedUser } from '@/lib/supabase/server';
import './tools.css';

const tools = [
  { name: 'CricBuddy', path: '/tools/cricbuddy', purpose: 'Turn a practice goal into a saved drill session.', state: 'Draft catalogue' },
  { name: 'FitCoach', path: '/tools/fitcoach', purpose: 'Choose a short movement routine that fits your day.', state: 'In development' },
  { name: 'Fuel', path: '/tools/fuel', purpose: 'Plan practical meals and a shopping list.', state: 'In development' },
  { name: 'Focus', path: '/tools/focus', purpose: 'Plan three priorities and run a saved focus timer.', state: 'Functional preview' },
  { name: 'Cricket IQ', path: '/tools/cricket-iq', purpose: 'Learn a cricket idea and test what you remember.', state: 'Content review' },
  { name: 'Matchroom', path: '/tools/matchroom', purpose: 'Try a daily cricket decision and build a squad.', state: 'Content review' },
];

export default async function ToolsPage() {
  const {user}=await verifiedUser();
  return <V1Shell active="tools" publicPage={!user}><main><p className="v1-kicker">The practice ground</p><h1 className="v1-page-title">Six ways to<br/>keep playing.</h1><p className="v1-lede">Pick the thing that helps today. Your work is saved to your account.</p><hr className="v1-divider"/><div className="tools-grid">{tools.map(tool=><Link href={tool.path} key={tool.name} className="tools-card"><span>{tool.state}</span><h2>{tool.name}</h2><p>{tool.purpose}</p><strong>Open tool</strong></Link>)}</div><p className="v1-muted" style={{marginTop:22}}>Atkind Play V1 is in development. Draft content and paid features are not approved for launch.</p></main></V1Shell>;
}
