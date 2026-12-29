import React, { useMemo, useState } from 'react';
import { ArrowRight, Calendar, FileEdit, Sparkles } from 'lucide-react';
import type { Draft, RecipientType } from '../types';
import { RECIPIENTS } from '../rules/evaluation';
import { parseRecommendationIntent, type ParsedIntent } from '../utils/intentParser';

interface HomePageProps {
  draft: Draft | null;
  recordCount: number;
  onStartFromIntent: (intent: ParsedIntent) => void;
  onStartGeneral: () => void;
  onStartScene: (r: RecipientType) => void;
  onStartTheme: () => void;
  onResumeDraft: () => void;
  onDiscardDraft: () => void;
  onOpenArchive: () => void;
}

const EXAMPLE_INTENTS = [
  '我想把《反向学习》推荐给儿子',
  '给朋友推荐《置身事内》',
  '送给妈妈一本《也许你该找个人聊聊》',
];

export const HomePage: React.FC<HomePageProps> = ({
  draft,
  recordCount,
  onStartFromIntent,
  onStartGeneral,
  onStartScene,
  onStartTheme,
  onResumeDraft,
  onDiscardDraft,
  onOpenArchive,
}) => {
  const [intentInput, setIntentInput] = useState('');
  const [confirmedRecipient, setConfirmedRecipient] = useState<RecipientType | ''>('');
  const [showConfirm, setShowConfirm] = useState(false);

  const parsed = useMemo(() => parseRecommendationIntent(intentInput), [intentInput]);
  const hasDraft = Boolean(draft && (draft.reason.trim() || draft.question.trim() || draft.book));
  const sceneRecipients = RECIPIENTS.filter((r) => r.id !== '自己');

  function handleIntentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!intentInput.trim()) {
      onStartGeneral();
      return;
    }
    if (!showConfirm) {
      setConfirmedRecipient(parsed.recipient || '');
      setShowConfirm(true);
      return;
    }
    onStartFromIntent({
      ...parsed,
      recipient: (confirmedRecipient || parsed.recipient || null) as RecipientType | null,
    });
  }

  function handleConfirmDirect() {
    onStartFromIntent({
      ...parsed,
      recipient: (confirmedRecipient || parsed.recipient || null) as RecipientType | null,
    });
  }

  return (
    <div className="page-shell">
      <section className="hero-card">
        <div className="hero-kicker">积累人与书的故事 · 不是维护书库</div>
        <h1 className="hero-title">
          你想把哪本书，
          <br />
          认真推荐给谁？
        </h1>
        <p className="hero-sub">
          你只需说出荐书想法并写下推荐理由；工具帮你打开公开书页、用本地截图识别确认书目和封面，再生成一张愿意发给对方或朋友圈的荐书卡。
        </p>

        <form onSubmit={handleIntentSubmit} className="intent-form" style={{ marginTop: 22 }}>
          <div className="intent-input-row">
            <input
              className="intent-input"
              value={intentInput}
              onChange={(e) => {
                setIntentInput(e.target.value);
                setShowConfirm(false);
                setConfirmedRecipient('');
              }}
              placeholder="例如：我想把《反向学习》推荐给儿子（或直接输入书名）"
              aria-label="输入你的荐书想法或书名"
            />
            <button type="submit" className="hero-cta" style={{ flexShrink: 0 }}>
              {intentInput.trim() ? '开始找书' : '我要荐书'}
              <ArrowRight size={17} />
            </button>
          </div>

          <div className="intent-examples">
            <span style={{ opacity: 0.72 }}>试试：</span>
            {EXAMPLE_INTENTS.map((ex) => (
              <button
                key={ex}
                type="button"
                className="intent-example-chip"
                onClick={() => {
                  const p = parseRecommendationIntent(ex);
                  setIntentInput(ex);
                  setConfirmedRecipient(p.recipient || '');
                  setShowConfirm(true);
                }}
              >
                {ex}
              </button>
            ))}
          </div>

          {showConfirm && intentInput.trim() && (
            <div className="intent-confirm-panel" role="region" aria-label="意图解析确认">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
                <Sparkles size={14} />
                <span>本地规则解析确认（不会替你编造推荐理由）</span>
              </div>
              <p style={{ fontSize: 12.5, opacity: 0.88, marginTop: 6, lineHeight: 1.6 }}>
                {parsed.explanation}
              </p>

              <div className="intent-confirm-fields">
                <div className="intent-confirm-item">
                  <span className="intent-confirm-label">书名线索</span>
                  <span className="intent-confirm-value">
                    {parsed.title ? `《${parsed.title}》` : '暂未识别（进入后可填写）'}
                  </span>
                </div>
                <div className="intent-confirm-item">
                  <span className="intent-confirm-label">推荐对象</span>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {RECIPIENTS.map((r) => {
                      const active = (confirmedRecipient || parsed.recipient || '自己') === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          className={`intent-rec-chip ${active ? 'active' : ''}`}
                          onClick={() => setConfirmedRecipient(r.id)}
                        >
                          {r.id}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                <button type="button" className="hero-cta" style={{ padding: '10px 22px', fontSize: 14.5 }} onClick={handleConfirmDirect}>
                  确认并去公开页面找书
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: '#DDD8CC' }}
                  onClick={() => setShowConfirm(false)}
                >
                  重新修改输入
                </button>
              </div>
            </div>
          )}
        </form>

        <div className="hero-actions" style={{ marginTop: 18 }}>
          <button
            className="btn btn-ghost btn-sm"
            style={{ color: '#DDD8CC', paddingLeft: 0 }}
            onClick={onStartGeneral}
          >
            先选推荐对象，再慢慢找书 →
          </button>
          {recordCount > 0 && (
            <button
              className="btn btn-ghost btn-sm"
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
        <span>或者，直接为某个人荐书</span>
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
