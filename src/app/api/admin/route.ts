import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireAdminSession } from '@/lib/auth';
import { jsonError, readJsonBody } from '@/lib/api-helpers';
import { fetchAdminTablePage } from '@/lib/queries';
import type {
  ComfortLetterRecord,
  LetterRecord,
  SuggestionRecord,
  VoidLetterRecord,
} from '@/lib/types';
import {
  isValidStatus,
  parseLimit,
  parsePositiveInt,
} from '@/lib/validation';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');
  const before = searchParams.get('before');
  const limit = parseLimit(searchParams.get('limit'), 100, 200);
  const supabase = getSupabaseAdmin();

  if (action === 'letters') {
    const auth = await requireAdminSession(1);
    if (!auth.ok) return jsonError(auth.error, auth.status);

    const type = searchParams.get('type');
    if (type !== 'primary' && type !== 'comfort') {
      return jsonError('Invalid type', 400);
    }
    const table = type === 'comfort' ? 'comfort_letters' : 'letters';

    try {
      const page = await fetchAdminTablePage<LetterRecord | ComfortLetterRecord>(
        table,
        { limit, before }
      );
      return NextResponse.json({
        letters: page.items,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch';
      return jsonError(message, 500);
    }
  }

  if (action === 'suggestions') {
    const auth = await requireAdminSession(1);
    if (!auth.ok) return jsonError(auth.error, auth.status);

    try {
      const page = await fetchAdminTablePage<SuggestionRecord>('suggestions', {
        limit,
        before,
      });
      return NextResponse.json({
        suggestions: page.items,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch';
      return jsonError(message, 500);
    }
  }

  if (action === 'void') {
    const auth = await requireAdminSession(1);
    if (!auth.ok) return jsonError(auth.error, auth.status);

    try {
      const page = await fetchAdminTablePage<VoidLetterRecord>('void_letters', {
        limit,
        before,
      });
      return NextResponse.json({
        letters: page.items,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch';
      return jsonError(message, 500);
    }
  }

  if (action === 'log') {
    const auth = await requireAdminSession(3);
    if (!auth.ok) return jsonError(auth.error, auth.status);

    const { data, error } = await supabase
      .from('admin_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ logs: data ?? [] });
  }

  if (action === 'login_logs') {
    const auth = await requireAdminSession(3);
    if (!auth.ok) return jsonError(auth.error, auth.status);

    const { data, error } = await supabase
      .from('login_log')
      .select('*')
      .order('logged_in_at', { ascending: false })
      .limit(limit);

    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ logs: data ?? [] });
  }

  return jsonError('Invalid action', 400);
}

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  if (action !== 'update' && action !== 'review_suggestion') {
    return jsonError('Invalid action', 400);
  }

  const auth = await requireAdminSession(2);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  const parsed = await readJsonBody(req);
  if (!parsed.ok) return jsonError('Invalid JSON body', 400);

  const supabase = getSupabaseAdmin();

  if (action === 'review_suggestion') {
    const id = parsePositiveInt(parsed.data.id);
    const reviewed = parsed.data.reviewed;
    if (!id || typeof reviewed !== 'boolean') {
      return jsonError('Missing or invalid fields', 400);
    }

    const { data: updated, error } = await supabase.rpc(
      'set_suggestion_reviewed',
      {
        p_id: id,
        p_reviewed: reviewed,
        p_username: auth.session.username,
      }
    );

    if (error) return jsonError(error.message, 500);
    if (!updated) return jsonError('Suggestion not found', 404);
    return NextResponse.json({ ok: true });
  }

  const type = parsed.data.type;
  const id = parsePositiveInt(parsed.data.id);
  const status = parsed.data.status;

  if ((type !== 'primary' && type !== 'comfort') || !id || !isValidStatus(status)) {
    return jsonError('Missing or invalid fields', 400);
  }

  const table = type === 'comfort' ? 'comfort_letters' : 'letters';
  const { data: updated, error } = await supabase.rpc('moderate_item', {
    p_table: table,
    p_id: id,
    p_status: status,
    p_username: auth.session.username,
  });

  if (error) return jsonError(error.message, 500);
  if (!updated) return jsonError('Item not found', 404);

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action');

  if (action !== 'suggestions' && action !== 'void') {
    return jsonError('Invalid action', 400);
  }

  const auth = await requireAdminSession(3);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  const parsed = await readJsonBody(req);
  if (!parsed.ok) return jsonError('Invalid JSON body', 400);

  const id = parsePositiveInt(parsed.data.id);
  if (!id) return jsonError('Missing or invalid id', 400);

  const table = action === 'void' ? 'void_letters' : 'suggestions';
  const label = action === 'void' ? 'Void letter' : 'Suggestion';
  const supabase = getSupabaseAdmin();

  const { data: deleted, error } = await supabase.rpc('delete_admin_item', {
    p_table: table,
    p_id: id,
    p_username: auth.session.username,
  });

  if (error) return jsonError(error.message, 500);
  if (!deleted) return jsonError(`${label} not found`, 404);

  return NextResponse.json({ ok: true });
}
