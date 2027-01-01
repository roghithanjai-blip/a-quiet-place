import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { jsonError, readJsonBody } from '@/lib/api-helpers';
import { fetchApprovedComfortLetters } from '@/lib/queries';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  cleanText,
  MAX_LETTER_CHARS,
  parseLimit,
  validateLength,
} from '@/lib/validation';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  if (action !== 'get' && action !== 'get-all') {
    return jsonError('Invalid action', 400);
  }

  const limit = parseLimit(searchParams.get('limit'), 50, 100);

  try {
    const letters = await fetchApprovedComfortLetters(limit);
    if (action === 'get') {
      if (letters.length === 0) {
        return NextResponse.json({ letter: null });
      }
      const random = letters[Math.floor(Math.random() * letters.length)];
      return NextResponse.json({ letter: random });
    }
    return NextResponse.json({ letters });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load';
    return jsonError(message, 500);
  }
}

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  if (action !== 'submit') {
    return jsonError('Invalid action', 400);
  }

  const ip = getClientIp(req);
  if (!checkRateLimit('public-write', ip, 25, 10 * 60 * 1000)) {
    return jsonError('Too many submissions. Please wait a little while.', 429);
  }

  const parsed = await readJsonBody(req);
  if (!parsed.ok) {
    return jsonError('Invalid JSON body', 400);
  }

  const content = cleanText(parsed.data.content);
  const lengthErr = validateLength(content, 3, MAX_LETTER_CHARS, 'Letter');
  if (lengthErr) return jsonError(lengthErr, 400);

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('comfort_letters')
    .insert([{ content, status: 'pending' }]);

  if (error) {
    return jsonError(error.message, 500);
  }

  return NextResponse.json({ ok: true });
}
