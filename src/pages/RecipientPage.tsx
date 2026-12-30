import { themeLabel } from '../config/activities';
import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { AnnualTheme, RecipientType } from '../types';
import { RECIPIENTS } from '../rules/evaluation';

interface RecipientPageProps {
  theme: AnnualTheme;
  onSelect: (r: RecipientType) => void;
  onBack: () => void;
}

export const RecipientPage: React.FC<RecipientPageProps> = ({ theme, onSelect, onBack }) => {
  return (
    <div className="page-shell">
      <div className="back-bar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={16} />
          返回首页
        </button>
        <span className="step-indicator">第 1 步 · 选对象</span>
      </div>

      {theme && (
        <div style={{ marginBottom: 18 }}>
          <span className="chip amber">你正在参与「{themeLabel(theme)}」· 请选择推荐对象</span>
        </div>
      )}

      <h1 className="page-title">这本书，想推荐给谁？</h1>
      <p className="page-desc">
        先想好收件人，推荐理由会更具体。活动主题与推荐对象分开记录。
      </p>

      <div className="recipient-grid pick" style={{ marginTop: 28 }}>
        {RECIPIENTS.map((r) => (
          <button
            key={r.id}
            className="scene-card"
            style={{ padding: '24px 20px' }}
            onClick={() => onSelect(r.id)}
          >
            <div className="scene-card-title" style={{ fontSize: 19 }}>{r.id}</div>
            <div className="scene-card-desc" style={{ marginTop: 8, lineHeight: 1.55 }}>
              {r.desc}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
