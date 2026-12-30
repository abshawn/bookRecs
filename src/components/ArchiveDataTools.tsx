import React, { useState } from 'react';
import { Download, Upload, BookOpen } from 'lucide-react';
import type { BackupMergePreview, BookRecord, Draft } from '../types';
import { MAX_BACKUP_FILE_BYTES, parseBackupJson, previewBackupMerge } from '../utils/backup';
import { SAMPLE_RECORDS } from '../services/bookSearch';

interface Props {
  records: BookRecord[];
  draft: Draft | null;
  onExportBackup: () => void;
  onImportBackup: (preview: BackupMergePreview) => string | null;
}

export function ArchiveDataTools({ records, draft, onExportBackup, onImportBackup }: Props) {
  const [preview, setPreview] = useState<BackupMergePreview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [success, setSuccess] = useState('');

  async function readFile(file?: File) {
    if (!file) return;
    setError('');
    setSuccess('');
    setPreview(null);
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setError('备份文件超过 10 MB，无法导入。');
      return;
    }
    setBusy(true);
    try {
      const parsed = parseBackupJson(await file.text());
      if (!parsed.ok) { setError(parsed.error); return; }
      setPreview(previewBackupMerge(parsed.payload, records, draft));
    } catch {
      setError('无法读取所选文件，请重新选择 JSON 备份。');
    } finally { setBusy(false); }
  }

  return (
    <div style={{ marginBlock: 12, maxWidth: '100%', textAlign: 'left' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onExportBackup}>
          <Download size={15} /> 导出 JSON 备份
        </button>
        <label className="btn btn-secondary btn-sm" style={{cursor:'pointer'}}>
          <Upload size={15} /> 导入 JSON 备份
          <input type="file" accept=".json,application/json" aria-label="选择 JSON 备份文件"
            style={{ position:'absolute', width:1, height:1, opacity:0 }} disabled={busy}
            onChange={e => { const file=e.currentTarget.files?.[0]; e.currentTarget.value=''; void readFile(file); }} />
        </label>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSampleOpen(true)}>
          <BookOpen size={15} /> 查看示例
        </button>
      </div>
      <p style={{fontSize:12,color:'var(--ink-3)',marginTop:6,lineHeight:1.6}}>
        换设备或重装浏览器前请保存备份。文件含私人故事及草稿，仅在本机读取，请妥善保管。
      </p>
      {busy && <p role="status">正在读取备份…</p>}
      {error && <p role="alert" style={{color:'var(--seal)',fontSize:13}}>{error}</p>}
      {success && <p role="status" style={{color:'var(--pine)',fontSize:13}}>{success}</p>}
      {preview && (
        <div className="modal-backdrop" onClick={() => setPreview(null)}>
          <section className="modal-box" role="dialog" aria-modal="true" aria-label="导入备份预览" onClick={e=>e.stopPropagation()}>
            <h2 style={{fontSize:20,fontFamily:'var(--serif)',marginBottom:12}}>导入备份预览</h2>
            <p style={{lineHeight:1.8}}>备份共 {preview.totalInBackup} 条记录。将新增 <strong>{preview.toImportCount}</strong> 条，跳过 {preview.duplicateTotalCount} 条重复记录、{preview.skippedSampleCount} 条示例记录。</p>
            <p style={{marginTop:8,lineHeight:1.7}}>{preview.willRestoreDraft ? '将恢复备份中的草稿。' : preview.backupHasDraft && preview.existingHasDraft ? '当前已有草稿，保留当前草稿。' : '没有需要恢复的草稿。'}</p>
            <p style={{fontSize:13,color:'var(--ink-2)',marginTop:8}}>原有档案和草稿不会被覆盖；同 ID 的记录保留当前版本。</p>
            <div style={{display:'flex',flexWrap:'wrap',gap:10,marginTop:18}}>
              <button className="btn btn-primary" onClick={()=>{
                const fail=onImportBackup(preview);
                setPreview(null);
                if(fail){setError(fail);return;}
                setSuccess(`导入完成：新增 ${preview.toImportCount} 条，跳过 ${preview.duplicateTotalCount} 条重复。`);
              }}>确认合并导入</button>
              <button className="btn btn-secondary" onClick={()=>setPreview(null)}>取消</button>
            </div>
          </section>
        </div>
      )}
      {sampleOpen && (
        <div className="modal-backdrop" onClick={()=>setSampleOpen(false)}>
          <section className="modal-box" role="dialog" aria-modal="true" aria-label="示例档案预览" onClick={e=>e.stopPropagation()}>
            <h2 style={{fontFamily:'var(--serif)',fontSize:20}}>示例档案预览</h2>
            <p style={{fontSize:13,color:'var(--ink-2)',marginBlock:10}}>以下是独立演示，不会写入、替换或计入你的真实荐书档案。</p>
            {SAMPLE_RECORDS.map(r=><article className="card" key={r.id} style={{padding:14,marginBlock:10}}>
              <h3 style={{fontSize:16}}>《{r.book.title}》 <span className="chip amber">示例</span></h3>
              <p style={{fontSize:12,color:'var(--ink-3)',marginBlock:5}}>推荐给「{r.recipient}」 · {r.date}</p>
              <p style={{fontSize:14,lineHeight:1.7}}>{r.reason}</p>
              {r.hasQ && <p style={{fontSize:13,marginTop:8}}>思考题：{r.question}</p>}
            </article>)}
            <button className="btn btn-secondary" onClick={()=>setSampleOpen(false)}>关闭示例</button>
          </section>
        </div>
      )}
    </div>
  );
}