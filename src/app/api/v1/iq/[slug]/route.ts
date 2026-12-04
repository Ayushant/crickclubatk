import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jsonError, sameOrigin } from '@/lib/http';
import { adultContext, isError, learningFailure, noStore, visibleLesson } from '../../learning/_lib';

type Params = { params: Promise<{ slug: string }> };
async function latest(slug: string, context: Exclude<Awaited<ReturnType<typeof adultContext>>, NextResponse>) {
  return context.admin.from('v1_iq_lessons').select('*').eq('slug', slug)
    .not('approved_at', 'is', null).lte('published_at', new Date().toISOString()).is('archived_at', null)
    .order('version', { ascending: false }).limit(1).maybeSingle();
}
export async function GET(_request: NextRequest, { params }: Params) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return jsonError('Invalid lesson.', 400);
  const context = await adultContext(); if (isError(context)) return context;
  const { data, error } = await latest(slug, context);
  if (error) return jsonError('Could not load the lesson. Try again.', 503);
  if (!data) return jsonError('Lesson unavailable.', 404);
  if (!data.is_starter) return jsonError('This lesson requires an active Plus or Pro pass. V1 passes are not available yet.', 403);
  const { data: versions, error: versionsError } = await context.admin.from('v1_iq_lessons').select('id').eq('slug', slug);
  if (versionsError) return jsonError('Could not load lesson history. Try again.', 503);
  const { data: attempts, error: historyError } = await context.admin.from('v1_iq_attempts').select('id,lesson_version,correct_count,question_count,created_at')
    .eq('user_id', context.userId).in('lesson_id', (versions ?? []).map(version => version.id)).order('created_at', { ascending: false }).limit(20);
  if (historyError) return jsonError('Could not load lesson history. Try again.', 503);
  return NextResponse.json({ lesson: visibleLesson(data), attempts }, { headers: noStore });
}
export async function POST(request: NextRequest, { params }: Params) {
  if (!sameOrigin(request)) return jsonError('Invalid origin.', 403);
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return jsonError('Invalid lesson.', 400);
  const parsed = z.object({ answers: z.array(z.number().int().min(0).max(9)).min(2).max(3) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError('Answer every question.', 400);
  const context = await adultContext(); if (isError(context)) return context;
  const { data, error } = await latest(slug, context);
  if (error) return jsonError('Could not load the lesson. Try again.', 503);
  if (!data) return jsonError('Lesson unavailable.', 404);
  if (!data.is_starter) return jsonError('This lesson requires an active Plus or Pro pass. V1 passes are not available yet.', 403);
  const { data: attempt, error: submitError } = await context.admin.rpc('v1_iq_submit', { p_user: context.userId, p_lesson: data.id, p_answers: parsed.data.answers });
  if (submitError) return learningFailure(submitError.message);
  const questions = Array.isArray(data.questions) ? data.questions : [];
  const feedback = questions.map((question: { correct: number; explanation: string }, index: number) => ({ correct: parsed.data.answers[index] === question.correct, correctIndex: question.correct, explanation: question.explanation }));
  return NextResponse.json({ attempt, feedback }, { status: 201, headers: noStore });
}
