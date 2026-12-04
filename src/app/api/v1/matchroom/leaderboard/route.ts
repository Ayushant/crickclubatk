import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, sameOrigin } from '@/lib/http';
import { adultContext, isError, learningFailure, noStore } from '../../learning/_lib';

const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
export async function GET() {
  const context = await adultContext(); if (isError(context)) return context;
  const day = dayFormatter.format(new Date());
  const { data: challenge, error } = await context.admin.from('v1_match_challenges').select('id').eq('challenge_day', day)
    .not('approved_at', 'is', null).lte('published_at', new Date().toISOString()).is('archived_at', null).order('version', { ascending: false }).limit(1).maybeSingle();
  if (error) return jsonError('Could not load rankings. Try again.', 503);
  if (!challenge) return NextResponse.json({ day, rankings: [] }, { headers: noStore });
  const { data: attempts, error: attemptsError } = await context.admin.from('v1_match_attempts')
    .select('user_id,score,created_at').eq('challenge_id', challenge.id).eq('kind', 'trivia').eq('attempt_no', 1).order('score', { ascending: false }).order('created_at', { ascending: true }).limit(100);
  if (attemptsError) return jsonError('Could not load rankings. Try again.', 503);
  const userIds = (attempts ?? []).map(attempt => attempt.user_id);
  if (!userIds.length) return NextResponse.json({ day, rankings: [] }, { headers: noStore });
  const { data: names, error: namesError } = await context.admin.from('v1_match_leaderboard_optins').select('user_id,pseudonym').in('user_id', userIds);
  if (namesError) return jsonError('Could not load rankings. Try again.', 503);
  const nameById = new Map((names ?? []).map(row => [row.user_id, row.pseudonym]));
  const rankings = (attempts ?? []).filter(attempt => nameById.has(attempt.user_id)).map((attempt, index) => ({ rank: index + 1, pseudonym: nameById.get(attempt.user_id), score: attempt.score }));
  return NextResponse.json({ day, rankings }, { headers: noStore });
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const parsed = z.object({ enabled: z.boolean(), pseudonym: z.string().regex(/^[A-Za-z0-9_]{3,24}$/).optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success || (parsed.data.enabled && !parsed.data.pseudonym)) return jsonError('Use 3–24 letters, numbers or underscores.', 400);
  const context = await adultContext(); if (isError(context)) return context;
  const { error } = await context.admin.rpc('v1_match_optin', { p_user: context.userId, p_pseudonym: parsed.data.pseudonym ?? null, p_enabled: parsed.data.enabled });
  if (error) return learningFailure(error.message);
  return NextResponse.json({ enabled: parsed.data.enabled, pseudonym: parsed.data.enabled ? parsed.data.pseudonym : null }, { headers: noStore });
}
