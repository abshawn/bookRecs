import { extractIsbnCandidates, validateIsbn, type IsbnValidationResult } from './isbn.ts';

export type FieldConfidence = 'high' | 'medium' | 'low' | 'none';

export interface ExtractedField {
  value: string;
  confidence: FieldConfidence;
  evidence: string;
}

export interface ParsedBookMetadata {
  title: ExtractedField;
  author: ExtractedField;
  press: ExtractedField;
  year: ExtractedField;
  isbn: ExtractedField;
  isbnValidation: IsbnValidationResult | null;
  warnings: string[];
  rawLineCount: number;
}

const EMPTY_FIELD: ExtractedField = { value: '', confidence: 'none', evidence: '' };

const UI_NOISE_RE =
  /^(?:豆瓣读书|豆瓣|登录|注册|下载豆瓣|下载APP|搜索|书影音|小组|同城|豆品|想读|在读|读过|评价|短评|书评|豆瓣评分|目录|作者简介|内容简介|版权信息|原书名|译者|装帧|定价|页数|丛书|统一书号|加入购书单|写书评|写笔记|分享到|推荐|更多|首页|排行|分类|浏览发现|书名|书店|扫码|点击|https?:\/\/)/i;

const TRAILING_NOISE_RE =
  /\s*(?:想读|在读|读过|豆瓣评分|评价|短评|加入购书单|下载|登录|注册).*$/;

function cleanValue(v: string): string {
  return v
    .replace(/\u3000/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1')
    .replace(/([\u3400-\u9fff])\s*[:：]\s*(?=[\u3400-\u9fff])/g, '$1：')
    .replace(TRAILING_NOISE_RE, '')
    .replace(/^[:：\-—·\s]+/, '')
    .replace(/[|｜\s]+$/, '')
    .trim();
}

function normalizeLabelLine(line: string): string {
  return line
    .replace(/\u3000/g, ' ')
    .replace(/\s*([:：])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLabeledValue(
  lines: string[],
  labelRe: RegExp
): { value: string; evidence: string; lineIndex: number } | null {
  for (let i = 0; i < lines.length; i++) {
    const rawLine = normalizeLabelLine(lines[i]);
    const m = rawLine.match(labelRe);
    if (!m) continue;

    // Inline value after colon
    const rest = cleanValue(rawLine.slice(m[0].length));
    if (rest && !/^(?:[:：]?)$/.test(rest)) {
      return { value: rest, evidence: lines[i], lineIndex: i };
    }

    // Value on the immediately following non-empty line (common in OCR layouts)
    if (i + 1 < lines.length) {
      const next = cleanValue(lines[i + 1]);
      if (next && !/^(?:作者|出版社|出品方|提供方|类别|字数|原作名|译者|出版年|出版时间|页数|定价|装帧|丛书|ISBN)\s*[:：]?/i.test(next)) {
        return { value: next, evidence: `${lines[i]} ${lines[i + 1]}`, lineIndex: i + 1 };
      }
    }
  }
  return null;
}

function extractYear(raw: string): string {
  const m = raw.match(/(19\d{2}|20\d{2})(?:\s*[-/.年]\s*(\d{1,2}))?/);
  if (!m) return '';
  if (m[2]) {
    const month = Number(m[2]);
    if (month >= 1 && month <= 12) {
      return `${m[1]}-${month}`;
    }
  }
  return m[1];
}

function isLikelyUiNoise(line: string): boolean {
  const s = line.trim();
  if (!s) return true;
  if (UI_NOISE_RE.test(s)) return true;
  // Pure digits, punctuation, or rating lines like "8.5" / "12345人评价"
  if (/^[\d.\s/()%+—\-:：•·|]+$/.test(s)) return true;
  if (/人评价|星力|★|☆/.test(s)) return true;
  if (/^(?:作者|出版社|出品方|提供方|类别|字数|原作名|译者|出版年|出版时间|页数|定价|装帧|丛书|ISBN)\s*[:：]/i.test(s)) return true;
  return false;
}

/**
 * Extract book metadata from raw OCR text WITHOUT hallucination.
 * Missing or uncertain fields are intentionally left empty or marked low-confidence.
 */
export function parseBookMetadataFromOcr(rawText: string): ParsedBookMetadata {
  const warnings: string[] = [];
  const normalizedRaw = (rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();

  if (!normalizedRaw) {
    return {
      title: { ...EMPTY_FIELD },
      author: { ...EMPTY_FIELD },
      press: { ...EMPTY_FIELD },
      year: { ...EMPTY_FIELD },
      isbn: { ...EMPTY_FIELD },
      isbnValidation: null,
      warnings: ['未能从截图中识别出文字，请尝试裁切更清晰的区域，或直接手动填写书目信息。'],
      rawLineCount: 0,
    };
  }

  const lines = normalizedRaw
    .split('\n')
    .map((l) => l.replace(/\u3000/g, ' ').replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1').trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      title: { ...EMPTY_FIELD },
      author: { ...EMPTY_FIELD },
      press: { ...EMPTY_FIELD },
      year: { ...EMPTY_FIELD },
      isbn: { ...EMPTY_FIELD },
      isbnValidation: null,
      warnings: ['识别结果为空白内容，请手动填写书目信息。'],
      rawLineCount: 0,
    };
  }

  // 1) Author
  const authorHit = extractLabeledValue(lines, /^(?:作\s*者|著\s*者|编\s*著|Author)\s*[:：]?/i);
  const author: ExtractedField = authorHit
    ? {
        value: authorHit.value.replace(/\s*\/\s*/g, ' / ').replace(/\s*著$/, '').trim(),
        confidence: 'high',
        evidence: authorHit.evidence,
      }
    : { ...EMPTY_FIELD };

  // 2) Publisher / Press
  let pressHit = extractLabeledValue(lines, /^(?:出\s*版\s*社|出版方|Publisher)\s*[:：]?/i);
  let press: ExtractedField = { ...EMPTY_FIELD };
  if (pressHit) {
    press = { value: pressHit.value, confidence: 'high', evidence: pressHit.evidence };
  } else {
    // Conservative fallback: a standalone line explicitly naming a publisher
    const standalonePress = lines.find((l) =>
      /(?:出版社|出版公司|印书馆|出版集团)/.test(l) && l.length <= 36
    );
    if (standalonePress) {
      const cleaned = cleanValue(standalonePress.replace(/^.*?[：:]/, ''));
      if (cleaned) {
        press = { value: cleaned, confidence: 'medium', evidence: standalonePress };
      }
    }
  }

  // 3) Publication Year
  const yearHit = extractLabeledValue(lines, /^(?:出\s*版\s*年|出版时间|出版日期|发行时间|Published)\s*[:：]?/i);
  let year: ExtractedField = { ...EMPTY_FIELD };
  if (pressHit) {
    const combined = pressHit.value.match(/^(.*?)\s*[/／|｜]\s*((?:19|20)\d{2}(?:[-/.年]\d{1,2})?)\s*$/);
    if (combined) {
      press = { ...press, value: cleanValue(combined[1]) };
      year = { value: extractYear(combined[2]), confidence: 'high', evidence: pressHit.evidence };
    }
  }
  if (yearHit) {
    const parsedYear = extractYear(yearHit.value);
    if (parsedYear) {
      year = { value: parsedYear, confidence: 'high', evidence: yearHit.evidence };
    } else {
      year = { value: yearHit.value, confidence: 'low', evidence: yearHit.evidence };
      warnings.push('出版年格式较特殊，请人工核对。');
    }
  }

  // 4) ISBN (strict checksum validation, never fabricate digits)
  const isbnHit = extractLabeledValue(lines, /^ISBN(?:-1[03])?\s*[:：]?/i);
  const candidates = extractIsbnCandidates(normalizedRaw);
  let chosenIsbnRaw = '';
  let isbnEvidence = '';
  if (isbnHit) {
    const fromHit = extractIsbnCandidates(isbnHit.value);
    chosenIsbnRaw = fromHit[0] || cleanValue(isbnHit.value.split(/\s+/)[0] || '');
    isbnEvidence = isbnHit.evidence;
  } else if (candidates.length > 0) {
    // Prefer a checksum-valid candidate if multiple appear
    const validOne = candidates.find((c) => validateIsbn(c).valid);
    chosenIsbnRaw = validOne || candidates[0];
    isbnEvidence = chosenIsbnRaw;
  }

  let isbn: ExtractedField = { ...EMPTY_FIELD };
  let isbnValidation: IsbnValidationResult | null = null;
  if (chosenIsbnRaw) {
    isbnValidation = validateIsbn(chosenIsbnRaw);
    isbn = {
      value: isbnValidation.valid ? isbnValidation.formatted : chosenIsbnRaw,
      confidence: isbnValidation.valid ? 'high' : 'low',
      evidence: isbnEvidence,
    };
    if (!isbnValidation.valid) {
      warnings.push(`识别到的 ISBN「${chosenIsbnRaw}」未通过校验：${isbnValidation.reason}`);
    }
  }

  // 5) Title
  let title: ExtractedField = { ...EMPTY_FIELD };
  const titleLabeled = extractLabeledValue(lines, /^(?:书\s*名|Title)\s*[:：]/i);
  if (titleLabeled) {
    title = { value: titleLabeled.value, confidence: 'high', evidence: titleLabeled.evidence };
  } else {
    // Look for an explicit 《书名》 in the top lines
    const topText = lines.slice(0, Math.min(8, lines.length)).join('\n');
    const bracketMatch = topText.match(/《([^《》\n]{1,40})》/);
    if (bracketMatch) {
      title = {
        value: cleanValue(bracketMatch[1]),
        confidence: 'medium',
        evidence: bracketMatch[0],
      };
    } else {
      // Choose the first clean non-metadata, non-UI line before the author/press block
      const metadataStartIdx = [authorHit?.lineIndex, pressHit?.lineIndex]
        .filter((x): x is number => typeof x === 'number')
        .sort((a, b) => a - b)[0];
      const searchLimit = metadataStartIdx !== undefined && metadataStartIdx > 0 ? metadataStartIdx : Math.min(6, lines.length);

      for (let i = 0; i < searchLimit; i++) {
        const candidate = cleanValue(lines[i]);
        if (candidate.length < 1 || candidate.length > 48) continue;
        if (isLikelyUiNoise(candidate)) continue;
        if (/(?:出版社|出版公司|印书馆|ISBN)/i.test(candidate)) continue;
        title = {
          value: candidate,
          confidence: 'medium',
          evidence: lines[i],
        };
        break;
      }
    }
  }

  if (!title.value) warnings.push('未能自动识别书名，请手动填写。');
  if (!author.value) warnings.push('未能自动识别作者，请手动填写。');
  if (!press.value) warnings.push('未能自动识别出版社，请手动填写。');

  return {
    title,
    author,
    press,
    year,
    isbn,
    isbnValidation,
    warnings,
    rawLineCount: lines.length,
  };
}
