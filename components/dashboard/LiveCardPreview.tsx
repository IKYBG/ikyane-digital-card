'use client';
import dynamic from 'next/dynamic';
import { useLayoutEffect, useRef, type Ref } from 'react';
import type { CardPreviewController } from '@/components/qard/QardPreview';
import type { QardData } from '@/types/database';
const Preview = dynamic(
  () => import('@/components/qard/QardPreview').then((m) => m.QardPreview),
  { ssr: false, loading: () => <span>Préparation de votre carte…</span> },
);

/** A stable, native-width canvas shared by the motif and theme controls. */
export function LiveCardPreview({
  data,
  controllerRef,
}: {
  data: QardData;
  controllerRef?: Ref<CardPreviewController>;
}) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = box.current?.animate([{ opacity: 0.65 }, { opacity: 1 }], {
      duration: 300,
      easing: 'ease-out',
    });
    return () => animation?.cancel();
  }, [data.appearance.ornament, data.appearance.theme]);
  return (
    <div
      ref={box}
      className="live-card-full"
      aria-label="Aperçu de votre carte"
    >
      <div className="live-card-readable">
        <Preview
          data={data}
          compact
          publicView
          previewOnly
          controllerRef={controllerRef}
        />
      </div>
    </div>
  );
}
