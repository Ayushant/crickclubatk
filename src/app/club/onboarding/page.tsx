import Link from 'next/link';
import { memberContext } from '@/lib/membership';
import { routes } from '@/lib/config';
import { OnboardingForm } from '@/components/onboarding-form';
export default async function Onboarding(){const {membership,profile}=await memberContext();if(!membership)return <div className="empty"><h1>Join a cohort first.</h1><Link className="button" href="/membership">View membership</Link></div>;return <><span className="eyebrow">One quick step</span><h1>Make this your club.</h1><p>Choose a route and a goal. Cricket at Home records your learning as an adult; please do not enter a child&apos;s name or personal details.</p><OnboardingForm initialRoute={profile?.route||'play_better'} initialGoal={profile?.goal||''} routes={routes}/></>}
