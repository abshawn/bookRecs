import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { BookRecord, Draft } from '../src/types';
import { buildBackupPayload, parseBackupJson, previewBackupMerge, mergeBackupRecords, persistMergedBackup } from '../src/utils/backup.ts';

const record: BookRecord = {
  id:'r1',book:{id:'b1',title:'测试书',author:'作者',press:'出版社',year:'2025',isbn:'',desc:'',color:'#abc',source:'screenshot',complete:true,coverUrl:'data:image/jpeg;base64,AAAA'},
  reason:'真实理由',hasQ:false,question:'',qFeedback:null,score:80,qScore:0,recipient:'孩子',theme:null,date:'2026-12-30',realm:null,eventGranted:false,sample:false,story:{recommender:'爸爸',recipient:'孩子昵称',feedback:'后续反馈'}
};
const draft:Draft={theme:null,recipient:'孩子',book:record.book,bookVerified:true,reason:'未完成的草稿',hasQ:false,question:'',updatedAt:'2026-12-30T00:00:00Z'};
function roundTrip(records:BookRecord[], d:Draft|null) {
  const p=parseBackupJson(JSON.stringify(buildBackupPayload(records,d)));
  assert.equal(p.ok,true);
  if(!p.ok)throw new Error(p.error);
  return p.payload;
}
describe('local backup restore',()=>{
  it('restores cover, author, reason, story, date and draft in empty profile',()=>{
    const p=roundTrip([record],draft);
    const preview=previewBackupMerge(p,[],null);
    const r=mergeBackupRecords([],null,preview);
    assert.deepEqual(r.records,[record]);assert.deepEqual(r.draft,draft);
    assert.equal(r.draftRestored,true);assert.equal(r.addedCount,1);
  });
  it('preserves existing conflict and draft, skips samples and duplicates including within file',()=>{
    const second={...record,id:'r2'};
    const current={...record,reason:'当前版本'};
    const currentDraft={...draft,reason:'当前草稿'};
    const p=roundTrip([record,second,second,{...record,id:'sample-1',sample:true}],draft);
    const prev=previewBackupMerge(p,[current],currentDraft);
    assert.equal(prev.toImportCount,1);assert.equal(prev.duplicateTotalCount,2);assert.equal(prev.skippedSampleCount,1);
    const r=mergeBackupRecords([current],currentDraft,prev);
    assert.deepEqual(r.records,[current,second]);assert.deepEqual(r.draft,currentDraft);
    assert.equal(previewBackupMerge(p,r.records,r.draft).toImportCount,0);
  });
  it('keeps separate stories for the same book across years; repeated imports remain idempotent',()=>{
    const future={...record,id:'r-future',date:'2036-12-30',recipient:'自己' as const,reason:'十年后的新理解'};
    const p=roundTrip([record,future],draft);
    const merged=mergeBackupRecords([record],null,previewBackupMerge(p,[record],null));
    assert.deepEqual(merged.records,[record,future]);
    assert.equal(previewBackupMerge(p,merged.records,merged.draft).toImportCount,0);
  });
  it('rejects wrong format, corrupted JSON, forged count and unsafe cover',()=>{
    assert.equal(parseBackupJson('{').ok,false);
    assert.equal(parseBackupJson(JSON.stringify({...buildBackupPayload([record],null),format:'other'})).ok,false);
    assert.equal(parseBackupJson(JSON.stringify({...buildBackupPayload([record],null),recordCount:2})).ok,false);
    assert.equal(parseBackupJson(JSON.stringify(buildBackupPayload([{...record,book:{...record.book,coverUrl:'javascript:alert(1)'}}],null))).ok,false);
    assert.equal(parseBackupJson(JSON.stringify(buildBackupPayload([{...record,book:{...record.book,coverUrl:'data:image/svg+xml;base64,AAAA'}}],null))).ok,false);
  });
  it('rolls back stored records when draft write exceeds storage quota',()=>{
    const data=new Map([['records',JSON.stringify([record])]]);
    const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{if(k==='draft')throw Object.assign(new Error('quota'),{name:'QuotaExceededError'});data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
    const p=roundTrip([{...record,id:'r2'}],draft);
    const r=mergeBackupRecords([record],null,previewBackupMerge(p,[record],null));
    const result=persistMergedBackup(storage,'records','draft',r);
    assert.equal(result.ok,false);
    assert.deepEqual(JSON.parse(data.get('records')!),[record]);assert.equal(data.has('draft'),false);
  });
  it('persists records and restored draft on success',()=>{
    const data=new Map<string,string>();
    const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
    const p=roundTrip([record],draft);
    const r=mergeBackupRecords([],null,previewBackupMerge(p,[],null));
    assert.equal(persistMergedBackup(storage,'records','draft',r).ok,true);
    assert.deepEqual(JSON.parse(data.get('records')!),[record]);assert.deepEqual(JSON.parse(data.get('draft')!),draft);
  });
});