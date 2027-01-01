import { getSupabaseAdmin } from './supabase';
import type {
  ComfortLetterRecord,
  LetterRecord,
  ReflectionRecord,
} from './types';

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

function sliceCursorPage<T extends { created_at: string }>(
  rows: T[],
  limit: number
): CursorPage<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? items[items.length - 1]?.created_at ?? null : null;
  return { items, nextCursor, hasMore };
}

export async function fetchApprovedLetters(options?: {
  limit?: number;
  before?: string | null;
}): Promise<CursorPage<LetterRecord>> {
  const limit = options?.limit ?? 50;
  const supabase = getSupabaseAdmin();

  let query = supabase
    .from('letters')
    .select('id, created_at, content, addressed_to')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (options?.before) {
    query = query.lt('created_at', options.before);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return sliceCursorPage((data ?? []) as LetterRecord[], limit);
}

export async function fetchApprovedComfortLetters(
  limit = 50
): Promise<ComfortLetterRecord[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('comfort_letters')
    .select('id, created_at, content')
    .eq('status', 'approved')
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as ComfortLetterRecord[];
}

export async function fetchApprovedReflections(options?: {
  limit?: number;
  before?: string | null;
}): Promise<CursorPage<ReflectionRecord>> {
  const limit = options?.limit ?? 50;
  const supabase = getSupabaseAdmin();

  let query = supabase
    .from('reflections')
    .select('id, created_at, question, content')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (options?.before) {
    query = query.lt('created_at', options.before);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return sliceCursorPage((data ?? []) as ReflectionRecord[], limit);
}

export async function fetchAdminTablePage<T extends { created_at: string }>(
  table: string,
  options?: { limit?: number; before?: string | null }
): Promise<CursorPage<T>> {
  const limit = options?.limit ?? 100;
  const supabase = getSupabaseAdmin();

  let query = supabase
    .from(table)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (options?.before) {
    query = query.lt('created_at', options.before);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return sliceCursorPage((data ?? []) as T[], limit);
}
