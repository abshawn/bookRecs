import type {
  Book,
  BookRecord,
  QuestionFeedback,
  RealmDef,
  RealmInfo,
  RecipientType,
  RecordStats,
  StrengthItem,
  ValidityIssue,
} from '../types';

export const RECIPIENTS: Array<{ id: RecipientType; desc: string; short: string }> = [
  { id: '自己', desc: '为自己留一份阅读记录', short: '留给未来重读' },
  { id: '孩子', desc: '为他的成长留一份期待', short: '为他的成长' },
  { id: '父母', desc: '用一本书表达一份关心', short: '表达一份关心' },
  { id: '朋友', desc: '借一本书说说心里话', short: '说说心里话' },
  { id: '爱人', desc: '把想说的话，放进一本书里', short: '把话放进书里' },
];

// 基本有效性：只回答「能不能发布」，不评价写得好不好
const isRepeatOnly = (t: string): boolean => {
  const s = t.replace(/\s/g, '');
  return s.length > 2 && new Set(s.split('')).size <= 1;
};

export function hasRealText(t: string): boolean {
  const s = (t || '').replace(/\s/g, '');
  if (!s) return false;
  if (!/[\u4e00-\u9fa5A-Za-z0-9]/.test(s)) return false;
  if (isRepeatOnly(s)) return false;
  return true;
}

// 推广 / 违规信息检查：推荐理由与提问都必须检查
const PROMO_RE = [
  /加微信|加我微信|微信号|加 ?[Vv]|vx|VX|微信扫码|扫码加|二维码/,
  /代购|返利|返现|优惠券|领券|折扣码|团购|下单|购买链接|促销|低价出售/,
  /私信我|主页有|联系方式|QQ ?群|公众号搜|点击链接/,
];

export function promoHit(text: string): string | null {
  const s = text || '';
  if (!s) return null;
  for (const re of PROMO_RE) {
    const m = s.match(re);
    if (m) return m[0];
  }
  return null;
}

export function getValidityIssues(params: {
  book: Book | null;
  bookVerified: boolean;
  reason: string;
  hasQ: boolean;
  question: string;
}): ValidityIssue[] {
  const { book, bookVerified, reason, hasQ, question } = params;
  const out: ValidityIssue[] = [];
  if (!book) {
    out.push({ key: 'book', text: '还没有确认要推荐哪一本书' });
  } else if (!bookVerified || !book.title.trim() || !book.author.trim() || !book.press.trim()) {
    out.push({
      key: 'version',
      text: `《${book.title || '这本书'}》的版本信息还没补全（必填：书名、作者、出版社）`,
    });
  }
  if (!hasRealText(reason)) {
    out.push({ key: 'reason', text: '推荐理由还没有写——哪怕只是一句话也可以' });
  }
  const rh = promoHit(reason);
  if (rh) {
    out.push({ key: 'policy', text: `推荐理由里有推广信息（「${rh}」），发布前需要去掉` });
  }
  const qh = hasQ ? promoHit(question) : null;
  if (qh) {
    out.push({ key: 'policyQ', text: `提问里有推广信息（「${qh}」），发布前需要去掉` });
  }
  return out;
}

// 推荐质量示意分：五维（动机/理解/适配/价值/表达）各 20，共 100。仅用于境界门槛，不决定能否发布。
export function qualityScore(reason: string, recipient?: RecipientType | null): number {
  const r = reason || '';
  const len = r.replace(/\s/g, '').length;
  const self = !recipient || recipient === '自己';
  let motive = 9;
  let understand = 6;
  let fit = 8;
  let value = 8;
  let express = 9;

  if (/因为|所以|希望|想让|值得|推荐给|原因/.test(r)) motive += 4;
  if (/我/.test(r)) motive += 4;
  if (/第一次|意识到|发现|原来/.test(r)) motive += 3;

  if (/书里|书中|作者|观点|那句|这段|第一章|故事|案例/.test(r)) understand += 7;
  if (len >= 40) understand += 4;
  if (len >= 80) understand += 3;

  if (self) {
    fit += 8;
    if (/我|自己/.test(r)) fit += 2;
  } else {
    if (r.includes(recipient) || r.includes('你')) fit += 7;
    if (/适合|需要|最近|正在/.test(r)) fit += 3;
  }

  if (len >= 40) value += 4;
  if (len >= 80) value += 4;
  if (/第一次|意识到|发现|原来|改变/.test(r)) value += 4;

  const st = (r.match(/[。！？!?]/g) || []).length;
  if (st >= 2) express += 4;
  if (len >= 30) express += 3;
  if (!/非常|极其|十分|超级|绝对/.test(r)) express += 2;

  const clamp = (v: number) => Math.max(0, Math.min(20, v));
  return clamp(motive) + clamp(understand) + clamp(fit) + clamp(value) + clamp(express);
}

// 证据化肯定 + 可选建议：不在原文里找不到证据，就不虚夸
export function buildQualityFeedback(
  reason: string,
  recipient?: RecipientType | null
): { strengths: StrengthItem[]; suggestions: string[] } {
  const r = (reason || '').trim();
  const self = !recipient || recipient === '自己';
  const strengths: StrengthItem[] = [];

  if (/因为|所以|希望|想让|值得|原因|推荐给|想推荐/.test(r)) {
    strengths.push({
      dimension: '推荐动机',
      text: self ? '你说清楚了它为什么值得留下' : '你说清楚了为什么想把它给对方',
    });
  }
  if (/(书里|书中|作者|观点|故事|案例|那句|这段|第一章)/.test(r)) {
    strengths.push({
      dimension: '内容理解',
      text: '你提到了书里具体的东西，不是泛泛说「好看」',
    });
  }
  if (self && /我|自己/.test(r) && r.length >= 10) {
    strengths.push({
      dimension: '自我审视',
      text: '你不是在评价这本书，是在说它照见了你的什么',
    });
  } else if (!self && (r.includes(recipient) || r.includes('你'))) {
    strengths.push({
      dimension: '对象适配',
      text: `你写的话是冲着「${recipient}」说的`,
    });
  }
  if (r.replace(/\s/g, '').length >= 30 && /[。！？!?]/.test(r)) {
    strengths.push({
      dimension: '表达语气',
      text: '像在和人说话，有自己的语气',
    });
  }

  const suggestions: string[] = [];
  if (!/(书里|书中|作者|观点|故事|案例|那句|这段|第一章)/.test(r)) {
    suggestions.push('如果愿意，可以说说书里哪一个观点或哪一段让你想到了它——具体细节比形容词更有分量。');
  }
  if (!self && !(r.includes(recipient) || r.includes('你'))) {
    suggestions.push(`可以补一句「为什么适合${recipient}」，让对方感觉这是专门写给自己的。`);
  }
  if (r.replace(/\s/g, '').length < 15) {
    suggestions.push('你写下的这句很简短。哪怕补一句「它让我想到了什么」，读到的人也更容易明白你的心意。');
  }
  if (suggestions.length < 2) {
    suggestions.push('说说读完之后你改变了什么看法，会比「值得一读」更让人动心。');
  }

  return { strengths, suggestions };
}

export function questionScore(q: string): number {
  const s = (q || '').trim();
  if (!s) return 0;
  const generic = /^(你觉得|你认为|大家|这本书)?[^。？?]{0,6}(怎么样|好看吗|好不好|有意思吗|值得读吗|有用吗)[？?]?$/.test(s);
  if (generic) return Math.min(55, 40 + (/你|自己/.test(s) ? 8 : 0));
  let sc = 40;
  if (/如果|假如|当你|读完|回想|身边|曾经|最近|哪一个|哪些|为什么|会不会|是否|选择|改变/.test(s)) sc += 25;
  if (s.replace(/\s/g, '').length >= 18) sc += 12;
  if (/你|自己/.test(s)) sc += 8;
  if (!/值得|好吗|对不对/.test(s)) sc += 5;
  return Math.min(100, sc);
}

export function buildQuestionFeedback(q: string): QuestionFeedback | null {
  const s = (q || '').trim();
  if (!s) return null;
  const score = questionScore(s);
  if (score >= 80) {
    const frag = (s.match(/[^，。；？、]{4,16}/) || [s.slice(0, 12)])[0];
    return {
      tone: 'praise',
      score,
      title: '这个问题问得有分量',
      body: `你把问题落到了「${frag}」这样的具体处，不是一句客套的「你觉得怎么样」。读者读到这里，会顺着往下想——这正是一个好问题的样子。`,
      note: '不打分，也不影响发布。',
    };
  }
  const generic = /^(你觉得|你认为|大家|这本书)?[^。？?]{0,6}(怎么样|好看吗|好不好|有意思吗|值得读吗|有用吗)[？?]?$/.test(s);
  if (generic) {
    return {
      tone: 'suggest',
      score,
      title: '这个问题，还可以再具体一点',
      body: '它现在比较通用——换一个人、换一本书，这句话也还成立。如果愿意，可以把它落到一个具体的场景或选择上，比如「读完之后，你会重新考虑哪一件正在做的事？」',
      note: '这只是可选建议，不填也不影响发布，更不影响这条荐书的完整。',
    };
  }
  return {
    tone: 'light',
    score,
    title: '这个问题有方向，但还差一个落点',
    body: '它已经不只是「好不好看」，不过还比较宽，读者不太容易知道从哪儿想起。可以把它收到一个具体处境上，比如「你最近在做的那件事，读完会让你重新评估哪一点？」',
    note: '可选建议，不影响发布。',
  };
}

export function statsOf(records: BookRecord[]): RecordStats {
  const list = records || [];
  const n = list.length;
  const scores = list.map((r) => r.score || 0);
  const sum = scores.reduce((a, b) => a + b, 0);
  return {
    n,
    avg: n ? Math.round(sum / n) : 0,
    passed: scores.filter((s) => s >= 60).length,
    good: scores.filter((s) => s >= 70).length,
    excellent: scores.filter((s) => s >= 85).length,
    recipients: new Set(list.map((r) => r.recipient || '自己')).size,
    months: new Set(list.map((r) => (r.date || '2026-12').slice(0, 7))).size,
    qPassed: list.filter((r) => r.hasQ && (r.qScore || 0) >= 80).length,
  };
}

export const REALM_DEFS: RealmDef[] = [
  {
    name: '炼气',
    pos: '初入荐书之道',
    reqs: (s) => [{ t: '完成 1 条有效荐书', now: `现有 ${s.n} 条`, ok: s.n >= 1 }],
  },
  {
    name: '金丹',
    pos: '开始形成稳定的荐书能力',
    reqs: (s) => [
      { t: '累计 3 条有效荐书', now: `现有 ${s.n} 条`, ok: s.n >= 3 },
      { t: '3 条均达到合格质量（60 分以上）', now: `现有 ${s.passed} 条`, ok: s.passed >= 3 },
      { t: '至少 2 条达到良好（70 分以上）', now: `现有 ${s.good} 条`, ok: s.good >= 2 },
    ],
  },
  {
    name: '大乘',
    pos: '形成成熟的荐书能力',
    reqs: (s) => [
      { t: '累计 10 条有效荐书', now: `现有 ${s.n} 条`, ok: s.n >= 10 },
      { t: '平均推荐质量达到优秀（85 分以上）', now: `现为 ${s.avg}`, ok: s.avg >= 85 },
      { t: '至少覆盖 3 种推荐对象', now: `现有 ${s.recipients} 种`, ok: s.recipients >= 3 },
      { t: '至少 7 条达到良好（70 分以上）', now: `现有 ${s.good} 条`, ok: s.good >= 7 },
    ],
  },
  {
    name: '仙人',
    pos: '形成长期、稳定的荐书能力',
    reqs: (s) => [
      { t: '累计 30 条有效荐书', now: `现有 ${s.n} 条`, ok: s.n >= 30 },
      { t: '平均推荐质量达到优秀（85 分以上）', now: `现为 ${s.avg}`, ok: s.avg >= 85 },
      { t: '至少覆盖 3 种推荐对象', now: `现有 ${s.recipients} 种`, ok: s.recipients >= 3 },
      { t: '至少 20 条达到优秀（85 分以上）', now: `现有 ${s.excellent} 条`, ok: s.excellent >= 20 },
      { t: '推荐记录分布在至少 3 个自然月', now: `现有 ${s.months} 个月`, ok: s.months >= 3 },
    ],
  },
];

export function getRealmInfo(records: BookRecord[]): RealmInfo {
  const st = statsOf(records);
  let idx = -1;
  REALM_DEFS.forEach((d, i) => {
    if (d.reqs(st).every((x) => x.ok)) idx = i;
  });
  const cur = idx >= 0 ? REALM_DEFS[idx] : null;
  const next = idx < REALM_DEFS.length - 1 ? REALM_DEFS[idx + 1] : null;
  return {
    st,
    realm: cur ? cur.name : null,
    cur,
    next,
    curReqs: cur ? cur.reqs(st) : [],
    nextReqs: next ? next.reqs(st) : [],
  };
}

export function realmLine(info: RealmInfo): string {
  if (!info.realm) return '还没有有效荐书';
  return `已获得 · ${info.curReqs.map((x) => x.t).join('、')}`;
}
