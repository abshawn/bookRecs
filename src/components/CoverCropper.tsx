import React, { useRef, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { CropRect } from '../types';
import { normalizeCropRect } from '../utils/coverSuggest';

interface CoverCropperProps {
  imageUrl: string;
  rect: CropRect;
  suggestionReason?: string;
  suggestionConfidence?: 'high' | 'medium' | 'low';
  onChange: (rect: CropRect) => void;
  onResetAuto: () => void;
  previewDataUrl: string | null;
  previewBytes: number;
  useCover: boolean;
  onToggleUseCover: (use: boolean) => void;
}

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';

export const CoverCropper: React.FC<CoverCropperProps> = ({
  imageUrl,
  rect,
  suggestionReason,
  suggestionConfidence,
  onChange,
  onResetAuto,
  previewDataUrl,
  previewBytes,
  useCover,
  onToggleUseCover,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startRect: CropRect;
    stageW: number;
    stageH: number;
  } | null>(null);
  const [showSliders, setShowSliders] = useState(false);
  const [showEditor, setShowEditor] = useState(() => !window.matchMedia('(max-width: 700px)').matches);

  function startDrag(e: React.PointerEvent<HTMLElement>, mode: DragMode) {
    e.preventDefault();
    e.stopPropagation();
    const stage = stageRef.current;
    if (!stage) return;
    const bounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startRect: rect,
      stageW: bounds.width,
      stageH: bounds.height,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    e.preventDefault();
    const dx = (e.clientX - drag.startX) / drag.stageW;
    const dy = (e.clientY - drag.startY) / drag.stageH;
    const s = drag.startRect;
    const minSize = 0.06;

    if (drag.mode === 'move') {
      onChange(
        normalizeCropRect({
          x: Math.max(0, Math.min(1 - s.w, s.x + dx)),
          y: Math.max(0, Math.min(1 - s.h, s.y + dy)),
          w: s.w,
          h: s.h,
        })
      );
      return;
    }

    let x0 = s.x;
    let y0 = s.y;
    let x1 = s.x + s.w;
    let y1 = s.y + s.h;

    if (drag.mode === 'nw' || drag.mode === 'sw') {
      x0 = Math.max(0, Math.min(x1 - minSize, s.x + dx));
    }
    if (drag.mode === 'ne' || drag.mode === 'se') {
      x1 = Math.min(1, Math.max(x0 + minSize, s.x + s.w + dx));
    }
    if (drag.mode === 'nw' || drag.mode === 'ne') {
      y0 = Math.max(0, Math.min(y1 - minSize, s.y + dy));
    }
    if (drag.mode === 'sw' || drag.mode === 'se') {
      y1 = Math.min(1, Math.max(y0 + minSize, s.y + s.h + dy));
    }

    onChange(normalizeCropRect({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }));
  }

  function endDrag() {
    dragRef.current = null;
  }

  const sizeKb = previewBytes > 0 ? Math.max(1, Math.round(previewBytes / 1024)) : 0;

  return (
    <div className="card" style={{ padding: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>核对自动裁切的书封</div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>
            只保存小封面，不保存原图
          </div>
        </div>
        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={()=>setShowEditor(v=>!v)}
            aria-expanded={showEditor}>{showEditor?'收起裁切':'调整书封'}</button>
          {showEditor && <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onResetAuto}>
            <RotateCcw size={13} />
            自动建议
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowSliders((v) => !v)}
            aria-expanded={showSliders}
          >
            <SlidersHorizontal size={13} />
            微调坐标
          </button>
          </>}
        </div>
      </div>

      {suggestionReason && (
        <div
          style={{
            fontSize: 12,
            padding: '8px 11px',
            borderRadius: 8,
            marginBottom: 12,
            background: suggestionConfidence === 'low' ? 'var(--amber-bg)' : 'var(--pine-bg)',
            color: suggestionConfidence === 'low' ? 'var(--amber)' : 'var(--pine)',
          }}
        >
          {suggestionReason}
        </div>
      )}

      <div hidden={!showEditor}>
      <div
        ref={stageRef}
        className="crop-stage"
        aria-label="书封裁切预览区"
      >
        <img
          src={imageUrl}
          alt="用户导入的临时书籍页面截图"
          className="crop-stage-img"
          draggable={false}
        />

        {useCover && (
          <div
            className="crop-box"
            style={{
              left: `${rect.x * 100}%`,
              top: `${rect.y * 100}%`,
              width: `${rect.w * 100}%`,
              height: `${rect.h * 100}%`,
            }}
            onPointerDown={(e) => startDrag(e, 'move')}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            role="group"
            aria-label="可拖动和缩放的书封裁切框"
          >
            <span className="crop-box-label">拖动移动 · 拉角缩放</span>
            <button
              type="button"
              className="crop-handle nw"
              aria-label="调整裁切框左上角"
              onPointerDown={(e) => startDrag(e, 'nw')}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
            <button
              type="button"
              className="crop-handle ne"
              aria-label="调整裁切框右上角"
              onPointerDown={(e) => startDrag(e, 'ne')}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
            <button
              type="button"
              className="crop-handle sw"
              aria-label="调整裁切框左下角"
              onPointerDown={(e) => startDrag(e, 'sw')}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
            <button
              type="button"
              className="crop-handle se"
              aria-label="调整裁切框右下角"
              onPointerDown={(e) => startDrag(e, 'se')}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
          </div>
        )}
      </div>

      {showSliders && useCover && (
        <div className="crop-sliders">
          <label className="crop-slider-row">
            <span>左距 X</span>
            <input
              type="range"
              min={0}
              max={Math.max(0, Math.round((1 - rect.w) * 100))}
              value={Math.round(rect.x * 100)}
              onChange={(e) => onChange(normalizeCropRect({ ...rect, x: Number(e.target.value) / 100 }))}
            />
            <span>{Math.round(rect.x * 100)}%</span>
          </label>
          <label className="crop-slider-row">
            <span>上距 Y</span>
            <input
              type="range"
              min={0}
              max={Math.max(0, Math.round((1 - rect.h) * 100))}
              value={Math.round(rect.y * 100)}
              onChange={(e) => onChange(normalizeCropRect({ ...rect, y: Number(e.target.value) / 100 }))}
            />
            <span>{Math.round(rect.y * 100)}%</span>
          </label>
          <label className="crop-slider-row">
            <span>宽度 W</span>
            <input
              type="range"
              min={6}
              max={Math.max(6, Math.round((1 - rect.x) * 100))}
              value={Math.round(rect.w * 100)}
              onChange={(e) => onChange(normalizeCropRect({ ...rect, w: Number(e.target.value) / 100 }))}
            />
            <span>{Math.round(rect.w * 100)}%</span>
          </label>
          <label className="crop-slider-row">
            <span>高度 H</span>
            <input
              type="range"
              min={6}
              max={Math.max(6, Math.round((1 - rect.y) * 100))}
              value={Math.round(rect.h * 100)}
              onChange={(e) => onChange(normalizeCropRect({ ...rect, h: Number(e.target.value) / 100 }))}
            />
            <span>{Math.round(rect.h * 100)}%</span>
          </label>
        </div>
      )}

      </div>
      <div className="crop-preview-row">
        <div className="crop-preview-thumb">
          {useCover && previewDataUrl ? (
            <img src={previewDataUrl} alt="裁切后的书封预览" />
          ) : (
            <span style={{ fontSize: 11, color: 'var(--ink-3)', textAlign: 'center', padding: 6 }}>
              仅用排版封面
            </span>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            {useCover ? '将保存裁切后的压缩封面' : '不使用截图封面'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 3 }}>
            {useCover
              ? sizeKb > 0
                ? `JPEG 压缩 · 约 ${sizeKb} KB（上限 120 KB）`
                : '正在生成预览…'
              : '将自动生成简洁的文字排版书封，无需担心封面版权。'}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${useCover ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => onToggleUseCover(true)}
            >
              使用裁切封面
            </button>
            <button
              type="button"
              className={`btn btn-sm ${!useCover ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => onToggleUseCover(false)}
            >
              不截取封面
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
