import Link from 'next/link';
import { Check, Info } from 'lucide-react';
import { V1Shell } from '@/components/v1-shell';
import { verifiedUser } from '@/lib/supabase/server';
import { getV1Entitlement } from '@/lib/v1-entitlements';
import './passes.css';

const offers = [
  { tier: 'free', name: 'Free', label: 'Active', price: '₹0', duration: 'Ongoing', credits: 0, details: ['CricBuddy net log and practice plans', 'Fuel hydration', 'Focus timer and up to 3 Today tasks'] },
  { tier: 'plus', name: 'Plus', label: '30-Day Pass', price: '₹199', duration: '30 days from verified payment capture', credits: 10, details: ['Everything in Free', 'Unlimited Focus tasks and daily habits', 'FitCoach mobility blocks', 'Cricket IQ field placements when published'] },
  { tier: 'pro', name: 'Pro', label: 'Full Access', price: '₹399', duration: '30 days from verified payment capture', credits: 30, details: ['Everything in Plus', 'Matchroom: fictional daily Captain’s Decision, squad builder, trivia and optional pseudonym leaderboard when published'] },
] as const;
export default async function PassesPage() {
  const { user } = await verifiedUser();
  let currentTier: 'free' | 'plus' | 'pro' = 'free';
  let credits = 0;
  let statusAvailable = Boolean(user);
  if (user) {
    try { const entitlement = await getV1Entitlement(user.id); currentTier = entitlement.tier; credits = entitlement.credits; }
    catch { statusAvailable = false; }
  }
  return <V1Shell active="profile" publicPage={!user}><main className="passes-page">
    <header className="passes-header"><div><p className="passes-kicker">Membership &amp; 30-day passes</p><h1>Simple 30-day passes, no automatic renewal.</h1><p>Free is ongoing. Plus and Pro run for 30 days from verified payment capture, with no auto-renewal or credit top-ups.</p></div><div className="passes-status"><span>Pass status</span><strong>{statusAvailable ? currentTier[0].toUpperCase() + currentTier.slice(1) + ' Pass' : user ? 'Temporarily unavailable' : 'Sign in to see your pass'}</strong>{statusAvailable && <small>{credits} text AI credits remaining</small>}</div></header>
    <div className="passes-notice" role="status"><Info size={20}/><p><strong>Checkout unavailable.</strong> Merchant setup, reviewed content and launch checks are incomplete. No live payment can be processed. You can review the pass terms below.</p></div>
    <div className="passes-grid">{offers.map(offer => <section className={'pass-card ' + (offer.tier === 'plus' ? 'pass-featured' : '')} key={offer.tier}><div className="pass-card-head"><div><h2>{offer.name}</h2><span>{offer.label}</span></div>{statusAvailable && currentTier === offer.tier && <b>Current pass</b>}</div><p className="pass-price">{offer.price}<small> · {offer.duration}</small></p><div className="pass-credit">{offer.credits} text AI credits{offer.credits > 0 && <span> when AI is available</span>}</div><ul>{offer.details.map(detail => <li key={detail}><Check size={16}/><span>{detail}</span></li>)}</ul><p className="pass-total">Total displayed: {offer.price}{offer.tier !== 'free' && ' (no hidden tax)'}</p><button type="button" disabled className="pass-button">{offer.tier === 'free' ? statusAvailable && currentTier === 'free' ? 'Current free access' : 'Free access' : 'Checkout unavailable'}</button></section>)}</div>
    <section className="pass-upgrade"><div><span>Mid-cycle upgrade rule</span><h2>Upgrading from Plus to Pro</h2><p>Upgrading costs ₹200 and adds exactly 20 text AI credits without changing the current 30-day expiry date.</p></div><strong>₹200 <small>· +20 credits</small></strong></section>
    <footer className="passes-footer"><p>No automatic renewal · No credit top-ups · No hidden tax above the displayed total</p><nav aria-label="Pass policies"><Link href="/policies/refunds">Draft refund policy</Link><Link href="/policies/terms">Draft terms</Link><Link href="/policies/privacy">Privacy</Link></nav></footer>
  </main></V1Shell>;
}
