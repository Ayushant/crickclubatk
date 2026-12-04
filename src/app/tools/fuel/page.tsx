import { redirect } from 'next/navigation';
import { verifiedUser } from '@/lib/supabase/server';
import { V1Shell } from '@/components/v1-shell';
import FuelClient from './fuel-client';
export default async function FuelPage(){const {user}=await verifiedUser();if(!user)redirect('/login?next=/tools/fuel');const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return <V1Shell active="tools"><FuelClient initialDay={day}/></V1Shell>}
