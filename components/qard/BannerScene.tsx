'use client';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { sampleBanner } from '@/lib/qard/banner-sample';
import { bannerTokens } from '@/lib/qard/banner-palette';

/** A local palette: public cards never alter another card or the editor's theme. */
export function BannerScene({
  banner,
  children,
  className = '',
}: {
  banner: string | null;
  children: ReactNode;
  className?: string;
}) {
  const [palette, setPalette] = useState<{
    banner: string | null;
    hue: number | null;
  } | null>(null);
  useEffect(() => {
    let active = true;
    if (banner)
      void sampleBanner(banner)
        .then((hue) => {
          if (active) setPalette({ banner, hue });
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [banner]);
  const hue = palette?.banner === banner ? palette.hue : null;
  return (
    <div
      className={`qard-banner-scene ${className}`}
      style={(hue === null ? undefined : bannerTokens(hue)) as CSSProperties}
    >
      {children}
    </div>
  );
}
