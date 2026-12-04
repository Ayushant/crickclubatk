import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { activeMember } from '@/lib/access';
import { sameOrigin,jsonError } from '@/lib/http';
const schema=z.object({cohortId:z.uuid(),parentId:z.uuid().optional(),body:z.string().trim().min(1).max(2000)});
export async function POST(request:NextRequest){if(!sameOrigin(request))return jsonError('Invalid origin.',403);const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Write a post under 2,000 characters.',400);const {user}=await verifiedUser();if(!user)return jsonError('Sign in again.',401);const member=await activeMember(user.id,parsed.data.cohortId);if(!member)return jsonError('An active membership is required.',403);const admin=adminDb();if(parsed.data.parentId){const {data:parent}=await admin.from('posts').select('id').eq('id',parsed.data.parentId).eq('cohort_id',parsed.data.cohortId).eq('status','visible').maybeSingle();if(!parent)return jsonError('The original post is unavailable.',404)}const {data,error}=await admin.from('posts').insert({cohort_id:parsed.data.cohortId,user_id:user.id,parent_id:parsed.data.parentId||null,body:parsed.data.body}).select('id').single();if(error)return jsonError('Could not save your post.',503);return NextResponse.json({id:data.id},{status:201})}
