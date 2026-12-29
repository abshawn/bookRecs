import type { RecipientType } from '../types';

export interface ParsedIntent {
  raw: string;
  title: string;
  recipient: RecipientType | null;
  recipientLabel: string | null;
  reasonHint: string;
  confidence: 'high' | 'medium' | 'low';
  explanation: string;
}

export interface PublicBookSearchLink {
  id: string;
  label: string;
  url: string;
  hint: string;
  primary?: boolean;
}

const RECIPIENT_KEYWORDS: Array<{ type: RecipientType; terms: string[] }> = [
  {
    type: '孩子',
    terms: ['儿子', '女儿', '孩子', '小朋友', '宝宝', '闺女', '小子', '小孩', '娃', '侄子', '侄女', '外甥女', '外甥'],
  },
  {
    type: '父母',
    terms: ['爸爸', '妈妈', '父亲', '母亲', '父母', '老爸', '老妈', '爸妈', '爸', '妈', '爹', '娘', '长辈', '爷爷', '奶奶', '外公', '外婆'],
  },
  {
    type: '爱人',
    terms: ['老婆', '老公', '爱人', '伴侣', '妻子', '丈夫', '女朋友', '男朋友', '女友', '男友', '另一半', '先生', '太太', '对象'],
  },
  {
    type: '朋友',
    terms: ['好朋友', '朋友', '好友', '同事', '同学', '室友', '闺蜜', '兄弟', '哥们', '姐妹', '伙伴', '新人', '学弟', '学妹', '学生', '老师', '领导'],
  },
  {
    type: '自己',
    terms: ['自己', '本人', '未来的我'],
  },
];

function findRecipient(text: string): { type: RecipientType; label: string; index: number } | null {
  let best: { type: RecipientType; label: string; index: number } | null = null;
  for (const group of RECIPIENT_KEYWORDS) {
    for (const term of group.terms) {
      const idx = text.indexOf(term);
      if (idx === -1) continue;
      // Prefer explicit prepositions right before the term (e.g. 给儿子, 推荐给朋友, 为妈妈)
      if (
        !best ||
        idx < best.index ||
        (idx === best.index && term.length > best.label.length)
      ) {
        best = { type: group.type, label: term, index: idx };
      }
    }
  }
  return best;
}

function cleanTitle(raw: string): string {
  return raw
    .trim()
    .replace(/^[《「『“"'【\s]+/, '')
    .replace(/[》」』”"'】\s，。！？；：、,.!?;:]+$/, '')
    .replace(/^(?:一本|这本|那本|书籍|图书)\s*/, '')
    .trim();
}

/**
 * Rule-based local intent parser (transparent, zero AI fabrication).
 * Extracts book title, recipient category, and optional user-written reason clause.
 */
export function parseRecommendationIntent(input: string): ParsedIntent {
  const raw = (input || '').trim();
  if (!raw) {
    return {
      raw: '',
      title: '',
      recipient: null,
      recipientLabel: null,
      reasonHint: '',
      confidence: 'low',
      explanation: '请先输入书名，或直接说一句荐书想法（例如：我想把《反向学习》推荐给儿子）。',
    };
  }

  // Extract optional inline reason if the user explicitly wrote "因为..."
  let mainPart = raw;
  let reasonHint = '';
  const becauseMatch = raw.match(/[，,；;\s]?(因为.+)$/);
  if (becauseMatch && becauseMatch.index !== undefined && becauseMatch.index > 0) {
    reasonHint = becauseMatch[1].trim();
    mainPart = raw.slice(0, becauseMatch.index).trim();
  }

  // 1) Explicit book title marks: 《...》, 「...」, "..."
  const quotedMatch =
    mainPart.match(/《([^《》]{1,60})》/) ||
    mainPart.match(/「([^「」]{1,60})」/) ||
    mainPart.match(/『([^『』]{1,60})』/) ||
    mainPart.match(/“([^“”]{1,60})”/) ||
    mainPart.match(/"([^"]{1,60})"/);

  let title = quotedMatch ? cleanTitle(quotedMatch[1]) : '';
  let recipientHit = findRecipient(mainPart);

  // 2) Natural sentence patterns without book title marks
  if (!title) {
    // 2a) Handle "送给老婆一本小王子" / "推荐给朋友置身事内" by stripping known recipient prefix directly
    const givePrefixMatch = mainPart.match(/^(?:我想|我要|想|要|准备|打算)?(?:推荐|分享|送|荐|安利)给\s*(.+)$/);
    if (givePrefixMatch && recipientHit) {
      const afterGive = givePrefixMatch[1].trim();
      if (afterGive.startsWith(recipientHit.label)) {
        const rest = afterGive.slice(recipientHit.label.length).replace(/^(?:一本|这本|那本|书籍|图书)\s*/, '').trim();
        if (rest) {
          title = cleanTitle(rest);
        }
      }
    }
  }

  if (!title) {
    const patterns: RegExp[] = [
      // "我想把反向学习推荐给儿子" / "把反向学习送给妈妈"
      /(?:想把|要把|准备把|打算把|把)\s*(.+?)\s*(?:推荐给|送给|分享给|荐给|安利给|给)\s*([^\s，。！？,]+)/,
      // "给儿子推荐反向学习" / "为妈妈推荐置身事内"
      /(?:想给|要给|准备给|给|为)\s*([^\s，。！？,]{1,8}?)\s*(?:推荐|分享|送|荐|安利)(?:一本|这本)?\s*(.+)/,
      // "推荐反向学习给儿子"
      /(?:我想|我要|想|要)?(?:推荐|分享|送|荐|安利)(?:一本|这本)?\s*(.+?)\s*给\s*([^\s，。！？,]+)/,
      // "推荐给儿子一本反向学习" (fallback when recipient wasn't in keyword list)
      /(?:我想|我要|想|要)?(?:推荐|分享|送|荐|安利)给\s*([^\s，。！？,]{1,8}?)(?:一本|这本|那本)\s*(.+)/,
      // "我想推荐反向学习"
      /(?:我想|我要|想|要)?(?:推荐|分享|安利)(?:一本|这本)?\s*(.+)/,
    ];

    for (let i = 0; i < patterns.length; i++) {
      const m = mainPart.match(patterns[i]);
      if (!m) continue;
      if (i === 0 || i === 2) {
        title = cleanTitle(m[1]);
        const target = findRecipient(m[2]);
        if (target) recipientHit = target;
      } else if (i === 1 || i === 3) {
        const target = findRecipient(m[1]);
        if (target) recipientHit = target;
        title = cleanTitle(m[2]);
      } else {
        title = cleanTitle(m[1]);
      }
      if (title) break;
    }
  }

  // 3) Fallback: treat the whole short input as a title
  if (!title) {
    title = cleanTitle(mainPart);
  }

  // Remove accidental trailing/leading verbs if input still carries them
  if (recipientHit && title === recipientHit.label) {
    title = '';
  }

  const confidence: ParsedIntent['confidence'] =
    quotedMatch || (title && recipientHit && mainPart !== title)
      ? 'high'
      : title
        ? 'medium'
        : 'low';

  const parts: string[] = [];
  if (title) parts.push(`书名「${title}」`);
  if (recipientHit) {
    const labelText =
      recipientHit.label === recipientHit.type
        ? recipientHit.type
        : `${recipientHit.label} → 归入「${recipientHit.type}」`;
    parts.push(`推荐对象「${labelText}」`);
  }
  if (reasonHint) parts.push('已保留你的原话作为理由草稿');

  const explanation =
    parts.length > 0
      ? `已从你的输入中提取：${parts.join('，')}。请核对或随时修改。`
      : '未能明确识别书名，请直接输入或确认书名后再去搜索。';

  return {
    raw,
    title,
    recipient: recipientHit ? recipientHit.type : null,
    recipientLabel: recipientHit ? recipientHit.label : null,
    reasonHint,
    confidence,
    explanation,
  };
}

/**
 * Standard public Douban book search link (opened explicitly by user gesture).
 */
export function buildDoubanSearchUrl(title: string): string {
  const q = (title || '').trim();
  if (!q) return 'https://book.douban.com/';
  return `https://book.douban.com/subject_search?search_text=${encodeURIComponent(q)}`;
}

export function buildPublicSearchLinks(title: string): PublicBookSearchLink[] {
  const q = (title || '').trim();
  const encoded = encodeURIComponent(q);
  return [
    {
      id: 'douban',
      label: '豆瓣读书',
      url: q ? `https://book.douban.com/subject_search?search_text=${encoded}` : 'https://book.douban.com/',
      hint: '常用中文书目与版次信息（需手动点击打开）',
      primary: true,
    },
    {
      id: 'weread',
      label: '微信读书',
      url: q ? `https://weread.qq.com/web/search/books?keyword=${encoded}` : 'https://weread.qq.com/',
      hint: '电子书与出版信息补充',
    },
    {
      id: 'openlibrary',
      label: 'Open Library',
      url: q ? `https://openlibrary.org/search?q=${encoded}` : 'https://openlibrary.org/',
      hint: '英文与国际 ISBN 公共书目',
    },
  ];
}
