import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { ArrowLeft, Check, Copy, Download } from 'lucide-react';
import type { BookRecord, CardPaperStyle } from '../types';
import { RecommendCard } from '../components/RecommendCard';
import { Toggle } from '../components/Toggle';

interface CardPageProps {
  record: BookRecord;
  onFinish: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

const PAPER_OPTIONS: Array<{ id: CardPaperStyle; label: string; swatch: string }> = [
  { id: 'paper', label: '素纸', swatch: '#FFFFFF' },
  { id: 'warm', label: '宣纸暖', swatch: '#FBF6EC' },
  { id: 'ink', label: '墨夜', swatch: '#1D1E1C' },
];

export const CardPage: React.FC<CardPageProps> = ({
  record,
  onFinish,
  onBack,
  onToast,
}) => {
  const [paperStyle, setPaperStyle] = useState<CardPaperStyle>('warm');
  const [showQuestion, setShowQuestion] = useState(true);
  const [showHonor, setShowHonor] = useState(false); // 默认隐藏荣誉，保持书与理由为主角
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  async function handleDownload() {
    if (!cardRef.current) return;
    try {
      setExporting(true);
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
      });
      const link = document.createElement('a');
      link.download = `荐书卡-${record.book.title}.png`;
      link.href = dataUrl;
      link.click();
      onToast('已生成高清荐书卡图片');
    } catch {
      onToast('如果封面是外链图片，可能受浏览器跨域限制；可尝试上传本地封面后重试');
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyText() {
    const lines = [
      `推荐《${record.book.title}》（${record.book.author}${record.book.press ? ` / ${record.book.press}` : ''}）`,
      `推荐给：${record.recipient}${record.theme ? ` · ${record.theme}年度荐书` : ''}`,
      '',
      record.reason,
    ];
    if (showQuestion && record.hasQ && record.question.trim()) {
      lines.push('', `一个值得想一想的问题：${record.question}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onToast('已复制荐书文案，可直接粘贴到朋友圈');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('复制失败，请手动选中文本复制');
    }
  }

  return (
    <div className="page-shell wide">
      <div className="back-bar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={16} />
          返回
        </button>
        <span className="step-indicator">荐书卡</span>
      </div>

      <div style={{ marginBottom: 24 }}>
        <h1 className="page-title">你的荐书卡</h1>
        <p className="page-desc">
          书和你的话占绝对主角，荣誉默认隐藏、只作可选落款。保存高清图片即可直接发朋友圈。
        </p>
      </div>

      <div className="card-layout">
        <div style={{ padding: '12px 0' }}>
          <RecommendCard
            cardRef={cardRef}
            record={record}
            paperStyle={paperStyle}
            showQuestion={showQuestion}
            showHonor={showHonor}
          />
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>纸张气质</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {PAPER_OPTIONS.map((opt) => {
                const active = paperStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaperStyle(opt.id)}
                    style={{
                      padding: '10px 6px',
                      borderRadius: 8,
                      border: active ? '1.5px solid var(--ink)' : '1px solid var(--line)',
                      background: 'var(--surface)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12.5,
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    <span
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: opt.swatch,
                        border: '1px solid rgba(0,0,0,0.16)',
                      }}
                    />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {record.hasQ && record.question.trim() && (
              <div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', gap: 12 }}
                onClick={() => setShowQuestion((v) => !v)}
              >
                <span style={{ fontSize: 13.5 }}>在卡片上展示我的提问</span>
                <Toggle on={showQuestion} onToggle={() => setShowQuestion((v) => !v)} />
              </div>
            )}
            <div
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', gap: 12 }}
              onClick={() => setShowHonor((v) => !v)}
            >
              <span style={{ fontSize: 13.5 }}>在落款处展示我的境界</span>
              <Toggle on={showHonor} onToggle={() => setShowHonor((v) => !v)} />
            </div>
          </div>

          <button
            className="btn btn-primary btn-full btn-lg"
            onClick={handleDownload}
            disabled={exporting}
          >
            <Download size={17} />
            {exporting ? '正在生成图片…' : '保存高清图片'}
          </button>

          <button className="btn btn-secondary btn-full" onClick={handleCopyText}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? '已复制文案' : '复制推荐文案'}
          </button>

          <button className="btn btn-ghost btn-full" onClick={onFinish}>
            完成并查看档案
          </button>
        </aside>
      </div>
    </div>
  );
};
