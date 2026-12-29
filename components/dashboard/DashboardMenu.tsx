'use client';
import { useFeedback } from '@/components/qard/useFeedback';
import { haptic } from '@/lib/qard/haptics';
import { ShareFallback } from './ShareFallback';
import { LivingWave } from '@/components/qard/LivingWave';
import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  BarChart3,
  ArrowRight,
  Eye,
  Link2,
  Loader2,
  LogOut,
  QrCode,
  Settings,
  Layers2,
  RefreshCw,
} from 'lucide-react';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { getPublicProfileUrl } from '@/lib/qard/url';
import type { QardData } from '@/types/database';
export function DashboardMenu({ data }: { data: QardData }) {
  const { profile } = data;
  const [feedback, flash] = useFeedback();
  const copied = feedback === 'Lien copié';
  const [copyFailed, setCopyFailed] = useState(false);
  const copyButton = useRef<HTMLButtonElement>(null);
  const copying = useRef(false);
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const leaving = useRef(false);
  async function copyLink() {
    if (copying.current) return;
    copying.current = true;
    try {
      await navigator.clipboard.writeText(getPublicProfileUrl(profile.slug));
      if (!copyButton.current) return;
      flash('Lien copié');
      haptic('light');
      setCopyFailed(false);
      setError('');
    } catch {
      if (!copyButton.current) return;
      flash('');
      setCopyFailed(true);
      setError('Sélectionnez votre lien ci-dessous pour le copier.');
    } finally {
      copying.current = false;
    }
  }
  async function signOut() {
    if (leaving.current) return;
    leaving.current = true;
    setSigningOut(true);
    setError('');
    try {
      const response = await fetch('/auth/signout', { method: 'POST' });
      if (!response.ok) throw new Error('signout');
      window.location.replace('/');
    } catch {
      setError('Déconnexion impossible. Réessayez.');
      leaving.current = false;
      setSigningOut(false);
    }
  }
  return (
    <div className="q-menu-page">
      <h1 data-workspace-arrival>Menu</h1>
      <Link
        scroll={false}
        href="/dashboard/editor"
        className="q-menu-profile"
        data-workspace-arrival
        aria-label="Modifier mon identité"
      >
        {profile.avatar_url ? (
          <Image src={profile.avatar_url} alt="" width={64} height={64} />
        ) : (
          <span className="q-menu-avatar-fallback">
            {profile.display_name.charAt(0).toUpperCase()}
          </span>
        )}
        <span>
          <strong>{profile.display_name}</strong>
          <small>
            <i data-published={profile.published} aria-hidden="true" />
            {profile.published ? 'Qard en ligne' : 'Qard masquée'}
          </small>
        </span>
      </Link>
      <div className="q-paper-tail q-menu-paper">
        <LivingWave className="q-paper-wave" />
        <nav
          className="q-menu-actions"
          aria-label="Mon espace"
          data-workspace-arrival
        >
          <Link scroll={false} href="/dashboard/analytics">
            <BarChart3 size={25} />
            <span>Statistiques</span>
            <ArrowRight size={22} />
          </Link>
          <Link scroll={false} href="/dashboard/qr">
            <QrCode size={25} />
            <span>Mon QR code</span>
            <ArrowRight size={22} />
          </Link>
          <QardPreviewDialog
            data={data}
            label="Aperçu"
            triggerClassName="q-menu-preview"
          >
            <Eye size={25} />
            <span>Aperçu</span>
            <ArrowRight size={22} />
          </QardPreviewDialog>
          <button
            ref={copyButton}
            type="button"
            onClick={() => void copyLink()}
          >
            <span
              className="menu-copy-icon"
              data-copied={copied}
              aria-hidden="true"
            >
              <Link2 size={25} />
              <svg
                width="25"
                height="25"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 12.5 9 17.5 20 6.5" pathLength="1" />
              </svg>
            </span>
            <span aria-live="polite">
              {copied ? 'Lien copié' : 'Copier le lien'}
            </span>
            <ArrowRight size={22} />
          </button>
          <Link href="/pricing">
            <Layers2 size={25} />
            <span>Offres Qard</span>
            <ArrowRight size={22} />
          </Link>
          <Link scroll={false} href="/dashboard/settings">
            <Settings size={25} />
            <span>Paramètres</span>
            <ArrowRight size={22} />
          </Link>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('qard:refresh'))}
          >
            <RefreshCw size={25} />
            <span>Actualiser</span>
            <ArrowRight size={22} />
          </button>
        </nav>
        {copyFailed && (
          <ShareFallback url={getPublicProfileUrl(profile.slug)} />
        )}
        <button
          className="q-menu-signout"
          type="button"
          onClick={() => void signOut()}
          disabled={signingOut}
          data-workspace-arrival
        >
          {signingOut ? (
            <Loader2 size={22} className="spin" />
          ) : (
            <LogOut size={23} />
          )}{' '}
          {signingOut ? 'Déconnexion…' : 'Se déconnecter'}
        </button>
        {error && (
          <p className="q-menu-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
