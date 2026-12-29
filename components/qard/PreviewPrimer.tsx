'use client';
import { useEffect, useRef, useId, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  bannerTokens,
  neutralBanner,
  type BannerColour,
} from '@/lib/qard/banner-palette';
import { primePreviewSurface } from '@/lib/qard/preview-surface';
import { OrnamentGeometry } from './OrnamentGeometry';
import styles from './QardPreview.module.css';
import metal from './CardOrnament.module.css';

// Measure only the CSS frame and its material, never a second interactive
// card. The same CSS handles safe areas, orientation and light/dark paper.
// An empty contour has no SVG path to decode or filter.
export function PreviewPrimer({
  motif,
  styleCard,
  material,
  accent,
  colour,
  done,
}: {
  motif: string;
  styleCard?: boolean;
  material: string;
  accent: string;
  colour: BannerColour | null;
  done: () => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const id = useId().replace(/:/g, '');
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const controller = new AbortController();
    // ResizeObserver runs after layout. Hidden geometry must not force a
    // synchronous style pass while another page is being pushed or popped.
    const ready = new ResizeObserver(() => {
      ready.disconnect();
      void primePreviewSurface(svg, controller.signal)
        .catch(() => {})
        .then(() => {
          if (!controller.signal.aborted) done();
        });
    });
    ready.observe(svg);
    return () => {
      ready.disconnect();
      controller.abort();
    };
  }, [motif, material, accent, colour, done]);
  return createPortal(
    <div
      inert
      aria-hidden="true"
      className="q-preview-dialog"
      data-style-probe={styleCard || undefined}
      data-surface-motion="true"
      style={{ visibility: 'hidden', pointerEvents: 'none', contain: 'strict' }}
    >
      <div className="q-dialog-content">
        <div className="q-preview-layout">
          <div
            className="q-preview-surface qard-banner-scene"
            style={bannerTokens(colour ?? neutralBanner) as CSSProperties}
          >
            <div
              className={styles.root}
              data-style-frame={styleCard || undefined}
              data-material={material}
              style={{ '--preview-accent': accent } as CSSProperties}
            >
              <div className={styles.flip}>
                <svg
                  ref={ref}
                  className={metal.frame}
                  data-ornament={motif}
                  data-banner-depth="180"
                >
                  <OrnamentGeometry
                    id={id}
                    outline=""
                    bannerDepth={180}
                    thumbnail={false}
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
