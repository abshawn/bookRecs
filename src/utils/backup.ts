import { isAnnualTheme, normalizedTheme } from '../config/activities.ts';
import type {
  AnnualTheme,
  BackupMergePreview,
  BackupMergeResult,
  BackupStorageLike,
  Book,
  BookRecord,
  BookRecsBackupPayload,
  BookSource,
  CoverSource,
  Draft,
  QuestionFeedback,
  RecipientType,
  RecommendationStory,
} from '../types';

export type { BookRecsBackupPayload, BackupMergePreview, BackupMergeResult, BackupStorageLike };

export const BACKUP_FORMAT = 'jianbook_backup_v1' as const;
export const MAX_BACKUP_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_COVER_DATA_URL_LENGTH = 500_000;

const VALID_RECIPIENTS: ReadonlyArray<RecipientType> = ['自己', '孩子', '父母', '朋友', '爱人'];
const VALID_BOOK_SOURCES: ReadonlyArray<BookSource> = [
  'preset',
  'openlibrary',
  'manual',
  'douban_screenshot',
  'screenshot',
];
const VALID_COVER_SOURCES: ReadonlyArray<CoverSource> = [
  'remote',
  'upload',
  'screenshot_crop',
  'none',
];
const VALID_FEEDBACK_TONES: ReadonlyArray<QuestionFeedback['tone']> = [
  'praise',
  'suggest',
  'light',
];

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function isValidDateString(value: string): boolean {
  const match = ISO_DATE_ONLY_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function isSafeImageDataUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_COVER_DATA_URL_LENGTH) return false;
  if (CONTROL_CHAR_RE.test(trimmed)) return false;
  return SAFE_DATA_IMAGE_RE.test(trimmed);
}

export function isSafeCoverUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^data:/i.test(trimmed)) {
    return isSafeImageDataUrl(trimmed);
  }
  return isSafeHttpUrl(trimmed);
}

export function isSafeHexColor(raw: string): boolean {
  return SAFE_HEX_COLOR_RE.test(raw.trim());
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: unknown; code?: unknown };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function hasMeaningfulDraft(draft: Draft | null | undefined): boolean {
  if (!draft) return false;
  return Boolean(
    (typeof draft.reason === 'string' && draft.reason.trim()) ||
      (typeof draft.question === 'string' && draft.question.trim()) ||
      draft.book
  );
}

type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

function validateStringField(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  requiredNonEmpty = false
): ValidationResult<string> {
  const val = obj[key];
  if (typeof val !== 'string') {
    return { ok: false, error: `${label}必须是字符串` };
  }
  if (requiredNonEmpty && !val.trim()) {
    return { ok: false, error: `${label}不能为空` };
  }
  return { ok: true, value: val };
}

function validateOptionalString(
  obj: Record<string, unknown>,
  key: string,
  label: string
): ValidationResult<string | undefined> {
  if (!hasOwn(obj, key) || obj[key] === undefined) {
    return { ok: true, value: undefined };
  }
  if (typeof obj[key] !== 'string') {
    return { ok: false, error: `${label}格式无效` };
  }
  return { ok: true, value: obj[key] as string };
}

function validateBook(raw: unknown, label: string, allowEmptyTitle: boolean): ValidationResult<Book> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: `${label}缺失或格式无效` };
  }

  const idRes = validateStringField(raw, 'id', `${label} ID`, true);
  if (!idRes.ok) return idRes;
  const titleRes = validateStringField(raw, 'title', `${label}书名`, !allowEmptyTitle);
  if (!titleRes.ok) return titleRes;
  const authorRes = validateStringField(raw, 'author', `${label}作者`, false);
  if (!authorRes.ok) return authorRes;
  const pressRes = validateStringField(raw, 'press', `${label}出版社`, false);
  if (!pressRes.ok) return pressRes;
  const yearRes = validateStringField(raw, 'year', `${label}出版年`, false);
  if (!yearRes.ok) return yearRes;
  const isbnRes = validateStringField(raw, 'isbn', `${label} ISBN`, false);
  if (!isbnRes.ok) return isbnRes;
  const descRes = validateStringField(raw, 'desc', `${label}简介`, false);
  if (!descRes.ok) return descRes;
  const colorRes = validateStringField(raw, 'color', `${label}颜色`, true);
  if (!colorRes.ok) return colorRes;
  if (!isSafeHexColor(colorRes.value)) {
    return { ok: false, error: `${label}颜色值不安全` };
  }

  if (typeof raw.source !== 'string' || !VALID_BOOK_SOURCES.includes(raw.source as BookSource)) {
    return { ok: false, error: `${label}来源字段无效` };
  }
  if (typeof raw.complete !== 'boolean') {
    return { ok: false, error: `${label}完整度标记无效` };
  }

  let coverUrl: string | undefined;
  if (hasOwn(raw, 'coverUrl') && raw.coverUrl !== undefined && raw.coverUrl !== null && raw.coverUrl !== '') {
    if (typeof raw.coverUrl !== 'string') {
      return { ok: false, error: `${label}封面地址格式无效` };
    }
    const trimmedCover = raw.coverUrl.trim();
    if (!isSafeCoverUrl(trimmedCover)) {
      return { ok: false, error: `${label}包含不安全的封面链接，已拒绝导入` };
    }
    coverUrl = trimmedCover;
  }

  let sourceUrl: string | undefined;
  if (hasOwn(raw, 'sourceUrl') && raw.sourceUrl !== undefined && raw.sourceUrl !== null && raw.sourceUrl !== '') {
    if (typeof raw.sourceUrl !== 'string') {
      return { ok: false, error: `${label}来源链接格式无效` };
    }
    const trimmedSource = raw.sourceUrl.trim();
    if (!isSafeHttpUrl(trimmedSource)) {
      return { ok: false, error: `${label}包含不安全的来源链接，已拒绝导入` };
    }
    sourceUrl = trimmedSource;
  }

  const sourceLabelRes = validateOptionalString(raw, 'sourceLabel', `${label}来源说明`);
  if (!sourceLabelRes.ok) return sourceLabelRes;
  const verifiedAtRes = validateOptionalString(raw, 'verifiedAt', `${label}核验时间`);
  if (!verifiedAtRes.ok) return verifiedAtRes;

  let coverSource: CoverSource | undefined;
  if (hasOwn(raw, 'coverSource') && raw.coverSource !== undefined) {
    if (typeof raw.coverSource !== 'string' || !VALID_COVER_SOURCES.includes(raw.coverSource as CoverSource)) {
      return { ok: false, error: `${label}封面来源无效` };
    }
    coverSource = raw.coverSource as CoverSource;
  }

  let coverRightsConfirmed: boolean | undefined;
  if (hasOwn(raw, 'coverRightsConfirmed') && raw.coverRightsConfirmed !== undefined) {
    if (typeof raw.coverRightsConfirmed !== 'boolean') {
      return { ok: false, error: `${label}封面版权确认标记无效` };
    }
    coverRightsConfirmed = raw.coverRightsConfirmed;
  }

  const normalized: Book = {
    id: idRes.value.trim(),
    title: titleRes.value,
    author: authorRes.value,
    press: pressRes.value,
    year: yearRes.value,
    isbn: isbnRes.value,
    desc: descRes.value,
    color: colorRes.value.trim(),
    source: raw.source as BookSource,
    complete: raw.complete,
  };
  if (coverUrl !== undefined) normalized.coverUrl = coverUrl;
  if (sourceLabelRes.value !== undefined) normalized.sourceLabel = sourceLabelRes.value;
  if (sourceUrl !== undefined) normalized.sourceUrl = sourceUrl;
  if (coverSource !== undefined) normalized.coverSource = coverSource;
  if (coverRightsConfirmed !== undefined) normalized.coverRightsConfirmed = coverRightsConfirmed;
  if (verifiedAtRes.value !== undefined) normalized.verifiedAt = verifiedAtRes.value;

  return { ok: true, value: normalized };
}

function validateQuestionFeedback(raw: unknown, label: string): ValidationResult<QuestionFeedback | null> {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (!isPlainObject(raw)) {
    return { ok: false, error: `${label}提问反馈格式无效` };
  }
  if (typeof raw.tone !== 'string' || !VALID_FEEDBACK_TONES.includes(raw.tone as QuestionFeedback['tone'])) {
    return { ok: false, error: `${label}提问反馈类型无效` };
  }
  if (typeof raw.score !== 'number' || !Number.isFinite(raw.score)) {
    return { ok: false, error: `${label}提问反馈分值无效` };
  }
  const titleRes = validateStringField(raw, 'title', `${label}提问反馈标题`, false);
  if (!titleRes.ok) return titleRes;
  const bodyRes = validateStringField(raw, 'body', `${label}提问反馈正文`, false);
  if (!bodyRes.ok) return bodyRes;
  const noteRes = validateStringField(raw, 'note', `${label}提问反馈备注`, false);
  if (!noteRes.ok) return noteRes;

  return {
    ok: true,
    value: {
      tone: raw.tone as QuestionFeedback['tone'],
      score: raw.score,
      title: titleRes.value,
      body: bodyRes.value,
      note: noteRes.value,
    },
  };
}

function validateStory(raw: unknown, label: string): ValidationResult<RecommendationStory | undefined> {
  if (raw === undefined || raw === null) return { ok: true, value: undefined };
  if (!isPlainObject(raw)) {
    return { ok: false, error: `${label}私人故事格式无效` };
  }
  const recommenderRes = validateOptionalString(raw, 'recommender', `${label}推荐人昵称`);
  if (!recommenderRes.ok) return recommenderRes;
  const recipientRes = validateOptionalString(raw, 'recipient', `${label}受推荐人昵称`);
  if (!recipientRes.ok) return recipientRes;
  const feedbackRes = validateOptionalString(raw, 'feedback', `${label}阅读反馈`);
  if (!feedbackRes.ok) return feedbackRes;
  const updatedAtRes = validateOptionalString(raw, 'updatedAt', `${label}故事更新时间`);
  if (!updatedAtRes.ok) return updatedAtRes;

  const story: RecommendationStory = {};
  if (recommenderRes.value !== undefined) story.recommender = recommenderRes.value;
  if (recipientRes.value !== undefined) story.recipient = recipientRes.value;
  if (feedbackRes.value !== undefined) story.feedback = feedbackRes.value;
  if (updatedAtRes.value !== undefined) story.updatedAt = updatedAtRes.value;

  return { ok: true, value: story };
}

function validateBookRecord(raw: unknown, index: number): ValidationResult<BookRecord> {
  const label = `第 ${index + 1} 条记录`;
  if (!isPlainObject(raw)) {
    return { ok: false, error: `${label}不是有效对象` };
  }

  const idRes = validateStringField(raw, 'id', `${label} ID`, true);
  if (!idRes.ok) return idRes;
  const bookRes = validateBook(raw.book, `${label}的书籍`, false);
  if (!bookRes.ok) return bookRes;
  const reasonRes = validateStringField(raw, 'reason', `${label}推荐理由`, false);
  if (!reasonRes.ok) return reasonRes;
  if (typeof raw.hasQ !== 'boolean') {
    return { ok: false, error: `${label}提问开关无效` };
  }
  const questionRes = validateStringField(raw, 'question', `${label}提问内容`, false);
  if (!questionRes.ok) return questionRes;
  const qFbRes = validateQuestionFeedback(raw.qFeedback, label);
  if (!qFbRes.ok) return qFbRes;

  if (typeof raw.score !== 'number' || !Number.isFinite(raw.score)) {
    return { ok: false, error: `${label}分值无效` };
  }
  if (typeof raw.qScore !== 'number' || !Number.isFinite(raw.qScore)) {
    return { ok: false, error: `${label}提问分值无效` };
  }
  if (typeof raw.recipient !== 'string' || !VALID_RECIPIENTS.includes(raw.recipient as RecipientType)) {
    return { ok: false, error: `${label}推荐对象无效` };
  }
  if (!isAnnualTheme(raw.theme)) {
    return { ok: false, error: `${label}活动主题无效` };
  }
  const dateRes = validateStringField(raw, 'date', `${label}日期`, true);
  if (!dateRes.ok) return dateRes;
  if (!isValidDateString(dateRes.value.trim())) {
    return { ok: false, error: `${label}日期格式应为 YYYY-MM-DD` };
  }
  if (raw.realm !== null && typeof raw.realm !== 'string') {
    return { ok: false, error: `${label}境界字段无效` };
  }
  if (typeof raw.eventGranted !== 'boolean') {
    return { ok: false, error: `${label}活动荣誉标记无效` };
  }
  if (typeof raw.sample !== 'boolean') {
    return { ok: false, error: `${label}示例标记无效` };
  }

  const storyRes = validateStory(raw.story, label);
  if (!storyRes.ok) return storyRes;

  const record: BookRecord = {
    id: idRes.value.trim(),
    book: bookRes.value,
    reason: reasonRes.value,
    hasQ: raw.hasQ,
    question: questionRes.value,
    qFeedback: qFbRes.value,
    score: raw.score,
    qScore: raw.qScore,
    recipient: raw.recipient as RecipientType,
    theme: normalizedTheme(raw.theme as AnnualTheme),
    date: dateRes.value.trim(),
    realm: raw.realm,
    eventGranted: raw.eventGranted,
    sample: raw.sample,
  };
  if (storyRes.value !== undefined) {
    record.story = storyRes.value;
  }

  return { ok: true, value: record };
}

function validateDraft(raw: unknown): ValidationResult<Draft | null> {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (!isPlainObject(raw)) {
    return { ok: false, error: '草稿字段格式无效' };
  }
  if (!isAnnualTheme(raw.theme)) {
    return { ok: false, error: '草稿活动主题无效' };
  }
  if (
    raw.recipient !== null &&
    (typeof raw.recipient !== 'string' || !VALID_RECIPIENTS.includes(raw.recipient as RecipientType))
  ) {
    return { ok: false, error: '草稿推荐对象无效' };
  }

  let book: Book | null = null;
  if (raw.book !== null) {
    const bookRes = validateBook(raw.book, '草稿中的书籍', true);
    if (!bookRes.ok) return bookRes;
    book = bookRes.value;
  }

  if (typeof raw.bookVerified !== 'boolean') {
    return { ok: false, error: '草稿书籍核验标记无效' };
  }
  const reasonRes = validateStringField(raw, 'reason', '草稿推荐理由', false);
  if (!reasonRes.ok) return reasonRes;
  if (typeof raw.hasQ !== 'boolean') {
    return { ok: false, error: '草稿提问开关无效' };
  }
  const questionRes = validateStringField(raw, 'question', '草稿提问内容', false);
  if (!questionRes.ok) return questionRes;
  const intentRes = validateOptionalString(raw, 'intentText', '草稿意图文本');
  if (!intentRes.ok) return intentRes;
  const updatedAtRes = validateStringField(raw, 'updatedAt', '草稿更新时间', true);
  if (!updatedAtRes.ok) return updatedAtRes;

  const draft: Draft = {
    theme: normalizedTheme(raw.theme as AnnualTheme),
    recipient: raw.recipient as RecipientType | null,
    book,
    bookVerified: raw.bookVerified,
    reason: reasonRes.value,
    hasQ: raw.hasQ,
    question: questionRes.value,
    updatedAt: updatedAtRes.value,
  };
  if (intentRes.value !== undefined) draft.intentText = intentRes.value;

  return { ok: true, value: draft };
}

function sanitizeBookUrls(book: Book): Book {
  const next: Book = { ...book };
  if (typeof next.coverUrl === 'string') {
    if (!isSafeCoverUrl(next.coverUrl)) {
      delete next.coverUrl;
    }
  }
  if (typeof next.sourceUrl === 'string') {
    if (!isSafeHttpUrl(next.sourceUrl)) {
      delete next.sourceUrl;
    }
  }
  if (typeof next.color !== 'string' || !isSafeHexColor(next.color)) {
    next.color = '#3A424B';
  }
  return next;
}

export function sanitizeRecordUrls(record: BookRecord): BookRecord {
  if (!record || typeof record !== 'object' || !record.book) return record;
  return {
    ...record,
    book: sanitizeBookUrls(record.book),
  };
}

export function sanitizeDraftUrls(draft: Draft | null): Draft | null {
  if (!draft || typeof draft !== 'object') return null;
  if (!draft.book) return draft;
  return {
    ...draft,
    book: sanitizeBookUrls(draft.book),
  };
}

export type BackupParseResult =
  | { ok: true; payload: BookRecsBackupPayload }
  | { ok: false; error: string };

export function parseBackupJson(rawText: string): BackupParseResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: '备份文件内容为空' };
  }
  if (rawText.length > MAX_BACKUP_FILE_BYTES) {
    return { ok: false, error: '备份文件超过 10 MB 上限，已拒绝导入' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'JSON 格式无法解析，请确认选择了有效的备份文件' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: '备份文件根节点必须是 JSON 对象' };
  }
  if (parsed.format !== BACKUP_FORMAT) {
    return { ok: false, error: `不支持的备份格式，仅支持 ${BACKUP_FORMAT}` };
  }
  if (typeof parsed.exportedAt !== 'string' || !parsed.exportedAt.trim()) {
    return { ok: false, error: '备份文件缺少有效的 exportedAt 时间戳' };
  }
  if (!Array.isArray(parsed.records)) {
    return { ok: false, error: '备份文件的 records 字段必须是数组' };
  }
  if (
    typeof parsed.recordCount !== 'number' ||
    !Number.isInteger(parsed.recordCount) ||
    parsed.recordCount < 0 ||
    parsed.recordCount !== parsed.records.length
  ) {
    return { ok: false, error: '备份文件的 recordCount 与记录数量不一致' };
  }

  const records: BookRecord[] = [];
  for (let i = 0; i < parsed.records.length; i++) {
    const recRes = validateBookRecord(parsed.records[i], i);
    if (!recRes.ok) {
      return { ok: false, error: recRes.error };
    }
    records.push(recRes.value);
  }

  const draftRes = validateDraft(parsed.draft);
  if (!draftRes.ok) {
    return { ok: false, error: draftRes.error };
  }

  return {
    ok: true,
    payload: {
      format: BACKUP_FORMAT,
      exportedAt: parsed.exportedAt,
      recordCount: records.length,
      records,
      draft: draftRes.value,
    },
  };
}

export function previewBackupMerge(
  payload: BookRecsBackupPayload,
  existingRecords: BookRecord[],
  existingDraft: Draft | null
): BackupMergePreview {
  const existingIds = new Set(existingRecords.map((r) => r.id));
  const seenImportIds = new Set<string>();
  const recordsToAdd: BookRecord[] = [];

  let validRealCount = 0;
  let duplicateExistingCount = 0;
  let duplicateInFileCount = 0;
  let skippedSampleCount = 0;

  for (const rec of payload.records) {
    if (rec.sample) {
      skippedSampleCount += 1;
      continue;
    }
    validRealCount += 1;
    if (existingIds.has(rec.id)) {
      duplicateExistingCount += 1;
      continue;
    }
    if (seenImportIds.has(rec.id)) {
      duplicateInFileCount += 1;
      continue;
    }
    seenImportIds.add(rec.id);
    recordsToAdd.push(rec);
  }

  const existingHasDraft = existingDraft !== null;
  const backupHasDraft = hasMeaningfulDraft(payload.draft);
  const willRestoreDraft = !existingHasDraft && backupHasDraft;

  return {
    format: payload.format,
    exportedAt: payload.exportedAt,
    totalInBackup: payload.records.length,
    validRealCount,
    toImportCount: recordsToAdd.length,
    duplicateExistingCount,
    duplicateInFileCount,
    duplicateTotalCount: duplicateExistingCount + duplicateInFileCount,
    skippedSampleCount,
    backupHasDraft,
    existingHasDraft,
    willRestoreDraft,
    recordsToAdd,
    draftToRestore: willRestoreDraft ? payload.draft : null,
  };
}

export function mergeBackupRecords(
  existingRecords: BookRecord[],
  existingDraft: Draft | null,
  preview: BackupMergePreview
): BackupMergeResult {
  const existingIds = new Set(existingRecords.map((r) => r.id));
  const seen = new Set<string>();
  const freshRecords: BookRecord[] = [];
  let extraDuplicateCount = 0;

  for (const rec of preview.recordsToAdd) {
    if (rec.sample) continue;
    if (existingIds.has(rec.id) || seen.has(rec.id)) {
      extraDuplicateCount += 1;
      continue;
    }
    seen.add(rec.id);
    freshRecords.push(rec);
  }

  const canRestoreDraft = existingDraft === null && hasMeaningfulDraft(preview.draftToRestore);

  return {
    records: [...existingRecords, ...freshRecords],
    draft: canRestoreDraft ? preview.draftToRestore : existingDraft,
    addedCount: freshRecords.length,
    skippedDuplicateCount: preview.duplicateTotalCount + extraDuplicateCount,
    skippedSampleCount: preview.skippedSampleCount,
    draftRestored: canRestoreDraft,
  };
}

export type PersistResult = { ok: true } | { ok: false; error: string };

export function persistMergedBackup(
  storage: BackupStorageLike,
  recordsKey: string,
  draftKey: string,
  merged: BackupMergeResult
): PersistResult {
  let prevRecordsRaw: string | null = null;
  let prevDraftRaw: string | null = null;
  let wroteRecords = false;
  let wroteDraft = false;

  try {
    prevRecordsRaw = storage.getItem(recordsKey);
    prevDraftRaw = storage.getItem(draftKey);
    const nextRecordsJson = JSON.stringify(merged.records);
    storage.setItem(recordsKey, nextRecordsJson);
    wroteRecords = true;

    if (merged.draftRestored && merged.draft) {
      const nextDraftJson = JSON.stringify(merged.draft);
      storage.setItem(draftKey, nextDraftJson);
      wroteDraft = true;
    }

    return { ok: true };
  } catch (err) {
    // Roll back so partial writes never corrupt existing local records or draft.
    try {
      if (wroteDraft) {
        if (prevDraftRaw === null) {
          storage.removeItem(draftKey);
        } else {
          storage.setItem(draftKey, prevDraftRaw);
        }
      }
      if (wroteRecords) {
        if (prevRecordsRaw === null) {
          storage.removeItem(recordsKey);
        } else {
          storage.setItem(recordsKey, prevRecordsRaw);
        }
      }
    } catch {
      // Ignore secondary rollback failures.
    }

    if (isQuotaExceededError(err)) {
      return {
        ok: false,
        error: '本地存储空间不足，未写入任何导入数据，原有记录与草稿保持不变。建议先精简过大的封面图片后再试。',
      };
    }
    return {
      ok: false,
      error: '写入本地存储失败，未修改原有记录与草稿。请检查浏览器存储权限后重试。',
    };
  }
}

export function buildBackupPayload(
  records: BookRecord[],
  draft: Draft | null,
  exportedAt = new Date().toISOString()
): BookRecsBackupPayload {
  return {
    format: BACKUP_FORMAT,
    exportedAt,
    recordCount: records.length,
    records,
    draft,
  };
}

export function downloadJsonBackup(records: BookRecord[], draft: Draft | null): string {
  const payload = buildBackupPayload(records, draft);
  const datePart = payload.exportedAt.slice(0, 10);
  const filename = `jianbook-backup-${datePart}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
