'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { QardData } from '@/types/database';
const Preview = dynamic(
  () => import('@/components/qard/QardPreview').then((m) => m.QardPreview),
  { ssr: false, loading: () => <span>Préparation de votre carte…</span> },
);
/** One real card, scaled as a read-only preview; editing controls stay full size. */
export function LiveCardMiniature({
  data,
  side = 'front',
  focusLinkId,
}: {
  data: QardData;
  side?: 'front' | 'back';
  focusLinkId?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = box.current?.animate(
      [{ opacity: 0.82 }, { opacity: 1 }],
      { duration: 220, easing: 'ease-out' },
    );
    return () => animation?.cancel();
  }, [data.appearance.ornament]);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const measure = () =>
      setScale(
        Math.max(
          0.1,
          Math.min(node.clientWidth / 360, node.clientHeight / 600),
        ),
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={box}
      className="live-card-miniature"
      aria-label={`Aperçu ${side === 'front' ? 'du recto' : 'des contacts'} de votre carte`}
    >
      <div
        className="live-card-canvas"
        inert
        aria-hidden="true"
        style={{ transform: `translateX(-50%) scale(${scale})` }}
      >
        <Preview
          key={focusLinkId ?? side}
          data={data}
          compact
          publicView
          initialSide={side}
          focusLinkId={focusLinkId}
        />
      </div>
    </div>
  );
}
