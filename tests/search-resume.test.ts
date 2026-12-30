import test from 'node:test';
import assert from 'node:assert/strict';
import { SEARCH_RESUME_KEY, SEARCH_RESUME_TTL, saveSearchResume, loadSearchResume, clearSearchResume } from '../src/utils/searchResume.ts';
import type { SearchResume } from '../src/utils/searchResume.ts';

const sample: SearchResume = {
  query: '纳瓦尔宝典（修订版）',
  recipient: '孩子',
  theme: { id: 'new-year-2027', title: '2027 新年荐书' },
  intentText: '把《纳瓦尔宝典》送给儿子，因为想和他讨论选择',
  reason: '因为想和他讨论选择',
  hasQ: true,
  question: '哪些事情值得长期投入？',
};
const now = 1_800_000_000_000;
function storage() {
  const data = new Map<string, string>([['jianbook_records_v1', 'old records'], ['jianbook_draft_v1', 'old draft']]);
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
}

test('lookup checkpoint restores actual query, recipient, theme and intent without overwriting draft or archive', () => {
  const s = storage();
  assert.equal(saveSearchResume(s, { ...sample, screenshot: 'raw-secret-image' } as SearchResume, now), true);
  assert.deepEqual(loadSearchResume(s, now + 1_000), sample);
  assert.equal(s.getItem('jianbook_records_v1'), 'old records');
  assert.equal(s.getItem('jianbook_draft_v1'), 'old draft');
  assert(!s.getItem(SEARCH_RESUME_KEY)?.includes('raw-secret-image'));
  assert.equal(saveSearchResume(s, { ...sample, query: '另一版本' }, now + 2_000), true);
  assert.equal(loadSearchResume(s, now + 2_000)?.query, '另一版本');
});

test('explicit departure clears checkpoint separately from draft and archive', () => {
  const s = storage();
  saveSearchResume(s, sample, now);
  clearSearchResume(s);
  assert.equal(loadSearchResume(s, now), null);
  assert.equal(s.getItem('jianbook_draft_v1'), 'old draft');
  assert.equal(s.getItem('jianbook_records_v1'), 'old records');
});

test('expired, malformed and invalid recipient checkpoints never send user into stale flow', () => {
  const s = storage();
  saveSearchResume(s, sample, now);
  assert.equal(loadSearchResume(s, now + SEARCH_RESUME_TTL), null);
  assert.equal(s.getItem(SEARCH_RESUME_KEY), null);
  s.setItem(SEARCH_RESUME_KEY, '{broken');
  assert.equal(loadSearchResume(s, now), null);
  assert.equal(s.getItem(SEARCH_RESUME_KEY), null);
  s.setItem(SEARCH_RESUME_KEY, JSON.stringify({ ...sample, recipient: 'unknown', savedAt: now }));
  assert.equal(loadSearchResume(s, now), null);
});

test('storage failure degrades safely without throwing', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  assert.equal(saveSearchResume(blocked, sample, now), false);
  assert.equal(loadSearchResume(blocked, now), null);
  assert.doesNotThrow(() => clearSearchResume(blocked));
});
