import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
const schema=z.object({activityId:z.uuid(),reflection:z.string().max(3000),complete:z.boolean()});
export async function POST(request:NextRequest){const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:'Check your reflection and try again.'},{status:400});const {user}=await verifiedUser();if(!user)return NextResponse.json({error:'Sign in again.'},{status:401});const admin=adminDb();const {data,error}=await admin.rpc('save_activity_record',{p_user:user.id,p_activity:parsed.data.activityId,p_reflection:parsed.data.reflection,p_complete:parsed.data.complete});if(error)return NextResponse.json({error:'Could not save your work. Try again.'},{status:409});return NextResponse.json(data,{headers:{'cache-control':'no-store'}})}
