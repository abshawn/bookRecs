import { themeLabel } from '../config/activities';
import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';
import type { AnnualTheme, Book, RecipientType } from '../types';
import { hasRealText } from '../rules/evaluation';
import { BookCover } from '../components/BookCover';
import { Toggle } from '../components/Toggle';

interface ComposePageProps {
  book: Book;
  bookVerified: boolean;
  recipient: RecipientType | null;
  theme: AnnualTheme;
  reason: string;
  hasQ: boolean;
  question: string;
  onChangeReason: (v: string) => void;
  onToggleQ: () => void;
  onChangeQuestion: (v: string) => void;
  onChangeBook: () => void;
  onFixBook: () => void;
  onSubmit: () => void;
  onBack: () => void;
}

export const ComposePage: React.FC<ComposePageProps> = ({
  book,
  bookVerified,
  recipient,
  theme,
  reason,
  hasQ,
  question,
  onChangeReason,
  onToggleQ,
  onChangeQuestion,
  onChangeBook,
  onFixBook,
  onSubmit,
  onBack,
}) => {
  const canSubmit = hasRealText(reason);

  return (
    <div className="page-shell">
      <div className="back-bar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={16} />
          返回选书
        </button>
        <span className="step-indicator">第 3 步 · 写推荐</span>
      </div>

      {/* 顶部书籍信息卡 */}
      <div className="card" style={{ padding: 18, marginBottom: 24 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <BookCover book={book} width={48} height={68} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 17, fontWeight: 700 }}>
              {book.title}
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>
              {book.author || '作者待补充'}
              {book.press ? ` · ${book.press}` : ''}
              {book.year ? `（${book.year}）` : ''}
            </div>
            {(book.sourceLabel || book.sourceUrl) && (
              <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {book.sourceLabel && <span>来源：{book.sourceLabel}</span>}
                {book.sourceUrl && /^https?:\/\//i.test(book.sourceUrl) && (
                  <a
                    href={book.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--blue)', display: 'inline-flex', alignItems: 'center', gap: 3, textDecoration: 'none' }}
                  >
                    打开原页面
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>
            )}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
              <span className="chip">推荐给「{recipient || '自己'}」</span>
              {theme && <span className="chip amber">{themeLabel(theme)}</span>}
              {bookVerified && book.complete ? (
                <span className="chip pine">
                  <CheckCircle2 size={12} />
                  版本已确认
                </span>
              ) : (
                <button
                  type="button"
                  className="chip amber clickable"
                  onClick={onFixBook}
                >
                  <AlertCircle size={12} />
                  信息待补充 / 点击编辑
                </button>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onChangeBook}>
              换一本书
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onFixBook}>
              补封面/信息
            </button>
          </div>
        </div>
      </div>

      <h1 className="page-title">写下你的推荐理由</h1>
      <p className="page-desc">
        不用写读后感，也不用凑字数——像给朋友说心里话一样，说说它为什么值得读。草稿会自动保存，换书也不丢失已写内容。
      </p>

      <div className="card" style={{ padding: 26, marginTop: 22 }}>
        <div className="field" style={{ marginBottom: 14 }}>
          <label className="field-label">
            为什么推荐这本书？ <span className="field-req">*</span>
          </label>
          <textarea
            className="textarea"
            value={reason}
            onChange={(e) => onChangeReason(e.target.value)}
            placeholder={
              '用自己的话说就好。比如：\n· 这本书的哪个观点改变了你的看法？\n· 它让你想起了哪段经历？\n· 为什么它特别适合你推荐的这个人？'
            }
            autoFocus
          />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: 8,
              fontSize: 12.5,
              color: 'var(--ink-3)',
              gap: 12,
            }}
          >
            <span>一句话也可以，不设字数门槛</span>
            <span>
              {reason.length} 字{reason.trim() ? ' · 草稿已自动保存' : ''}
            </span>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 20, marginTop: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            gap: 12,
          }}
          onClick={onToggleQ}
        >
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 600 }}>再加一个值得思考的问题</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>
              选做 · 让收到推荐的人顺着你的问题停下来想一想，不填也完全没问题
            </div>
          </div>
          <Toggle on={hasQ} onToggle={onToggleQ} label="开关推荐提问" />
        </div>

        {hasQ && (
          <div style={{ marginTop: 16 }}>
            <textarea
              className="textarea"
              style={{ minHeight: 96 }}
              value={question}
              onChange={(e) => onChangeQuestion(e.target.value)}
              placeholder="例如：读完这本书，你会重新审视自己最近正在做的哪一个决定？"
            />
          </div>
        )}
      </div>

      <div style={{ marginTop: 26, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>
          提交后先做基本有效性检查，再给出温和反馈
        </span>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={onSubmit}
          disabled={!canSubmit}
        >
          提交反馈检查
          <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
};
