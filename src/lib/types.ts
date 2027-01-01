export type ModerationStatus = 'pending' | 'approved' | 'rejected';

export type AdminTier = 1 | 2 | 3;

export interface AdminUserSession {
  username: string;
  tier: AdminTier;
}

export interface LetterRecord {
  id: number;
  created_at: string;
  content: string;
  addressed_to: string;
  status?: ModerationStatus;
}

export interface ComfortLetterRecord {
  id: number;
  created_at: string;
  content: string;
  status?: ModerationStatus;
}

export interface VoidLetterRecord {
  id: number;
  created_at: string;
  content: string;
  addressed_to: string;
}

export interface ReflectionRecord {
  id: number;
  created_at: string;
  question: string;
  content: string;
  status?: ModerationStatus;
}

export interface SuggestionRecord {
  id: number;
  created_at: string;
  content: string;
  reviewed?: boolean;
}

export interface AdminLogRecord {
  id: number;
  created_at: string;
  username: string;
  action: string;
  letter_type: string;
  letter_id: number;
  note: string;
}

export interface LoginLogRecord {
  id: number;
  username: string;
  logged_in_at: string;
}
