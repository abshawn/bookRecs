import type { Book } from '../types';

// 有书卷气的默认封面色板（当无真实封面图时使用）
export const COVER_PALETTE = [
  '#6E3A34', // 绛红
  '#264E5E', // 靛蓝
  '#3A5243', // 苍松
  '#5A4D6D', // 暮紫
  '#7D5E3B', // 檀褐
  '#3A424B', // 玄灰
  '#6A4B4B', // 赭石
];

export function pickCoverColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return COVER_PALETTE[hash % COVER_PALETTE.length];
}

// 预置热门中文好书（保证国内无网络或接口未命中时也有高质量即选体验）
export const STARTER_BOOKS: Book[] = [
  {
    id: 'preset-zhishen',
    title: '置身事内',
    author: '兰小欢',
    press: '上海人民出版社',
    year: '2021',
    isbn: '978-7-2081-7133-6',
    desc: '以地方政府投融资为主线，讲透中国经济运行的底层逻辑。',
    color: '#6E3A34',
    source: 'preset',
    complete: true,
  },
  {
    id: 'preset-sapiens',
    title: '人类简史',
    author: '尤瓦尔·赫拉利',
    press: '中信出版社',
    year: '2014',
    isbn: '978-7-5086-4735-7',
    desc: '从认知革命到科学革命，重新理解智人如何成为地球的主宰。',
    color: '#264E5E',
    source: 'preset',
    complete: true,
  },
  {
    id: 'preset-talk',
    title: '也许你该找个人聊聊',
    author: '洛莉·戈特利布',
    press: '',
    year: '',
    isbn: '',
    desc: '一位心理咨询师的诊疗室手记，关于痛苦、改变与自我和解。',
    color: '#5A4D6D',
    source: 'preset',
    complete: false,
  },
  {
    id: 'preset-small-things',
    title: '小岛经济学',
    author: '彼得·希夫',
    press: '中信出版社',
    year: '2016',
    isbn: '978-7-5086-6104-9',
    desc: '用三个岛民捕鱼的故事，把经济学常识讲得通透又有趣。',
    color: '#3A5243',
    source: 'preset',
    complete: true,
  },
  {
    id: 'preset-wangxiaobo',
    title: '沉默的大多数',
    author: '王小波',
    press: '北京十月文艺出版社',
    year: '2017',
    isbn: '978-7-5302-1677-4',
    desc: '清醒、幽默、有骨气的杂文集，提醒我们保持独立思考。',
    color: '#7D5E3B',
    source: 'preset',
    complete: true,
  },
  {
    id: 'preset-courage',
    title: '被讨厌的勇气',
    author: '岸见一郎 / 古贺史健',
    press: '机械工业出版社',
    year: '2015',
    isbn: '978-7-111-49548-2',
    desc: '用阿德勒心理学的对话体，聊聊课题分离与真正的自由。',
    color: '#3A424B',
    source: 'preset',
    complete: true,
  },
];

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  publisher?: string[];
  first_publish_year?: number;
  isbn?: string[];
  cover_i?: number;
  first_sentence?: string[] | string;
}

export interface SearchBooksResult {
  books: Book[];
  apiStatus: 'idle' | 'ok' | 'empty' | 'error';
  message?: string;
}

/**
 * 统一书目搜索入口（适配器模式）。
 * 第一版：本地预置精选中文书 + Open Library 免费公开接口（免 Key、前端直连）。
 * 后续上线若接入国内 ISBN / 书目接口代理，只需替换下面的远程查询函数即可。
 */
export async function searchBooks(rawQuery: string, signal?: AbortSignal): Promise<SearchBooksResult> {
  const query = rawQuery.trim();
  if (!query) {
    return { books: STARTER_BOOKS, apiStatus: 'idle' };
  }

  const lower = query.toLowerCase();
  const localMatches = STARTER_BOOKS.filter(
    (b) =>
      b.title.toLowerCase().includes(lower) ||
      b.author.toLowerCase().includes(lower) ||
      (b.isbn && b.isbn.replace(/-/g, '').includes(query.replace(/-/g, '')))
  );

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=8&fields=key,title,author_name,publisher,first_publish_year,isbn,cover_i,first_sentence`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as { docs?: OpenLibraryDoc[] };
    const docs = Array.isArray(data.docs) ? data.docs : [];

    const remoteBooks: Book[] = docs
      .filter((d) => Boolean(d.title))
      .map((d, idx) => {
        const title = (d.title || '').trim();
        const author = (d.author_name && d.author_name[0]) ? d.author_name.slice(0, 2).join(' / ') : '';
        const press = (d.publisher && d.publisher[0]) ? d.publisher[0].trim() : '';
        const year = d.first_publish_year ? String(d.first_publish_year) : '';
        const isbn = (d.isbn && d.isbn[0]) ? d.isbn[0] : '';
        const coverUrl = d.cover_i
          ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`
          : undefined;
        const firstSentence = Array.isArray(d.first_sentence)
          ? d.first_sentence[0]
          : typeof d.first_sentence === 'string'
            ? d.first_sentence
            : '';

        return {
          id: `ol-${d.key || idx}-${title}`,
          title,
          author,
          press,
          year,
          isbn,
          desc: firstSentence || (press ? `来自 Open Library · ${press}` : '来自 Open Library · 部分信息待补充'),
          color: pickCoverColor(title + author),
          coverUrl,
          source: 'openlibrary',
          complete: Boolean(title && author && press),
        };
      });

    // 去重（同书名+作者优先保留本地/完整版本）
    const seen = new Set<string>();
    const merged: Book[] = [];
    for (const item of [...localMatches, ...remoteBooks]) {
      const k = `${item.title.trim().toLowerCase()}|${item.author.trim().toLowerCase()}`;
      if (seen.has(k)) continue;
      seen.add(k);
      merged.push(item);
    }

    if (merged.length === 0) {
      return {
        books: [],
        apiStatus: 'empty',
        message: '没在网上搜到这本书，你可以直接手动填写书名、作者和出版社，并拍照上传封面。',
      };
    }

    return {
      books: merged,
      apiStatus: 'ok',
    };
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' && signal?.aborted) {
      return { books: localMatches, apiStatus: 'idle' };
    }
    return {
      books: localMatches,
      apiStatus: 'error',
      message: localMatches.length
        ? '网络检索暂时不可用，已先显示本地匹配结果。你也可以直接手动添加。'
        : '网络检索暂时超时或受限，没关系——直接手动填书名、作者、出版社并拍照上传封面即可。',
    };
  }
}

/**
 * 将用户上传或手机拍摄的书封图片压缩为合适的 dataURL，避免 localStorage 容量超限。
 */
export function compressCoverImage(file: File, maxWidth = 480, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('解析图片失败'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('无法创建画布'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SAMPLE_RECORDS = [
  {
    id: 'sample-1',
    book: STARTER_BOOKS[1],
    reason: '去年我一直在追问「为什么事情会变成这样」，这本书没有给标准答案，但给了我一整套看问题的方式。推荐给你，是因为你最近也在换赛道。',
    hasQ: false,
    question: '',
    qFeedback: null,
    score: 84,
    qScore: 0,
    recipient: '朋友' as const,
    theme: null,
    date: '2026-10-12',
    realm: '炼气',
    eventGranted: false,
    sample: true,
  },
  {
    id: 'sample-2',
    book: STARTER_BOOKS[0],
    reason: '我一直以为经济政策离自己很远，读完才发现地方政府的钱怎么花，直接决定了我在的城市修不修那条路。它让我第一次把新闻看懂了。',
    hasQ: true,
    question: '如果读完之后你发现，你所在城市的一个决定其实有另一套账本，你会重新看待哪一件事？',
    qFeedback: null,
    score: 88,
    qScore: 90,
    recipient: '自己' as const,
    theme: '2027' as const,
    date: '2026-11-02',
    realm: '炼气',
    eventGranted: false,
    sample: true,
  },
];
