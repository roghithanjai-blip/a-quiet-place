import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireAdminSession } from '@/lib/auth';
import { jsonError, readJsonBody } from '@/lib/api-helpers';
import { fetchAdminTablePage, fetchApprovedReflections } from '@/lib/queries';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import type { ReflectionRecord } from '@/lib/types';
import {
  cleanText,
  isValidStatus,
  MAX_LETTER_CHARS,
  MAX_QUESTION_CHARS,
  parseLimit,
  parsePositiveInt,
  validateLength,
} from '@/lib/validation';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');
  const before = searchParams.get('before');

  if (action === 'get-approved') {
    const limit = parseLimit(searchParams.get('limit'), 50, 100);
    try {
      const page = await fetchApprovedReflections({ limit, before });
      return NextResponse.json({
        reflections: page.items,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch';
      return jsonError(message, 500);
    }
  }

  if (action === 'get-all') {
    const auth = await requireAdminSession(1);
    if (!auth.ok) return jsonError(auth.error, auth.status);

    const limit = parseLimit(searchParams.get('limit'), 100, 200);
    try {
      const page = await fetchAdminTablePage<ReflectionRecord>('reflections', {
        limit,
        before,
      });
      return NextResponse.json({
        reflections: page.items,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch';
      return jsonError(message, 500);
    }
  }

  return jsonError('Unknown action.', 400);
}

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');
  const parsed = await readJsonBody(req);
  if (!parsed.ok) {
    return jsonError('Invalid JSON body', 400);
  }

  const supabase = getSupabaseAdmin();

  if (action === 'submit') {
    const ip = getClientIp(req);
    if (!checkRateLimit('public-write', ip, 25, 10 * 60 * 1000)) {
      return jsonError('Too many submissions. Please wait a little while.', 429);
    }

    const question = cleanText(parsed.data.question);
    const content = cleanText(parsed.data.content);

    const qErr = validateLength(question, 3, MAX_QUESTION_CHARS, 'Question');
    if (qErr) return jsonError(qErr, 400);

    const cErr = validateLength(content, 10, MAX_LETTER_CHARS, 'Reflection');
    if (cErr) return jsonError(cErr, 400);

    const { error } = await supabase
      .from('reflections')
      .insert([{ question, content, status: 'pending' }]);

    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  if (action === 'update') {
    const auth = await requireAdminSession(2);
    if (!auth.ok) return jsonError(auth.error, auth.status);

    const id = parsePositiveInt(parsed.data.id);
    const status = parsed.data.status;

    if (!id || !isValidStatus(status)) {
      return jsonError('Invalid id or status.', 400);
    }

    const { data: updated, error } = await supabase.rpc('moderate_item', {
      p_table: 'reflections',
      p_id: id,
      p_status: status,
      p_username: auth.session.username,
    });

    if (error) return jsonError(error.message, 500);
    if (!updated) return jsonError('Reflection not found', 404);

    return NextResponse.json({ ok: true });
  }

  return jsonError('Unknown action.', 400);
}
