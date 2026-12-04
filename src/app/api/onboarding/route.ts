import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { sameOrigin,jsonError } from '@/lib/http';
const schema=z.object({route:z.enum(['play_better','cricket_at_home','matchroom']),goal:z.string().trim().min(2).max(200),context:z.string().max(500)});
export async function POST(request:NextRequest){if(!sameOrigin(request))return jsonError('Invalid origin.',403);const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Check your goal and try again.',400);const {user}=await verifiedUser();if(!user)return jsonError('Sign in again.',401);const admin=adminDb();const {data:member}=await admin.from('memberships').select('id').eq('user_id',user.id).eq('status','active').gt('ends_at',new Date().toISOString()).limit(1).maybeSingle();if(!member)return jsonError('Join a cohort first.',403);const {error}=await admin.from('profiles').upsert({user_id:user.id,...parsed.data},{onConflict:'user_id'});if(error)return jsonError('Could not save. Try again.',503);const {data:activity}=await admin.from('activities').select('id').eq('route',parsed.data.route).eq('status','published').order('week').order('position').limit(1).maybeSingle();return NextResponse.json({next:activity?`/club/plan/${activity.id}`:'/club'})}
