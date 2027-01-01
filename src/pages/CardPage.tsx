import { canJoinCurrentActivity, getCurrentActivity, themeLabel } from '../config/activities';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, Copy, Download, Share2, ShieldAlert, X } from 'lucide-react';
import type { BookRecord, CardPaperStyle, RecipientType } from '../types';
import { exportCardElementToPng } from '../utils/cardExport';
import { RecommendCard } from '../components/RecommendCard';
import { Toggle } from '../components/Toggle';
import { BOOKRECS_HOME_URL } from '../utils/projectLinks';
import { BookMetadataEditor } from '../components/BookMetadataEditor';
import type { BookMetadataEdit } from '../utils/editBook';

interface CardPageProps {
  record: BookRecord;
  onConfirmCoverRights?: () => void;
  onChangeRecipient?: (recipient: RecipientType) => void;
  onEditBook?: (edit: BookMetadataEdit) => string | null;
  onJoinActivity?: () => void;
  onFinish: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

const PAPER_OPTIONS: Array<{ id: CardPaperStyle; label: string; swatch: string }> = [
  { id: 'paper', label: '素纸', swatch: '#FFFFFF' },
  { id: 'warm', label: '宣纸暖', swatch: '#FBF6EC' },
  { id: 'ink', label: '墨夜', swatch: '#1D1E1C' },
];

function downloadPng(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

type SavedPreview = { dataUrl: string; filename: string; file?: File };

function getShareableFile(dataUrl: string, filename: string): File | undefined {
  if (!navigator.share || !navigator.canShare) return undefined;
  try {
    const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), c => c.charCodeAt(0));
    const file = new File([bytes], filename, { type: 'image/png' });
    return navigator.canShare({ files: [file] }) ? file : undefined;
  } catch {
    return undefined;
  }
}
export const CardPage: React.FC<CardPageProps> = ({
  record,
  onConfirmCoverRights,
  onChangeRecipient,
  onEditBook,
  onJoinActivity,
  onFinish,
  onBack,
  onToast,
}) => {
  const [paperStyle, setPaperStyle] = useState<CardPaperStyle>('warm');
  const [showQuestion, setShowQuestion] = useState(true);
  const [showHonor, setShowHonor] = useState(false); // 默认隐藏荣誉，保持书与理由为主角
  const [showProjectLink, setShowProjectLink] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const activity = getCurrentActivity();
  const [savedPreview, setSavedPreview] = useState<SavedPreview | null>(null);
  const closePreviewRef = useRef<HTMLButtonElement>(null);
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
  const onMobile = inWeChat || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    || window.matchMedia('(max-width: 700px) and (pointer: coarse)').matches;
  useEffect(() => {
    if (!savedPreview) return;
    const active = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closePreviewRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSavedPreview(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener('keydown', onKey);
      active?.focus({ preventScroll: true });
    };
  }, [savedPreview]);

  const isLocalCoverUnconfirmed = Boolean(
    record.book.coverUrl?.startsWith('data:') && !record.book.coverRightsConfirmed
  );

  async function handleDownload() {
    if (!cardRef.current) return;
    try {
      setExporting(true);
      const dataUrl = await exportCardElementToPng(cardRef.current, { pixelRatio: 2 });
      const filename = `荐书卡-${record.book.title}.png`;
      if (onMobile) {
        // WeChat can reject download links, but a real image permits the native long-press menu.
        // Keep the original PNG in memory; never upload a personal recommendation.
        setSavedPreview({ dataUrl, filename, file: getShareableFile(dataUrl, filename) });
      } else {
        downloadPng(dataUrl, filename);
        onToast('已发起高清图片下载');
      }
    } catch {
      onToast('导出失败；若封面是外链图片，可能受浏览器跨域限制，可上传本地封面后重试');
    } finally {
      setExporting(false);
    }
  }

  async function handleShareImage() {
    if (!savedPreview?.file) return;
    try {
      await navigator.share({ files: [savedPreview.file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        onToast('系统分享不可用，请长按图片保存');
      }
    }
  }
  async function handleCopyText() {
    const lines = [
      `推荐《${record.book.title}》（${record.book.author}${record.book.press ? ` / ${record.book.press}` : ''}）`,
      `推荐给：${record.recipient}${record.theme ? ` · ${themeLabel(record.theme)}` : ''}`,
      '',
      record.reason,
    ];
    if (showQuestion && record.hasQ && record.question.trim()) {
      lines.push('', `一个值得想一想的问题：${record.question}`);
    }
    if (showProjectLink) lines.push('', '荐书 BookRecs：' + BOOKRECS_HOME_URL);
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

      {!record.sample && onEditBook && (
        <div className="card" style={{ padding: 14, marginBottom: 14, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <BookMetadataEditor key={record.id} book={record.book} disabled={exporting} onSave={onEditBook} />
          <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>书名写错了？修改后重新保存图片即可。</span>
        </div>
      )}
      {!record.sample && onChangeRecipient && (
        <div className="card" style={{padding:14,marginBottom:14,display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
          <label htmlFor="card-recipient" style={{fontWeight:600,fontSize:14}}>修改推荐对象</label>
          <select id="card-recipient" className="input" style={{width:'auto',minWidth:120,flex:'0 1 160px'}} value={record.recipient} disabled={exporting}
              onChange={e => onChangeRecipient(e.target.value as RecipientType)}>
            {(['自己','孩子','父母','朋友','爱人'] as RecipientType[]).map(who => <option key={who} value={who}>{who}</option>)}
          </select>
          <span style={{fontSize:12,color:'var(--ink-3)',flex:'1 1 140px'}}>自动更新原档案和卡片，重新保存图片即可。</span>
        </div>
      )}
      {onJoinActivity && activity && canJoinCurrentActivity(record, activity) && (
        <div className="card" style={{padding:14,marginBottom:14,background:'var(--amber-bg)',borderColor:'var(--amber-line)',display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
          <div style={{flex:'1 1 180px'}}>
            <div style={{fontSize:14,fontWeight:600}}>参加「{activity.title}」</div>
            <div style={{fontSize:12,color:'var(--ink-2)'}}>给这条已有荐书加上活动标记，不新增记录。</div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" disabled={exporting} onClick={onJoinActivity}>参加活动</button>
        </div>
      )}
      <div className="card-layout">
        <div style={{ padding: '12px 0' }}>
          <RecommendCard
            cardRef={cardRef}
            record={record}
            paperStyle={paperStyle}
            showQuestion={showQuestion}
            showHonor={showHonor}
            showProjectLink={showProjectLink}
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
            <div
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', gap: 12 }}
              onClick={() => setShowProjectLink(v => !v)}
            >
              <span style={{ fontSize: 13.5 }}>在卡片底部展示荐书入口</span>
              <Toggle label="在卡片底部展示荐书入口" on={showProjectLink} onToggle={() => setShowProjectLink(v => !v)} />
            </div>
          </div>

          {isLocalCoverUnconfirmed && (
            <div
              className="card"
              style={{
                padding: 14,
                background: 'var(--amber-bg)',
                borderColor: 'var(--amber-line)',
                fontSize: 12.5,
                color: 'var(--amber)',
                lineHeight: 1.6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 4 }}>
                <ShieldAlert size={14} />
                <span>封面版权提醒</span>
              </div>
              <span>此记录使用本地图片作为封面，对外分享前请确认仅用于个人荐书展示。</span>
              {onConfirmCoverRights && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-full"
                  style={{ marginTop: 8 }}
                  onClick={onConfirmCoverRights}
                >
                  确认仅作个人展示
                </button>
              )}
            </div>
          )}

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
      {savedPreview && createPortal(
        <div role="dialog" aria-modal="true" aria-labelledby="save-image-title"
          style={{position:'fixed',inset:0,zIndex:1000,background:'var(--bg)',display:'flex',flexDirection:'column',overflow:'hidden'}}>
          <div style={{padding:'14px 16px',background:'var(--surface)',borderBottom:'1px solid var(--line)',flexShrink:0}}>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
              <strong id="save-image-title" style={{fontSize:17}}>高清荐书卡</strong>
              <button type="button" className="btn btn-ghost btn-sm" ref={closePreviewRef} onClick={() => setSavedPreview(null)}>
                <X size={18} /> 关闭
              </button>
            </div>
            <p style={{fontSize:14,fontWeight:600,margin:'8px 0',color:'var(--pine)'}}>长按下方图片，选择「保存图片」或「保存到相册」</p>
            {inWeChat && <p style={{fontSize:12,color:'var(--ink-3)'}}>微信内置浏览器不支持网页直接下载，请通过图片菜单保存。</p>}
            {(savedPreview.file || !inWeChat) && <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}>
              {savedPreview.file && <button type="button" className="btn btn-primary btn-sm" onClick={handleShareImage}><Share2 size={15} /> 保存 / 分享</button>}
              {!inWeChat && <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadPng(savedPreview.dataUrl, savedPreview.filename)}><Download size={15} /> 下载原图</button>}
            </div>}
          </div>
          <div style={{overflowY:'auto',flex:1,minHeight:0,padding:'16px 12px 32px',overscrollBehavior:'contain'}}>
            <img src={savedPreview.dataUrl} alt="高清荐书卡长按保存原图"
              style={{display:'block',width:'100%',maxWidth:600,height:'auto',margin:'0 auto',WebkitTouchCallout:'default',pointerEvents:'auto'}} />
            <p style={{textAlign:'center',fontSize:12,color:'var(--ink-3)',marginTop:12}}>图片在本机生成，没有上传。</p>
          </div>
        </div>, document.body
      )}
    </div>
  );
};
