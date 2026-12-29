import type { BookRecord, Draft } from '../types';

export interface BookRecsBackupPayload {
  format: 'jianbook_backup_v1';
  exportedAt: string;
  recordCount: number;
  records: BookRecord[];
  draft: Draft | null;
}

export function buildBackupPayload(
  records: BookRecord[],
  draft: Draft | null,
  exportedAt = new Date().toISOString()
): BookRecsBackupPayload {
  return {
    format: 'jianbook_backup_v1',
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
