'use client';
import { RowText } from './RowFeedback';
import { useFeedback } from '@/components/qard/useFeedback';
import { haptic } from '@/lib/qard/haptics';
import { ShareFallback } from './ShareFallback';
import { AnimatePresence } from 'motion/react';
import { ActionSheet } from './ActionSheet';
import { useRef, useState } from 'react';
import { AccountProfile } from './AccountProfile';
import Link from 'next/link';
import {
  BarChart3,
  ChevronRight,
  Palette,
  Images,
  UserRound,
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
  const [confirming, setConfirming] = useState(false);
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
    haptic('selection');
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
    <div className="account-page">
      <Link
        prefetch={true}
        onNavigate={() => haptic('selection')}
        scroll={false}
        href="/dashboard/editor"
        className="account-profile"
        data-workspace-arrival
        aria-label="Modifier mon identité"
      >
        <AccountProfile profile={profile} />
      </Link>
      <div>
        <nav
          className="account-actions"
          aria-label="Mon espace"
          data-workspace-arrival
        >
          <Link
            prefetch={true}
            onNavigate={() => haptic('selection')}
            scroll={false}
            href="/dashboard/editor"
          >
            <UserRound />
            <span>Mon identité</span>
            <ChevronRight />
          </Link>
          <Link
            prefetch={true}
            onNavigate={() => haptic('selection')}
            scroll={false}
            href="/dashboard/links"
          >
            <Link2 />
            <span>Mes liens</span>
            <ChevronRight />
          </Link>
          <Link
            prefetch
            onNavigate={() => haptic('selection')}
            scroll={false}
            href="/dashboard/services"
          >
            <Images />
            <span>Mes services</span>
            <ChevronRight />
          </Link>
          <Link
            prefetch={true}
            onNavigate={() => haptic('selection')}
            scroll={false}
            href="/dashboard/appearance"
          >
            <Palette />
            <span>Style</span>
            <ChevronRight />
          </Link>
          <Link
            prefetch={true}
            onNavigate={() => haptic('selection')}
            scroll={false}
            href="/dashboard/analytics"
          >
            <BarChart3 size={25} />
            <span>Statistiques</span>
            <ChevronRight size={17} />
          </Link>
          <Link
            prefetch={true}
            onNavigate={() => haptic('selection')}
            scroll={false}
            href="/dashboard/qr"
          >
            <QrCode size={25} />
            <span>Mon QR code</span>
            <ChevronRight size={17} />
          </Link>
          <QardPreviewDialog
            data={data}
            label="Aperçu"
            triggerClassName="q-menu-preview"
          >
            <Eye size={25} />
            <span>Aperçu</span>
            <ChevronRight size={17} />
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
            <ChevronRight size={17} />
          </button>
          <Link onNavigate={() => haptic('selection')} href="/pricing">
            <Layers2 size={25} />
            <span>Offres Qard</span>
            <ChevronRight size={17} />
          </Link>
          <Link
            prefetch={true}
            onNavigate={() => haptic('selection')}
            scroll={false}
            href="/dashboard/settings"
          >
            <Settings size={25} />
            <span>Paramètres</span>
            <ChevronRight size={17} />
          </Link>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('qard:refresh'))}
          >
            <RefreshCw size={25} />
            <span>Actualiser</span>
            <ChevronRight size={17} />
          </button>
        </nav>
        {copyFailed && (
          <ShareFallback url={getPublicProfileUrl(profile.slug)} />
        )}
        <button
          className="account-logout"
          type="button"
          onClick={() => {
            haptic('soft');
            setError('');
            setConfirming(true);
          }}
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
        <AnimatePresence>
          {confirming && (
            <ActionSheet
              title="Se déconnecter ?"
              onClose={() => setConfirming(false)}
              busy={signingOut}
            >
              <p>
                {profile.published
                  ? 'Votre carte restera accessible avec son lien et son QR code.'
                  : 'Votre carte restera masquée.'}
              </p>
              <div className="card-decision">
                <button
                  className="card-primary"
                  disabled={signingOut}
                  onClick={() => setConfirming(false)}
                >
                  Annuler
                </button>
                <button
                  className="card-cancel"
                  aria-busy={signingOut}
                  disabled={signingOut}
                  onClick={() => void signOut()}
                >
                  <RowText center message={signingOut ? 'Déconnexion…' : ''}>
                    Se déconnecter
                  </RowText>
                </button>
              </div>
              {error && <p role="alert">{error}</p>}
            </ActionSheet>
          )}
        </AnimatePresence>
        {!confirming && error && (
          <p className="q-menu-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
