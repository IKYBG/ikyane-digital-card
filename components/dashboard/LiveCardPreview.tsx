'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import type { QardData } from '@/types/database';
const Preview = dynamic(
  () => import('@/components/qard/QardPreview').then((m) => m.QardPreview),
  { ssr: false, loading: () => <span>Préparation de votre carte…</span> },
);

/** A stable, native-width canvas shared by the motif and theme controls. */
export function LiveCardPreview({ data }: { data: QardData }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = box.current?.animate([{ opacity: 0.9 }, { opacity: 1 }], {
      duration: 220,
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
      <div className="live-card-readable" inert aria-hidden="true">
        <Preview data={data} compact publicView />
      </div>
    </div>
  );
}
