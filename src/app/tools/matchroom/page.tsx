import { redirect } from 'next/navigation';
import { verifiedUser } from '@/lib/supabase/server';
import Matchroom from './screen';
import { V1Shell } from '@/components/v1-shell';
export default async function Page(){const {user}=await verifiedUser();if(!user)redirect('/login?next=/tools/matchroom');return <V1Shell active="tools"><Matchroom/></V1Shell>}
