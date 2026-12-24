'use client';
import { useEffect, useRef, useState } from 'react';
import type { QardData } from '@/types/database';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { QardPreview } from '@/components/qard/QardPreview';
import { BannerScene } from '@/components/qard/BannerScene';
import {
  WorkspaceStage,
  WorkspaceReady,
  WorkspaceLoading,
} from '@/components/dashboard/WorkspaceStage';
import { ornaments, ornamentId } from '@/lib/qard/ornaments';

/** Local inspection only: choices never write to the profile. */
export function MotionPreview({ data }: { data: QardData }) {
  const [motif, setMotif] = useState(ornamentId(data.appearance.ornament));
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <>
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          padding: 16,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          background: '#f6f7f6',
          color: '#202524',
        }}
      >
        <QardPreviewDialog
          data={{
            ...data,
            appearance: { ...data.appearance, ornament: motif },
          }}
          label="Tester l’aperçu"
        />
        <label>
          Motif{' '}
          <select
            value={motif}
            onChange={(e) => setMotif(ornamentId(e.target.value))}
          >
            {ornaments.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={() => {
            setLoading(true);
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => setLoading(false), 900);
          }}
        >
          Rejouer le chargement
        </button>
      </div>
      <BannerScene
        banner={data.profile.banner_url}
        className="public-qard-shell custom-background"
      >
        <div style={{ width: '100%', maxWidth: 430, margin: 'auto' }}>
          <WorkspaceStage>
            {loading ? (
              <WorkspaceLoading />
            ) : (
              <>
                <WorkspaceReady route="/motion-preview" />
                <QardPreview
                  data={{
                    ...data,
                    appearance: { ...data.appearance, ornament: motif },
                  }}
                />
              </>
            )}
          </WorkspaceStage>
        </div>
      </BannerScene>
    </>
  );
}
