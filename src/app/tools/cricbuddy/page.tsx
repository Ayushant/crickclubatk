import { redirect } from 'next/navigation';
import { verifiedUser } from '@/lib/supabase/server';
import CricBuddyClient from './cricbuddy-client';
import { V1Shell } from '@/components/v1-shell';
export default async function CricBuddyPage(){const {user}=await verifiedUser();if(!user)redirect('/login?next=/tools/cricbuddy');return <V1Shell active="tools"><CricBuddyClient/></V1Shell>;}
