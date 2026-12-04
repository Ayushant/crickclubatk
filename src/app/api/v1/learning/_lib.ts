import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/supabase/admin';
import { verifiedUser } from '@/lib/supabase/server';
import { jsonError } from '@/lib/http';

export const noStore = { 'cache-control': 'private, no-store' };
export async function adultContext() {
  const { user } = await verifiedUser();
  if (!user) return jsonError('Sign in again.', 401);
  let admin;
  try { admin = adminDb(); } catch { return jsonError('This tool is temporarily unavailable.', 503); }
  const { data, error } = await admin.from('profiles').select('adult_declared_at').eq('user_id', user.id).maybeSingle();
  if (error) return jsonError('Could not check your account. Try again.', 503);
  if (!data?.adult_declared_at) return jsonError('This tool is available to adult accounts after the age declaration.', 403);
  return { admin, userId: user.id, tier: 'free' as const };
}
export function visibleQuestion(question: Record<string, unknown>) {
  return { prompt: question.prompt, options: question.options };
}
export function visibleLesson(lesson: Record<string, unknown>) {
  const questions = Array.isArray(lesson.questions) ? lesson.questions : [];
  return { id: lesson.id, slug: lesson.slug, version: lesson.version, title: lesson.title, summary: lesson.summary,
    body: lesson.body, sourceUrl: lesson.source_url, isStarter: lesson.is_starter, questions: questions.map(visibleQuestion) };
}
export function visibleChallenge(challenge: Record<string, unknown>) {
  const trivia = Array.isArray(challenge.trivia) ? challenge.trivia : [];
  return { id: challenge.id, day: challenge.challenge_day, version: challenge.version, title: challenge.title,
    scenario: challenge.scenario, captainOptions: challenge.captain_options, trivia: trivia.map(visibleQuestion),
    squadPool: challenge.squad_pool, squadBudget: challenge.squad_budget, sourceUrl: challenge.source_url };
}
export function learningFailure(message: string | undefined) {
  const known = ['Adult account required','Lesson unavailable','Paid lesson unavailable','Invalid quiz answers','Challenge unavailable',
    'Invalid game','Invalid captain answer','Invalid trivia answers','Choose exactly five players','Invalid squad','Duplicate squad player',
    'Unknown squad player','Squad budget exceeded','Squad needs one keeper, a batter and a bowler','Invalid pseudonym'];
  const found = known.find(value => message?.includes(value));
  return jsonError(found || 'Could not save your answer. Try again.', found?.includes('unavailable') ? 404 : found?.includes('Adult') ? 403 : 409);
}
export function isError(value: unknown): value is NextResponse { return value instanceof NextResponse; }
