'use client';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { sampleBanner } from '@/lib/qard/banner-sample';
import {
  bannerTokens,
  neutralBanner,
  type BannerColour,
} from '@/lib/qard/banner-palette';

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
    colour: BannerColour | null;
  } | null>(null);
  useEffect(() => {
    let active = true;
    if (banner)
      void sampleBanner(banner)
        .then((colour) => {
          if (active) setPalette({ banner, colour });
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [banner]);
  const colour = palette?.banner === banner ? palette.colour : null;
  return (
    <div
      className={`qard-banner-scene ${className}`}
      style={bannerTokens(colour ?? neutralBanner) as CSSProperties}
    >
      {children}
    </div>
  );
}
