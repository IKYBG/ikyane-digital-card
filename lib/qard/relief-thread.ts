// One short-lived worker per tab. A different card can be opening while the
// live editor is visible. Never attach a late result to the next request.
let thread: Worker | undefined;
let expiry: ReturnType<typeof setTimeout>;
let sequence = 0;
const pending = new Map<number, (bitmap?: ImageBitmap) => void>();

function stop() {
  thread?.terminate();
  thread = undefined;
  clearTimeout(expiry);
  for (const finish of pending.values()) finish();
}

function prepareThread() {
  if (
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined' ||
    typeof createImageBitmap === 'undefined'
  )
    return;
  if (!thread) {
    try {
      thread = new Worker(new URL('./relief.worker.ts', import.meta.url));
    } catch {
      return;
    }
    thread.onerror = stop;
    thread.onmessage = ({
      data,
    }: {
      data: { id: number; bitmap?: ImageBitmap };
    }) => {
      const finish = pending.get(data.id);
      if (finish) finish(data.bitmap);
      else data.bitmap?.close();
    };
  }
  clearTimeout(expiry);
  expiry = setTimeout(stop, 15000);
  return thread;
}

// Decode once ahead of the tap. Warming is optional, so a failed message
// never invalidates the compressed source or blocks the normal fallback.
export function warmThread(motif: string, source: Blob) {
  try {
    prepareThread()?.postMessage({ motif, source });
  } catch {}
}

export async function tintOffThread(
  motif: string,
  canvas: HTMLCanvasElement,
  source: Blob,
  palette: string[],
  signal: AbortSignal,
) {
  const worker = prepareThread();
  if (!worker || signal.aborted) return false;
  const id = ++sequence;
  const { width, height } = canvas;
  try {
    const result = await new Promise<ImageBitmap | undefined>((resolve) => {
      function finish(bitmap?: ImageBitmap) {
        pending.delete(id);
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
        resolve(bitmap);
      }
      const cancel = () => finish();
      const timer = setTimeout(cancel, 400);
      signal.addEventListener('abort', cancel, { once: true });
      pending.set(id, finish);
      try {
        worker.postMessage({ id, motif, source, width, height, palette });
      } catch {
        finish();
      }
    });
    if (!result) return false;
    try {
      if (signal.aborted) return false;
      const receiver = canvas.getContext('bitmaprenderer');
      if (receiver) {
        receiver.transferFromImageBitmap(result);
        return true;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(result, 0, 0);
      return true;
    } finally {
      result.close();
    }
  } catch {
    return false;
  }
}
