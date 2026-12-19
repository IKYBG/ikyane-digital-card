'use client';
import { useId, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { QardDialog } from './QardDialog';
import { resolveAppearance } from '@/lib/qard/appearance';
import type { QardData } from '@/types/database';
const Preview = dynamic(
  () => import('./QardPreview').then((m) => m.QardPreview),
  {
    loading: () => (
      <div className="preview-loading">Ouverture de votre Qard…</div>
    ),
  },
);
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
  const id = useId();
  const presentation = resolveAppearance(data.appearance);
  return (
    <LayoutGroup id={id}>
      <motion.button
        type="button"
        className={triggerClassName ?? 'overview-preview-button'}
        layoutId="preview-surface"
        onClick={() => setOpen(true)}
        whileTap={{ scale: 0.97 }}
        aria-haspopup="dialog"
      >
        {label} <ArrowUpRight size={20} />
      </motion.button>
      <AnimatePresence>
        {open && (
          <QardDialog
            label="Aperçu de ma Qard"
            className="q-preview-dialog"
            onClose={() => setOpen(false)}
          >
            <motion.div
              layoutId="preview-surface"
              className="q-preview-surface"
              style={{
                background: presentation.background,
                color: presentation.canvasText,
              }}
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
            </motion.div>
          </QardDialog>
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
}
