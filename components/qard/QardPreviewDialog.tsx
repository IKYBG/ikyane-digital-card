'use client';
import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { QardDialog } from './QardDialog';
import { BannerScene } from './BannerScene';
import { loadTrace } from '@/lib/qard/ornament-traces';
import { ornamentId } from '@/lib/qard/ornaments';
import type { QardData } from '@/types/database';
const loadPreview = () => import('./QardPreview').then((m) => m.QardPreview);
const Preview = dynamic(loadPreview, {
  loading: () => (
    <div className="preview-loading">Ouverture de votre Qard…</div>
  ),
});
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
  const warmPreview = useCallback(() => {
    void loadPreview().catch(() => {});
    const motif = ornamentId(data.appearance.ornament);
    if (motif !== 'none') void loadTrace(motif).catch(() => {});
  }, [data.appearance.ornament]);
  useEffect(() => {
    // Fetch the split preview before interaction, without mounting its SVG.
    const timer = setTimeout(warmPreview, 600);
    return () => clearTimeout(timer);
  }, [warmPreview]);
  return (
    <>
      <button
        type="button"
        className={triggerClassName ?? 'overview-preview-button'}
        onClick={() => setOpen(true)}
        onPointerEnter={warmPreview}
        onPointerDown={warmPreview}
        onFocus={warmPreview}
        aria-haspopup="dialog"
      >
        {label} <ArrowUpRight size={20} />
      </button>
      <AnimatePresence>
        {open && (
          <QardDialog
            label="Aperçu de ma Qard"
            className="q-preview-dialog"
            onClose={() => setOpen(false)}
          >
            <div>
              <BannerScene
                banner={data.profile.banner_url}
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
