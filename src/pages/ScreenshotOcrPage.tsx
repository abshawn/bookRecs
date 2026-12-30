import { themeLabel } from '../config/activities';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
} from 'lucide-react';
import type { AnnualTheme, Book, CropRect, OcrBlock, RecipientType } from '../types';
import { pickCoverColor } from '../services/bookSearch';
import {
  compressCroppedCover,
  recognizeScreenshotText,
  type OcrProgress,
} from '../services/ocrService';
import {
  readImageDataFromUrl,
  type CapturedScreenshot,
} from '../services/screenCapture';
import { suggestCoverRect } from '../utils/coverSuggest';
import { validateIsbn } from '../utils/isbn';
import { parseBookMetadataFromOcr, chooseBookTitleFromOcr, SCREENSHOT_REVIEW_MESSAGES, type ParsedBookMetadata } from '../utils/metadataParser';
import { CoverCropper } from '../components/CoverCropper';

interface ScreenshotOcrPageProps {
  screenshot: CapturedScreenshot;
  initialTitle?: string;
  recipient: RecipientType | null;
  theme: AnnualTheme;
  onConfirm: (book: Book) => void;
  onRetake: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const ScreenshotOcrPage: React.FC<ScreenshotOcrPageProps> = ({
  screenshot,
  initialTitle = '',
  recipient,
  theme,
  onConfirm,
  onRetake,
  onBack,
  onToast,
}) => {
  const [ocrStatus, setOcrStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [ocrBlocks, setOcrBlocks] = useState<OcrBlock[]>([]);
  const [ocrElapsedMs, setOcrElapsedMs] = useState<number | null>(null);
  const [parsed, setParsed] = useState<ParsedBookMetadata | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const [reviewIssue, setReviewIssue] = useState<ParsedBookMetadata['reviewIssue']>(undefined);

  // Editable book metadata fields
  const [title, setTitle] = useState(initialTitle);
  const [author, setAuthor] = useState('');
  const [press, setPress] = useState('');
  const [year, setYear] = useState('');
  const [isbn, setIsbn] = useState('');
  const [sourceLabel, setSourceLabel] = useState(
    '书籍页面截图识别'
  );
  const [sourceUrl, setSourceUrl] = useState('');

  // Cover cropping state
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0.05, y: 0.14, w: 0.24, h: 0.56 });
  const [suggestionReason, setSuggestionReason] = useState('');
  const [suggestionConfidence, setSuggestionConfidence] = useState<'high' | 'medium' | 'low'>('low');
  const [useCover, setUseCover] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewBytes, setPreviewBytes] = useState(0);

  // Explicit confirmations
  const [fieldsConfirmed, setFieldsConfirmed] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const cropTimerRef = useRef<number | null>(null);
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const analysisCacheRef = useRef<{
    data: Uint8ClampedArray;
    width: number;
    height: number;
    origWidth: number;
    origHeight: number;
  } | null>(null);

  const computeSuggestion = useCallback(async (blocks: OcrBlock[]) => {
    try {
      let analysis = analysisCacheRef.current;
      if (!analysis) {
        analysis = await readImageDataFromUrl(screenshot.dataUrl);
        analysisCacheRef.current = analysis;
      }
      // Scale OCR bboxes from full screenshot pixel space into analysis image space
      const scaleX = analysis.origWidth > 0 ? analysis.width / analysis.origWidth : 1;
      const scaleY = analysis.origHeight > 0 ? analysis.height / analysis.origHeight : 1;
      const scaledBlocks: OcrBlock[] = blocks.map((b) => ({
        ...b,
        bbox: {
          x0: b.bbox.x0 * scaleX,
          y0: b.bbox.y0 * scaleY,
          x1: b.bbox.x1 * scaleX,
          y1: b.bbox.y1 * scaleY,
        },
      }));
      const suggestion = suggestCoverRect(
        { data: analysis.data, width: analysis.width, height: analysis.height },
        scaledBlocks
      );
      setCropRect(suggestion.rect);
      setSuggestionReason(suggestion.reason);
      setSuggestionConfidence(suggestion.confidence);
      return suggestion;
    } catch {
      setSuggestionReason('未能自动分析封面区域，请手动拖动框选书封。');
      setSuggestionConfidence('low');
    }
  }, [screenshot.dataUrl]);

  const applyParsedMetadata = useCallback((text: string, forcedIssue?: ParsedBookMetadata['reviewIssue']) => {
    const meta = parseBookMetadataFromOcr(text, initialTitle);
    const issue = forcedIssue || meta.reviewIssue;
    setParsed(meta);
    setReviewIssue(issue);
    setFieldsConfirmed(false);
    setRightsConfirmed(false);
    if (issue) {
      setTitle(initialTitle);
      setAuthor(''); setPress(''); setYear(''); setIsbn('');
      setUseCover(false); setPreviewDataUrl(null); setPreviewBytes(0);
      setSuggestionReason(SCREENSHOT_REVIEW_MESSAGES[issue]);
      setSuggestionConfidence('low');
      return false;
    }
    if (meta.title.value) setTitle(chooseBookTitleFromOcr(initialTitle, meta.title.value));
    if (meta.author.value) setAuthor(meta.author.value);
    if (meta.press.value) setPress(meta.press.value);
    if (meta.year.value) setYear(meta.year.value);
    if (meta.isbn.value) setIsbn(meta.isbn.value);
    return true;
  }, [initialTitle]);

  const runOcr = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setOcrStatus('running');
    setUseCover(false);
    setRightsConfirmed(false);
    setFieldsConfirmed(false);
    setReviewIssue(undefined);
    setOcrError(null);
    setOcrProgress({ stage: 'loading_engine', message: '准备启动浏览器本地中文 OCR…', progress: 0.04 });

    try {
      const res = await recognizeScreenshotText(screenshot.dataUrl, {
        timeoutMs: 65_000,
        bookHint: initialTitle,
        signal: controller.signal,
        onProgress: (p) => {
          if (!controller.signal.aborted) setOcrProgress(p);
        },
      });
      if (controller.signal.aborted) return;

      setRawText(res.text);
      setOcrBlocks(res.blocks);
      setOcrElapsedMs(res.elapsedMs);
      const suggestion = await computeSuggestion(res.blocks);
      if (controller.signal.aborted) return;
      const issue = suggestion?.multiple ? 'multiple_results' : res.reviewIssue;
      const safe = applyParsedMetadata(res.text, issue);
      setUseCover(safe && Boolean(suggestion && suggestion.confidence !== 'low'));
      setOcrStatus('done');
      if (!res.text.trim()) {
        onToastRef.current('未能识别出文字，请手动填写或重新截图');
      }
    } catch (err) {
      if (controller.signal.aborted && (err as Error)?.name === 'AbortError') {
        setOcrStatus('idle');
        setOcrProgress(null);
        return;
      }
      setOcrStatus('error');
      setOcrError(err instanceof Error ? err.message : '本地 OCR 暂不可用，请直接手动填写书目信息。');
    }
  }, [screenshot.dataUrl, applyParsedMetadata, computeSuggestion]);

  // On mount (or when screenshot changes): suggest initial cover region immediately,
  // AND automatically start lazy-loaded client-side OCR once per screenshot.
  useEffect(() => {
    analysisCacheRef.current = null;
    void runOcr();
    return () => {
      abortRef.current?.abort();
      if (cropTimerRef.current) window.clearTimeout(cropTimerRef.current);
    };
  }, [screenshot.dataUrl, computeSuggestion, runOcr]);

  // Debounced live cropped cover preview (compressed JPEG data URL)
  useEffect(() => {
    if (!useCover) {
      setPreviewDataUrl(null);
      setPreviewBytes(0);
      return;
    }
    if (cropTimerRef.current) window.clearTimeout(cropTimerRef.current);
    cropTimerRef.current = window.setTimeout(async () => {
      try {
        const compressed = await compressCroppedCover(screenshot.dataUrl, cropRect);
        setPreviewDataUrl(compressed.dataUrl);
        setPreviewBytes(compressed.approxBytes);
      } catch {
        setPreviewDataUrl(null);
        setPreviewBytes(0);
      }
    }, 120);
  }, [screenshot.dataUrl, cropRect, useCover]);

  const isbnCheck = isbn.trim() ? validateIsbn(isbn) : null;
  const reqOk = Boolean(title.trim() && author.trim() && press.trim());
  const coverReady = !useCover || (Boolean(previewDataUrl) && rightsConfirmed);
  const canConfirm = ocrStatus !== 'running' && reqOk && fieldsConfirmed && coverReady && (!reviewIssue || !useCover);

  async function handleConfirm() {
    if (!reqOk) {
      onToast('请先填写必填项：书名、作者、出版社');
      return;
    }
    if (!fieldsConfirmed) {
      onToast('请勾选确认书目信息已核对无误');
      return;
    }
    if (reviewIssue && useCover) { onToast('请换为单本书详情截图后再使用书封'); return; }
    if (useCover && !rightsConfirmed) {
      onToast('使用裁切封面需勾选版权用途确认，或选择「不截取封面」');
      return;
    }

    let finalCoverUrl: string | undefined;
    if (useCover) {
      try {
        const compressed = await compressCroppedCover(screenshot.dataUrl, cropRect);
        finalCoverUrl = compressed.dataUrl;
      } catch {
        onToast('封面裁切失败，已改为排版封面');
      }
    }

    const nowIso = new Date().toISOString();
    const book: Book = {
      id: `shot-${Date.now()}`,
      title: title.trim(),
      author: author.trim(),
      press: press.trim(),
      year: year.trim(),
      isbn: isbnCheck?.valid ? isbnCheck.formatted : isbn.trim(),
      desc: sourceLabel.trim() || '来自页面截图识别',
      color: pickCoverColor(title.trim() + author.trim()),
      coverUrl: finalCoverUrl,
      source: sourceUrl.includes('douban.com') || sourceLabel.includes('豆瓣') ? 'douban_screenshot' : 'screenshot',
      sourceLabel: sourceLabel.trim() || undefined,
      sourceUrl: sourceUrl.trim() || undefined,
      coverSource: finalCoverUrl ? 'screenshot_crop' : 'none',
      coverRightsConfirmed: finalCoverUrl ? rightsConfirmed : undefined,
      verifiedAt: nowIso,
      complete: true,
    };

    onConfirm(book);
  }

  function renderFieldHint(field?: { confidence: string; evidence: string }) {
    if (!field || field.confidence === 'none') return null;
    if (field.confidence === 'high') {
      return <span className="field-hint" style={{ color: 'var(--pine)' }}>已从截图中识别</span>;
    }
    if (field.confidence === 'medium') {
      return <span className="field-hint" style={{ color: 'var(--amber)' }}>建议核对</span>;
    }
    return <span className="field-hint" style={{ color: 'var(--seal)' }}>低置信度，请核对</span>;
  }

  return (
    <div className="page-shell wide">
      <div className="back-bar">
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={16} />
          返回选书
        </button>
        <span className="step-indicator">第 2 步 · 截图识别与核对</span>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <span className="chip">推荐给「{recipient || '自己'}」</span>
        {theme && <span className="chip amber">{themeLabel(theme)}</span>}
        <span className="chip pine">
          <ShieldCheck size={12} />
          纯浏览器本地识别 · 原图不上传不保存
        </span>
      </div>

      <h1 className="page-title">确认书籍信息与封面</h1>
      <p className="page-desc">
        自动识别单本详情的可见信息并建议书封裁切，请务必核对书名、作者、出版社和封面是否为同一本、同一版本。完整截图仅在本机处理。
      </p>

      {/* OCR 状态栏 */}
      <div
        className="card"
        style={{
          padding: '14px 18px',
          marginTop: 18,
          marginBottom: 18,
          background: ocrStatus === 'error' || reviewIssue ? 'var(--amber-bg)' : 'var(--surface)',
          borderColor: ocrStatus === 'error' || reviewIssue ? 'var(--amber-line)' : 'var(--line)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 220 }}>
            {ocrStatus === 'running' && (
              <Loader2 size={18} color="var(--ink)" style={{ animation: 'spin 0.8s linear infinite', flexShrink: 0 }} />
            )}
            {ocrStatus === 'done' && !reviewIssue && (
              <CheckCircle2 size={18} color="var(--pine)" style={{ flexShrink: 0 }} />
            )}
            {(ocrStatus === 'error' || reviewIssue) && (
              <AlertCircle size={18} color="var(--amber)" style={{ flexShrink: 0 }} />
            )}
            {ocrStatus === 'idle' && (
              <Sparkles size={18} color="var(--ink-3)" style={{ flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                {ocrStatus === 'running' && (ocrProgress?.message || '正在本地识别…')}
                {ocrStatus === 'done' && reviewIssue && '未确认单本图书 · 已停止自动填写和裁切'}
                {ocrStatus === 'done' && !reviewIssue && `本地识别完成${ocrElapsedMs ? `（${(ocrElapsedMs / 1000).toFixed(1)} 秒）` : ''}，请人工核对字段`}
                {ocrStatus === 'error' && 'OCR 未能完成，可直接手动填写以下字段'}
                {ocrStatus === 'idle' && '已暂停自动识别，你可以重新识别或直接手动填写'}
              </div>
              {ocrStatus === 'error' && ocrError && (
                <div style={{ fontSize: 12, color: 'var(--amber)', marginTop: 3 }}>{ocrError}</div>
              )}
              {reviewIssue && <div role="alert" style={{ fontSize: 12, color: 'var(--amber)', marginTop: 4 }}>{SCREENSHOT_REVIEW_MESSAGES[reviewIssue]}</div>}
              {ocrStatus === 'running' && (
                <div className="ocr-progress-track" aria-hidden="true">
                  <div
                    className="ocr-progress-fill"
                    style={{ width: `${Math.max(5, Math.round((ocrProgress?.progress || 0) * 100))}%` }}
                  />
                </div>
              )}
              {ocrStatus === 'done' && !reviewIssue && parsed?.warnings && parsed.warnings.length > 0 && (
                <div style={{ fontSize: 12, color: 'var(--amber)', marginTop: 3 }}>
                  提示：{parsed.warnings[0]}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {ocrStatus === 'running' ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => abortRef.current?.abort()}
              >
                <Square size={12} />
                取消识别
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void runOcr()}
              >
                <RefreshCw size={13} />
                重新识别
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRetake}>
              换一张截图
            </button>
          </div>
        </div>

        {rawText && (
          <div style={{ marginTop: 10 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '4px 8px', fontSize: 12 }}
              onClick={() => setShowRawText((v) => !v)}
            >
              {showRawText ? '收起 OCR 原文' : '查看 OCR 识别原文（排查错漏）'}
            </button>
            {showRawText && (
              <textarea
                className="textarea"
                style={{ minHeight: 92, fontSize: 12.5, marginTop: 8, fontFamily: 'monospace' }}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                aria-label="OCR 识别原文"
              />
            )}
            {showRawText && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginTop: 6 }}
                onClick={() => {
                  const safe = applyParsedMetadata(rawText, reviewIssue);
                  onToast(safe ? '已按当前原文重新提取字段' : '仍需换单本详情截图，或手动补齐书目');
                }}
              >
                按原文重新提取字段
              </button>
            )}
          </div>
        )}
      </div>

      {/* 主体两栏：左裁切 / 右核对 */}
      <div className="ocr-layout">
        {reviewIssue ? (
          <div className="card" style={{ padding: 22, background: 'var(--amber-bg)' }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>暂不截取封面</div>
            <p style={{ fontSize: 13, lineHeight: 1.6 }}>{SCREENSHOT_REVIEW_MESSAGES[reviewIssue]}</p>
            <button type="button" className="btn btn-secondary" onClick={onRetake}>换成单本详情截图</button>
            <p style={{ fontSize: 12, marginTop: 10 }}>也可手动填写下面的书目信息，使用文字排版封面继续。</p>
          </div>
        ) : <CoverCropper
          imageUrl={screenshot.dataUrl}
          rect={cropRect}
          suggestionReason={suggestionReason}
          suggestionConfidence={suggestionConfidence}
          onChange={setCropRect}
          onResetAuto={() => void computeSuggestion(ocrBlocks)}
          previewDataUrl={previewDataUrl}
          previewBytes={previewBytes}
          useCover={useCover}
          onToggleUseCover={(val) => {
            if (ocrStatus === 'running') return;
            setUseCover(val);
            if (!val) setRightsConfirmed(false);
          }}
        />}

        <div className="card" style={{ padding: 22 }}>
          <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 4 }}>核对书籍信息</div>
          <p style={{ fontSize: 12.5, color: 'var(--ink-3)', marginBottom: 16 }}>
            工具不会编造缺失字段；未识别出的内容请直接补充。
          </p>

          <div className="field" style={{ marginBottom: 14 }}>
            <label className="field-label">
              书名 <span className="field-req">*</span>
              {renderFieldHint(reviewIssue ? undefined : parsed?.title)}
            </label>
            <input
              className="input"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFieldsConfirmed(false);
              }}
              placeholder="例如：反向学习"
            />
          </div>

          <div className="field" style={{ marginBottom: 14 }}>
            <label className="field-label">
              作者 <span className="field-req">*</span>
              {renderFieldHint(parsed?.author)}
            </label>
            <input
              className="input"
              value={author}
              onChange={(e) => {
                setAuthor(e.target.value);
                setFieldsConfirmed(false);
              }}
              placeholder="例如：作者姓名"
            />
          </div>

          <div className="field" style={{ marginBottom: 14 }}>
            <label className="field-label">
              出版社 <span className="field-req">*</span>
              {renderFieldHint(parsed?.press)}
            </label>
            <input
              className="input"
              value={press}
              onChange={(e) => {
                setPress(e.target.value);
                setFieldsConfirmed(false);
              }}
              placeholder="例如：中信出版社"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 12, marginBottom: 14 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="field-label">
                出版年
                {renderFieldHint(parsed?.year)}
              </label>
              <input
                className="input"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="选填"
              />
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label className="field-label">ISBN</label>
              <input
                className="input"
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                placeholder="选填（自动校验）"
              />
              {isbnCheck && (
                <div
                  style={{
                    fontSize: 11.5,
                    marginTop: 4,
                    color: isbnCheck.valid ? 'var(--pine)' : 'var(--seal)',
                  }}
                >
                  {isbnCheck.reason}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="field-label">来源标签（选填）</label>
              <input
                className="input"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="例如：豆瓣读书页面"
              />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="field-label">来源链接（选填）</label>
              <input
                className="input"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="可粘贴公开书籍页链接"
              />
            </div>
          </div>

          {/* 显式确认 */}
          <div className="confirm-box">
            <label className="confirm-check">
              <input
                type="checkbox"
                checked={fieldsConfirmed}
                onChange={(e) => setFieldsConfirmed(e.target.checked)}
              />
              <span>我已核对书名、作者、出版社等信息无误。</span>
            </label>

            {useCover && (
              <label className="confirm-check">
                <input
                  type="checkbox"
                  checked={rightsConfirmed}
                  onChange={(e) => setRightsConfirmed(e.target.checked)}
                />
                <span>
                  我确认此裁切封面仅用于个人荐书卡片展示，版权归原权利人所有；若需公开传播请注意版权要求（也可切换为「不截取封面」）。
                </span>
              </label>
            )}
          </div>

          <div className="ocr-confirm-actions" style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={onBack}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={!canConfirm}
              onClick={() => void handleConfirm()}
            >
              确认并去写推荐理由
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
