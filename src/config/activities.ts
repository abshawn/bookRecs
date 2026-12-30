import type { AnnualTheme, ActivityTheme, BookRecord } from '../types';

export interface RecommendationActivity extends ActivityTheme {
  subtitle: string;
  prompt: string;
  start: string; // Inclusive, Beijing local date (YYYY-MM-DD)
  end: string;   // Inclusive
}

// Operations calendar: edit these data entries and deploy. IDs must never be reused.
// Holiday references: HKO Almanac 2027 (lunar calendar), UNESCO World Book Day (April 23).
// These are recommendation activity periods, not statutory holiday schedules.
export const ACTIVITIES: RecommendationActivity[] = [
  { id:'2027-new-year', title:'2027 新年荐书', subtitle:'给未来的一份礼物', prompt:'如果只选一本书送给2027年的自己，或你在乎的一个人，你会选哪本？为什么？', start:'2026-12-30', end:'2027-01-03' },
  { id:'2027-spring-festival', title:'2027 春节荐书', subtitle:'把心意放进一本书', prompt:'春节团聚，你想把哪本书送给亲人？为什么？', start:'2027-02-03', end:'2027-02-12' },
  { id:'2027-world-book-day', title:'2027 世界读书日荐书', subtitle:'一本真正改变过我的书', prompt:'哪本书改变过你的认识、选择或生活？你愿意把它推荐给谁？', start:'2027-04-20', end:'2027-04-26' },
  { id:'2027-mothers-day', title:'2027 母亲节荐书', subtitle:'把想说的话放进书里', prompt:'如果可以送妈妈或一位重要的人一本书，你想说什么？', start:'2027-05-07', end:'2027-05-10' },
  { id:'2027-childrens-day', title:'2027 儿童节荐书', subtitle:'陪孩子一起长大', prompt:'哪本书值得和孩子一起读、一起讨论？', start:'2027-05-29', end:'2027-06-03' },
  { id:'2027-dragon-boat', title:'2027 端午荐书', subtitle:'从书里认识我们的文化', prompt:'哪本书让你更理解传统、历史或家乡？你想推荐给谁？', start:'2027-06-07', end:'2027-06-11' },
  { id:'2027-fathers-day', title:'2027 父亲节荐书', subtitle:'把想说的话放进书里', prompt:'如果送给爸爸或一位重要的人一本书，你会怎么选择？', start:'2027-06-18', end:'2027-06-21' },
  { id:'2027-back-to-school', title:'2027 开学季荐书', subtitle:'给新的学习旅程', prompt:'新学期，哪本书值得推荐给一个想继续成长的人？', start:'2027-08-29', end:'2027-09-05' },
  { id:'2027-mid-autumn', title:'2027 中秋荐书', subtitle:'把思念写进一本书', prompt:'有谁是你想念的人？你愿意用哪本书给对方写一封信？', start:'2027-09-13', end:'2027-09-17' },
  { id:'2027-year-end', title:'2027 年末荐书', subtitle:'今年最想推荐的那一本', prompt:'这一年哪本书最值得留给别人，也留给未来的自己？', start:'2027-12-24', end:'2027-12-29' },
  { id:'2028-new-year', title:'2028 新年荐书', subtitle:'给未来的一份礼物', prompt:'如果只选一本书送给新一年的自己，或你在乎的一个人，你会选哪本？为什么？', start:'2027-12-30', end:'2028-01-03' },
];

const chinaDay = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'});
export function activityDate(now: Date = new Date()): string {
  const parts = chinaDay.formatToParts(now);
  return [parts.find(p=>p.type==='year')?.value, parts.find(p=>p.type==='month')?.value, parts.find(p=>p.type==='day')?.value].join('-');
}
export function getCurrentActivity(now: Date = new Date(), calendar: RecommendationActivity[] = ACTIVITIES): RecommendationActivity | null {
  const day = activityDate(now);
  return calendar.find(a=>a.start<=day && day<=a.end) ?? null;
}
export function activitySnapshot(activity: RecommendationActivity): ActivityTheme {
  return { id:activity.id, title:activity.title };
}
export function isAnnualTheme(value: unknown): value is AnnualTheme {
  if (value===null || value==='2027') return true;
  if (!value || typeof value!=='object' || Array.isArray(value)) return false;
  const a=value as Partial<ActivityTheme>;
  return typeof a.id==='string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(a.id) && a.id!=='2027'
    && typeof a.title==='string' && a.title.trim().length>0 && a.title.length<=80 && !/[\u0000-\u001f\u007f]/.test(a.title);
}
export function normalizedTheme(value: AnnualTheme): AnnualTheme {
  return value && typeof value==='object' ? {id:value.id,title:value.title} : value;
}
export function themeLabel(theme: AnnualTheme): string {
  if (!isAnnualTheme(theme)||!theme) return '';
  return theme==='2027' ? '2027 年度荐书' : theme.title;
}
export function summarizeActivities(records: BookRecord[]): {id:string;title:string;count:number}[] {
  const counts=new Map<string,{id:string;title:string;count:number}>();
  for(const record of records) {
    if(record.sample || !isAnnualTheme(record.theme) || !record.theme) continue;
    const id=record.theme==='2027'?'2027':record.theme.id;
    const old=counts.get(id);
    if(old) old.count++;
    else counts.set(id,{id,title:themeLabel(record.theme),count:1});
  }
  return [...counts.values()];
}
export function canJoinCurrentActivity(record: BookRecord, activity: RecommendationActivity | null): boolean {
  return Boolean(activity && !record.sample && !record.theme && record.date >= activity.start && record.date <= activity.end);
}
export function activityRange(activity: RecommendationActivity): string {
  const start=activity.start.slice(5).split('-').map(Number);
  const end=activity.end.slice(5).split('-').map(Number);
  return `${start[0]}月${start[1]}日–${end[0]}月${end[1]}日`;
}
