'use client';
import dynamic from 'next/dynamic';
import { useState, type Ref } from 'react';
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
  const [side, setSide] = useState<'front' | 'back'>('front');
  return (
    <div
      className="live-card-full"
      data-side={side}
      aria-label="Aperçu de votre carte"
    >
      <div className="live-card-readable">
        <Preview
          data={data}
          compact
          publicView
          previewOnly
          controllerRef={controllerRef}
          onSideChange={setSide}
        />
      </div>
    </div>
  );
}
