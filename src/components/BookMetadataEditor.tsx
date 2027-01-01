import React, { useId, useState } from 'react';
import { Pencil } from 'lucide-react';
import type { Book } from '../types';
import type { BookMetadataEdit } from '../utils/editBook';

interface Props {
  book: Book;
  disabled?: boolean;
  onSave: (edit: BookMetadataEdit) => string | null;
}

export function BookMetadataEditor({ book, disabled, onSave }: Props) {
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState<BookMetadataEdit>({ title: '', author: '', press: '' });
  const [error, setError] = useState('');
  const id = useId();

  function open() {
    setFields({ title: book.title, author: book.author, press: book.press });
    setError('');
    setEditing(true);
  }

  function update(field: keyof BookMetadataEdit, value: string) {
    setFields(previous => ({ ...previous, [field]: value }));
    setError('');
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const result = onSave(fields);
    if (result) {
      setError(result);
      return;
    }
    setEditing(false);
    setError('');
  }

  if (!editing) return (
    <button type="button" className="btn btn-secondary btn-sm" disabled={disabled} onClick={open}>
      <Pencil size={15} /> 编辑书籍信息
    </button>
  );

  return (
    <form onSubmit={submit} aria-label="编辑书籍信息" style={{ display: 'grid', gap: 12, width: '100%', minWidth: 0 }}>
      <strong style={{ fontSize: 14 }}>编辑书籍信息</strong>
      <p style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.6, margin: 0 }}>
        修改原档案，不会新增荐书记录。保存后可重新生成图片，原来的推荐理由、日期、封面和私人故事保持不变。
      </p>
      {([['title', '书名'], ['author', '作者'], ['press', '出版社']] as const).map(([key, label]) => (
        <div key={key}>
          <label className="field-label" htmlFor={id + key}>{label} <span className="field-req">*</span></label>
          <input id={id + key} className="input" value={fields[key]} disabled={disabled}
            onChange={event => update(key, event.target.value)} required aria-required="true" />
        </div>
      ))}
      {error && <p role="alert" style={{ fontSize: 13, color: 'var(--seal)', margin: 0 }}>{error}</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>取消</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={disabled}>保存修改</button>
      </div>
    </form>
  );
}
