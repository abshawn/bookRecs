import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import type {BookRecord,Draft} from '../src/types';
import {ACTIVITIES,activityDate,activitySnapshot,canJoinCurrentActivity,getCurrentActivity,isAnnualTheme,summarizeActivities,themeLabel} from '../src/config/activities.ts';
import {buildBackupPayload,parseBackupJson,previewBackupMerge,mergeBackupRecords} from '../src/utils/backup.ts';
const book={id:'b1',title:'同一本书',author:'作者',press:'出版社',year:'2025',isbn:'',desc:'',color:'#abc',source:'manual' as const,complete:true};
const old:BookRecord={id:'legacy',book,reason:'以前的理由',hasQ:false,question:'',qFeedback:null,score:70,qScore:0,recipient:'孩子',theme:'2027',date:'2026-12-30',realm:null,eventGranted:false,sample:false};
const now=new Date('2026-12-30T02:30:00Z'),activity=getCurrentActivity(now)!;
const fresh:BookRecord={...old,id:'event',theme:activitySnapshot(activity),reason:'新的理由'};
const draft:Draft={theme:fresh.theme,recipient:'孩子',book,bookVerified:true,reason:'正在写',hasQ:false,question:'',updatedAt:now.toISOString()};
describe('schedule and durable activity snapshots',()=>{
 it('uses Beijing dates and inclusive boundaries',()=>{
  assert.equal(activityDate(new Date('2026-12-29T16:00:00Z')),'2026-12-30');
  assert.equal(getCurrentActivity(new Date('2026-12-29T15:59:59Z')),null);
  assert.equal(activity.id,'2027-new-year');
  assert.equal(getCurrentActivity(new Date('2027-01-03T15:59:59Z'))?.id,activity.id);
  assert.equal(getCurrentActivity(new Date('2027-01-03T16:00:00Z')),null);
  assert.equal(getCurrentActivity(new Date('2027-02-06T03:00:00Z'))?.id,'2027-spring-festival');
  assert.equal(getCurrentActivity(new Date('2027-04-23T03:00:00Z'))?.id,'2027-world-book-day');
 });
 it('has unique ids and non-overlapping configured periods',()=>{
  assert.equal(new Set(ACTIVITIES.map(a=>a.id)).size,ACTIVITIES.length);
  for(const [i,a] of ACTIVITIES.entries()){assert(isAnnualTheme(activitySnapshot(a)));assert(a.start<=a.end);if(i>0)assert(ACTIVITIES[i-1].end<a.start);}
 });
 it('old records keep label; config edits cannot change saved titles',()=>{
  assert.equal(themeLabel(old.theme),'2027 年度荐书');
  const saved=activitySnapshot(activity);assert.notEqual(themeLabel(activitySnapshot({...activity,title:'新的运营名称'})),themeLabel(saved));
  assert.equal(themeLabel(saved),'2027 新年荐书');
  assert.deepEqual(summarizeActivities([old,fresh,{...fresh,id:'next'},{...fresh,id:'sample',sample:true}]),[{id:'2027',title:'2027 年度荐书',count:1},{id:'2027-new-year',title:'2027 新年荐书',count:2}]);
 });
 it('allows eligible untagged recommendations to join, not older activities',()=>{
  assert.equal(canJoinCurrentActivity({...fresh,theme:null},activity),true);
  assert.equal(canJoinCurrentActivity(old,activity),false);
  assert.equal(canJoinCurrentActivity({...fresh,theme:null,date:'2026-12-29'},activity),false);
  assert.equal(canJoinCurrentActivity({...fresh,theme:null,sample:true},activity),false);
 });
 it('preserves unknown historical IDs and both generations of backup safely',()=>{
  const historic={...fresh,id:'historic',theme:{id:'2025-custom',title:'昔日活动'}};
  const p=parseBackupJson(JSON.stringify(buildBackupPayload([old,fresh,historic],draft)));
  assert(p.ok);if(!p.ok)return;
  const merged=mergeBackupRecords([old],null,previewBackupMerge(p.payload,[old],null));
  assert.deepEqual(merged.records,[old,fresh,historic]);assert.deepEqual(merged.draft,draft);
  assert.equal(previewBackupMerge(p.payload,merged.records,merged.draft).toImportCount,0);
  assert.equal(parseBackupJson(JSON.stringify(buildBackupPayload([{...fresh,theme:{id:'<script>',title:'活动'}}],null))).ok,false);
  assert.equal(parseBackupJson(JSON.stringify(buildBackupPayload([fresh],{...draft,theme:{id:'bad',title:''}}))).ok,false);
 });
});