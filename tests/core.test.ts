import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDoubanSearchUrl,
  buildPublicSearchLinks,
  parseRecommendationIntent,
} from '../src/utils/intentParser.ts';
import {
  extractIsbnCandidates,
  normalizeIsbn,
  validateIsbn,
  validateIsbn10,
  validateIsbn13,
} from '../src/utils/isbn.ts';
import { parseBookMetadataFromOcr } from '../src/utils/metadataParser.ts';
import { suggestCoverRect } from '../src/utils/coverSuggest.ts';
import { buildBackupPayload } from '../src/utils/backup.ts';

describe('intentParser', () => {
  it('extracts book title and recipient from natural Chinese sentence with 《》', () => {
    const res = parseRecommendationIntent('我想把《反向学习》推荐给儿子');
    assert.equal(res.title, '反向学习');
    assert.equal(res.recipient, '孩子');
    assert.equal(res.recipientLabel, '儿子');
    assert.equal(res.confidence, 'high');
  });

  it('handles recipient before title without book marks', () => {
    const res = parseRecommendationIntent('给妈妈推荐置身事内');
    assert.equal(res.title, '置身事内');
    assert.equal(res.recipient, '父母');
    assert.equal(res.recipientLabel, '妈妈');
  });

  it('handles spouse and friend terms and preserves inline user reason hint', () => {
    const spouse = parseRecommendationIntent('送给老婆一本小王子，因为她一直喜欢简单真诚的故事');
    assert.equal(spouse.title, '小王子');
    assert.equal(spouse.recipient, '爱人');
    assert.equal(spouse.reasonHint, '因为她一直喜欢简单真诚的故事');

    const friend = parseRecommendationIntent('推荐《被讨厌的勇气》给同事');
    assert.equal(friend.title, '被讨厌的勇气');
    assert.equal(friend.recipient, '朋友');
  });

  it('treats plain book title as medium-confidence search term with no fabricated recipient', () => {
    const res = parseRecommendationIntent('人类简史');
    assert.equal(res.title, '人类简史');
    assert.equal(res.recipient, null);
    assert.equal(res.confidence, 'medium');
  });

  it('handles empty input gracefully', () => {
    const res = parseRecommendationIntent('   ');
    assert.equal(res.title, '');
    assert.equal(res.recipient, null);
    assert.equal(res.confidence, 'low');
  });

  it('encodes Douban and public search URLs properly', () => {
    const url = buildDoubanSearchUrl('反向学习');
    assert.equal(
      url,
      `https://search.douban.com/book/subject_search?search_text=${encodeURIComponent('反向学习')}&cat=1001`
    );
    const links = buildPublicSearchLinks('置身事内');
    assert.deepEqual(links.map(l => l.id), ['douban', 'weread']);
    assert.equal(links[0].id, 'douban');
    assert.ok(links[0].url.includes(encodeURIComponent('置身事内')));
  });
});

describe('isbn validation', () => {
  it('validates real ISBN-13 checksums', () => {
    assert.equal(validateIsbn13('9787208171336'), true);
    assert.equal(validateIsbn13('9787508647357'), true);
    assert.equal(validateIsbn13('9787208171330'), false);
    const checked = validateIsbn('978-7-2081-7133-6');
    assert.equal(checked.valid, true);
    assert.equal(checked.type, 'ISBN-13');
    assert.equal(checked.normalized, '9787208171336');
  });

  it('validates ISBN-10 including X check digit', () => {
    assert.equal(validateIsbn10('080442957X'), true);
    assert.equal(validateIsbn10('0306406152'), true);
    assert.equal(validateIsbn10('0306406153'), false);
    const checked = validateIsbn('0-8044-2957-x');
    assert.equal(checked.valid, true);
    assert.equal(checked.type, 'ISBN-10');
  });

  it('rejects malformed or wrong-length ISBNs', () => {
    assert.equal(normalizeIsbn('978-7-5086—4735-7'), '9787508647357');
    const bad = validateIsbn('12345');
    assert.equal(bad.valid, false);
    assert.equal(bad.type, null);
  });

  it('extracts ISBN candidates from OCR text conservatively', () => {
    const sample = '出版年: 2021\nISBN: 978-7-2081-7133-6\n定价: 65.00元';
    assert.deepEqual(extractIsbnCandidates(sample), ['9787208171336']);
  });
});

describe('metadataParser', () => {
  it('parses Douban-like synthetic OCR screenshot text accurately', () => {
    const ocr = [
      '豆瓣读书',
      '置身事内',
      '作者: 兰小欢',
      '出版社: 上海人民出版社',
      '出版年: 2021-8',
      '定价: 65.00元',
      'ISBN: 9787208171336',
      '豆瓣评分 9.1',
    ].join('\n');

    const meta = parseBookMetadataFromOcr(ocr);
    assert.equal(meta.title.value, '置身事内');
    assert.equal(meta.author.value, '兰小欢');
    assert.equal(meta.press.value, '上海人民出版社');
    assert.equal(meta.year.value, '2021-8');
    assert.equal(meta.isbnValidation?.valid, true);
    assert.equal(meta.isbn.confidence, 'high');
  });

  it('normalizes Chinese OCR spacing and combined publisher/date', () => {
    const meta = parseBookMetadataFromOcr('反 向 学 习 : 学 习 力 的 五 项 修炼\n作者 刘 澜\n类 别 出 版 / 非 虚 构\n出 版 社 机 械 工业 出 版 社 / 2025-03\nISBN 9787111774761');
    assert.equal(meta.title.value, '反向学习：学习力的五项修炼');
    assert.equal(meta.author.value, '刘澜');
    assert.equal(meta.press.value, '机械工业出版社');
    assert.equal(meta.year.value, '2025-3');
    assert.equal(meta.isbn.value, '9787111774761');
  });
  it('handles multiline label + value layout without hallucinating missing fields', () => {
    const ocr = [
      '反向学习',
      '作者：',
      '示例作者',
      '出版社：',
      '示例出版社',
    ].join('\n');

    const meta = parseBookMetadataFromOcr(ocr);
    assert.equal(meta.title.value, '反向学习');
    assert.equal(meta.author.value, '示例作者');
    assert.equal(meta.press.value, '示例出版社');
    assert.equal(meta.year.value, '');
    assert.equal(meta.isbn.value, '');
    assert.equal(meta.isbn.confidence, 'none');
  });

  it('flags invalid ISBN checksum instead of trusting or altering digits', () => {
    const ocr = '某本书\n作者: 张三\n出版社: 测试出版社\nISBN: 9787208171330';
    const meta = parseBookMetadataFromOcr(ocr);
    assert.equal(meta.isbnValidation?.valid, false);
    assert.equal(meta.isbn.confidence, 'low');
    assert.ok(meta.warnings.some((w) => w.includes('未通过校验')));
  });

  it('returns empty fields and warning for empty or whitespace OCR text', () => {
    const empty = parseBookMetadataFromOcr('   \n\n  ');
    assert.equal(empty.title.value, '');
    assert.equal(empty.author.value, '');
    assert.equal(empty.press.value, '');
    assert.equal(empty.year.value, '');
    assert.equal(empty.isbn.value, '');
    assert.equal(empty.rawLineCount, 0);
    assert.ok(empty.warnings.length > 0);
  });
});

describe('coverSuggest', () => {
  it('detects synthetic left-side book cover rectangle and respects OCR metadata column', () => {
    const width = 200;
    const height = 160;
    const data = new Uint8ClampedArray(width * height * 4);
    // White background
    data.fill(255);

    // Draw dark synthetic book cover at x: [16..56), y: [24..104)
    for (let y = 24; y < 104; y++) {
      for (let x = 16; x < 56; x++) {
        const idx = (y * width + x) * 4;
        data[idx] = 40;
        data[idx + 1] = 80;
        data[idx + 2] = 110;
        data[idx + 3] = 255;
      }
    }

    const suggestion = suggestCoverRect(
      { data, width, height },
      [{ text: '作者: 示例作者', bbox: { x0: 70, y0: 32, x1: 150, y1: 48 } }]
    );

    assert.equal(suggestion.confidence, 'high');
    assert.ok(suggestion.rect.x >= 0.06 && suggestion.rect.x <= 0.11);
    assert.ok(suggestion.rect.x + suggestion.rect.w <= 0.35);
    assert.ok(suggestion.rect.y >= 0.12 && suggestion.rect.y <= 0.18);
    assert.ok(suggestion.rect.h >= 0.45 && suggestion.rect.h <= 0.56);
  });

  it('returns low-confidence safe fallback box for blank image', () => {
    const width = 120;
    const height = 90;
    const data = new Uint8ClampedArray(width * height * 4);
    data.fill(255);
    const suggestion = suggestCoverRect({ data, width, height }, []);
    assert.equal(suggestion.confidence, 'low');
    assert.ok(suggestion.rect.w > 0 && suggestion.rect.h > 0);
  });
});

describe('backup', () => {
  it('creates versioned JSON backup payload without mutating records', () => {
    const sampleRecords = [
      {
        id: 'r1',
        book: {
          id: 'b1',
          title: '测试书名',
          author: '测试作者',
          press: '测试出版社',
          year: '2024',
          isbn: '',
          desc: '',
          color: '#3A424B',
          source: 'manual' as const,
          complete: true,
        },
        reason: '我写的真实推荐理由',
        hasQ: false,
        question: '',
        qFeedback: null,
        score: 75,
        qScore: 0,
        recipient: '孩子' as const,
        theme: null,
        date: '2026-12-30',
        realm: '炼气',
        eventGranted: false,
        sample: false,
      },
    ];
    const payload = buildBackupPayload(sampleRecords, null, '2026-12-30T00:00:00.000Z');
    assert.equal(payload.format, 'jianbook_backup_v1');
    assert.equal(payload.recordCount, 1);
    assert.equal(payload.records[0].book.title, '测试书名');
  });
});
