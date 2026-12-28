import React from 'react';
import { ArrowRight, Calendar, FileEdit } from 'lucide-react';
import type { Draft, RecipientType } from '../types';
import { RECIPIENTS } from '../rules/evaluation';

interface HomePageProps {
  draft: Draft | null;
  recordCount: number;
  onStartGeneral: () => void;
  onStartScene: (r: RecipientType) => void;
  onStartTheme: () => void;
  onResumeDraft: () => void;
  onDiscardDraft: () => void;
  onOpenArchive: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  draft,
  recordCount,
  onStartGeneral,
  onStartScene,
  onStartTheme,
  onResumeDraft,
  onDiscardDraft,
  onOpenArchive,
}) => {
  const hasDraft = Boolean(draft && (draft.reason.trim() || draft.question.trim() || draft.book));
  const sceneRecipients = RECIPIENTS.filter((r) => r.id !== '自己');

  return (
    <div className="page-shell">
      <section className="hero-card">
        <div className="hero-kicker">个人荐书工具 · 书与理由是主角</div>
        <h1 className="hero-title">
          荐一本好书，
          <br />
          让每次认真推荐都被看见、被记住。
        </h1>
        <p className="hero-sub">
          没有社区、没有打卡、没有刷量积分。选一本书，写下你的推荐理由，生成一张愿意发到朋友圈的荐书卡。
        </p>
        <div className="hero-actions">
          <button className="hero-cta" onClick={onStartGeneral}>
            我要荐书
            <ArrowRight size={17} />
          </button>
          {recordCount > 0 && (
            <button
              className="btn btn-ghost"
              style={{ color: '#DDD8CC' }}
              onClick={onOpenArchive}
            >
              查看我的 {recordCount} 条荐书档案
            </button>
          )}
        </div>
      </section>

      {hasDraft && draft && (
        <div className="draft-banner" onClick={onResumeDraft} role="button" tabIndex={0}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <FileEdit size={20} color="#2A5B8C" />
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 600, color: '#2A5B8C' }}>
                继续上次未完成的荐书
              </div>
              <div style={{ fontSize: 12.5, color: '#57544C', marginTop: 2 }}>
                {draft.book ? `《${draft.book.title}》` : '（尚未选书）'}
                {draft.recipient ? ` · 推荐给「${draft.recipient}」` : ''}
                {draft.theme ? ` · ${draft.theme} 年度` : ''}
              </div>
            </div>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={(e) => {
              e.stopPropagation();
              onDiscardDraft();
            }}
          >
            放弃
          </button>
        </div>
      )}

      <div className="section-label">
        <span>或者，为某个人推荐</span>
      </div>
      <div className="recipient-grid">
        {sceneRecipients.map((r) => (
          <button
            key={r.id}
            className="scene-card"
            onClick={() => onStartScene(r.id)}
          >
            <div className="scene-card-title">为{r.id}荐书</div>
            <div className="scene-card-desc">{r.short}</div>
          </button>
        ))}
      </div>

      <button className="theme-banner btn-full" onClick={onStartTheme} style={{ textAlign: 'left' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Calendar size={22} color="#8C621B" />
          <div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 17, fontWeight: 700, color: '#8C621B' }}>
              2027 年度荐书
            </div>
            <div style={{ fontSize: 13, color: '#57544C', marginTop: 2 }}>
              参与年度活动标记，仍可推荐给自己、孩子、父母、朋友或爱人
            </div>
          </div>
        </div>
        <span className="chip amber">年度活动</span>
      </button>
    </div>
  );
};
