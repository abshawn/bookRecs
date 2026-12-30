export type Screen =
  | 'home'
  | 'recipient'
  | 'bookSearch'
  | 'screenshotOcr'
  | 'bookFix'
  | 'compose'
  | 'reviewing'
  | 'reviewResult'
  | 'honor'
  | 'honorWall'
  | 'card'
  | 'archive';

export type RecipientType = '自己' | '孩子' | '父母' | '朋友' | '爱人';

export interface ActivityTheme { id: string; title: string }
// Legacy annual marker and immutable festival snapshots.
export type AnnualTheme = '2027' | ActivityTheme | null;

export type BookSource = 'preset' | 'openlibrary' | 'manual' | 'douban_screenshot' | 'screenshot';

export type CoverSource = 'remote' | 'upload' | 'screenshot_crop' | 'none';

export interface Book {
  id: string;
  title: string;
  author: string;
  press: string;
  year: string;
  isbn: string;
  desc: string;
  color: string;
  coverUrl?: string; // Remote API cover URL or compressed cropped/uploaded data URL
  source: BookSource;
  sourceLabel?: string; // Optional user-editable source label (e.g. "豆瓣读书页面截图")
  sourceUrl?: string; // Optional user-editable public page URL
  coverSource?: CoverSource;
  coverRightsConfirmed?: boolean; // Explicit user confirmation before sharing/publishing local cover
  verifiedAt?: string;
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
  intentText?: string;
  updatedAt: string;
}

export interface CropRect {
  /** Normalized coordinates in [0, 1] */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OcrBBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrBlock {
  text: string;
  bbox: OcrBBox;
  confidence?: number;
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

export interface RecommendationStory {
  recommender?: string;
  recipient?: string;
  feedback?: string;
  updatedAt?: string;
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
  story?: RecommendationStory; // Private local notes, not copied into the share card.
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

export interface BookRecsBackupPayload {
  format: 'jianbook_backup_v1';
  exportedAt: string;
  recordCount: number;
  records: BookRecord[];
  draft: Draft | null;
}

export interface BackupMergePreview {
  format: 'jianbook_backup_v1';
  exportedAt: string;
  totalInBackup: number;
  validRealCount: number;
  toImportCount: number;
  duplicateExistingCount: number;
  duplicateInFileCount: number;
  duplicateTotalCount: number;
  skippedSampleCount: number;
  backupHasDraft: boolean;
  existingHasDraft: boolean;
  willRestoreDraft: boolean;
  recordsToAdd: BookRecord[];
  draftToRestore: Draft | null;
}

export interface BackupMergeResult {
  records: BookRecord[];
  draft: Draft | null;
  addedCount: number;
  skippedDuplicateCount: number;
  skippedSampleCount: number;
  draftRestored: boolean;
}

export interface BackupStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
