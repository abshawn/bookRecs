import { summarizeActivities, themeLabel } from '../config/activities';
import React, { useState } from 'react';
import { Award, Calendar, Plus } from 'lucide-react';
import type { BookRecord, Draft, BackupMergePreview, RecommendationStory } from '../types';
import { getRealmInfo, realmLine } from '../rules/evaluation';
import { BookCover } from '../components/BookCover';
import { ArchiveDataTools } from '../components/ArchiveDataTools';
import { BookMetadataEditor } from '../components/BookMetadataEditor';
import type { BookMetadataEdit } from '../utils/editBook';

interface ArchivePageProps {
  records: BookRecord[];
  draft: Draft | null;
  onImportBackup: (preview: BackupMergePreview) => string | null;
  onStartNew: () => void;
  onOpenCard: (record: BookRecord) => void;
  onOpenHonorWall: () => void;
  onExportBackup: () => void;
  onUpdateStory: (id: string, story: RecommendationStory) => void;
  onEditBook: (id: string, edit: BookMetadataEdit) => string | null;
}

export const ArchivePage: React.FC<ArchivePageProps> = ({
  records,
  draft,
  onImportBackup,
  onStartNew,
  onOpenCard,
  onOpenHonorWall,
  onExportBackup,
  onUpdateStory,
  onEditBook,
}) => {
  const dataTools = <ArchiveDataTools records={records} draft={draft} onExportBackup={onExportBackup} onImportBackup={onImportBackup} />;
  if (records.length === 0) {
    return (
      <div
        className="page-shell"
        style={{
          minHeight: '60vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            border: '1.5px dashed var(--line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--serif)',
            fontSize: 24,
            color: 'var(--ink-3)',
            marginBottom: 18,
          }}
        >
          书
        </div>
        <h1 className="page-title" style={{ fontSize: 24 }}>
          你的第一本推荐，还空着
        </h1>
        <p className="page-desc" style={{ maxWidth: 340, marginBottom: 26 }}>
          荐书档案只记录你真正发布过的推荐。写一条，它就会留在这里，随时可以再生成荐书卡。
        </p>
        <button className="btn btn-primary btn-lg" onClick={onStartNew}>
          <Plus size={17} />
          去荐一本书
        </button>
        {dataTools}
      </div>
    );
  }

  const info = getRealmInfo(records);
  const hasSample = records.some((r) => r.sample);
  const eventGot = records.some((r) => r.eventGranted);
  const activities = summarizeActivities(records);

  return (
    <div className="page-shell wide">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 26 }}>
        <div>
          <h1 className="page-title">我的荐书档案</h1>
          <p className="page-desc">
            每一条记录都来自你的真实发布，点开任意一本书可重新查看和导出荐书卡。
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {dataTools}
          <button className="btn btn-primary" onClick={onStartNew}>
            <Plus size={16} />
            再荐一本
          </button>
        </div>
      </div>

      {/* 顶部摘要 */}
      <div
        className="card"
        style={{
          padding: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
          flexWrap: 'wrap',
          marginBottom: 28,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              border: '2px solid var(--gold)',
              background: 'var(--gold-bg)',
              color: 'var(--gold)',
              fontFamily: 'var(--serif)',
              fontSize: 22,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            荐
          </div>
          <div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 19, fontWeight: 700 }}>
              {info.realm || '未定境'} · 一位认真荐书的人
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)', marginTop: 3 }}>
              已发布 {records.length} 条荐书 · 覆盖 {info.st.recipients} 种推荐对象
            </div>
          </div>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={onOpenHonorWall}>
          <Award size={15} />
          查看荣誉档案
        </button>
      </div>

      {/* 书目列表 */}
      <div className="section-label">
        <span>人与书之间的故事</span>
        {hasSample && <span className="chip amber">含示例数据</span>}
      </div>

      <div className="book-list" style={{ marginBottom: 32 }}>
        {records.map((r) => (
          <div key={r.id} className="story-entry"><button className="book-item" style={{width:"100%"}} onClick={() => onOpenCard(r)}>
            <BookCover book={r.book} width={60} height={84} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}>
                {r.book.title}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3 }}>
                推荐给「{r.recipient}」{r.theme ? ` · ${themeLabel(r.theme)}` : ''}
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--ink-3)',
                  marginTop: 7,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  lineHeight: 1.55,
                }}
              >
                {r.reason}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
                <span style={{ fontSize: 11.5, color: 'var(--pine)' }}>已发布 · {r.date}</span>
                {r.sample && <span className="chip amber" style={{ fontSize: 10.5, padding: '1px 6px' }}>示例</span>}
              </div>
            </div>
          </button>
          {!r.sample && (
            <div className="card" style={{ margin: '4px 0', padding: 10 }}>
              <BookMetadataEditor book={r.book} onSave={edit => onEditBook(r.id, edit)} />
            </div>
          )}
          <StoryEditor record={r} onSave={(story) => onUpdateStory(r.id, story)} />
          </div>
        ))}
      </div>

      {/* 荣誉与年度归集 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div
          className="card"
          style={{ padding: 20, cursor: 'pointer' }}
          onClick={onOpenHonorWall}
          role="button"
          tabIndex={0}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14.5 }}>
            <Award size={17} color="#A37A32" />
            <span>我的荣誉</span>
          </div>
          <p style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 8, lineHeight: 1.65 }}>
            境界：{info.realm || '未定境'}（{realmLine(info)}）
            <br />
            事件荣誉：{eventGot ? '首批荐书人（已授予）' : '暂无已授予活动荣誉'}
          </p>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14.5 }}>
            <Calendar size={17} color="#8C621B" />
            <span>荐书活动记录</span>
          </div>
          {activities.length ? <ul style={{listStyle:'none',fontSize:13,color:'var(--ink-2)',marginTop:8,lineHeight:1.8}}>
            {activities.map(a=><li key={a.id}>{a.title} · {a.count} 条</li>)}
          </ul> : <p style={{fontSize:13,color:'var(--ink-2)',marginTop:8,lineHeight:1.65}}>尚未参加荐书活动。活动期间在首页参加，历史主题会随荐书永久保留。</p>}
        </div>
      </div>
    </div>
  );
};

function StoryEditor({record,onSave}:{record:BookRecord;onSave:(story:RecommendationStory)=>void}) {
  const [from,setFrom]=useState(record.story?.recommender||'');
  const [to,setTo]=useState(record.story?.recipient||'');
  const [feedback,setFeedback]=useState(record.story?.feedback||'');
  const [saved,setSaved]=useState(false);
  return <details className="story-notes" style={{margin:'4px 0 18px',padding:'8px 14px',background:'var(--surface)',border:'1px solid var(--line)',borderRadius:8}}>
    <summary style={{cursor:'pointer',fontSize:13,color:'var(--ink-2)'}}>
      {record.story?.recipient ? `写给 ${record.story.recipient} · 私人故事` : '记录具体的人与后来发生的事（选填）'}
    </summary>
    <p style={{fontSize:12,color:'var(--ink-3)',margin:'10px 0'}}>只在本地档案和你导出的备份保存，不出现在公开荐书卡。</p>
    <div className="story-person-grid" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:8}}>
      <label className="field-label">推荐人（昵称）<input className="input" placeholder="例如：爸爸" value={from} maxLength={60} onChange={e=>{setFrom(e.target.value);setSaved(false)}}/></label>
      <label className="field-label">推荐给谁（昵称）<input className="input" placeholder="例如：孩子的昵称" value={to} maxLength={60} onChange={e=>{setTo(e.target.value);setSaved(false)}}/></label>
    </div>
    <label className="field-label" style={{marginTop:10}}>阅读反馈或后续故事<textarea className="textarea" placeholder="对方读了之后有什么感受？后来发生了什么？" style={{minHeight:72}} value={feedback} maxLength={3000} onChange={e=>{setFeedback(e.target.value);setSaved(false)}}/></label>
    <button type="button" className="btn btn-secondary btn-sm" onClick={()=>{onSave({recommender:from.trim(),recipient:to.trim(),feedback:feedback.trim(),updatedAt:new Date().toISOString()});setSaved(true)}}>{saved?'已保存到本地':'保存这个故事'}</button>
  </details>;
}
