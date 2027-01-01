import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { jsonError, readJsonBody } from '@/lib/api-helpers';
import { fetchApprovedLetters } from '@/lib/queries';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  cleanText,
  isValidPublicRecipient,
  MAX_LETTER_CHARS,
  parseLimit,
  validateLength,
} from '@/lib/validation';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  if (action !== 'get') {
    return jsonError('Invalid action', 400);
  }

  const limit = parseLimit(searchParams.get('limit'), 50, 100);
  const before = searchParams.get('before');

  try {
    const page = await fetchApprovedLetters({ limit, before });
    return NextResponse.json({
      letters: page.items,
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  } catch {
    return jsonError('Failed to fetch letters', 500);
  }
}

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  if (action !== 'submit' && action !== 'submit-void') {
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
  const addressedTo = cleanText(parsed.data.addressed_to);
  const supabase = getSupabaseAdmin();

  if (action === 'submit-void') {
    const lengthErr = validateLength(content, 3, MAX_LETTER_CHARS, 'Letter');
    if (lengthErr) return jsonError(lengthErr, 400);

    const { error } = await supabase
      .from('void_letters')
      .insert([{ content, addressed_to: 'The void' }]);

    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  const lengthErr = validateLength(content, 1, MAX_LETTER_CHARS, 'Letter');
  if (lengthErr) return jsonError(lengthErr, 400);

  if (!isValidPublicRecipient(addressedTo)) {
    return jsonError('Invalid recipient category', 400);
  }

  const { error } = await supabase
    .from('letters')
    .insert([{ content, addressed_to: addressedTo, status: 'pending' }]);

  if (error) {
    return jsonError('Failed to save letter', 500);
  }

  return NextResponse.json({ message: 'Letter saved successfully' });
}
