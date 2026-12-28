import { getImageProps } from 'next/image';

export const bannerSizes = '(max-width: 640px) 90vw, 430px';
// The avatar is 22% of the card, capped by its 430px container.
export const avatarSizes = '(max-width: 430px) 20vw, 95px';

// Match Next's responsive candidate exactly. No original photo download,
// no image decode in the critical path and no extra network wait on click.
const images = new Map<
  string,
  { src: string; image: HTMLImageElement; timer: ReturnType<typeof setTimeout> }
>();
export function warmImage(src: string | null, sizes: string) {
  if (!src || src.startsWith('blob:') || src.startsWith('data:')) return;
  const current = images.get(sizes);
  if (current?.src === src) return;
  let props;
  try {
    props = getImageProps({ src, alt: '', fill: true, sizes }).props;
  } catch {
    return;
  }
  const image = new Image();
  image.decoding = 'async';
  image.fetchPriority = 'low';
  clearTimeout(current?.timer);
  const release = () => {
    if (images.get(sizes)?.image === image) {
      clearTimeout(timer);
      images.delete(sizes);
    }
  };
  const timer = setTimeout(release, 60000);
  images.set(sizes, { src, image, timer });
  image.onerror = release;
  if (props.sizes) image.sizes = props.sizes;
  if (props.srcSet) image.srcset = props.srcSet;
  image.src = props.src;
  void image.decode?.().catch(release);
}
