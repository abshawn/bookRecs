export interface CapturedScreenshot {
  dataUrl: string;
  width: number;
  height: number;
  origin: 'display_media' | 'paste' | 'upload';
}

export function isDisplayMediaSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getDisplayMedia === 'function'
  );
}

function drawSourceToLimitedCanvas(
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  maxDim = 1920
): { dataUrl: string; width: number; height: number } {
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('当前浏览器无法创建画布，请重试或改用上传图片。');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  // PNG preserves crisp text edges for OCR; kept only in transient memory, never persisted.
  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
  };
}

/**
 * Capture exactly one frame from a user-selected browser tab/window via getDisplayMedia.
 * All media tracks are stopped immediately in finally — no continuous recording or hidden access.
 */
export async function captureSingleScreenFrame(): Promise<CapturedScreenshot> {
  if (!isDisplayMediaSupported()) {
    throw new Error('当前浏览器不支持网页截图共享，请改用「粘贴截图」或「上传图片」。');
  }

  let stream: MediaStream | null = null;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;

  try {
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'never' } as MediaTrackConstraints,
        audio: false,
      });
    } catch (err) {
      const name = (err as DOMException)?.name;
      if (name === 'NotAllowedError' || name === 'AbortError' || name === 'PermissionDeniedError') {
        throw err;
      }
      // Fallback for browsers rejecting the cursor constraint
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    }

    video.srcObject = stream;
    await new Promise<void>((resolve, reject) => {
      let timer: number;
      const cleanup = () => { window.clearTimeout(timer); video.removeEventListener('loadedmetadata', onLoaded); video.removeEventListener('error', onError); };
      const onLoaded = () => { cleanup(); resolve(); };
      const onError = () => { cleanup(); reject(new Error('无法读取共享画面，请改用截图上传。')); };
      timer = window.setTimeout(onError, 8000);
      if (video.readyState >= 1) { onLoaded(); return; }
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onError);
    });
    await video.play();
    // A shared tab may become foreground while BookRecs is in the background.
    // Use a bounded timer rather than requestAnimationFrame (which pauses in background tabs).
    await new Promise<void>((resolve) => window.setTimeout(resolve, 250));

    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) {
      throw new Error('截取到的画面为空，请确认目标窗口未被最小化后重试。');
    }

    const frame = drawSourceToLimitedCanvas(video, w, h, 1920);
    return { ...frame, origin: 'display_media' };
  } catch (err) {
    const name = (err as DOMException)?.name;
    if (name === 'NotAllowedError' || name === 'AbortError' || name === 'PermissionDeniedError') {
      throw new Error('已取消屏幕共享授权。你随时可以重新尝试，或改用粘贴/上传截图。');
    }
    throw err instanceof Error ? err : new Error('获取页面截图失败，请改用粘贴或上传截图。');
  } finally {
    // CRITICAL: stop tracks immediately after grabbing one frame
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
    }
    video.srcObject = null;
  }
}

/**
 * Convert an uploaded or pasted image File into a transient canvas PNG data URL (max 2560px).
 */
export function loadImageFileToScreenshot(
  file: File,
  origin: 'paste' | 'upload' = 'upload',
  maxDim = 2560
): Promise<CapturedScreenshot> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('只支持图片文件（PNG / JPG / WebP）。'));
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const frame = drawSourceToLimitedCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxDim);
        resolve({ ...frame, origin });
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('无法解析这张图片，请换一张截图重试。'));
    };
    img.src = objectUrl;
  });
}

/**
 * Extract only image files from a clipboard paste event. Never reads text or persists permissions.
 */
export function extractPastedImage(clipboardData: DataTransfer | null): File | null {
  if (!clipboardData) return null;
  const items = clipboardData.items;
  if (items) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        return item.getAsFile();
      }
    }
  }
  const files = clipboardData.files;
  if (files) {
    for (let i = 0; i < files.length; i++) {
      if (files[i].type.startsWith('image/')) {
        return files[i];
      }
    }
  }
  return null;
}

/**
 * Read pixel ImageData from an image data URL for local cover-rectangle suggestion.
 */
export function readImageDataFromUrl(
  dataUrl: string,
  maxAnalysisDim = 640
): Promise<{ data: Uint8ClampedArray; width: number; height: number; origWidth: number; origHeight: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const origWidth = img.naturalWidth || img.width;
      const origHeight = img.naturalHeight || img.height;
      const scale = Math.min(1, maxAnalysisDim / Math.max(origWidth, origHeight, 1));
      const width = Math.max(1, Math.round(origWidth * scale));
      const height = Math.max(1, Math.round(origHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('无法读取像素数据'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      resolve({
        data: imageData.data,
        width,
        height,
        origWidth,
        origHeight,
      });
    };
    img.onerror = () => reject(new Error('无法加载截图用于区域分析'));
    img.src = dataUrl;
  });
}
