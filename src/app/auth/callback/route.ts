import { NextRequest,NextResponse } from 'next/server';
import { serverDb } from '@/lib/supabase/server';
export async function GET(request:NextRequest){const code=request.nextUrl.searchParams.get('code');const raw=request.nextUrl.searchParams.get('next')||'/club';const next=raw.startsWith('/')&&!raw.startsWith('//')&&!raw.includes('\\')?raw:'/club';const db=await serverDb();if(code&&db){const {error}=await db.auth.exchangeCodeForSession(code);if(!error)return NextResponse.redirect(new URL(next,request.url));}return NextResponse.redirect(new URL('/login?error=expired',request.url));}
