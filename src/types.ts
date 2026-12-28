export type Screen =
  | 'home'
  | 'recipient'
  | 'bookSearch'
  | 'bookFix'
  | 'compose'
  | 'reviewing'
  | 'reviewResult'
  | 'honor'
  | 'honorWall'
  | 'card'
  | 'archive';

export type RecipientType = '自己' | '孩子' | '父母' | '朋友' | '爱人';

export type AnnualTheme = '2027' | null;

export type BookSource = 'preset' | 'openlibrary' | 'manual';

export interface Book {
  id: string;
  title: string;
  author: string;
  press: string;
  year: string;
  isbn: string;
  desc: string;
  color: string;
  coverUrl?: string; // Remote API cover URL or compressed data URL from user upload/camera
  source: BookSource;
  complete: boolean; // True when title, author, and press are all present
}

export interface Draft {
  theme: AnnualTheme;
  recipient: RecipientType | null;
  book: Book | null;
  bookVerified: boolean;
  reason: string;
  hasQ: boolean;
  question: string;
  updatedAt: string;
}

export interface QuestionFeedback {
  tone: 'praise' | 'suggest' | 'light';
  score: number;
  title: string;
  body: string;
  note: string;
}

export interface StrengthItem {
  dimension: string;
  text: string;
}

export interface ValidityIssue {
  key: 'book' | 'version' | 'reason' | 'policy' | 'policyQ';
  text: string;
}

export interface BookRecord {
  id: string;
  book: Book;
  reason: string;
  hasQ: boolean;
  question: string;
  qFeedback: QuestionFeedback | null;
  score: number;
  qScore: number;
  recipient: RecipientType;
  theme: AnnualTheme;
  date: string; // YYYY-MM-DD
  realm: string | null; // Snapshot at publish time for card footer
  eventGranted: boolean;
  sample: boolean;
}

export interface RealmRequirement {
  t: string;
  now: string;
  ok: boolean;
}

export interface RealmDef {
  name: string;
  pos: string;
  reqs: (s: RecordStats) => RealmRequirement[];
}

export interface RecordStats {
  n: number;
  avg: number;
  passed: number;
  good: number;
  excellent: number;
  recipients: number;
  months: number;
  qPassed: number;
}

export interface RealmInfo {
  st: RecordStats;
  realm: string | null;
  cur: RealmDef | null;
  next: RealmDef | null;
  curReqs: RealmRequirement[];
  nextReqs: RealmRequirement[];
}

export type CardPaperStyle = 'paper' | 'warm' | 'ink';
