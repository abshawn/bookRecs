import { themeLabel } from '../config/activities';
import React from 'react';
import type { BookRecord, CardPaperStyle } from '../types';
import { BookCover } from './BookCover';
import { BOOKRECS_HOME_URL, BOOKRECS_REPO_URL, BOOKRECS_QR_DATA_URL } from '../utils/projectLinks';

interface RecommendCardProps {
  record: BookRecord;
  paperStyle: CardPaperStyle;
  showQuestion: boolean;
  showHonor: boolean;
  showProjectLink?: boolean;
  cardRef?: React.RefObject<HTMLElement>;
}

export const RecommendCard: React.FC<RecommendCardProps> = ({
  record,
  paperStyle,
  showQuestion,
  showHonor,
  showProjectLink = true,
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
            {record.theme && <span className="rec-card-tag">{themeLabel(record.theme)}</span>}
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
      {showProjectLink && (
        <div className="rec-card-project">
          <div className="rec-card-project-copy">
            <a className="rec-card-project-name" href={BOOKRECS_HOME_URL} target="_blank" rel="noopener noreferrer">荐书 BookRecs</a>
            <div className="rec-card-project-caption">长按识别二维码 · 写下你的荐书故事</div>
            <a className="rec-card-project-url" href={BOOKRECS_HOME_URL} target="_blank" rel="noopener noreferrer">abshawn.github.io/bookRecs/</a>
            <a className="rec-card-project-repo" href={BOOKRECS_REPO_URL} target="_blank" rel="noopener noreferrer">GitHub 开源项目</a>
          </div>
          <a className="rec-card-project-qr" href={BOOKRECS_HOME_URL} target="_blank" rel="noopener noreferrer" aria-label="打开荐书 BookRecs">
            <img src={BOOKRECS_QR_DATA_URL} width={104} height={104} alt="扫描二维码，访问 BookRecs 荐书工具" />
          </a>
        </div>
      )}
    </article>
  );
};
