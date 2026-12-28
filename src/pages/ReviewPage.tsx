import React from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Info } from 'lucide-react';
import type { Book, RecipientType, ValidityIssue } from '../types';
import { buildQualityFeedback, buildQuestionFeedback } from '../rules/evaluation';

interface ReviewPageProps {
  reviewing: boolean;
  book: Book | null;
  recipient: RecipientType | null;
  reason: string;
  hasQ: boolean;
  question: string;
  issues: ValidityIssue[];
  onPublish: () => void;
  onGoFix: () => void;
  onGoCompose: () => void;
  onGoHome: () => void;
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  reviewing,
  recipient,
  reason,
  hasQ,
  question,
  issues,
  onPublish,
  onGoFix,
  onGoCompose,
  onGoHome,
}) => {
  if (reviewing) {
    return (
      <div
        className="page-shell"
        style={{
          minHeight: '60vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        <div className="spinner" style={{ marginBottom: 24 }} />
        <div style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 700 }}>
          正在细读你的推荐
        </div>
        <p style={{ fontSize: 14, color: 'var(--ink-2)', marginTop: 10 }}>
          先检查信息是否齐全，再看看有哪些值得肯定的地方……
        </p>
        <p style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 22 }}>
          说明：当前为本地规则模拟反馈，尚未接入真实 AI 评审接口。
        </p>
      </div>
    );
  }

  const canPublish = issues.length === 0;
  const { strengths, suggestions } = buildQualityFeedback(reason, recipient);
  const qfb = hasQ ? buildQuestionFeedback(question) : null;

  return (
    <div className="page-shell">
      <div className="back-bar">
        <button className="back-link" onClick={onGoCompose}>
          <ArrowLeft size={16} />
          返回修改
        </button>
        <span className="step-indicator">第 4 步 · 反馈检查</span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '9px 14px',
          borderRadius: 8,
          background: 'var(--bg-soft)',
          border: '1px dashed var(--line)',
          fontSize: 12.5,
          color: 'var(--ink-3)',
          marginBottom: 20,
        }}
      >
        <Info size={14} style={{ flexShrink: 0 }} />
        <span>当前反馈由本地规则模拟生成，尚未接入真实 AI 评审服务。规则判断仅供体验与边界演示。</span>
      </div>

      {canPublish ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <span className="chip pine">
              <CheckCircle2 size={13} />
              基本有效性 · 通过
            </span>
            <span style={{ fontSize: 13, color: 'var(--ink-3)' }}>这条推荐可以发布了</span>
          </div>

          <h1 className="page-title">这份推荐，可以发出去了</h1>
          <p className="page-desc">
            下面是读到的内容。写得短、写得不够完美都不影响发布——你可以直接发出去，也可以回去再改两句。
          </p>

          <div className="card" style={{ padding: 24, marginTop: 24 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 12 }}>
              {strengths.length > 0 ? '你做得好的地方' : '这次先记下来了'}
            </div>
            {strengths.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {strengths.map((s) => (
                  <div
                    key={s.dimension}
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      paddingTop: 8,
                      borderTop: '1px solid var(--line-soft)',
                    }}
                  >
                    <CheckCircle2 size={16} color="#255644" style={{ marginTop: 2, flexShrink: 0 }} />
                    <span style={{ fontSize: 14.5, lineHeight: 1.65 }}>
                      <b>{s.dimension}</b>
                      <span style={{ color: 'var(--ink-2)', marginLeft: 10 }}>{s.text}</span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 14.5, color: 'var(--ink-2)', lineHeight: 1.75 }}>
                你写下了「{reason.trim()}」。这一句已经是你自己的判断——不强求长篇大论，下面只给一些可能有用的参考方向。
              </p>
            )}
          </div>

          <div className="card" style={{ padding: 22, marginTop: 14, background: 'var(--bg-soft)' }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 8 }}>
              如果还想更进一步
              <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--ink-3)', marginLeft: 8 }}>
                完全可选
              </span>
            </div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {suggestions.map((s, i) => (
                <li key={i} style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.65 }}>
                  · {s}
                </li>
              ))}
            </ul>
            <div
              style={{
                fontSize: 12,
                color: 'var(--ink-3)',
                marginTop: 12,
                paddingTop: 10,
                borderTop: '1px dashed var(--line)',
              }}
            >
              这一层只是方向，不是门槛。质量分仅用于长期境界判定，永不阻断发布。
            </div>
          </div>

          {qfb && (
            <div
              className="card"
              style={{
                padding: 22,
                marginTop: 14,
                borderColor: qfb.tone === 'praise' ? '#B9D6C8' : 'var(--line)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: qfb.tone === 'praise' ? 'var(--pine)' : 'var(--ink)',
                  }}
                >
                  {qfb.title}
                </span>
                {qfb.tone !== 'praise' && <span className="chip">可选建议</span>}
              </div>
              <p style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.75 }}>{qfb.body}</p>
              <p style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 8 }}>{qfb.note}</p>
            </div>
          )}

          <div style={{ marginTop: 28, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button className="btn btn-secondary" onClick={onGoCompose}>
              回去再改改
            </button>
            <button className="btn btn-primary btn-lg" onClick={onPublish}>
              发布这份推荐
            </button>
          </div>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <span className="chip amber">
              <AlertCircle size={13} />
              还差一点信息才能发布
            </span>
          </div>

          <h1 className="page-title">这次还需要补充一点信息</h1>
          <p className="page-desc">
            你已经写下的内容都好好保留着，补充下面这几项就可以发布。
          </p>

          <div className="card" style={{ padding: 24, marginTop: 24 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 12 }}>需要补充</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {issues.map((it, idx) => (
                <div
                  key={it.key}
                  style={{
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                    paddingTop: idx ? 10 : 0,
                    borderTop: idx ? '1px solid var(--line-soft)' : 'none',
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: 'var(--amber-bg)',
                      color: 'var(--amber)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span style={{ fontSize: 14.5, lineHeight: 1.65 }}>{it.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div
            className="card"
            style={{
              padding: 18,
              marginTop: 14,
              background: 'var(--bg-soft)',
              fontSize: 13.5,
              color: 'var(--ink-2)',
              lineHeight: 1.7,
            }}
          >
            这一层只检查「信息是否齐全、有没有推广信息、能不能发出去」，不评价写得好不好。
          </div>

          <div style={{ marginTop: 28, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button className="btn btn-secondary" onClick={onGoHome}>
              稍后再改
            </button>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => {
                if (issues.some((i) => i.key === 'book' || i.key === 'version')) {
                  onGoFix();
                } else {
                  onGoCompose();
                }
              }}
            >
              去补充
            </button>
          </div>
        </>
      )}
    </div>
  );
};
