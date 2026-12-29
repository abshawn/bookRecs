import type { CropRect, OcrBlock } from '../types';

export interface CoverSuggestion {
  rect: CropRect;
  confidence: 'high' | 'medium' | 'low';
  reason: string;
}

export interface SimpleImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function normalizeCropRect(rect: CropRect, minSize = 0.06): CropRect {
  const w = Math.max(minSize, Math.min(1, rect.w));
  const h = Math.max(minSize, Math.min(1, rect.h));
  const x = Math.max(0, Math.min(1 - w, rect.x));
  const y = Math.max(0, Math.min(1 - h, rect.y));
  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    w: Number(w.toFixed(4)),
    h: Number(h.toFixed(4)),
  };
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  return Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);
}

/**
 * Sample background color from the upper/left margins of the image.
 */
function estimateBackgroundColor(img: SimpleImageData): [number, number, number] {
  const { data, width, height } = img;
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const stepX = Math.max(1, Math.floor(width / 24));
  const stepY = Math.max(1, Math.floor(height / 24));

  const pushPx = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    rs.push(data[idx]);
    gs.push(data[idx + 1]);
    bs.push(data[idx + 2]);
  };

  for (let x = 0; x < width; x += stepX) {
    pushPx(x, Math.min(height - 1, Math.floor(height * 0.02)));
    pushPx(x, Math.min(height - 1, Math.floor(height * 0.96)));
  }
  for (let y = 0; y < height; y += stepY) {
    pushPx(Math.min(width - 1, Math.floor(width * 0.02)), y);
    pushPx(Math.min(width - 1, Math.floor(width * 0.98)), y);
  }

  const median = (arr: number[]) => {
    if (arr.length === 0) return 255;
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };

  return [median(rs), median(gs), median(bs)];
}

/**
 * Find the left edge of the metadata text column from OCR blocks (e.g. 作者 / 出版社 / ISBN).
 */
function findMetadataColumnLeft(ocrBlocks: OcrBlock[], imgWidth: number): number | null {
  if (!ocrBlocks || ocrBlocks.length === 0) return null;
  const metaRe = /作者|出版社|出品方|译者|出版年|ISBN|豆瓣评分|原作名/;
  const candidates = ocrBlocks
    .filter((b) => metaRe.test(b.text) && b.bbox.x0 > imgWidth * 0.14 && b.bbox.x0 < imgWidth * 0.75)
    .map((b) => b.bbox.x0 / imgWidth)
    .sort((a, b) => a - b);

  if (candidates.length > 0) {
    return candidates[0];
  }
  return null;
}

/**
 * Suggest a book cover crop rectangle using OCR layout clues + left-region visual contrast.
 * Pure function so it can be unit-tested in Node with synthetic image buffers.
 */
export function suggestCoverRect(
  image: SimpleImageData | null,
  ocrBlocks: OcrBlock[] = []
): CoverSuggestion {
  const defaultRect: CropRect = normalizeCropRect({ x: 0.05, y: 0.14, w: 0.24, h: 0.56 });

  if (!image || image.width < 40 || image.height < 40) {
    return {
      rect: defaultRect,
      confidence: 'low',
      reason: '图像尺寸较小或未加载，已给出默认左上书封参考框，请手动微调。',
    };
  }

  const { width, height, data } = image;
  const metaLeft = findMetadataColumnLeft(ocrBlocks, width);
  const maxSearchX = Math.floor(width * (metaLeft ? Math.max(0.18, Math.min(0.48, metaLeft - 0.015)) : 0.45));
  const minSearchY = Math.floor(height * 0.06);
  const maxSearchY = Math.floor(height * 0.92);

  const [bgR, bgG, bgB] = estimateBackgroundColor(image);
  const sampleStep = Math.max(1, Math.floor(Math.min(width, height) / 160));
  const diffThreshold = 42;

  const colHits: number[] = new Array(Math.ceil(maxSearchX / sampleStep)).fill(0);
  const rowHits: number[] = new Array(Math.ceil((maxSearchY - minSearchY) / sampleStep)).fill(0);
  let totalSampledCols = 0;
  let totalSampledRows = 0;

  for (let y = minSearchY; y < maxSearchY; y += sampleStep) {
    totalSampledCols++;
  }
  for (let x = 0; x < maxSearchX; x += sampleStep) {
    totalSampledRows++;
  }

  for (let y = minSearchY, ry = 0; y < maxSearchY; y += sampleStep, ry++) {
    for (let x = 0, cx = 0; x < maxSearchX; x += sampleStep, cx++) {
      const idx = (y * width + x) * 4;
      const alpha = data[idx + 3];
      if (alpha < 10) continue;
      const dist = colorDist(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
      if (dist > diffThreshold) {
        colHits[cx] = (colHits[cx] || 0) + 1;
        rowHits[ry] = (rowHits[ry] || 0) + 1;
      }
    }
  }

  // Dense visual region thresholds (ignore single thin text lines / borders)
  const minColDensity = Math.max(3, Math.floor(totalSampledCols * 0.14));
  const minRowDensity = Math.max(3, Math.floor(totalSampledRows * 0.16));

  // Find widest contiguous column run representing the cover block
  let bestColStart = -1;
  let bestColEnd = -1;
  let curStart = -1;
  for (let cx = 0; cx < colHits.length; cx++) {
    if (colHits[cx] >= minColDensity) {
      if (curStart === -1) curStart = cx;
    } else if (curStart !== -1) {
      if (cx - curStart > bestColEnd - bestColStart) {
        bestColStart = curStart;
        bestColEnd = cx;
      }
      curStart = -1;
    }
  }
  if (curStart !== -1 && colHits.length - curStart > bestColEnd - bestColStart) {
    bestColStart = curStart;
    bestColEnd = colHits.length;
  }

  // Find tallest contiguous row run representing the cover block
  let bestRowStart = -1;
  let bestRowEnd = -1;
  curStart = -1;
  for (let ry = 0; ry < rowHits.length; ry++) {
    if (rowHits[ry] >= minRowDensity) {
      if (curStart === -1) curStart = ry;
    } else if (curStart !== -1) {
      if (ry - curStart > bestRowEnd - bestRowStart) {
        bestRowStart = curStart;
        bestRowEnd = ry;
      }
      curStart = -1;
    }
  }
  if (curStart !== -1 && rowHits.length - curStart > bestRowEnd - bestRowStart) {
    bestRowStart = curStart;
    bestRowEnd = rowHits.length;
  }

  if (bestColStart === -1 || bestRowStart === -1) {
    return {
      rect: defaultRect,
      confidence: 'low',
      reason: '未检测到明显的左侧书封色块，已提供默认框选区域，请手动拖动覆盖封面。',
    };
  }

  const x0 = clamp01((bestColStart * sampleStep) / width);
  const x1 = clamp01((bestColEnd * sampleStep) / width);
  const y0 = clamp01((minSearchY + bestRowStart * sampleStep) / height);
  const y1 = clamp01((minSearchY + bestRowEnd * sampleStep) / height);

  const wPx = (x1 - x0) * width;
  const hPx = (y1 - y0) * height;
  const aspect = hPx > 0 ? wPx / hPx : 0;

  // Typical book cover portrait ratio roughly 0.50 .. 0.92
  const reasonableSize = x1 - x0 >= 0.08 && y1 - y0 >= 0.18;
  const reasonableAspect = aspect >= 0.45 && aspect <= 1.05;

  if (!reasonableSize || !reasonableAspect) {
    const adjustedRect = normalizeCropRect({
      x: x0,
      y: y0,
      w: Math.max(0.12, Math.min(0.32, x1 - x0)),
      h: Math.max(0.24, Math.min(0.75, y1 - y0)),
    });
    return {
      rect: adjustedRect,
      confidence: 'low',
      reason: '检测到的区域比例与常见书封有偏差，已自动粗框选，建议手动拖拽微调。',
    };
  }

  const confidence: CoverSuggestion['confidence'] = metaLeft ? 'high' : 'medium';
  return {
    rect: normalizeCropRect({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }),
    confidence,
    reason: metaLeft
      ? '已结合左侧视觉区域与 OCR 书目排版位置自动建议书封框，请核对边缘。'
      : '已根据截图左侧高对比度区域自动建议书封框，可拖动四角调整。',
  };
}
