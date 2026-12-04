import { redirect } from 'next/navigation';
import { verifiedUser } from '@/lib/supabase/server';
import FocusClient from './focus-client';
import { V1Shell } from '@/components/v1-shell';

export default async function FocusPage() {
  const { user } = await verifiedUser();
  if (!user) redirect('/login?next=/tools/focus');
  const initialDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return <V1Shell active="tools"><FocusClient initialDay={initialDay} /></V1Shell>;
}
