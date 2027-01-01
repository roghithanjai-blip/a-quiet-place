import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { AdminTier, AdminUserSession } from './types';

export const SESSION_COOKIE_NAME = 'aqp_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

interface StoredCredential {
  salt: string;
  hash: string;
  tier: AdminTier;
}

interface SessionPayload extends AdminUserSession {
  exp: number;
}

function getSessionSecret(): string | null {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

function parseCredentialStore(): Record<string, StoredCredential> {
  const raw = process.env.ADMIN_CREDENTIALS_JSON;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const store: Record<string, StoredCredential> = {};
    for (const [username, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as StoredCredential).salt === 'string' &&
        typeof (entry as StoredCredential).hash === 'string' &&
        ([1, 2, 3] as number[]).includes((entry as StoredCredential).tier)
      ) {
        store[username] = entry as StoredCredential;
      }
    }
    return store;
  } catch {
    return {};
  }
}

export function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

export function verifyAdminCredentials(
  username: string,
  password: string
): AdminUserSession | null {
  const normalized = username.trim().toLowerCase();
  if (!normalized || !password) return null;

  const store = parseCredentialStore();
  const record = Object.prototype.hasOwnProperty.call(store, normalized)
    ? store[normalized]
    : null;
  if (!record) return null;

  const expected = Buffer.from(record.hash, 'hex');
  const actual = crypto.scryptSync(password, record.salt, 64);
  if (expected.length !== actual.length) return null;
  if (!crypto.timingSafeEqual(expected, actual)) return null;

  return { username: normalized, tier: record.tier };
}

export function signSessionToken(session: AdminUserSession): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('ADMIN_SESSION_SECRET is not configured');
  }
  const payload: SessionPayload = {
    username: session.username,
    tier: session.tier,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): AdminUserSession | null {
  if (!token) return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (
      typeof parsed.username !== 'string' ||
      !([1, 2, 3] as number[]).includes(parsed.tier) ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return { username: parsed.username, tier: parsed.tier };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminUserSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAdminSession(
  minTier: AdminTier
): Promise<
  | { ok: true; session: AdminUserSession }
  | { ok: false; status: 401 | 403; error: string }
> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }
  if (session.tier < minTier) {
    return { ok: false, status: 403, error: 'Forbidden' };
  }
  return { ok: true, session };
}
