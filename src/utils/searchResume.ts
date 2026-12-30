import type { AnnualTheme, BackupStorageLike, RecipientType } from '../types';

export const SEARCH_RESUME_KEY = 'jianbook_search_resume_v1';
export const SEARCH_RESUME_TTL = 24 * 60 * 60 * 1000;

export interface SearchResume {
  query: string;
  recipient: RecipientType | null;
  theme: AnnualTheme;
  intentText: string;
  reason: string;
  hasQ: boolean;
  question: string;
}

const validRecipient = (value: unknown): value is RecipientType | null =>
  value === null || ['自己', '孩子', '父母', '朋友', '爱人'].includes(value as string);

function validTheme(value: unknown): value is AnnualTheme {
  if (value === null || value === '2027') return true;
  if (typeof value !== 'object') return false;
  const theme = value as Record<string, unknown>;
  return typeof theme.id === 'string' && typeof theme.title === 'string';
}

/** Only the selection context is stored; never write screenshots, covers, or whole records. */
export function saveSearchResume(storage: BackupStorageLike, context: SearchResume, now = Date.now()): boolean {
  try {
    storage.setItem(SEARCH_RESUME_KEY, JSON.stringify({
      query: context.query,
      recipient: context.recipient,
      theme: typeof context.theme === 'object' && context.theme !== null
        ? { id: context.theme.id, title: context.theme.title } : context.theme,
      intentText: context.intentText,
      reason: context.reason,
      hasQ: context.hasQ,
      question: context.question,
      savedAt: now,
    }));
    return true;
  } catch {
    return false;
  }
}

export function clearSearchResume(storage: BackupStorageLike): void {
  try { storage.removeItem(SEARCH_RESUME_KEY); } catch { /* Storage may be unavailable. */ }
}

export function loadSearchResume(storage: BackupStorageLike, now = Date.now()): SearchResume | null {
  try {
    const raw = storage.getItem(SEARCH_RESUME_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!value || typeof value.savedAt !== 'number' || !Number.isFinite(value.savedAt)
      || value.savedAt > now || now - value.savedAt >= SEARCH_RESUME_TTL
      || typeof value.query !== 'string' || !validRecipient(value.recipient)
      || !validTheme(value.theme) || typeof value.intentText !== 'string'
      || typeof value.reason !== 'string' || typeof value.hasQ !== 'boolean'
      || typeof value.question !== 'string') {
      clearSearchResume(storage);
      return null;
    }
    return {
      query: value.query,
      recipient: value.recipient,
      theme: value.theme,
      intentText: value.intentText,
      reason: value.reason,
      hasQ: value.hasQ,
      question: value.question,
    };
  } catch {
    clearSearchResume(storage);
    return null;
  }
}
