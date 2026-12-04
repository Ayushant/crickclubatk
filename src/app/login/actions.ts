'use server';
import { redirect } from 'next/navigation';
import { serverDb } from '@/lib/supabase/server';
function safeNext(raw:string){return raw.startsWith('/')&&!raw.startsWith('//')&&!raw.includes('\\')?raw:'/club';}
export async function sendLink(form:FormData){const email=String(form.get('email')||'').trim().toLowerCase();const next=safeNext(String(form.get('next')||'/club'));if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))redirect('/login?error=invalid');const db=await serverDb();if(!db)redirect('/login?error=unavailable');const origin=process.env.NEXT_PUBLIC_SITE_URL;if(!origin)redirect('/login?error=unavailable');await db.auth.signInWithOtp({email,options:{emailRedirectTo:`${origin}/auth/callback?next=${encodeURIComponent(next)}`,shouldCreateUser:true}});redirect('/login?sent=1');}
export async function signOut(){const db=await serverDb();await db?.auth.signOut();redirect('/');}
