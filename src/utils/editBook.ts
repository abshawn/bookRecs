import type { BackupStorageLike, Book, BookRecord } from '../types';

export type BookMetadataEdit = Pick<Book, 'title' | 'author' | 'press'>;

type EditResult =
  | { ok: true; record: BookRecord; records: BookRecord[] }
  | { ok: false; error: string };

// Only update the selected recommendation. The same book can have separate
// stories over time; its ID, cover/provenance, and every other record stay intact.
export function persistBookMetadataEdit(
  storage: Pick<BackupStorageLike, 'getItem' | 'setItem'>,
  key: string,
  records: BookRecord[],
  id: string,
  edit: BookMetadataEdit
): EditResult {
  const title = edit.title.trim();
  const author = edit.author.trim();
  const press = edit.press.trim();
  if (!title || !author || !press) {
    return { ok: false, error: '书名、作者、出版社三项不能为空。' };
  }

  const matches = records.filter(record => record.id === id);
  if (matches.length !== 1 || matches[0].sample) {
    return { ok: false, error: '找不到可编辑的原荐书记录，请返回档案重试。' };
  }

  const original = matches[0];
  const record = {
    ...original,
    book: { ...original.book, title, author, press, complete: true },
  };
  const nextRecords = records.map(item => item.id === id ? record : item);

  // Persist first; don't show a changed card until local storage accepts it.
  // Guard a stale tab from accidentally overwriting another tab's archive.
  try {
    const raw = storage.getItem(key);
    if (raw === null || JSON.stringify(JSON.parse(raw)) !== JSON.stringify(records)) {
      return { ok: false, error: '档案已在其他页面修改或清除，请刷新后再编辑。' };
    }
    storage.setItem(key, JSON.stringify(nextRecords));
  } catch {
    return { ok: false, error: '未能保存修改，原记录未变；请检查本地存储后重试。' };
  }
  return { ok: true, record, records: nextRecords };
}
