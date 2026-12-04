import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { adultContext, isFailure, privateHeaders } from '../../_guidance';
import { jsonError } from '@/lib/http';

const query = z.object({ minutes: z.coerce.number().int().refine(n => [10,15,20].includes(n)).optional(), experience: z.enum(['beginner','regular']).optional(), goal:z.enum(['beginner','general','cricket']).optional(), equipment:z.enum(['none','basic']).optional() });
export async function GET(request: NextRequest) {
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return jsonError('Choose valid routine filters.', 400);
  const context = await adultContext(); if (isFailure(context)) return context;
  let lookup = context.admin.from('v1_fit_routines').select('id,slug,version,title,summary,duration_minutes,goal,experience,equipment,contraindications,exercises,reviewer,reviewed_at').eq('status','published').order('duration_minutes');
  if (parsed.data.minutes) lookup = lookup.eq('duration_minutes', parsed.data.minutes);
  if (parsed.data.experience) lookup = lookup.eq('experience', parsed.data.experience);
  if (parsed.data.goal) lookup = lookup.eq('goal', parsed.data.goal);
  const { data, error } = await lookup;
  if (error) return jsonError('Could not load reviewed routines.', 503);
  const routines=parsed.data.equipment==='none'?data.filter(row=>row.equipment.length===0):parsed.data.equipment==='basic'?data.filter(row=>row.equipment.every((item:string)=>item==='basic')):data;
  return NextResponse.json({ routines, note: 'Only reviewed routines are shown. Tell a qualified professional about injuries or medical limitations before exercise.' }, { headers: privateHeaders });
}
