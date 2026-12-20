'use client';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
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
  const scene = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const node = scene.current;
    if (!node) return;
    let visible = false;
    const update = () => setActive(visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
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
      ref={scene}
      className={`qard-banner-scene ${className}`}
      style={bannerTokens(colour ?? neutralBanner) as CSSProperties}
      data-scene-active={active}
    >
      <div className="qard-scene-atmosphere" aria-hidden="true">
        <i />
        <i />
      </div>
      {children}
    </div>
  );
}
