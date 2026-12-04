import { NextResponse } from 'next/server';
import { adultContext, isError, noStore } from '../learning/_lib';
import { jsonError } from '@/lib/http';

export async function GET() {
  const context = await adultContext(); if (isError(context)) return context;
  const { data, error } = await context.admin.from('v1_iq_lessons').select('id,slug,version,title,summary,is_starter')
    .not('approved_at', 'is', null).lte('published_at', new Date().toISOString()).is('archived_at', null)
    .order('slug').order('version', { ascending: false });
  if (error) return jsonError('Could not load lessons. Try again.', 503);
  const latest = new Map<string, typeof data[number]>();
  for (const lesson of data) if (!latest.has(lesson.slug)) latest.set(lesson.slug, lesson);
  return NextResponse.json({ tier: context.tier, lessons: [...latest.values()].map(lesson => ({ ...lesson, locked: !lesson.is_starter })) }, { headers: noStore });
}
