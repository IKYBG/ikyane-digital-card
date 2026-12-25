'use client';
import { useEffect, useRef, useState } from 'react';
import { useFeedback } from '@/components/qard/useFeedback';
import {
  Check,
  CircleAlert,
  Copy,
  Download,
  ExternalLink,
  Share2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/database';

export function QRManager({ profile, url }: { profile: Profile; url: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [toast, announce] = useFeedback();
  const [tone, setTone] = useState<'success' | 'error' | 'info'>('info');
  function flash(
    message: string,
    type: 'success' | 'error' | 'info' = 'success',
  ) {
    setTone(type);
    announce(message);
  }
  const [readyUrl, setReadyUrl] = useState('');
  const ready = readyUrl === url;
  const [errorUrl, setErrorUrl] = useState('');
  const generatingError = errorUrl === url;
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void import('qrcode')
      .then(async ({ default: QRCode }) => {
        if (!active || !canvas.current) return;
        await QRCode.toCanvas(canvas.current, url, {
          width: 680,
          margin: 4,
          errorCorrectionLevel: 'H',
          color: { dark: '#29312f', light: '#ffffff' },
        });
        if (active) setReadyUrl(url);
      })
      .catch(() => {
        if (active) setErrorUrl(url);
      });
    return () => {
      active = false;
    };
  }, [url]);
  async function record() {
    const supabase = createClient();
    await Promise.all([
      supabase
        .from('qard_analytics_events')
        .insert({ profile_id: profile.id, event_type: 'qr_download' }),
      supabase
        .from('qard_profiles')
        .update({ qr_downloaded_at: new Date().toISOString() })
        .eq('id', profile.id),
    ]);
  }
  async function download(share = false) {
    if (busy || !ready) return;
    setBusy(true);
    try {
      if (!profile.published)
        return flash('Publiez votre Qard avant de télécharger le QR', 'info');
      const target = canvas.current;
      if (!target) return flash('Téléchargement impossible', 'error');
      const blob = await new Promise<Blob | null>((resolve) =>
        target.toBlob(resolve, 'image/png'),
      );
      if (!blob) return flash('Téléchargement impossible', 'error');
      const file = new File([blob], `qard-${profile.slug}-qr.png`, {
        type: 'image/png',
      });
      if (share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `QR Qard de ${profile.display_name}`,
          });
          void record().catch(() => undefined);
          flash('QR transmis au menu de partage', 'info');
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError')
            return;
          flash('Partage indisponible. Utilisez Télécharger.', 'error');
          return;
        }
      }
      if (share) {
        flash('Partage indisponible. Utilisez Télécharger.', 'info');
        return;
      }
      const link = document.createElement('a');
      link.download = `qard-${profile.slug}-qr.png`;
      link.href = URL.createObjectURL(blob);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      void record().catch(() => undefined);
      flash('Téléchargement lancé', 'info');
    } catch {
      flash('Téléchargement impossible. Réessayez.', 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="qr-layout">
      <section className="qr-display panel">
        <div className="qr-canvas">
          {/* Canvas is the generated, downloadable QR image. */}
          {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role */}
          <canvas ref={canvas} role="img" aria-label={`QR code vers ${url}`} />
        </div>
        <output>
          {generatingError
            ? 'QR indisponible. Rechargez cette page.'
            : ready
              ? 'Scannez-le pour ouvrir votre Qard.'
              : 'Préparation du QR…'}
        </output>
        <div
          className="download-grid qr-single-action"
          aria-disabled={!profile.published}
        >
          <button
            className="button"
            onClick={() => void download()}
            disabled={!profile.published || !ready || busy}
          >
            <Download size={17} /> Télécharger le QR
          </button>
        </div>
        <button
          type="button"
          className="button button-ghost"
          disabled={!profile.published || !ready || busy}
          onClick={() => void download(true)}
        >
          <Share2 size={17} /> Partager le QR
        </button>
        <small className="qr-warning">
          Télécharger enregistre un fichier PNG. Partager ouvre les applications
          proposées par votre téléphone.
        </small>
      </section>
      <section className="panel qr-controls">
        <h2>Votre QR permanent</h2>
        {!profile.published && (
          <div className="qr-publish-warning">
            Votre Qard est masquée. Publiez-la dans « Ma Qard » avant de
            partager ce QR code.
          </div>
        )}
        <p>
          Il contient uniquement votre URL publique. Vous pouvez modifier votre
          Qard sans le remplacer.
        </p>
        <label>
          URL publique
          <div className="copy-field">
            <input value={url} readOnly />
            <button
              disabled={!profile.published}
              aria-label="Copier l’URL publique"
              onClick={() => {
                void navigator.clipboard
                  .writeText(url)
                  .then(() => flash('Lien copié'))
                  .catch(() => flash('Copie impossible', 'error'));
              }}
            >
              <Copy size={17} />
            </button>
            <a
              href={profile.published ? url : '/dashboard/editor'}
              target={profile.published ? '_blank' : undefined}
              rel="noreferrer"
              aria-label={
                profile.published
                  ? 'Ouvrir la Qard publique'
                  : 'Publier la Qard'
              }
            >
              <ExternalLink size={17} />
            </a>
          </div>
        </label>
      </section>
      {toast && (
        <output className="qard-toast" aria-live="polite">
          {tone === 'error' ? (
            <CircleAlert size={15} />
          ) : tone === 'success' ? (
            <Check size={15} />
          ) : null}
          {toast}
        </output>
      )}
    </div>
  );
}
