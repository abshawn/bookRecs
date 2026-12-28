import React, { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Plus, Search, X } from 'lucide-react';
import type { AnnualTheme, Book, RecipientType } from '../types';
import { searchBooks, STARTER_BOOKS } from '../services/bookSearch';
import { BookCover } from '../components/BookCover';

interface BookSearchPageProps {
  recipient: RecipientType | null;
  theme: AnnualTheme;
  onPickBook: (book: Book) => void;
  onManualAdd: (initialTitle: string) => void;
  onBack: () => void;
}

export const BookSearchPage: React.FC<BookSearchPageProps> = ({
  recipient,
  theme,
  onPickBook,
  onManualAdd,
  onBack,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Book[]>(STARTER_BOOKS);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [apiStatus, setApiStatus] = useState<'idle' | 'ok' | 'empty' | 'error'>('idle');

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(STARTER_BOOKS);
      setLoading(false);
      setNotice(null);
      setApiStatus('idle');
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setNotice(null);
      const res = await searchBooks(trimmed, controller.signal);
      if (controller.signal.aborted) return;
      setResults(res.books);
      setApiStatus(res.apiStatus);
      setNotice(res.message || null);
      setLoading(false);
    }, 380);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="page-shell wide">
      <div className="back-bar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={16} />
          返回
        </button>
        <span className="step-indicator">第 2 步 · 选书</span>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <span className="chip">推荐给「{recipient || '自己'}」</span>
        {theme && <span className="chip amber">参与 {theme} 年度荐书</span>}
      </div>

      <h1 className="page-title">找到你想推荐的那本书</h1>
      <p className="page-desc">
        优先在线检索书名、作者、出版社与封面图（Open Library 公开接口 + 本地精选）。搜不到也没关系，随时可以手动输入并拍照上传封面。
      </p>

      <div className="search-bar">
        <Search size={18} color="#848075" />
        <input
          className="search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="输入书名、作者或 ISBN（例如：三体、Sapiens、王小波）"
          autoFocus
        />
        {loading && <Loader2 size={16} color="#848075" style={{ animation: 'spin 0.8s linear infinite' }} />}
        {query && !loading && (
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: 4 }}
            onClick={() => setQuery('')}
            aria-label="清空搜索"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="section-label" style={{ marginTop: 18 }}>
        <span>
          {query.trim()
            ? loading
              ? '正在检索书目…'
              : `搜索结果（${results.length}）`
            : '常用精选好书（也可在上方直接搜索更多）'}
        </span>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => onManualAdd(query.trim())}
        >
          <Plus size={14} />
          手动添加 / 拍封面
        </button>
      </div>

      {notice && (
        <div
          className="card"
          style={{
            padding: '12px 16px',
            marginBottom: 14,
            background: 'var(--amber-bg)',
            borderColor: 'var(--amber-line)',
            fontSize: 13.5,
            color: 'var(--amber)',
          }}
        >
          {notice}
        </div>
      )}

      {results.length > 0 ? (
        <div className="book-list">
          {results.map((b) => (
            <button key={b.id} className="book-item" onClick={() => onPickBook(b)}>
              <BookCover book={b} width={60} height={84} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                  <div
                    style={{
                      fontFamily: 'var(--serif)',
                      fontSize: 16,
                      fontWeight: 700,
                      color: 'var(--ink)',
                      lineHeight: 1.35,
                    }}
                  >
                    {b.title}
                  </div>
                  <span
                    className={`chip ${b.complete ? 'pine' : 'amber'}`}
                    style={{ fontSize: 11, flexShrink: 0 }}
                  >
                    {b.complete ? '即选即写' : '先补信息'}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 4 }}>
                  {b.author || '作者待补充'}
                  {b.press ? ` · ${b.press}` : ' · 出版社待补充'}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--ink-3)',
                    marginTop: 6,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {b.desc}
                </div>
                {b.source === 'openlibrary' && (
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 5 }}>
                    来源：Open Library{b.coverUrl ? ' · 含封面图' : ' · 无封面图（可拍照补）'}
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      ) : !loading && apiStatus !== 'idle' ? (
        <div className="card" style={{ padding: '40px 24px', textAlign: 'center', marginTop: 12 }}>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
            没找到《{query.trim()}》
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--ink-2)', marginBottom: 20 }}>
            接口没命中时，手动输入书名、作者、出版社，再拍一张书封照片就可以继续。
          </p>
          <button className="btn btn-primary" onClick={() => onManualAdd(query.trim())}>
            <Plus size={16} />
            手动补充书籍信息
          </button>
        </div>
      ) : null}
    </div>
  );
};
