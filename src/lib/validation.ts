import { LETTER_RECIPIENTS, type LetterRecipient } from '@/data/content';
import type { ModerationStatus } from './types';

export const MAX_LETTER_CHARS = 3000;
export const MAX_SUGGESTION_CHARS = 1000;
export const MAX_QUESTION_CHARS = 500;

export const ALLOWED_STATUSES: readonly ModerationStatus[] = [
  'pending',
  'approved',
  'rejected',
];

export const PUBLIC_RECIPIENTS = LETTER_RECIPIENTS.filter(
  (r): r is Exclude<LetterRecipient, 'The void'> => r !== 'The void'
);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateLength(
  text: string,
  min: number,
  max: number,
  label: string
): string | null {
  if (text.length < min) {
    return `${label} must be at least ${min} characters.`;
  }
  if (text.length > max) {
    return `${label} must be ${max} characters or fewer.`;
  }
  return null;
}

export function isValidStatus(value: unknown): value is ModerationStatus {
  return (
    typeof value === 'string' &&
    (ALLOWED_STATUSES as readonly string[]).includes(value)
  );
}

export function isValidPublicRecipient(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    (PUBLIC_RECIPIENTS as readonly string[]).includes(value)
  );
}

export function parsePositiveInt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

export function parseLimit(
  raw: string | null,
  defaultLimit = 100,
  maxLimit = 200
): number {
  if (!raw) return defaultLimit;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return defaultLimit;
  return Math.min(n, maxLimit);
}
