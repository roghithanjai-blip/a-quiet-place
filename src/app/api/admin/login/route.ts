import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyAdminCredentials,
} from '@/lib/auth';
import { jsonError, readJsonBody } from '@/lib/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getSupabaseAdmin } from '@/lib/supabase';
import { cleanText } from '@/lib/validation';

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit('admin-login', ip, 12, 15 * 60 * 1000)) {
    return jsonError('Too many login attempts. Please wait 15 minutes.', 429);
  }

  const parsed = await readJsonBody(req);
  if (!parsed.ok) {
    return jsonError('Invalid JSON body', 400);
  }

  const username = cleanText(parsed.data.username);
  const password =
    typeof parsed.data.password === 'string' ? parsed.data.password : '';

  const session = verifyAdminCredentials(username, password);
  if (!session) {
    return jsonError('Incorrect username or password.', 401);
  }

  const token = signSessionToken(session);

  // Record login audit entry server-side using verified username
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from('login_log').insert([{ username: session.username }]);
  } catch {
    // Do not block sign-in if login_log insert fails, though errors are avoided
  }

  const res = NextResponse.json({ user: session });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  });

  return res;
}
