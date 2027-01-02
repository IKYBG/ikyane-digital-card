'use client';
import { RowText, RowIcon } from './RowFeedback';
import { haptic } from '@/lib/qard/haptics';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AccountProfile } from './AccountProfile';
import { AnimatePresence } from 'motion/react';
import {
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

import { cachedQR, prepareQR, type QRAsset } from '@/lib/qard/qr-asset';
export function QRManager({
  profile,
  url,
  compact = false,
}: {
  profile: Profile;
  url: string;
  compact?: boolean;
}) {
  const [asset, setAsset] = useState<QRAsset | null>(cachedQR(url));
  const [failedUrl, setFailedUrl] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState<DOMRect | null>(null);
  const [busy, setBusy] = useState<'share' | 'download' | null>(null);
  const pending = useRef(false);
  const [message, announce] = useFeedback();
  const [copyFailed, setCopyFailed] = useState(false);
  const [copyInstead, setCopyInstead] = useState(false);
  const linkField = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<'code' | 'field' | 'error'>('code');
  const ready = asset?.url === url;
  const failed = failedUrl === url;
  useEffect(() => {
    let active = true;
    void prepareQR(url, profile.slug)
      .then((next) => {
        if (!active) return;
        try {
          setCopyInstead(
            !navigator.share || !navigator.canShare?.({ files: [next.file] }),
          );
        } catch {
          setCopyInstead(true);
        }
        setAsset(next);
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
    if (message) announce('');
    setTarget('code');
    setBusy(kind);
    try {
      if (kind === 'share') {
        // The file is ready before the tap, preserving Safari's user activation.
        if (
          !navigator.share ||
          !navigator.canShare?.({ files: [asset.file] })
        ) {
          setTarget('error');
          announce(
            compact
              ? 'Partage du QR indisponible. Touchez « Enregistrer » ou partagez le lien.'
              : 'Le partage de fichier n’est pas disponible ici. Utilisez Télécharger.',
            4500,
          );
          return;
        }
        await navigator.share({
          files: [asset.file],
          title: `QR Qard de ${profile.display_name}`,
        });
        announce('Partage ouvert');
      } else {
        const objectUrl = URL.createObjectURL(asset.file);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = asset.file.name;
        anchor.click();
        haptic('light');
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        announce('Téléchargement lancé');
      }
      void record().catch(() => undefined);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setTarget('error');
      announce(
        kind === 'share'
          ? 'Le partage n’a pas abouti. Vous pouvez télécharger le QR.'
          : 'Le téléchargement n’a pas abouti. Réessayez ou partagez le QR.',
        4500,
      );
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }
  async function copy(source: 'code' | 'field' = 'code') {
    if (pending.current || !profile.published) return;
    pending.current = true;
    if (message) announce('');
    setTarget(source);
    try {
      await navigator.clipboard.writeText(url);
      setCopyFailed(false);
      announce('Lien copié');
      haptic('light');
    } catch {
      setCopyFailed(true);
      linkField.current?.focus();
      linkField.current?.select();
    } finally {
      pending.current = false;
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
        <div className="account-profile">
          <AccountProfile
            profile={profile}
            confirmation={compact && target === 'code' ? message : ''}
          />
        </div>
        <div className={styles.code} aria-busy={!ready && !failed}>
          {ready ? (
            <button
              type="button"
              className={styles.enlarge}
              onClick={(event) => {
                haptic('soft');
                setExpanded(
                  (
                    event.currentTarget.querySelector('img') ??
                    event.currentTarget
                  ).getBoundingClientRect(),
                );
              }}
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
          <RowText
            mark
            center
            message={!compact && target === 'code' ? message : ''}
          >
            {profile.published
              ? 'Un scan ouvre votre carte. Aucun compte nécessaire.'
              : 'Votre carte est masquée : ce QR ne permet pas encore de la consulter.'}
          </RowText>
        </p>
        {!profile.published && (
          <Link
            onNavigate={() => haptic('selection')}
            scroll={false}
            className={styles.primary}
            href="/dashboard/editor#visibility"
          >
            Gérer la visibilité de ma Qard <ArrowUpRight size={18} />
          </Link>
        )}
        <div className={styles.actions}>
          {(!compact || !copyInstead) && (
            <button
              type="button"
              className={styles.primary}
              aria-busy={busy === 'share'}
              disabled={!ready || !profile.published || !!busy}
              onClick={() =>
                copyInstead ? void copy() : void exportQR('share')
              }
            >
              {copyInstead ? <Copy size={18} /> : <Share2 size={18} />}
              <RowText center message={busy === 'share' ? 'Ouverture…' : ''}>
                {copyInstead
                  ? 'Copier le lien'
                  : compact
                    ? 'Partager le QR'
                    : 'Partager'}
              </RowText>
            </button>
          )}
          <button
            type="button"
            className={styles.secondary}
            aria-busy={busy === 'download'}
            disabled={!ready || !profile.published || !!busy}
            onClick={() => void exportQR('download')}
          >
            <Download size={18} />
            <RowText center message={busy === 'download' ? 'Préparation…' : ''}>
              {compact ? 'Enregistrer' : 'Télécharger'}
            </RowText>
          </button>
        </div>
        <output className={styles.feedback} aria-live="polite">
          {target === 'error' ? message : ''}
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
            <h2>
              <RowText message={target === 'field' ? message : ''}>
                Ou envoyez votre lien
              </RowText>
            </h2>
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
                onClick={() => void copy('field')}
                disabled={!profile.published}
              >
                <RowIcon active={target === 'field' && !!message}>
                  <Copy size={19} />
                </RowIcon>
              </button>
            </div>
            {copyFailed && (
              <output>
                Copie automatique indisponible. Maintenez le lien sélectionné
                pour le copier.
              </output>
            )}
            <p>
              Votre QR reste utilisable quand vous modifiez vos informations.
            </p>
          </section>
        </div>
      )}
      <AnimatePresence>
        {expanded && (
          <QardDialog
            onClose={() => setExpanded(null)}
            label="Mon QR code agrandi"
            className="q-preview-dialog q-qr-flight"
            origin={expanded}
            pullToClose
            surfaceMotion="panel"
            dismissOnBackdrop
          >
            <div className={styles.scan}>
              <button
                type="button"
                className={styles.close}
                aria-label="Fermer le QR agrandi"
                onClick={() => {
                  haptic('soft');
                  setExpanded(null);
                }}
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
