'use client';
import { useRef, useState, type Ref } from 'react';
import { QardPreview } from '@/components/qard/QardPreview';
import { usePreviewTexture } from '@/components/qard/usePreviewTexture';
import type { CardPreviewController } from '@/components/qard/QardPreview';
import type { QardData } from '@/types/database';

/** A stable, native-width canvas shared by the motif and theme controls. */
export function LiveCardPreview({
  data,
  controllerRef,
}: {
  data: QardData;
  controllerRef?: Ref<CardPreviewController>;
}) {
  const [side, setSide] = useState<'front' | 'back'>('front');
  const surface = useRef<HTMLDivElement>(null);
  usePreviewTexture(surface, data);
  return (
    <div
      className="live-card-full"
      data-side={side}
      aria-label="Aperçu de votre carte"
    >
      <div className="live-card-readable" ref={surface}>
        <QardPreview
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
