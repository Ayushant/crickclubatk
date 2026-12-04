import { serverDb } from '@/lib/supabase/server';
export type Cohort = { id:string; slug:string; name:string; starts_at:string; ends_at:string; sales_open_at:string; sales_close_at:string; status:string; capacity:number; circle_capacity:number; host_summary:string|null; refund_policy_version:string|null };
export async function publishedCohorts():Promise<Cohort[]> {
  const db=await serverDb(); if(!db)return [];
  const {data,error}=await db.from('cohorts').select('id,slug,name,starts_at,ends_at,sales_open_at,sales_close_at,status,capacity,circle_capacity,host_summary,refund_policy_version').eq('status','published').gt('ends_at',new Date().toISOString()).order('starts_at').limit(8);
  if(error)return []; return data as Cohort[];
}
export function indiaDate(value:string){return new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'long',year:'numeric'}).format(new Date(value));}
export function salesOpen(c:Cohort){const now=Date.now();return c.status==='published'&&now>=Date.parse(c.sales_open_at)&&now<Date.parse(c.sales_close_at)&&now<Date.parse(c.ends_at);}
