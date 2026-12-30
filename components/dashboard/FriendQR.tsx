'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Check, Copy, Loader2, Share } from 'lucide-react';
import { prepareQR, type QRAsset } from '@/lib/qard/qr-asset';
import { getPublicProfileUrl } from '@/lib/qard/url';
import { haptic } from '@/lib/qard/haptics';
import type { Profile } from '@/types/database';
import { ActionSheet } from './ActionSheet';
import s from './FriendsView.module.css';

export function FriendQR({
  profile,
  close,
}: {
  profile: Profile;
  close: () => void;
}) {
  const url = getPublicProfileUrl(profile.slug);
  const [asset, setAsset] = useState<QRAsset | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const copied = notice === 'Lien copié.';
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setNotice(''), 2200);
    return () => clearTimeout(timer);
  }, [copied]);
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void prepareQR(url, profile.slug).then(
      (next) => {
        if (active) setAsset(next);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [url, profile.slug, attempt]);
  const title = 'Carte de ' + profile.display_name;
  const native = typeof navigator !== 'undefined' && !!navigator.share;
  const file = asset && native && navigator.canShare?.({ files: [asset.file] });
  async function share(copy: boolean) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setManual(false);
    try {
      if (copy) {
        await navigator.clipboard.writeText(url);
        setNotice('Lien copié.');
        haptic('selection');
      } else {
        await navigator.share(
          asset && file ? { title, files: [asset.file] } : { title, url },
        );
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setNotice('Sélectionnez le lien pour le copier.');
      setManual(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ActionSheet title={'QR code de ' + profile.display_name} onClose={close}>
      <div className={s.sheet}>
        <div className={s.qrImage}>
          {asset ? (
            <Image
              src={asset.image}
              alt={title}
              unoptimized
              width={680}
              height={680}
            />
          ) : failed ? (
            <button
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            >
              Recharger le QR code
            </button>
          ) : (
            <Loader2 className="spin" aria-label="Préparation du QR code" />
          )}
        </div>
        <p className={s.qrCaption}>
          Un scan ouvre la carte publique de @{profile.slug}.
        </p>
        {native && (
          <button
            disabled={busy || (!asset && !failed)}
            onClick={() => void share(false)}
          >
            <Share size={18} />
            {file ? 'Partager le QR code' : 'Partager le lien'}
          </button>
        )}
        <button disabled={busy} onClick={() => void share(true)}>
          {copied ? <Check size={18} /> : <Copy size={18} />}
          <span aria-live="polite">{copied ? notice : 'Copier le lien'}</span>
        </button>
        {manual && <output>{notice}</output>}
        {manual && (
          <input
            readOnly
            aria-label="Lien de la carte"
            value={url}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
    </ActionSheet>
  );
}
