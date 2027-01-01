import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { jsonError, readJsonBody } from '@/lib/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  cleanText,
  MAX_SUGGESTION_CHARS,
  validateLength,
} from '@/lib/validation';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit('public-write', ip, 15, 10 * 60 * 1000)) {
    return jsonError('Too many submissions. Please wait a little while.', 429);
  }

  const parsed = await readJsonBody(req);
  if (!parsed.ok) {
    return jsonError('Invalid JSON body', 400);
  }

  const content = cleanText(parsed.data.content);
  const lengthErr = validateLength(
    content,
    3,
    MAX_SUGGESTION_CHARS,
    'Suggestion'
  );
  if (lengthErr) return jsonError(lengthErr, 400);

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('suggestions').insert([{ content }]);

  if (error) {
    return jsonError(error.message, 500);
  }

  return NextResponse.json({ ok: true });
}
