import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, sameOrigin } from '@/lib/http';
import { adultContext, isError, learningFailure, noStore, visibleChallenge } from '../learning/_lib';

const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
async function todaysChallenge(context: Exclude<Awaited<ReturnType<typeof adultContext>>, NextResponse>) {
  return context.admin.from('v1_match_challenges').select('*').eq('challenge_day', dayFormatter.format(new Date()))
    .not('approved_at', 'is', null).lte('published_at', new Date().toISOString()).is('archived_at', null)
    .order('version', { ascending: false }).limit(1).maybeSingle();
}
export async function GET() {
  const context = await adultContext(); if (isError(context)) return context;
  const { data, error } = await todaysChallenge(context);
  if (error) return jsonError('Could not load today’s game. Try again.', 503);
  if (!data) return NextResponse.json({ day: dayFormatter.format(new Date()), challenge: null, attempts: [], optIn: null }, { headers: noStore });
  const [history, optIn] = await Promise.all([
    context.admin.from('v1_match_attempts').select('id,kind,attempt_no,score,feedback,created_at').eq('user_id', context.userId).eq('challenge_id', data.id).order('created_at', { ascending: false }),
    context.admin.from('v1_match_leaderboard_optins').select('pseudonym').eq('user_id', context.userId).maybeSingle(),
  ]);
  if (history.error || optIn.error) return jsonError('Could not load your game history. Try again.', 503);
  return NextResponse.json({ day: data.challenge_day, challenge: visibleChallenge(data), attempts: history.data, optIn: optIn.data }, { headers: noStore });
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('captain'), answer: z.number().int().min(0).max(3) }),
    z.object({ kind: z.literal('trivia'), answer: z.array(z.number().int().min(0).max(3)).min(2).max(3) }),
    z.object({ kind: z.literal('squad'), answer: z.array(z.string().regex(/^[a-z0-9-]{1,40}$/)).length(5) }),
  ]).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Check your answer and try again.', 400);
  const context = await adultContext(); if (isError(context)) return context;
  const { data, error } = await todaysChallenge(context);
  if (error) return jsonError('Could not load today’s game. Try again.', 503);
  if (!data) return jsonError('Challenge unavailable.', 404);
  const { data: attempt, error: submitError } = await context.admin.rpc('v1_match_submit', { p_user: context.userId, p_challenge: data.id, p_kind: parsed.data.kind, p_answer: parsed.data.answer });
  if (submitError) return learningFailure(submitError.message);
  return NextResponse.json({ attempt }, { status: 201, headers: noStore });
}
