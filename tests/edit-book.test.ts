import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { BookRecord, Draft } from '../src/types';
import { persistBookMetadataEdit } from '../src/utils/editBook.ts';
import { buildBackupPayload, parseBackupJson, previewBackupMerge, mergeBackupRecords } from '../src/utils/backup.ts';

const record: BookRecord = {
  id: 'r1',
  book: {
    id: 'b1', title: '测试书', author: '作者', press: '出版社', year: '2025', isbn: '',
    desc: '简介', color: '#abc', source: 'screenshot', complete: true,
    sourceLabel: '页面截图', coverUrl: 'data:image/jpeg;base64,AAAA', coverSource: 'screenshot_crop',
    coverRightsConfirmed: true, verifiedAt: '2026-12-30T00:00:00Z'
  },
  reason: '合成的测试理由', hasQ: true, question: '如何应用？',
  qFeedback: { tone: 'praise', score: 85, title: '测试', body: '反馈', note: '备注' },
  score: 80, qScore: 85, recipient: '孩子', theme: '2027', date: '2026-12-30',
  realm: '炼气', eventGranted: true, sample: false,
  story: { recommender: '测试昵称', recipient: '测试对象', feedback: '测试反馈' }
};
const another: BookRecord = { ...record, id: 'r2', date: '2027-01-01' };
const draft: Draft = { theme: null, recipient: '孩子', book: record.book, bookVerified: true,
  reason: '未完成草稿', hasQ: false, question: '', updatedAt: '2027-01-01T00:00:00Z' };
const edit = { title: ' 测试书新版 ', author: ' 修正作者 ', press: ' 修正出版社 ' };

function makeStorage(records: BookRecord[]) {
  const data = new Map([['records', JSON.stringify(records)], ['draft', JSON.stringify(draft)]]);
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
}

describe('editing a published book', () => {
  it('preserves the original IDs, dates, story, activity, cover rights, question, scores and separate record', () => {
    const source = [record, another];
    const storage = makeStorage(source);
    const result = persistBookMetadataEdit(storage, 'records', source, record.id, edit);
    assert.equal(result.ok, true);
    if (!result.ok) throw new Error(result.error);
    const expected = { ...record, book: { ...record.book, title: '测试书新版', author: '修正作者', press: '修正出版社' } };
    assert.deepEqual(result.records, [expected, another]);
    assert.deepEqual(JSON.parse(storage.data.get('records')!), [expected, another]);
    assert.deepEqual(JSON.parse(storage.data.get('draft')!), draft);
    assert.equal(record.book.title, '测试书');
    assert.equal(result.records[1], another);
    assert.equal(result.record.id, record.id);
    const backup = parseBackupJson(JSON.stringify(buildBackupPayload(result.records, draft)));
    assert.equal(backup.ok, true);
    if (!backup.ok) throw new Error(backup.error);
    assert.equal(backup.payload.records[0].book.title, '测试书新版');
    const existing = result.records;
    const originalBackup = buildBackupPayload(source, draft);
    const merged = mergeBackupRecords(existing, draft, previewBackupMerge(originalBackup, existing, draft));
    assert.deepEqual(merged.records, existing); // older backups never undo the edit
    const restored = mergeBackupRecords([], null, previewBackupMerge(backup.payload, [], null));
    assert.deepEqual(restored.records, existing);
  });
  it('rejects empty fields, samples, missing or duplicate IDs without writes', () => {
    for (const test of [
      { records: [record], id: record.id, edit: { ...edit, title: '  ' } },
      { records: [record], id: record.id, edit: { ...edit, author: '' } },
      { records: [record], id: record.id, edit: { ...edit, press: '' } },
      { records: [{ ...record, sample: true }], id: record.id, edit },
      { records: [record], id: 'not-found', edit },
      { records: [record, record], id: record.id, edit },
    ]) {
      const storage = makeStorage(test.records);
      const before = [...storage.data];
      assert.equal(persistBookMetadataEdit(storage, 'records', test.records, test.id, test.edit).ok, false);
      assert.deepEqual([...storage.data], before);
    }
  });
  it('fails closed on storage refusal and a stale archive in another tab', () => {
    const storage = makeStorage([record]);
    const before = [...storage.data];
    const refusing = { ...storage, setItem() { throw new Error('quota'); } };
    assert.equal(persistBookMetadataEdit(refusing, 'records', [record], record.id, edit).ok, false);
    assert.deepEqual([...storage.data], before);
    storage.setItem('records', JSON.stringify([record, another]));
    assert.equal(persistBookMetadataEdit(storage, 'records', [record], record.id, edit).ok, false);
    assert.deepEqual(JSON.parse(storage.data.get('records')!), [record, another]);
  });
});
