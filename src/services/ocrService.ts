import type { CropRect, OcrBlock } from '../types';
import { suggestCoverRect } from '../utils/coverSuggest';
import { isLikelyBookResultsText, parseBookMetadataFromOcr, type ParsedBookMetadata } from '../utils/metadataParser';

export interface OcrProgress {
  stage: 'loading_engine' | 'loading_model' | 'initializing' | 'recognizing' | 'done';
  message: string;
  progress: number; // 0..1
}

export interface OcrResult {
  text: string;
  blocks: OcrBlock[];
  confidence: number;
  elapsedMs: number;
  engine: 'tesseract.js';
  reviewIssue?: ParsedBookMetadata['reviewIssue'];
}

export interface CompressedCoverResult {
  dataUrl: string;
  approxBytes: number;
  width: number;
  height: number;
  quality: number;
}

const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_COVER_BYTES = 120 * 1024; // Keep covers compact for localStorage safety

function mapLoggerStatus(status: string, progress: number): OcrProgress {
  const s = (status || '').toLowerCase();
  if (s.includes('loading tesseract')) {
    return { stage: 'loading_engine', message: '正在加载本地 OCR 引擎…', progress };
  }
  if (s.includes('loading language')) {
    return {
      stage: 'loading_model',
      message: '正在下载或读取缓存的中英文识别模型（首次较慢，之后自动本地缓存）…',
      progress,
    };
  }
  if (s.includes('initializing')) {
    return { stage: 'initializing', message: '正在初始化识别器…', progress };
  }
  if (s.includes('recognizing')) {
    return { stage: 'recognizing', message: '正在本地识别截图文字…', progress };
  }
  return { stage: 'recognizing', message: status || '正在处理…', progress };
}

type WorkerLike = {
  recognize(image: HTMLCanvasElement, options?: Record<string, unknown>, output?: { text?: boolean; blocks?: boolean }): Promise<{data: {text?: string; confidence?: number; blocks?: OcrBlock[] | null}}>;
  setParameters(params: Record<string, unknown>): Promise<unknown>;
  terminate(): Promise<unknown>;
};

function imageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法加载截图'));
    img.src = url;
  });
}

function preparedCanvas(img: HTMLImageElement, mode: 'column' | 'full' | 'portrait-band') {
  const ow = img.naturalWidth, oh = img.naturalHeight;
  const portrait = ow / oh < .9;
  let x = 0, y = 0, w = ow, h = oh;
  let cropped = false;
  let multiple = false;
  if (mode !== 'full') {
    const probe = document.createElement('canvas');
    probe.width = Math.min(ow, 520);
    probe.height = Math.round(oh * probe.width / ow);
    const ctx = probe.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, probe.width, probe.height);
    const suggestion = suggestCoverRect(ctx.getImageData(0, 0, probe.width, probe.height), []);
    const r = suggestion.rect;
    multiple = Boolean(suggestion.multiple);
    if (multiple) { /* Use full screenshot to inspect results-list text. */ }
    else if (portrait && suggestion.confidence !== 'low') {
      x = Math.round((r.x + r.w + .012) * ow);
      y = Math.round(Math.max(0, r.y - .024) * oh);
      w = Math.max(1, Math.round(ow * .985) - x);
      h = Math.min(oh-y, Math.round((r.h * (mode==='portrait-band' ? .60 : .98) + .035) * oh));
      cropped = true;
    } else if (portrait && mode==='column') {
      // Unknown portrait layout: try a generous top-right book detail region.
      x=Math.round(ow*.30); y=Math.round(oh*.085); w=Math.round(ow*.69); h=Math.round(oh*.42);cropped=true;
    } else if (mode==='column' && ow / oh > 1.15 && suggestion.confidence !== 'low' && r.x + r.w < 0.55 && r.h > 0.3) {
      x = Math.round((r.x + r.w + 0.020) * ow);
      y = Math.round(Math.max(0, r.y - 0.022) * oh);
      w = Math.max(1, ow - x - Math.round(ow * 0.04));
      h = Math.min(oh - y, Math.round((r.y + r.h * 0.81 - Math.max(0, r.y - 0.022)) * oh));
      cropped = true;
    }
  }
  const scale = Math.min(3, Math.max(.70, (portrait&&cropped?1800:1900) / Math.max(w, h)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
  const d = pixels.data;
  let bright=0,n=0;
  const hist=new Uint32Array(256);
  for(let i=0;i<d.length;i+=32){
    const gray=Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]);
    hist[gray]++;if(gray>205)bright++; n++;
  }
  const percentile=(p:number)=>{let c=0;for(let i=0;i<256;i++){c+=hist[i];if(c>=p*n)return i;}return 255;};
  const median=percentile(.5),hi=percentile(.985);
  // The mobile Douban detail hero uses white / pale small text over a colored background.
  // In a focused crop, invert that polarity and retain low-contrast byline characters.
  if (portrait&&cropped&&median<184&&hi>median+12) {
    const cut=median+Math.max(9,Math.min(26,(hi-median)*.25));
    for(let i=0;i<d.length;i+=4){
      const gray=.299*d[i]+.587*d[i+1]+.114*d[i+2];
      const v=gray>cut?0:255;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
  } else if(bright/n>0.55) {
    // Retain gray metadata text on white background.
    for(let i=0;i<d.length;i+=4){
      const gray=.299*d[i]+.587*d[i+1]+.114*d[i+2];
      const v=gray<205?0:255; d[i]=d[i+1]=d[i+2]=v; d[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
  }
  return {canvas,x,y,scaleX:canvas.width/w,scaleY:canvas.height/h,cropped,multiple};
}
/** Real browser OCR. All model/worker requests are same-origin; screenshots stay inside this device. */
export async function recognizeScreenshotText(
  imageInput: string,
  opts?: { timeoutMs?: number; signal?: AbortSignal; onProgress?: (p: OcrProgress) => void; bookHint?: string }
): Promise<OcrResult> {
  const startedAt=performance.now(), signal=opts?.signal, progress=opts?.onProgress;
  let worker: WorkerLike | null=null;
  let expired=false;
  let timer: number | undefined;
  let rejectStop: ((reason?: unknown)=>void) | undefined;
  const abort=()=>{expired=true; const err=new Error('已取消识别，可以手动填写。');err.name='AbortError';rejectStop?.(err);};
  const stopped=new Promise<never>((_,reject)=>{
    rejectStop=reject;
    timer=window.setTimeout(()=>{expired=true;const e=new Error('本地识别超时，请重试或手动填写。');e.name='TimeoutError';reject(e)},opts?.timeoutMs??DEFAULT_TIMEOUT_MS);
    signal?.addEventListener('abort', abort, {once:true});
    if(signal?.aborted)abort();
  });
  async function execute(): Promise<OcrResult> {
    progress?.({stage:'loading_engine',message:'正在加载浏览器本地 OCR…',progress:0.05});
    const img=await imageFromUrl(imageInput);
    if(expired)throw new Error('识别已取消');
    const {createWorker}=await import('tesseract.js');
    const base=new URL('ocr/',document.baseURI).href;
    const lang=opts?.bookHint && /^[A-Za-z0-9 .,:!?&'’()\-]+$/.test(opts.bookHint) ? 'eng' : 'chi_sim';
    const w=(await createWorker(lang,1,{
      workerPath:base+'worker.min.js',
      corePath:base,
      langPath:base,
      logger:(m)=>{if(!expired)progress?.(mapLoggerStatus(m.status,m.progress));},
    })) as unknown as WorkerLike;
    if(expired){await w.terminate();throw new Error('识别已取消');}
    worker=w;
    async function attempt(mode:'column'|'full'|'portrait-band') {
      const prep=preparedCanvas(img,mode);
      await w.setParameters({tessedit_pageseg_mode:mode==='portrait-band'?'11':prep.cropped?'6':'11'});
      const {data}=await w.recognize(prep.canvas,{}, {text:true,blocks:true});
      const blocks=(data.blocks||[]).filter(b=>b?.bbox&&b.text).map(b=>({...b,bbox:{
        x0:b.bbox.x0/prep.scaleX+prep.x,y0:b.bbox.y0/prep.scaleY+prep.y,
        x1:b.bbox.x1/prep.scaleX+prep.x,y1:b.bbox.y1/prep.scaleY+prep.y
      }}));
      return {text:(data.text||'').trim(),blocks,confidence:Math.round(data.confidence||0),cropped:prep.cropped,multiple:prep.multiple};
    }
    const portrait=img.naturalWidth/img.naturalHeight<.9;
    let result=await attempt('column');
    const visuallyMultiple = result.multiple;
    let textMultiple = isLikelyBookResultsText(result.text);
    const normalize=(v:string)=>v.replace(/[\s：:《》·]/g,'');
    const quality=(text:string)=>{
      const m=parseBookMetadataFromOcr(text,opts?.bookHint);
      if(m.reviewIssue) return { score: -100, essential: false, validIsbn: false };
      const hint=normalize(opts?.bookHint||'');
      const title=normalize(m.title.value);
      const titleFits=title&&(!hint||title.includes(hint)||hint.includes(title));
      return {score:Number(!!titleFits)*2+Number(!!m.author.value)*3+Number(!!m.press.value)*3+Number(!!m.isbnValidation?.valid)*2+Number(!!m.year.value),
        essential:Boolean(titleFits&&m.author.value&&m.press.value),validIsbn:Boolean(m.isbnValidation?.valid)};
    };
    const consider=(alt:typeof result)=>{
      textMultiple ||= isLikelyBookResultsText(alt.text);
      const a=quality(alt.text),b=quality(result.text);
      if(a.score>b.score || (a.score===b.score&&alt.confidence>result.confidence+8))result=alt;
    };
    if(portrait && !visuallyMultiple && !textMultiple && !quality(result.text).essential && !expired) {
      // Retry a tighter detail band with a different segmentation mode only if essential fields are missing.
      progress?.({stage:'recognizing',message:'正在尝试增强手机书目文字…',progress:.55});
      consider(await attempt('portrait-band'));
    }
    // Crops may hide the query/list header. Independently verify the full screenshot before autofilling.
    if(result.cropped&&!expired&&!visuallyMultiple&&!textMultiple) {
      progress?.({stage:'recognizing',message:'正在补充识别截图其他区域…',progress:.75});
      consider(await attempt('full'));
    }
    const reviewIssue = visuallyMultiple || textMultiple ? 'multiple_results' : parseBookMetadataFromOcr(result.text, opts?.bookHint).reviewIssue;
    progress?.({stage:'done',message:'识别完成，请核对以下字段。',progress:1});
    return {text:result.text,blocks:result.blocks,confidence:result.confidence,elapsedMs:Math.round(performance.now()-startedAt),engine:'tesseract.js',reviewIssue};
  }
  try { return await Promise.race([execute(),stopped]); }
  finally {
    if(timer!==undefined)window.clearTimeout(timer);
    signal?.removeEventListener('abort',abort);
    expired=true;
    if(worker){try{await (worker as WorkerLike).terminate();}catch{}}
  }
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  return Math.floor((base64.length * 3) / 4);
}

/**
 * Crop a normalized rectangle from the transient screenshot image and compress it
 * into a small JPEG data URL safe for localStorage (never stores full screenshot).
 */
export function compressCroppedCover(
  sourceDataUrl: string,
  rect: CropRect,
  opts?: { maxWidth?: number; maxBytes?: number }
): Promise<CompressedCoverResult> {
  const maxWidth = opts?.maxWidth ?? 420;
  const maxBytes = opts?.maxBytes ?? MAX_COVER_BYTES;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      const sx = Math.max(0, Math.round(rect.x * natW));
      const sy = Math.max(0, Math.round(rect.y * natH));
      const sw = Math.max(1, Math.min(natW - sx, Math.round(rect.w * natW)));
      const sh = Math.max(1, Math.min(natH - sy, Math.round(rect.h * natH)));

      const tryWidths = [maxWidth, Math.min(maxWidth, 340), Math.min(maxWidth, 260)];
      const qualities = [0.84, 0.72, 0.6, 0.48];

      let best: CompressedCoverResult | null = null;
      for (const targetW of tryWidths) {
        const scale = Math.min(1, targetW / sw);
        const w = Math.max(1, Math.round(sw * scale));
        const h = Math.max(1, Math.round(sh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('无法创建裁切画布'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

        for (const q of qualities) {
          const dataUrl = canvas.toDataURL('image/jpeg', q);
          const approxBytes = estimateDataUrlBytes(dataUrl);
          best = { dataUrl, approxBytes, width: w, height: h, quality: q };
          if (approxBytes <= maxBytes) {
            resolve(best);
            return;
          }
        }
      }

      if (best) {
        resolve(best);
      } else {
        reject(new Error('裁切封面失败'));
      }
    };
    img.onerror = () => reject(new Error('无法加载原始截图进行裁切'));
    img.src = sourceDataUrl;
  });
}
