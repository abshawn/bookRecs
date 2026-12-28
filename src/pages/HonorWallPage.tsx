import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { BookRecord } from '../types';
import { getRealmInfo, REALM_DEFS } from '../rules/evaluation';

interface HonorWallPageProps {
  records: BookRecord[];
  onBack: () => void;
}

export const HonorWallPage: React.FC<HonorWallPageProps> = ({ records, onBack }) => {
  const info = getRealmInfo(records);
  const gotEvent = records.some((r) => r.eventGranted);
  const qCount = info.st.qPassed;

  const groups = [
    {
      title: '境界荣誉（次数 + 质量 + 覆盖）',
      desc: '按 V1.0 规则判定，金丹起同时考察推荐质量与覆盖对象。',
      items: REALM_DEFS.map((d) => {
        const reqs = d.reqs(info.st);
        const got = reqs.every((x) => x.ok);
        return {
          name: d.name,
          sub: d.pos,
          got,
          basis: reqs.map((x) => `${x.t}（${x.now}）`).join('；'),
        };
      }),
    },
    {
      title: '专业荣誉（领域持续贡献）',
      desc: '不靠单次表现解锁，看在某一荐书方向上的长期积累。',
      items: [
        {
          name: '提问匠人 · 初阶',
          sub: '善用好问题启发读者思考',
          got: qCount >= 3,
          basis: `需 3 条高质量提问式荐书（提问质量 ≥ 80），目前 ${qCount} 条`,
        },
        {
          name: '亲子荐书官',
          sub: '为孩子持续挑选好书',
          got: false,
          basis: '持续为孩子荐书且质量达标后获得',
        },
        {
          name: '人生荐书人',
          sub: '用书回应他人的真实处境',
          got: false,
          basis: '持续为他人荐书且质量达标后获得',
        },
      ],
    },
    {
      title: '事件荣誉（活动资格）',
      desc: '仅在满足明确活动条件时授予，不与首次荐书混淆。',
      items: [
        {
          name: '首批荐书人',
          sub: '活动纪念',
          got: gotEvent,
          basis: gotEvent ? '已满足活动期资格要求' : '需满足明确活动资格 · 暂未授予',
        },
        {
          name: '年度活动荣誉',
          sub: '年度主题纪念',
          got: false,
          basis: '参与并满足年度活动条件后获得',
        },
      ],
    },
  ];

  return (
    <div className="page-shell">
      <div className="back-bar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={16} />
          返回
        </button>
        <span className="step-indicator">荣誉档案</span>
      </div>

      <h1 className="page-title">我的荣誉档案</h1>
      <p className="page-desc">
        三类荣誉依据不同，分开陈列。未获得的项目不画虚假进度条，只如实写明获得依据。
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 26, marginTop: 26 }}>
        {groups.map((g) => (
          <section key={g.title}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>{g.title}</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)', margin: '4px 0 12px' }}>{g.desc}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {g.items.map((it) => (
                <div
                  key={it.name}
                  className="card"
                  style={{
                    padding: '16px 20px',
                    borderStyle: it.got ? 'solid' : 'dashed',
                    borderColor: it.got ? 'var(--gold-line)' : 'var(--line)',
                    opacity: it.got ? 1 : 0.72,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        fontFamily: 'var(--serif)',
                        fontSize: 17,
                        fontWeight: 700,
                        color: it.got ? 'var(--gold)' : 'var(--ink)',
                      }}
                    >
                      {it.name}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{it.sub}</span>
                    {it.got && (
                      <span className="chip gold" style={{ marginLeft: 'auto', fontSize: 11 }}>
                        已获得
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.6 }}>
                    {it.got ? `获得依据：${it.basis}` : it.basis}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
