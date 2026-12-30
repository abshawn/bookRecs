import { themeLabel } from '../config/activities';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ClipboardPaste,
  ExternalLink,
  ImagePlus,
  Loader2,
  Monitor,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AnnualTheme, RecipientType } from '../types';
import {
  captureSingleScreenFrame,
  extractPastedImage,
  isDisplayMediaSupported,
  loadImageFileToScreenshot,
  type CapturedScreenshot,
} from '../services/screenCapture';
import { buildPublicSearchLinks } from '../utils/intentParser';

interface BookSearchPageProps {
  recipient: RecipientType | null;
  theme: AnnualTheme;
  query: string;
  onQueryChange: (query: string) => void;
  onBeforeExternalSearch: (query: string) => boolean;
  resumeLookup: boolean;
  intentText?: string;
  onScreenshotReady: (shot: CapturedScreenshot, queryTitle: string) => void;
  onManualAdd: (initialTitle: string) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const BookSearchPage: React.FC<BookSearchPageProps> = ({
  recipient,
  theme,
  query,
  onQueryChange,
  onBeforeExternalSearch,
  resumeLookup,
  intentText = '',
  onScreenshotReady,
  onManualAdd,
  onBack,
  onToast,
}) => {
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [pasteActive, setPasteActive] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    window.matchMedia('(max-width: 700px)').matches ||
    /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 700px)');
    const update = () => setIsMobile(mq.matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent));
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLDivElement>(null);
  const pendingReturn = useRef(false);
  const [returnedFromSearch, setReturnedFromSearch] = useState(resumeLookup);
  const displayMediaOk = useMemo(() => isDisplayMediaSupported(), []);
  const publicLinks = useMemo(() => buildPublicSearchLinks(query, isMobile), [query, isMobile]);

  // WeChat may recreate the page or restore it from the back-forward cache.
  // Mount from a saved lookup, or handle an actual return to the existing page.
  useEffect(() => {
    let frame = 0;
    function highlightImport() {
      if (!isMobile) return;
      setReturnedFromSearch(true);
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        importRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
      });
    }
    function onReturn() {
      if (document.visibilityState === 'hidden' || !pendingReturn.current) return;
      pendingReturn.current = false;
      highlightImport();
    }
    if (returnedFromSearch) highlightImport();
    window.addEventListener('pageshow', onReturn);
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('pageshow', onReturn);
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [isMobile, returnedFromSearch]);

  function handleExternalSearch(e: React.MouseEvent<HTMLAnchorElement>) {
    // Persist synchronously before navigation, not in a React effect.
    const saved = onBeforeExternalSearch(query);
    if (!saved && isMobile) {
      // Avoid a destructive same-tab jump when browser storage is unavailable.
      e.preventDefault();
      onToast('暂时无法保存选书进度，请使用手动录入或在另一窗口搜索后导入截图。');
      return;
    }
    if (isMobile) pendingReturn.current = true;
  }

  // Listen for user-initiated Ctrl+V / Cmd+V image paste ONLY while on this page
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Don't hijack plain-text typing inside inputs when no image is on clipboard
      const imgFile = extractPastedImage(e.clipboardData);
      if (!imgFile) {
        if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
        return;
      }
      e.preventDefault();
      setCaptureError(null);
      try {
        const shot = await loadImageFileToScreenshot(imgFile, 'paste');
        onToast('已读取粘贴的截图，正在准备本地识别');
        onScreenshotReady(shot, query.trim());
      } catch (err) {
        const msg = err instanceof Error ? err.message : '粘贴图片失败';
        setCaptureError(msg);
        onToast(msg);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onScreenshotReady, onToast, query]);

  async function handleCaptureScreen() {
    setCaptureError(null);
    setCapturing(true);
    try {
      const shot = await captureSingleScreenFrame();
      onToast('已截取单帧画面并立即停止共享');
      onScreenshotReady(shot, query.trim());
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取页面截图失败';
      setCaptureError(msg);
    } finally {
      setCapturing(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCaptureError(null);
    try {
      const shot = await loadImageFileToScreenshot(file, 'upload');
      onScreenshotReady(shot, query.trim());
    } catch (err) {
      const msg = err instanceof Error ? err.message : '读取截图失败';
      setCaptureError(msg);
      onToast(msg);
    }
  }

  return (
    <div className="page-shell wide">
      <div className="back-bar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={16} />
          返回
        </button>
        <span className="step-indicator">第 2 步 · 确认书籍</span>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <span className="chip">推荐给「{recipient || '自己'}」</span>
        {theme && <span className="chip amber">参与 {themeLabel(theme)}</span>}
        {intentText && <span className="chip">想法：{intentText}</span>}
      </div>

      <h1 className="page-title">找到并确认你想推荐的书</h1>
      <p className="page-desc">
        在豆瓣读书搜索单本图书详情，回来导入截图即可在本机识别书目信息与封面。已有其他书籍详情截图也可以直接导入；找不到书可手动录入。
      </p>

      {/* 目标书名输入框 */}
      <div className="search-bar">
        <Search size={18} color="#848075" />
        <input
          className="search-input"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="输入你想找的书名（例如：反向学习、置身事内）"
          aria-label="要查找的书名"
        />
        {query && (
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: 4 }}
            onClick={() => onQueryChange('')}
            aria-label="清空书名"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* 步骤 A：打开豆瓣公开书页 */}
      <div className="card" style={{ padding: 22, marginTop: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>① 豆瓣搜索单本详情</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>
              搜索后点进所需版本的单本详情，截图尽量包含书名、作者、出版社和书封（如有）。不要截搜索结果列表。{isMobile ? ' 截图后按浏览器返回键，选书进度会自动恢复。' : ''}
            </div>
          </div>
        </div>

        <div className="source-links-grid">
          {publicLinks.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target={isMobile ? '_self' : '_blank'}
              rel="noopener noreferrer"
              onClick={handleExternalSearch}
              className={`source-link-card ${link.primary ? 'primary' : ''}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 700, fontSize: 14.5 }}>
                  去{link.label}搜索{query.trim() ? `「${query.trim()}」` : ''}
                </span>
                <ExternalLink size={15} />
              </div>
              <span style={{ fontSize: 12, opacity: 0.78, marginTop: 4 }}>{link.hint}</span>
            </a>
          ))}
        </div>
      </div>

      {/* 步骤 B：用户手动触发截图 / 粘贴 / 上传 */}
      <div ref={importRef} className="card" style={{ padding: 22, marginTop: 14, scrollMarginTop: 90 }}>
        {returnedFromSearch && isMobile && (
          <div role="status" className="chip pine" style={{ display: 'block', padding: 12, marginBottom: 12 }}>
            已恢复你的选书进度。若已截好单本书详情，请直接从相册选择截图；还没截图也可以继续搜索或手动录入。
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>② 导入单本详情截图</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>
              {isMobile ? '手机：在单本详情页按系统截图键，回这里选择相册中的截图。' : '电脑：在单本详情页截图到剪贴板，回这里直接按 Ctrl+V / ⌘+V，无需保存文件。'}
            </div>
          </div>
          <span className="chip pine">
            <ShieldCheck size={12} />
            仅在本地浏览器处理 · 不上传原图
          </span>
        </div>

        {isMobile ? (
          <button type="button" className="btn btn-primary btn-full btn-lg" onClick={() => fileInputRef.current?.click()}>
            <ImagePlus size={18} /> 从相册选择截图
          </button>
        ) : (
          <button type="button" className={`btn btn-primary btn-full btn-lg ${pasteActive ? 'active-ring' : ''}`} onClick={() => {
            setPasteActive(true);
            onToast('直接按 Ctrl+V（Mac 为 ⌘+V），不用先保存文件');
            window.setTimeout(() => setPasteActive(false), 4000);
          }}>
            <ClipboardPaste size={18} /> 直接粘贴截图（Ctrl+V / ⌘+V）
          </button>
        )}
        <div style={{fontSize:12.5,color:'var(--ink-3)',marginTop:8,lineHeight:1.6}}>
          {isMobile ? '支持单本详情的手机全屏截图 PNG / JPG；请勿截多本书的搜索列表。' : '截图后回到本页，直接按快捷键；无需先点按钮。请勿截多本书的搜索列表。'}
        </div>
        <details style={{marginTop:12}}>
          <summary style={{cursor:'pointer',fontSize:13,color:'var(--ink-2)'}}>其他导入方式</summary>
          <div className="capture-actions-grid" style={{marginTop:10}}>
            {!isMobile && <button type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}><ImagePlus size={16} /> 从文件选择截图</button>}
            {isMobile && <button type="button" className="btn btn-secondary" onClick={() => {setPasteActive(true);onToast('如果剪贴板中有图片，可使用系统粘贴操作');}}><ClipboardPaste size={16} /> 粘贴截图</button>}
            {!isMobile && displayMediaOk && <button type="button" className="btn btn-secondary" onClick={() => void handleCaptureScreen()} disabled={capturing}>
              {capturing ? <Loader2 size={16} style={{animation:'spin 0.8s linear infinite'}} /> : <Monitor size={16} />}
              {capturing ? '等待选择并截取一帧…' : '共享窗口截图'}
            </button>}
          </div>
          {!isMobile && displayMediaOk && <p style={{fontSize:12,color:'var(--ink-3)',marginTop:6}}>共享窗口需浏览器授权；仅截取一帧并立即停止共享。</p>}
        </details>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*" aria-label="选择书籍页面截图"
          onChange={(e) => void handleFileUpload(e)}
          hidden
        />

        {pasteActive && (
          <div style={{ fontSize: 12.5, color: 'var(--blue)', marginTop: 10 }}>
            等待图片粘贴中…只接收剪贴板中的图片，不读取文本，也不会申请持久剪贴板权限。
          </div>
        )}

        {captureError && (
          <div
            style={{
              fontSize: 13,
              color: 'var(--amber)',
              background: 'var(--amber-bg)',
              border: '1px solid var(--amber-line)',
              borderRadius: 8,
              padding: '10px 13px',
              marginTop: 12,
            }}
          >
            {captureError}
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 18, marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700 }}>找不到这本书？手动录入</div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>直接填写书名、作者、出版社，可上传书封。也可直接导入已有的单本图书详情截图。</div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onManualAdd(query.trim())}>
          <Plus size={14} /> 手动录入
        </button>
      </div>

    </div>
  );
};
