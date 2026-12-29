// Only the latest public destination is kept in tab memory. Never cache a
// failed render. Sharing and enlarging use the same lossless PNG as download.
export type QRAsset = { url: string; image: string; file: File };
let current:
  | { url: string; ready?: QRAsset; task: Promise<QRAsset> }
  | undefined;
export const cachedQR = (url: string) =>
  current?.url === url ? (current.ready ?? null) : null;

export function prepareQR(url: string, slug: string) {
  if (current?.url === url) return current.task;
  const task = generate(url, slug);
  current = { url, task };
  void task.then(
    (asset) => {
      if (current?.task === task) current.ready = asset;
    },
    () => {
      if (current?.task === task) current = undefined;
    },
  );
  return task;
}

function generate(url: string, slug: string): Promise<QRAsset> {
  return import('qrcode').then(async ({ default: QRCode }) => {
    const target = document.createElement('canvas');
    await QRCode.toCanvas(target, url, {
      width: 680,
      margin: 4,
      errorCorrectionLevel: 'H',
      color: { dark: '#252a28', light: '#ffffff' },
    });
    const blob = await new Promise<Blob | null>((resolve) =>
      target.toBlob(resolve, 'image/png'),
    );
    if (!blob) throw new Error('QR export unavailable');
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('QR export unavailable'));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return {
      url,
      image,
      file: new File([blob], `qard-${slug}-qr.png`, {
        type: 'image/png',
      }),
    };
  });
}
