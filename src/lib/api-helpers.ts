import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isRecord } from './validation';

export async function readJsonBody(
  req: Request
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false }> {
  try {
    const parsed: unknown = await req.json();
    if (!isRecord(parsed)) return { ok: false };
    return { ok: true, data: parsed };
  } catch {
    return { ok: false };
  }
}

export function jsonError(error: string, status: number): NextResponse {
  return NextResponse.json({ error }, { status });
}

export async function recordAdminLog(
  supabase: SupabaseClient,
  entry: {
    username: string;
    action: string;
    letter_type: string;
    letter_id: number;
    note: string;
  }
): Promise<string | null> {
  const { error } = await supabase.from('admin_log').insert([entry]);
  return error ? error.message : null;
}
