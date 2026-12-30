import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {parseBookMetadataFromOcr} from '../src/utils/metadataParser.ts';
import {suggestCoverRect} from '../src/utils/coverSuggest.ts';

describe('portrait mobile screenshots',()=>{
  it('reads an unlabeled Douban-style byline even with browser navigation above it',()=>{
    const raw='9:11\n反向学习 - 图书 - 豆瓣\nm.douban.com\n豆瓣 搜索 打开App\n反 向 学 习\n刘 澜 / 机械 工 业 出 版 社 / 2025-3 出 版\n想读 在读 读过\n豆瓣评分 7.7';
    const m=parseBookMetadataFromOcr(raw);
    assert.equal(m.title.value,'反向学习');assert.equal(m.author.value,'刘澜');assert.equal(m.press.value,'机械工业出版社');assert.equal(m.year.value,'2025-3');assert.equal(m.isbn.value,'');
  });
  it('does not manufacture author from a publisher and date alone',()=>{
    const m=parseBookMetadataFromOcr('反向学习\n机械工业出版社 / 2025-3出版');
    assert.equal(m.author.value,'');assert.equal(m.press.value,'机械工业出版社');assert.equal(m.year.value,'2025-3');
  });
  it('locates a book-shaped object rather than colored full-width hero or rating band',()=>{
    const width=390,height=844;
    const data=new Uint8ClampedArray(width*height*4);
    const fill=(x0:number,y0:number,x1:number,y1:number,r:number,g:number,b:number)=>{
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*width+x)*4;data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=255;}
    };
    fill(0,0,width,height,245,245,245);
    fill(0,116,width,565,130,110,20); // tinted page/hero
    fill(16,140,116,280,240,212,22); // actual cover
    fill(26,158,90,170,12,12,12);fill(26,220,102,232,20,20,20);
    fill(16,300,374,398,113,94,18); // rating panel, not cover
    fill(30,330,78,345,255,255,255);
    fill(130,144,235,157,255,255,255);
    fill(130,183,310,190,215,210,180);
    const s=suggestCoverRect({width,height,data},[]);
    assert.notEqual(s.confidence,'low');
    assert(Math.abs(s.rect.x-16/390)<.028);assert(Math.abs(s.rect.y-140/844)<.025);
    assert(Math.abs(s.rect.w-100/390)<.04);assert(Math.abs(s.rect.h-140/844)<.04);
  });
  it('returns a plausible book-sized low-confidence rectangle instead of a huge full-screen crop',()=>{
    const width=390,height=844;const data=new Uint8ClampedArray(width*height*4).fill(255);
    const s=suggestCoverRect({width,height,data},[]);
    assert.equal(s.confidence,'low');
    assert(s.rect.h<.25&&s.rect.w<.35);
  });
});