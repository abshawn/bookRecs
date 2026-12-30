import React, { useRef, useState } from 'react';
import { Download, Upload, BookOpen, Copy, Share2, ClipboardPaste } from 'lucide-react';
import type { BackupMergePreview, BookRecord, Draft } from '../types';
import { MAX_BACKUP_FILE_BYTES, buildBackupPayload, parseBackupJson, previewBackupMerge } from '../utils/backup';
import { SAMPLE_RECORDS } from '../services/bookSearch';

interface Props {
  records: BookRecord[];
  draft: Draft | null;
  onExportBackup: () => void;
  onImportBackup: (preview: BackupMergePreview) => string | null;
}

type ExportData = { text: string; count: number; file?: File };

function shareableBackup(text: string, date: string): File | undefined {
  if (!navigator.share || !navigator.canShare) return undefined;
  for (const [extension, mime] of [['json', 'application/json'], ['txt', 'text/plain']]) {
    try {
      const file = new File([text], `jianbook-backup-${date}.${extension}`, { type: mime });
      if (navigator.canShare({ files: [file] })) return file;
    } catch { /* Some platforms reject the JSON file type. */ }
  }
  return undefined;
}
export function ArchiveDataTools({ records, draft, onExportBackup, onImportBackup }: Props) {
  const [preview, setPreview] = useState<BackupMergePreview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [success, setSuccess] = useState('');

  const [exportData, setExportData] = useState<ExportData | null>(null);
  const [manualCopy, setManualCopy] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const copyRef = useRef<HTMLTextAreaElement>(null);
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
  const onMobile = inWeChat || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    || window.matchMedia('(max-width: 700px) and (pointer: coarse)').matches;

  function openExport() {
    setError('');
    setSuccess('');
    setExportMessage('');
    setManualCopy(false);
    const payload = buildBackupPayload(records, draft);
    const text = JSON.stringify(payload);
    setExportData({ text, count: payload.recordCount, file: shareableBackup(text, payload.exportedAt.slice(0, 10)) });
  }

  async function copyBackup() {
    if (!exportData) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(exportData.text);
      setExportMessage('已复制完整备份。请切换到目标浏览器，在档案页选择「粘贴备份」导入。');
    } catch {
      // Older embedded browsers may block navigator.clipboard. Expose the full text for manual copy.
      setManualCopy(true);
      setExportMessage('若自动复制不可用，请全选下方内容并复制。');
      window.setTimeout(() => {
        const field = copyRef.current;
        if (!field) return;
        field.focus();
        field.select();
        try {
          if (document.execCommand('copy')) {
            setExportMessage('已复制完整备份。请切换到目标浏览器，在档案页选择「粘贴备份」导入。');
          }
        } catch { /* manual selection remains available */ }
      }, 0);
    }
  }

  async function shareBackup() {
    if (!exportData?.file) return;
    try {
      await navigator.share({ files: [exportData.file] });
      setExportMessage('已完成系统分享操作，请在目标应用中确认文件已保存。');
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setExportMessage('系统文件分享不可用，请改用复制备份。');
      }
    }
  }

  function readBackupText(text: string): boolean {
    if (new Blob([text]).size > MAX_BACKUP_FILE_BYTES) {
      setError('备份超过 10 MB，无法导入。');
      return false;
    }
    const parsed = parseBackupJson(text);
    if (!parsed.ok) { setError(parsed.error); return false; }
    setPreview(previewBackupMerge(parsed.payload, records, draft));
    return true;
  }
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
      readBackupText(await file.text());
    } catch {
      setError('无法读取所选文件，请重新选择 JSON 备份。');
    } finally { setBusy(false); }
  }

  return (
    <div style={{ marginBlock: 12, maxWidth: '100%', textAlign: 'left' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onMobile ? openExport : onExportBackup}>
          <Download size={15} /> 导出 JSON 备份
        </button>
        <label className="btn btn-secondary btn-sm" style={{cursor:'pointer'}}>
          <Upload size={15} /> 导入 JSON 备份
          <input type="file" accept=".json,.txt,application/json,text/plain" aria-label="选择 JSON 备份文件"
            style={{ position:'absolute', width:1, height:1, opacity:0 }} disabled={busy}
            onChange={e => { const file=e.currentTarget.files?.[0]; e.currentTarget.value=''; void readFile(file); }} />
        </label>
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setError(''); setSuccess(''); setPasteText(''); setPasteOpen(true); }}>
          <ClipboardPaste size={15} /> 粘贴备份
        </button>
        {!onMobile && <button type="button" className="btn btn-ghost btn-sm" onClick={openExport}>
          <Copy size={15} /> 复制备份
        </button>}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSampleOpen(true)}>
          <BookOpen size={15} /> 查看示例
        </button>
      </div>
      <p style={{fontSize:12,color:'var(--ink-3)',marginTop:6,lineHeight:1.6}}>
        档案仅存当前浏览器。换设备可备份文件；同一部手机换浏览器时，可复制备份再粘贴导入。备份含书封、私人故事及草稿，请勿公开发送。
      </p>
      {busy && <p role="status">正在读取备份…</p>}
      {error && !pasteOpen && <p role="alert" style={{color:'var(--seal)',fontSize:13}}>{error}</p>}
      {success && <p role="status" style={{color:'var(--pine)',fontSize:13}}>{success}</p>}
      {exportData && (
        <div className="modal-backdrop" onClick={() => setExportData(null)}>
          <section className="modal-box" role="dialog" aria-modal="true" aria-label="导出备份" onClick={e=>e.stopPropagation()}>
            <h2 style={{fontSize:20,fontFamily:'var(--serif)',marginBottom:10}}>导出完整档案备份</h2>
            <p style={{lineHeight:1.7}}>共 {exportData.count} 条荐书，包含书封、理由、日期、私人故事及草稿。</p>
            <p style={{fontSize:13,color:'var(--ink-2)',marginBlock:10}}>{inWeChat ? '微信内置浏览器可能拦截下载。换浏览器最方便的方法是复制完整备份，再到目标浏览器粘贴导入。' : '同设备换浏览器可直接复制、粘贴；跨设备建议保存或分享备份文件。'}</p>
            <div style={{display:'flex',flexDirection:'column',gap:10,marginBlock:14}}>
              <button className="btn btn-primary btn-full" onClick={copyBackup}><Copy size={16}/> 复制完整备份</button>
              {exportData.file && <button className="btn btn-secondary btn-full" onClick={shareBackup}><Share2 size={16}/> 分享备份文件</button>}
              {!inWeChat && <button className="btn btn-secondary btn-full" onClick={onExportBackup}><Download size={16}/> 下载 JSON 备份文件</button>}
            </div>
            {exportData.file && <p style={{fontSize:12,color:'var(--ink-3)'}}>分享列表如有微信或文件传输助手，可由你选择发送给自己，也可以保存到系统文件。</p>}
            {exportMessage && <p role="status" style={{fontSize:13,lineHeight:1.7,color:'var(--pine)',marginTop:10}}>{exportMessage}</p>}
            {manualCopy && <textarea ref={copyRef} className="textarea" readOnly aria-label="完整备份文本" value={exportData.text} rows={4}
              onFocus={e=>e.currentTarget.select()} style={{width:'100%',marginTop:10,wordBreak:'break-all'}} />}
            <p style={{fontSize:12,color:'var(--ink-3)',marginBlock:12}}>备份含隐私内容，请只保存到自己的设备或发送给自己。复制不是永久备份。</p>
            <button className="btn btn-ghost btn-full" onClick={()=>setExportData(null)}>关闭</button>
          </section>
        </div>
      )}
      {pasteOpen && (
        <div className="modal-backdrop" onClick={()=>{setPasteOpen(false);setError('')}}>
          <section className="modal-box" role="dialog" aria-modal="true" aria-label="粘贴备份导入" onClick={e=>e.stopPropagation()}>
            <h2 style={{fontSize:20,fontFamily:'var(--serif)',marginBottom:12}}>粘贴备份导入</h2>
            <p style={{fontSize:13,color:'var(--ink-2)',marginBottom:10}}>在原浏览器复制完整备份后，长按下方输入框粘贴（PC 可用 Ctrl+V）。</p>
            <textarea className="textarea" aria-label="粘贴完整备份" placeholder="在这里粘贴完整备份内容…" value={pasteText}
              onChange={e=>setPasteText(e.target.value)} rows={5} spellCheck={false} autoCapitalize="off" autoCorrect="off" style={{width:'100%',wordBreak:'break-all'}} />
            {error && <p role="alert" style={{color:'var(--seal)',fontSize:13,marginTop:8}}>{error}</p>}
            <div style={{display:'flex',gap:10,marginTop:14,flexWrap:'wrap'}}>
              <button className="btn btn-primary" disabled={!pasteText.trim()} onClick={()=>{
                setError('');
                if (readBackupText(pasteText)) { setPasteOpen(false); setPasteText(''); }
              }}>预览导入</button>
              <button className="btn btn-secondary" onClick={()=>{setPasteOpen(false);setPasteText('');setError('')}}>取消</button>
            </div>
          </section>
        </div>
      )}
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