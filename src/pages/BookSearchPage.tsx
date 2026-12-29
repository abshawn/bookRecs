import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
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
import type { AnnualTheme, Book, RecipientType } from '../types';
import { searchBooks, STARTER_BOOKS } from '../services/bookSearch';
import {
  captureSingleScreenFrame,
  extractPastedImage,
  isDisplayMediaSupported,
  loadImageFileToScreenshot,
  type CapturedScreenshot,
} from '../services/screenCapture';
import { buildPublicSearchLinks } from '../utils/intentParser';
import { BookCover } from '../components/BookCover';

interface BookSearchPageProps {
  recipient: RecipientType | null;
  theme: AnnualTheme;
  initialQuery?: string;
  intentText?: string;
  onPickBook: (book: Book) => void;
  onScreenshotReady: (shot: CapturedScreenshot, queryTitle: string) => void;
  onManualAdd: (initialTitle: string) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const BookSearchPage: React.FC<BookSearchPageProps> = ({
  recipient,
  theme,
  initialQuery = '',
  intentText = '',
  onPickBook,
  onScreenshotReady,
  onManualAdd,
  onBack,
  onToast,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Book[]>(STARTER_BOOKS);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [apiStatus, setApiStatus] = useState<'idle' | 'ok' | 'empty' | 'error'>('idle');
  const [showFallbackSearch, setShowFallbackSearch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [pasteActive, setPasteActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const displayMediaOk = useMemo(() => isDisplayMediaSupported(), []);
  const publicLinks = useMemo(() => buildPublicSearchLinks(query), [query]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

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

  // Optional fallback search (local starter + Open Library) only when expanded
  useEffect(() => {
    if (!showFallbackSearch) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(STARTER_BOOKS);
      setLoading(false);
      setNotice(null);
      setApiStatus('idle');
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setNotice(null);
      const res = await searchBooks(trimmed, controller.signal);
      if (controller.signal.aborted) return;
      setResults(res.books);
      setApiStatus(res.apiStatus);
      setNotice(res.message || null);
      setLoading(false);
    }, 380);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, showFallbackSearch]);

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
        {theme && <span className="chip amber">参与 {theme} 年度荐书</span>}
        {intentText && <span className="chip">想法：{intentText}</span>}
      </div>

      <h1 className="page-title">找到并确认你想推荐的书</h1>
      <p className="page-desc">
        本工具不后台抓取网页、不绕过登录或验证码。你可以点击公开链接在新标签页找到目标书页，然后用截图或上传图片在浏览器本地识别书目与裁切封面。
      </p>

      {/* 目标书名输入框 */}
      <div className="search-bar">
        <Search size={18} color="#848075" />
        <input
          className="search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="输入你想找的书名（例如：反向学习、置身事内）"
          aria-label="要查找的书名"
        />
        {query && (
          <button
            className="btn btn-ghost btn-sm"
            style={{ padding: 4 }}
            onClick={() => setQuery('')}
            aria-label="清空书名"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* 步骤 A：显式打开公开书页 */}
      <div className="card" style={{ padding: 22, marginTop: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>① 打开公开页面，找到这本书</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>
              普通外链由你主动点击打开；请在目标书页选中正确版本后再回到这里。
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onManualAdd(query.trim())}
          >
            <Plus size={14} />
            跳过搜索，直接手填
          </button>
        </div>

        <div className="source-links-grid">
          {publicLinks.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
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
      <div className="card" style={{ padding: 22, marginTop: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>② 导入书页截图，本地识别书目与封面</div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>
              打开书籍详情页后，回到这里截图、粘贴或上传。
            </div>
          </div>
          <span className="chip pine">
            <ShieldCheck size={12} />
            仅在本地浏览器处理 · 不上传原图
          </span>
        </div>

        <div
          style={{
            fontSize: 12.5,
            color: 'var(--ink-2)',
            background: 'var(--bg-soft)',
            borderRadius: 8,
            padding: '10px 13px',
            marginBottom: 16,
            lineHeight: 1.65,
          }}
        >
          {displayMediaOk
            ? '权限说明：点击「获取页面截图」后，浏览器会弹出共享选择器，请你手动选择该书籍标签页或窗口。我们只截取当前一帧画面，并立即停止共享，不会持续录屏或保存完整截图。'
            : '当前浏览器不支持网页屏幕共享（如部分手机浏览器），请先截图后使用下方「上传截图」或「粘贴截图」。'}
        </div>

        <div className="capture-actions-grid">
          {displayMediaOk && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleCaptureScreen()}
              disabled={capturing}
            >
              {capturing ? (
                <Loader2 size={16} style={{ animation: 'spin 0.8s linear infinite' }} />
              ) : (
                <Monitor size={16} />
              )}
              {capturing ? '等待选择并截取一帧…' : '获取页面截图'}
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus size={16} />
            上传 / 手机选择截图
          </button>

          <button
            type="button"
            className={`btn btn-secondary ${pasteActive ? 'active-ring' : ''}`}
            onClick={() => {
              setPasteActive(true);
              onToast('请直接按 Ctrl+V（Mac 为 ⌘+V）粘贴截图图片');
              window.setTimeout(() => setPasteActive(false), 3000);
            }}
          >
            <ClipboardPaste size={16} />
            粘贴截图（Ctrl+V / ⌘+V）
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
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

      {/* 步骤 C：可选回退 — 本地精选与 Open Library */}
      <div className="card" style={{ padding: 18, marginTop: 14 }}>
        <button
          type="button"
          className="fallback-toggle-btn"
          onClick={() => setShowFallbackSearch((v) => !v)}
          aria-expanded={showFallbackSearch}
        >
          <span>
            <strong style={{ fontSize: 14 }}>可选回退：从本地精选 / Open Library 中选取</strong>
            <span style={{ display: 'block', fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>
              如果你要找的是常见经典书，或当前不便截图，也可以展开这里直接选书。
            </span>
          </span>
          {showFallbackSearch ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {showFallbackSearch && (
          <div style={{ marginTop: 14 }}>
            <div className="section-label">
              <span>
                {query.trim()
                  ? loading
                    ? '正在检索书目…'
                    : `匹配结果（${results.length}）`
                  : '常用精选好书'}
              </span>
              {loading && (
                <Loader2 size={15} color="#848075" style={{ animation: 'spin 0.8s linear infinite' }} />
              )}
            </div>

            {notice && (
              <div
                style={{
                  padding: '10px 14px',
                  marginBottom: 12,
                  borderRadius: 8,
                  background: 'var(--amber-bg)',
                  border: '1px solid var(--amber-line)',
                  fontSize: 13,
                  color: 'var(--amber)',
                }}
              >
                {notice}
              </div>
            )}

            {results.length > 0 ? (
              <div className="book-list">
                {results.map((b) => (
                  <button key={b.id} className="book-item" onClick={() => onPickBook(b)}>
                    <BookCover book={b} width={56} height={78} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ fontFamily: 'var(--serif)', fontSize: 15.5, fontWeight: 700, color: 'var(--ink)' }}>
                          {b.title}
                        </div>
                        <span className={`chip ${b.complete ? 'pine' : 'amber'}`} style={{ fontSize: 11, flexShrink: 0 }}>
                          {b.complete ? '即选即写' : '先补信息'}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 4 }}>
                        {b.author || '作者待补充'}
                        {b.press ? ` · ${b.press}` : ' · 出版社待补充'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : !loading && apiStatus !== 'idle' ? (
              <div style={{ padding: '20px 12px', textAlign: 'center', fontSize: 13.5, color: 'var(--ink-2)' }}>
                暂未在本地精选或 Open Library 找到《{query.trim()}》，建议用上方豆瓣链接 + 截图识别，或直接手动填写。
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};
