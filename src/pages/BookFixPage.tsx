import React, { useRef, useState } from 'react';
import { ArrowLeft, Camera, Trash2, Upload } from 'lucide-react';
import type { Book } from '../types';
import { compressCoverImage, pickCoverColor } from '../services/bookSearch';
import { BookCover } from '../components/BookCover';

interface BookFixPageProps {
  book: Book;
  onConfirm: (updated: Book) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const BookFixPage: React.FC<BookFixPageProps> = ({
  book,
  onConfirm,
  onBack,
  onToast,
}) => {
  const [title, setTitle] = useState(book.title || '');
  const [author, setAuthor] = useState(book.author || '');
  const [press, setPress] = useState(book.press || '');
  const [year, setYear] = useState(book.year || '');
  const [isbn, setIsbn] = useState(book.isbn || '');
  const [coverUrl, setCoverUrl] = useState<string | undefined>(book.coverUrl);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const reqOK = Boolean(title.trim() && author.trim() && press.trim());
  const previewBook: Book = {
    ...book,
    title: title.trim() || '书名',
    author: author.trim() || '作者',
    press: press.trim(),
    year: year.trim(),
    isbn: isbn.trim(),
    coverUrl,
    color: book.color || pickCoverColor(title + author),
  };

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('请选择图片文件');
      return;
    }
    try {
      setUploading(true);
      const dataUrl = await compressCoverImage(file);
      setCoverUrl(dataUrl);
      onToast('封面照片已添加');
    } catch {
      onToast('图片处理失败，请换一张重试');
    } finally {
      setUploading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reqOK) {
      onToast('书名、作者、出版社三项填好就行，其余可以留空');
      return;
    }
    onConfirm({
      ...book,
      title: title.trim(),
      author: author.trim(),
      press: press.trim(),
      year: year.trim(),
      isbn: isbn.trim(),
      coverUrl,
      color: book.color || pickCoverColor(title.trim() + author.trim()),
      complete: true,
    });
  }

  return (
    <div className="page-shell">
      <div className="back-bar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={16} />
          返回
        </button>
        <span className="step-indicator">确认书籍信息</span>
      </div>

      <h1 className="page-title">补全这本书的信息</h1>
      <p className="page-desc">
        书名、作者、出版社是确认「哪一本书、哪个版本」的最小组合。其余字段和封面都可以留空。
      </p>

      <form onSubmit={handleSubmit} style={{ marginTop: 26 }}>
        <div
          className="card"
          style={{ padding: 24, display: 'flex', gap: 24, alignItems: 'center', marginBottom: 24, flexWrap: 'wrap' }}
        >
          <BookCover book={previewBook} width={88} height={124} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>书籍封面（选填）</div>
            <p style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.6, marginBottom: 14 }}>
              如果接口没带封面，可以上传图片或直接用手机拍书封；不上传也会自动生成简洁的排版封面。
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => cameraInputRef.current?.click()}
                disabled={uploading}
              >
                <Camera size={15} />
                拍照
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                <Upload size={15} />
                {uploading ? '处理中…' : '上传图片'}
              </button>
              {coverUrl && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCoverUrl(undefined)}
                >
                  <Trash2 size={14} />
                  移除封面
                </button>
              )}
            </div>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              hidden
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              hidden
            />
          </div>
        </div>

        <div className="card" style={{ padding: 26 }}>
          <div className="field">
            <label className="field-label">
              书名 <span className="field-req">*</span>
            </label>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：也许你该找个人聊聊"
            />
          </div>

          <div className="field">
            <label className="field-label">
              作者 <span className="field-req">*</span>
            </label>
            <input
              className="input"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="例如：洛莉·戈特利布"
            />
          </div>

          <div className="field">
            <label className="field-label">
              出版社 <span className="field-req">*</span>
              <span className="field-hint">用于区分同名书的版本</span>
            </label>
            <input
              className="input"
              value={press}
              onChange={(e) => setPress(e.target.value)}
              placeholder="例如：北京联合出版公司"
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              margin: '24px 0 20px',
              color: 'var(--ink-3)',
              fontSize: 12,
            }}
          >
            <span style={{ flex: 1, height: 1, background: 'var(--line)' }} />
            <span>以下选填，可留空</span>
            <span style={{ flex: 1, height: 1, background: 'var(--line)' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="field-label">出版年</label>
              <input
                className="input"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="选填"
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="field-label">ISBN</label>
              <input
                className="input"
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                placeholder="选填"
              />
            </div>
          </div>
        </div>

        <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            取消
          </button>
          <button type="submit" className="btn btn-primary btn-lg" disabled={!reqOK}>
            确认书籍，继续写推荐
          </button>
        </div>
      </form>
    </div>
  );
};
