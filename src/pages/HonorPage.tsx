import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { BookRecord } from '../types';
import { getRealmInfo } from '../rules/evaluation';

interface HonorPageProps {
  records: BookRecord[];
  current: BookRecord | null;
  promoted: boolean;
  onGoCard: () => void;
  onGoHonorWall: () => void;
}

export const HonorPage: React.FC<HonorPageProps> = ({
  records,
  current,
  promoted,
  onGoCard,
  onGoHonorWall,
}) => {
  const info = getRealmInfo(records);
  const { st } = info;
  const eventGranted = current ? current.eventGranted : records.some((r) => r.eventGranted);

  return (
    <div className="page-shell">
      <div style={{ textAlign: 'center', padding: '12px 0 28px' }}>
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            border: '2px solid var(--gold)',
            background: 'var(--gold-bg)',
            color: 'var(--gold)',
            fontFamily: 'var(--serif)',
            fontSize: 28,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 14px',
          }}
        >
          荐
        </div>
        <h1 className="page-title" style={{ fontSize: 26 }}>
          这次荐书，被认真记下了
        </h1>
        <p className="page-desc">
          荣誉是对真实贡献的认可，下面三类荣誉依据不同，分开判定。
        </p>
      </div>

      <div className="card" style={{ padding: 24, borderColor: 'var(--gold-line)', marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gold)', letterSpacing: '0.08em' }}>
          境界荣誉 · {promoted ? '晋升' : '持续积累'}
        </div>
        <div style={{ fontFamily: 'var(--serif)', fontSize: 26, fontWeight: 700, marginTop: 6 }}>
          {info.realm ? info.realm.split('').join(' ') : '尚未定境'}
        </div>
        {info.cur && (
          <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>{info.cur.pos}</div>
        )}
        <p style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.75, marginTop: 12 }}>
          当前累计 {st.n} 条有效荐书
          {info.cur ? `，已满足「${info.cur.name}」的全部条件。` : '。'}
          {info.realm === '炼气'
            ? '这是认真荐书的开始，之后每一本真诚推荐都会让它成长。'
            : info.realm
              ? '你的荐书已经不是偶然一次，而是一件持续在做的事。'
              : ''}
        </p>

        {info.curReqs.length > 0 && (
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line-soft)' }}>
            {info.curReqs.map((q) => (
              <div key={q.t} style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.9 }}>
                <CheckCircle2 size={15} color="#255644" style={{ marginTop: 5, flexShrink: 0 }} />
                <span>
                  {q.t}
                  <span style={{ color: 'var(--ink-3)' }}> · {q.now}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {info.next && (
        <div className="card" style={{ padding: 22, marginBottom: 14 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-2)', marginBottom: 10 }}>
            距「{info.next.name}」· {info.next.pos}
          </div>
          {info.nextReqs.map((q) => (
            <div key={q.t} style={{ display: 'flex', gap: 8, fontSize: 13.5, lineHeight: 1.9 }}>
              <span style={{ color: q.ok ? 'var(--pine)' : 'var(--ink-3)', width: 16, textAlign: 'center' }}>
                {q.ok ? '✓' : '○'}
              </span>
              <span style={{ color: q.ok ? 'var(--ink-2)' : 'var(--ink)' }}>
                {q.t}
                <span style={{ color: 'var(--ink-3)' }}> · {q.now}</span>
              </span>
            </div>
          ))}
          <div
            style={{
              fontSize: 12,
              color: 'var(--ink-3)',
              marginTop: 10,
              paddingTop: 10,
              borderTop: '1px dashed var(--line)',
            }}
          >
            境界同时看三件事：荐书数量、推荐质量、覆盖对象。不因刷量晋升。
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 24 }}>
        <div
          className="card"
          style={{
            padding: 20,
            borderStyle: eventGranted ? 'solid' : 'dashed',
            borderColor: eventGranted ? 'var(--gold-line)' : 'var(--line)',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-3)', marginBottom: 6 }}>
            事件荣誉 · 需活动资格
          </div>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 17, fontWeight: 700, color: eventGranted ? 'var(--gold)' : 'var(--ink-3)' }}>
            {eventGranted ? '首批荐书人' : '首批荐书人 · 未授予'}
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.65, marginTop: 6 }}>
            {eventGranted
              ? '满足活动期资格要求，已授予。'
              : '该荣誉需要满足明确的活动资格，不因首次荐书自动授予。'}
          </p>
        </div>

        <div className="card" style={{ padding: 20, borderStyle: 'dashed' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-3)', marginBottom: 6 }}>
            专业荣誉 · 看领域持续贡献
          </div>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 17, fontWeight: 700, color: st.qPassed >= 3 ? 'var(--gold)' : 'var(--ink-3)' }}>
            提问匠人 · {st.qPassed >= 3 ? '已解锁' : '尚未解锁'}
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.65, marginTop: 6 }}>
            需 3 条高质量提问式荐书（提问质量 ≥ 80），目前 {st.qPassed} 条。
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost" onClick={onGoHonorWall}>
          查看完整荣誉档案
        </button>
        <button className="btn btn-primary btn-lg" onClick={onGoCard}>
          生成我的荐书卡
          <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
};
