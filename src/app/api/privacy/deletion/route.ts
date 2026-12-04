import { NextRequest,NextResponse } from 'next/server';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { sameOrigin,jsonError } from '@/lib/http';
export async function POST(request:NextRequest){if(!sameOrigin(request))return jsonError('Invalid origin.',403);const {user}=await verifiedUser();if(!user)return jsonError('Sign in again.',401);const admin=adminDb();const {data:existing}=await admin.from('privacy_requests').select('id').eq('user_id',user.id).eq('kind','deletion').in('status',['requested','in_review','processing']).limit(1).maybeSingle();if(existing)return NextResponse.json({status:'requested'});const {error}=await admin.from('privacy_requests').insert({user_id:user.id,kind:'deletion',status:'requested'});if(error)return jsonError('Could not record your request.',503);return NextResponse.json({status:'requested'},{status:201})}
