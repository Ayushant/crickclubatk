import { NextRequest,NextResponse } from 'next/server';
export function sameOrigin(request:NextRequest){const origin=request.headers.get('origin');const expected=process.env.NEXT_PUBLIC_SITE_URL;if(!origin||!expected)return false;try{return new URL(origin).origin===new URL(expected).origin}catch{return false}}
export function jsonError(message:string,status:number){return NextResponse.json({error:message},{status,headers:{'cache-control':'no-store'}})}
