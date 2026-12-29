'use client';
import { haptic } from '@/lib/qard/haptics';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  Expand,
  RefreshCw,
  Share2,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { QardDialog } from '@/components/qard/QardDialog';
import { LivingWave } from '@/components/qard/LivingWave';
import { useFeedback } from '@/components/qard/useFeedback';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/database';
import styles from './QRManager.module.css';

type QRAsset = { url: string; image: string; file: File };
export function QRManager({
  profile,
  url,
  compact = false,
}: {
  profile: Profile;
  url: string;
  compact?: boolean;
}) {
  const [asset, setAsset] = useState<QRAsset | null>(null);
  const [failedUrl, setFailedUrl] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState<'share' | 'download' | null>(null);
  const pending = useRef(false);
  const [message, announce] = useFeedback(4000);
  const [copyFailed, setCopyFailed] = useState(false);
  const linkField = useRef<HTMLInputElement>(null);
  const ready = asset?.url === url;
  const failed = failedUrl === url;
  useEffect(() => {
    let active = true;
    // Build off screen: a stale generation cannot overwrite the visible QR.
    void import('qrcode')
      .then(async ({ default: QRCode }) => {
        const target = document.createElement('canvas');
        await QRCode.toCanvas(target, url, {
          width: 680,
          margin: 4,
          errorCorrectionLevel: 'H',
          color: { dark: '#252a28', light: '#ffffff' },
        });
        const blob = await new Promise<Blob | null>((resolve) =>
          target.toBlob(resolve, 'image/png'),
        );
        if (!blob) throw new Error('QR export unavailable');
        const next = {
          url,
          image: target.toDataURL('image/png'),
          file: new File([blob], `qard-${profile.slug}-qr.png`, {
            type: 'image/png',
          }),
        };
        if (active) setAsset(next);
      })
      .catch(() => {
        if (active) setFailedUrl(url);
      });
    return () => {
      active = false;
    };
  }, [url, profile.slug, attempt]);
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
  async function exportQR(kind: 'share' | 'download') {
    if (pending.current || !ready || !profile.published) return;
    pending.current = true;
    setBusy(kind);
    try {
      if (kind === 'share') {
        // The file is ready before the tap, preserving Safari's user activation.
        if (
          !navigator.share ||
          !navigator.canShare?.({ files: [asset.file] })
        ) {
          announce(
            compact
              ? 'Partage du QR indisponible. Touchez « Enregistrer » ou partagez le lien.'
              : 'Le partage de fichier n’est pas disponible ici. Utilisez Télécharger.',
          );
          return;
        }
        await navigator.share({
          files: [asset.file],
          title: `QR Qard de ${profile.display_name}`,
        });
        announce('QR transmis au menu de partage.');
      } else {
        const objectUrl = URL.createObjectURL(asset.file);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = asset.file.name;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        announce('Téléchargement du QR lancé.');
      }
      void record().catch(() => undefined);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        announce(
          kind === 'share'
            ? 'Le partage n’a pas abouti. Vous pouvez télécharger le QR.'
            : 'Le téléchargement n’a pas abouti. Réessayez ou partagez le QR.',
        );
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyFailed(false);
      announce('Lien copié');
      haptic('light');
    } catch {
      setCopyFailed(true);
      linkField.current?.focus();
      linkField.current?.select();
    }
  }
  const image = ready ? (
    // Generated PNG, including its quiet zone; no filter or ornament touches it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={asset.image}
      width={680}
      height={680}
      alt={`QR code de ${profile.display_name}`}
    />
  ) : null;
  return (
    <div className={styles.workspace} data-compact={compact || undefined}>
      <section
        className={styles.card}
        aria-label="Partager ma Qard"
        data-workspace-arrival
      >
        <header className={styles.identity}>
          {profile.avatar_url ? (
            <Image
              className={styles.avatar}
              src={profile.avatar_url}
              alt=""
              width={64}
              height={64}
            />
          ) : (
            <span className={styles.avatar} aria-hidden="true">
              {profile.display_name.charAt(0).toUpperCase()}
            </span>
          )}
          <div>
            <strong>{profile.display_name}</strong>
            <span data-published={profile.published}>
              <i />
              {profile.published ? 'Qard en ligne' : 'Qard masquée'}
            </span>
          </div>
        </header>
        <div className={styles.code} aria-busy={!ready && !failed}>
          {ready ? (
            <button
              type="button"
              className={styles.enlarge}
              onClick={() => setExpanded(true)}
              aria-label="Agrandir mon QR code"
            >
              {image}
              <span>
                <Expand size={14} /> Agrandir
              </span>
            </button>
          ) : (
            <div className={styles.placeholder}>
              <output>
                {failed
                  ? 'Le QR n’a pas pu être préparé.'
                  : 'Préparation du QR…'}
              </output>
              {failed && (
                <button
                  type="button"
                  onClick={() => {
                    setFailedUrl('');
                    setAttempt((value) => value + 1);
                  }}
                >
                  <RefreshCw size={17} /> Réessayer
                </button>
              )}
            </div>
          )}
        </div>
        <p className={styles.instruction}>
          {profile.published
            ? 'Un scan ouvre votre carte. Aucun compte nécessaire.'
            : 'Votre carte est masquée : ce QR ne permet pas encore de la consulter.'}
        </p>
        {!profile.published && (
          <Link
            scroll={false}
            className={styles.primary}
            href="/dashboard/editor#visibility"
          >
            Gérer la visibilité de ma Qard <ArrowUpRight size={18} />
          </Link>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primary}
            disabled={!ready || !profile.published || !!busy}
            onClick={() => void exportQR('share')}
          >
            <Share2 size={18} />
            {busy === 'share'
              ? 'Ouverture…'
              : compact
                ? 'Partager le QR'
                : 'Partager'}
          </button>
          <button
            type="button"
            className={styles.secondary}
            disabled={!ready || !profile.published || !!busy}
            onClick={() => void exportQR('download')}
          >
            <Download size={18} />
            {busy === 'download'
              ? 'Préparation…'
              : compact
                ? 'Enregistrer'
                : 'Télécharger'}
          </button>
        </div>
        <output className={styles.feedback} aria-live="polite">
          {message === 'Lien copié' ? '' : message}
        </output>
      </section>
      {!compact && (
        <div className={styles.linkArea}>
          <div className={styles.paper} aria-hidden="true">
            <LivingWave className={styles.wave} />
          </div>
          <section
            className={styles.linkSection}
            aria-label="Partager par lien"
          >
            <h2>Ou envoyez votre lien</h2>
            <div className={styles.copyField}>
              <input
                ref={linkField}
                aria-label="Votre lien Qard"
                value={url}
                readOnly
                onFocus={(event) => event.currentTarget.select()}
              />
              <button
                type="button"
                aria-label="Copier mon lien"
                onClick={() => void copy()}
              >
                {message === 'Lien copié' ? (
                  <Check size={19} />
                ) : (
                  <Copy size={19} />
                )}
              </button>
            </div>
            {copyFailed && (
              <output>
                Copie automatique indisponible. Maintenez le lien sélectionné
                pour le copier.
              </output>
            )}
            <p aria-live="polite">
              {message === 'Lien copié'
                ? 'Lien copié. Prêt à envoyer.'
                : 'Votre QR reste utilisable quand vous modifiez vos informations.'}
            </p>
          </section>
        </div>
      )}
      <AnimatePresence>
        {expanded && (
          <QardDialog
            onClose={() => setExpanded(false)}
            label="Mon QR code agrandi"
            className="q-preview-dialog"
            surfaceMotion="panel"
            dismissOnBackdrop
          >
            <div className={styles.scan}>
              <button
                type="button"
                className={styles.close}
                aria-label="Fermer le QR agrandi"
                onClick={() => setExpanded(false)}
              >
                <X size={21} />
              </button>
              <h2>{profile.display_name}</h2>
              <p>
                {profile.published
                  ? 'Scannez pour ouvrir ma Qard'
                  : 'Qard masquée'}
              </p>
              <div>{image}</div>
            </div>
          </QardDialog>
        )}
      </AnimatePresence>
    </div>
  );
}
