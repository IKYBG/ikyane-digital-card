'use client';

import { useState } from 'react';
import Link from 'next/link';
import * as motion from 'motion/react-m';
import { qardMotion } from '@/lib/qard/motion';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Eye,
  Home,
  UserRound,
  Link2,
  LogOut,
  Palette,
  QrCode,
  Settings,
} from 'lucide-react';
import type { QardData } from '@/types/database';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { MobileDashboardNav, ViewportDock } from './MobileDashboardNav';
import { QardLogo } from '@/components/qard/QardLogo';

const items = [
  {
    href: '/dashboard',
    label: 'Vue d’ensemble',
    shortLabel: 'Accueil',
    icon: Home,
  },
  {
    href: '/dashboard/editor',
    label: 'Ma Qard',
    shortLabel: 'Qard',
    icon: UserRound,
  },
  {
    href: '/dashboard/links',
    label: 'Liens',
    shortLabel: 'Liens',
    icon: Link2,
  },
  {
    href: '/dashboard/appearance',
    label: 'Style',
    shortLabel: 'Style',
    icon: Palette,
  },
  {
    href: '/dashboard/analytics',
    label: 'Statistiques',
    shortLabel: 'Stats',
    icon: BarChart3,
  },
];

function isActive(path: string, href: string) {
  return href === '/dashboard' ? path === href : path.startsWith(href);
}

export function DashboardNav({
  plan,
  currentPath,
  data,
}: {
  slug: string;
  plan: 'free' | 'pro';
  currentPath?: string;
  data: QardData;
}) {
  const pathname = usePathname();
  const path = currentPath ?? pathname;
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    try {
      const response = await fetch('/auth/signout', { method: 'POST' });
      if (!response.ok) throw new Error('Sign out failed');
      // A new document also discards the private Next router cache and the
      // browser client's in-memory session; push + refresh could race here.
      window.location.replace('/');
    } catch {
      setSignOutError('Déconnexion impossible. Réessayez.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <>
      {signOutError && (
        <p className="toast" role="alert">
          {signOutError}
        </p>
      )}
      <div className="dashboard-mobile-topbar">
        <QardLogo href="/dashboard" />
        <QardPreviewDialog
          data={data}
          label="Aperçu"
          triggerClassName="dashboard-preview-button"
        />
      </div>
      <aside className="dashboard-sidebar">
        <div className="sidebar-brand">
          <QardLogo href="/dashboard" />
          <span className="plan-badge">
            {plan === 'free' ? 'Gratuit' : 'Pro'}
          </span>
        </div>
        <div className="sidebar-section-label">Espace</div>
        <nav>
          {items.some((item) => isActive(path, item.href)) && (
            <motion.i
              className="desktop-selection"
              aria-hidden="true"
              initial={false}
              animate={{
                y:
                  Math.max(
                    0,
                    items.findIndex((item) => isActive(path, item.href)),
                  ) * 52,
              }}
              transition={qardMotion.spring}
            />
          )}
          {items.map(({ href, label, icon: Icon }) => (
            <Link
              scroll={false}
              key={href}
              href={href}
              prefetch={true}
              aria-current={isActive(path, href) ? 'page' : undefined}
              className={isActive(path, href) ? 'active' : ''}
            >
              <span className="sidebar-icon">
                <Icon size={17} />
              </span>
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link scroll={false} href="/dashboard">
            <Home size={17} /> Mon espace
          </Link>
          <Link scroll={false} href="/dashboard/qr" prefetch={true}>
            <QrCode size={17} /> Mon QR code
          </Link>
          <Link scroll={false} href="/dashboard/settings" prefetch={true}>
            <Settings size={17} /> Réglages
          </Link>
          <QardPreviewDialog
            data={data}
            label="Aperçu"
            triggerClassName="sidebar-preview"
          >
            <Eye size={17} /> Aperçu
          </QardPreviewDialog>
          <button onClick={() => void signOut()} disabled={signingOut}>
            <LogOut size={17} />
            {signingOut ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
        </div>
      </aside>
      <ViewportDock>
        <MobileDashboardNav path={path} />
      </ViewportDock>
    </>
  );
}
