import React from 'react';
import type { BookRecord, CardPaperStyle } from '../types';
import { BookCover } from './BookCover';

interface RecommendCardProps {
  record: BookRecord;
  paperStyle: CardPaperStyle;
  showQuestion: boolean;
  showHonor: boolean;
  cardRef?: React.RefObject<HTMLElement>;
}

export const RecommendCard: React.FC<RecommendCardProps> = ({
  record,
  paperStyle,
  showQuestion,
  showHonor,
  cardRef,
}) => {
  const { book } = record;

  return (
    <article
      ref={cardRef}
      className={`rec-card ${paperStyle}`}
      aria-label={`《${book.title}》荐书卡，推荐给${record.recipient}`}
    >
      <div className="rec-card-top">
        <BookCover book={book} width={86} height={120} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="rec-card-title">{book.title}</div>
          <div className="rec-card-meta">
            {book.author}
            {book.press ? ` · ${book.press}` : ''}
            {book.year ? `（${book.year}）` : ''}
          </div>
          <div className="rec-card-tags">
            <span className="rec-card-tag">推荐给「{record.recipient}」</span>
            {record.theme && <span className="rec-card-tag">{record.theme} 年度荐书</span>}
          </div>
        </div>
      </div>

      <div className="rec-card-label">我为什么推荐</div>
      <div className="rec-card-reason">
        {record.reason || '（这里会显示你写下的推荐理由）'}
      </div>

      {showQuestion && record.hasQ && record.question.trim() && (
        <div className="rec-card-question">
          <div className="rec-card-q-label">一个值得想一想的问题</div>
          <div className="rec-card-q-text">{record.question}</div>
        </div>
      )}

      <div className="rec-card-footer">
        <div>
          <div className="rec-card-author">
            一位认真荐书的人 · {record.date}
          </div>
          {showHonor && record.realm && (
            <div className="rec-card-honor">境界 · {record.realm}</div>
          )}
        </div>
        <div className="rec-card-stamp" aria-hidden="true">
          荐
        </div>
      </div>
    </article>
  );
};
