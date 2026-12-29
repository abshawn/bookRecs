import { toPng } from 'html-to-image';

async function waitForFonts(timeoutMs = 1500): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // ignore font API errors
  }
}

async function waitForImages(root: HTMLElement, timeoutMs = 2500): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'));
  if (imgs.length === 0) return;

  await Promise.all(
    imgs.map(async (img) => {
      if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') {
          try {
            await img.decode();
          } catch {
            // already loaded
          }
        }
        return;
      }
      await new Promise<void>((resolve) => {
        const done = () => {
          window.clearTimeout(timer);
          img.removeEventListener('load', done);
          img.removeEventListener('error', done);
          resolve();
        };
        const timer = window.setTimeout(done, timeoutMs);
        img.addEventListener('load', done);
        img.addEventListener('error', done);
      });
    })
  );
}

function nextFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const step = (left: number) => {
      if (left <= 0) {
        resolve();
        return;
      }
      window.requestAnimationFrame(() => step(left - 1));
    };
    step(count);
  });
}

function hasRemoteImage(root: HTMLElement): boolean {
  return Array.from(root.querySelectorAll('img')).some((img) => {
    const src = img.getAttribute('src') || '';
    return src.startsWith('http://') || src.startsWith('https://');
  });
}

/**
 * Reliable card PNG exporter that prevents html-to-image desktop clipping & transition races:
 * 1) Awaits web fonts and embedded images.
 * 2) Temporarily disables CSS transitions and waits two animation frames to settle layout.
 * 3) Measures exact bounding box and overrides margin/transform/boxShadow during capture.
 * 4) Avoids cacheBust query mutation on local data URLs.
 */
export async function exportCardElementToPng(
  el: HTMLElement,
  opts?: { pixelRatio?: number }
): Promise<string> {
  await waitForFonts();
  await waitForImages(el);

  const prevTransition = el.style.transition;
  const prevAnimation = el.style.animation;
  el.style.transition = 'none';
  el.style.animation = 'none';

  try {
    // Force layout flush and let paints settle before snapshot
    void el.offsetHeight;
    await nextFrames(2);

    const rect = el.getBoundingClientRect();
    const width = Math.max(1, Math.ceil(rect.width));
    const height = Math.max(1, Math.ceil(rect.height));
    const pixelRatio = opts?.pixelRatio ?? 2;

    return await toPng(el, {
      width,
      height,
      pixelRatio,
      // Only cacheBust when there are remote http(s) images; data URLs must not be mutated
      cacheBust: hasRemoteImage(el),
      style: {
        margin: '0',
        transform: 'none',
        transition: 'none',
        boxShadow: 'none',
        width: `${width}px`,
        height: `${height}px`,
      },
    });
  } finally {
    el.style.transition = prevTransition;
    el.style.animation = prevAnimation;
  }
}
