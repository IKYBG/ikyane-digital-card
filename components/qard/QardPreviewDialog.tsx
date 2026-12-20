'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { QardDialog } from './QardDialog';
import { BannerScene } from './BannerScene';
import type { BannerColour } from '@/lib/qard/banner-palette';
import { sampleBanner } from '@/lib/qard/banner-sample';
import { loadTrace } from '@/lib/qard/ornament-traces';
import { ornamentId } from '@/lib/qard/ornaments';
import type { QardData } from '@/types/database';
// Keep the resolved component, not a second lazy wrapper that can suspend on
// its first mount even after the underlying import has been warmed.
let readyPreview: typeof import('./QardPreview').QardPreview | undefined;
const loadPreview = () =>
  readyPreview
    ? Promise.resolve(readyPreview)
    : import('./QardPreview').then((m) => (readyPreview = m.QardPreview));
async function previewPalette(banner: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      sampleBanner(banner).catch(() => undefined),
      new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), 500);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export function QardPreviewDialog({
  data,
  label = 'Voir ma Qard',
  triggerClassName,
}: {
  data: QardData;
  label?: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [initialColour, setInitialColour] = useState<BannerColour | null>();
  const mounted = useRef(true);
  const [Preview, setPreview] = useState<typeof readyPreview>(
    () => readyPreview,
  );
  const warmPreview = useCallback(() => {
    const motif = ornamentId(data.appearance.ornament);
    return Promise.all([
      loadPreview(),
      data.profile.banner_url
        ? previewPalette(data.profile.banner_url)
        : Promise.resolve(null),
      motif === 'none' ? Promise.resolve() : loadTrace(motif).catch(() => {}),
    ]);
  }, [data.appearance.ornament, data.profile.banner_url]);
  const prepare = useCallback(() => {
    void warmPreview().catch(() => {});
  }, [warmPreview]);
  useEffect(() => {
    mounted.current = true;
    // Fetch the split preview before interaction, without mounting its SVG.
    const timer = setTimeout(prepare, 600);
    return () => {
      mounted.current = false;
      clearTimeout(timer);
    };
  }, [prepare]);
  const showPreview = async () => {
    setPreparing(true);
    setFailed(false);
    try {
      const [Component, colour] = await warmPreview();
      if (mounted.current) {
        setPreview(() => Component);
        setInitialColour(colour);
        setOpen(true);
      }
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      if (mounted.current) setPreparing(false);
    }
  };
  return (
    <>
      <button
        type="button"
        className={triggerClassName ?? 'overview-preview-button'}
        onClick={showPreview}
        disabled={preparing}
        aria-busy={preparing}
        onPointerEnter={prepare}
        onPointerDown={prepare}
        onFocus={prepare}
        aria-haspopup="dialog"
      >
        {label} <ArrowUpRight size={20} />
      </button>
      {failed && <p role="alert">L’aperçu n’a pas pu se charger. Réessayez.</p>}
      <AnimatePresence>
        {open && Preview && (
          <QardDialog
            label="Aperçu de ma Qard"
            className="q-preview-dialog"
            surfaceMotion
            onClose={() => setOpen(false)}
          >
            <div>
              <BannerScene
                banner={data.profile.banner_url}
                initialColour={initialColour}
                className="q-preview-surface"
              >
                <button
                  className="q-preview-close"
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fermer l’aperçu"
                >
                  <X size={22} />
                </button>
                <Preview data={data} />
              </BannerScene>
            </div>
          </QardDialog>
        )}
      </AnimatePresence>
    </>
  );
}
