import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import { verifiedUser } from '@/lib/supabase/server';
import { adminDb } from '@/lib/supabase/admin';
import { sameOrigin,jsonError } from '@/lib/http';
const schema=z.object({sessionId:z.uuid(),book:z.boolean()});
export async function POST(request:NextRequest){if(!sameOrigin(request))return jsonError('Invalid origin.',403);const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return jsonError('Invalid booking.',400);const {user}=await verifiedUser();if(!user)return jsonError('Sign in again.',401);const {data,error}=await adminDb().rpc('set_booking',{p_user:user.id,p_session:parsed.data.sessionId,p_book:parsed.data.book});if(error)return jsonError('This session is full, unavailable or not included in your membership.',409);return NextResponse.json({status:data})}
