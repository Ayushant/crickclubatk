import Link from 'next/link';
import { V1Shell } from '@/components/v1-shell';
import { verifiedUser } from '@/lib/supabase/server';
import { v1CheckoutReady } from '@/lib/v1-passes';
import './passes.css';

const offers = [
  { name: 'Free', price: '₹0', credits: 0, details: ['CricBuddy practice plans', 'Focus timer and 3 daily tasks', 'Starter Cricket IQ when published'] },
  { name: 'Plus', price: '₹199', credits: 10, details: ['Everything in Free', 'Full Focus planner and habits', '10 text CricBuddy AI credits when available'] },
  { name: 'Pro', price: '₹399', credits: 30, details: ['Everything in Plus', '30 text CricBuddy AI credits when available', 'Weekly Focus review when released'] },
];

export default async function PassesPage() {
  const { user } = await verifiedUser();
  const checkoutReady = v1CheckoutReady();
  return <V1Shell active="profile" publicPage={!user}><main><p className="v1-kicker">Atkind Play passes</p><h1 className="v1-page-title">Time to play,<br/>on your terms.</h1><p className="v1-lede">Plus and Pro run for 30 days from verified payment capture. Nothing renews automatically.</p><hr className="v1-divider"/>{!checkoutReady && <p className="v1-panel" role="status">Checkout is closed while payment setup, reviewed content and launch checks are completed. No payment can be taken here.</p>}<div className="passes-grid">{offers.map(offer=><section className="v1-panel pass-card" key={offer.name}><h2>{offer.name}</h2><p className="pass-price">{offer.price}<span>{offer.name==='Free'?' ongoing':' / 30 days'}</span></p><p className="pass-credit">{offer.credits} text AI credits</p><ul>{offer.details.map(detail=><li key={detail}>{detail}</li>)}</ul><button className="v1-action" disabled title={checkoutReady?'Checkout interface is being completed':'Checkout is closed'}>{offer.name==='Free'?'Included':'Checkout unavailable'}</button></section>)}</div><section className="v1-panel pass-upgrade"><h2>Plus to Pro</h2><p>During an active Plus pass, pay ₹200 to add exactly 20 text AI credits. Your expiry stays the same.</p></section><p className="v1-muted passes-note">Displayed paid prices are the total shown at checkout; no tax is added above that total. No credit topups are offered. Refund terms and actual receipt handling must be approved before sales open. <Link className="v1-link" href="/support">Contact support</Link> for a question.</p><Link className="v1-link" href="/tools">Explore the six tools</Link></main></V1Shell>;
}
