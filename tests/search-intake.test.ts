import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPublicSearchLinks } from '../src/utils/intentParser.ts';
import { parseBookMetadataFromOcr, isLikelyBookResultsText, chooseBookTitleFromOcr } from '../src/utils/metadataParser.ts';
import { suggestCoverRect } from '../src/utils/coverSuggest.ts';

describe('domestic search and single-book intake', () => {
  it('only offers verified domestic search sites and encodes the user’s title', () => {
    const links = buildPublicSearchLinks('纳瓦尔宝典');
    assert.deepEqual(links.map(x => x.id), ['douban','weread']);
    assert.ok(links[0].url.includes(encodeURIComponent('纳瓦尔宝典')));
    assert.equal(new URL(links[0].url).hostname, 'search.douban.com');
    assert.equal(new URL(links[1].url).hostname, 'weread.qq.com');
    const mobile = buildPublicSearchLinks('纳瓦尔宝典', true);
    assert.equal(new URL(mobile[0].url).hostname, 'm.douban.com');
    assert.equal(new URL(mobile[0].url).searchParams.get('query'), '纳瓦尔宝典');
  });
  it('extracts one Douban-formatted record (real edition metadata; synthetic OCR text)', () => {
    const m = parseBookMetadataFromOcr('纳瓦尔宝典\n作者：[美] 埃里克·乔根森\n出版社：中信出版社\n出版年：2022-4\nISBN：9787521741124','纳瓦尔宝典');
    assert.equal(m.title.value,'纳瓦尔宝典');
    assert.match(m.author.value,/埃里克·乔根森/);
    assert.equal(m.press.value,'中信出版社');
    assert.equal(m.year.value,'2022-4');
    assert.equal(m.isbnValidation?.valid,true);
    assert.equal(m.reviewIssue,undefined);
  });
  it('passes WeRead copyright-section edition data without merging it into the Douban version (synthetic OCR text)', () => {
    const m = parseBookMetadataFromOcr('微信读书\n纳瓦尔宝典\n版权信息\n作者：[美]埃里克·乔根森\n出版社：中信出版集团\n出版时间：2022年5月\nISBN：9787521741124','纳瓦尔宝典');
    assert.equal(m.title.value,'纳瓦尔宝典');
    assert.equal(m.author.value,'[美]埃里克·乔根森');
    assert.equal(m.press.value,'中信出版集团'); assert.equal(m.year.value,'2022-5');
    assert.equal(m.reviewIssue,undefined);
  });
  it('rejects explicit search results including books with an apparently complete byline', () => {
    const m = parseBookMetadataFromOcr('微信读书\n搜索结果\n纳瓦尔宝典\n作者：埃里克·乔根森\n出版社：中信出版社\n纳瓦尔宝典解读\n作者：某作者\n出版社：另一出版社','纳瓦尔宝典');
    assert.equal(m.reviewIssue,'multiple_results');
    assert.equal(m.title.value,''); assert.equal(m.author.value,''); assert.equal(m.press.value,'');
    assert.equal(m.isbn.value,'');
  });
  it('rejects two different unlabeled bylines without inventing one edition', () => {
    assert.equal(isLikelyBookResultsText('结果\n反向学习\n刘澜 / 机械工业出版社 / 2025-3\n置身事内\n兰小欢 / 上海人民出版社 / 2021-8'),true);
  });
  it('keeps the typed title if OCR prefixes noise or reads only part of it, permits explicit subtitle', () => {
    assert.equal(chooseBookTitleFromOcr('少年中国史','二磺少年中国史'),'少年中国史');
    assert.equal(chooseBookTitleFromOcr('纳瓦尔宝典','纳瓦尔'),'纳瓦尔宝典');
    assert.equal(chooseBookTitleFromOcr('反向学习','反向学习：学习力的五项修炼'),'反向学习：学习力的五项修炼');
  });
  it('does not trust an unrelated book when a title is already supplied', () => {
    const m = parseBookMetadataFromOcr('投资宝典\n作者：李某\n出版社：某出版社','纳瓦尔宝典');
    assert.equal(m.reviewIssue,'title_mismatch'); assert.equal(m.author.value,''); assert.equal(m.press.value,'');
  });
  it('does not confuse a normal detail navigation search button with a list', () => {
    const m = parseBookMetadataFromOcr('豆瓣 搜索 打开App\n纳瓦尔宝典\n埃里克·乔根森 / 中信出版社 / 2022-4出版\n想读 在读 读过','纳瓦尔宝典');
    assert.equal(m.reviewIssue,undefined); assert.equal(m.press.value,'中信出版社');
  });
  it('leaves missing fields blank and does not treat 微信读书 as a title', () => {
    const m = parseBookMetadataFromOcr('微信读书\n纳瓦尔宝典\n作者：埃里克·乔根森\n加入书架\n开始阅读','纳瓦尔宝典');
    assert.equal(m.title.value,'纳瓦尔宝典');
    assert.equal(m.author.value,'埃里克·乔根森'); assert.equal(m.press.value,'');
  });
  for(const [width,height] of [[390,844],[1100,680]]) {
    it('does not let two stacked thumbnails become a selected cover ('+width+'x'+height+', synthetic)', () => {
      const data = new Uint8ClampedArray(width*height*4).fill(255);
      const unit=Math.min(width,height);
      const fill=(x0:number,y0:number,w:number,h:number,r:number,g:number,b:number)=>{
        for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){const i=(y*width+x)*4;data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=255;}
      };
      const x=Math.round(width*.05), w=Math.round(unit*.18), h=Math.round(unit*.27);
      fill(x,Math.round(height*.15),w,h,38,72,121);fill(x,Math.round(height*.15)+h+Math.round(unit*.07),w,h,140,45,92);
      const result=suggestCoverRect({width,height,data},[]);
      assert.equal(result.confidence,'low'); assert.equal(result.multiple,true);
    });
  }
});