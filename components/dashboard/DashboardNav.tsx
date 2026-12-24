'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import * as motion from 'motion/react-m';
import { AnimatePresence } from 'motion/react';
import { qardMotion } from '@/lib/qard/motion';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  ArrowUpRight,
  ChevronRight,
  Settings2,
  ExternalLink,
  Home,
  Menu,
  UserRound,
  Link2,
  LogOut,
  Palette,
  QrCode,
  Settings,
  X,
} from 'lucide-react';
import { QardDialog } from '@/components/qard/QardDialog';
import { NavBubble } from './NavBubble';
import { QardLogo } from '@/components/qard/QardLogo';

// Keep fixed navigation outside transformed route/preview containers on mobile.
const subscribeToHydration = () => () => {};
function ViewportDock({ children }: { children: ReactNode }) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  return hydrated ? createPortal(children, document.body) : children;
}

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

const mobileItems = items.filter(({ href }) => href !== '/dashboard/analytics');

function isActive(path: string, href: string) {
  return href === '/dashboard' ? path === href : path.startsWith(href);
}

export function DashboardNav({
  slug,
  plan,
  currentPath,
}: {
  slug: string;
  plan: 'free' | 'pro';
  currentPath?: string;
}) {
  const pathname = usePathname();
  const path = currentPath ?? pathname;
  const [moreOpen, setMoreOpen] = useState(false);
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
        <Link
          href={`/u/${slug}`}
          target="_blank"
          rel="noreferrer"
          prefetch={false}
        >
          Aperçu <ExternalLink size={15} />
        </Link>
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
          <Link href="/dashboard">
            <Home size={17} /> Mon espace
          </Link>
          <Link href="/dashboard/qr" prefetch={true}>
            <QrCode size={17} /> Mon QR code
          </Link>
          <Link href="/dashboard/settings" prefetch={true}>
            <Settings size={17} /> Réglages
          </Link>
          <Link
            href={`/u/${slug}`}
            target="_blank"
            rel="noreferrer"
            prefetch={false}
          >
            <ExternalLink size={17} /> Voir ma Qard
          </Link>
          <button onClick={() => void signOut()} disabled={signingOut}>
            <LogOut size={17} />
            {signingOut ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
        </div>
      </aside>
      <ViewportDock>
        <nav className="mobile-dashboard-nav" aria-label="Navigation dashboard">
          <NavBubble
            index={
              moreOpen
                ? 4
                : Math.max(
                    0,
                    mobileItems.findIndex((item) => isActive(path, item.href)) <
                      0
                      ? 4
                      : mobileItems.findIndex((item) =>
                          isActive(path, item.href),
                        ),
                  )
            }
          />
          {mobileItems.map(({ href, label, shortLabel, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              prefetch={true}
              onClick={() => setMoreOpen(false)}
              aria-label={label}
              aria-current={isActive(path, href) ? 'page' : undefined}
              className={!moreOpen && isActive(path, href) ? 'active' : ''}
            >
              <span className="mobile-nav-icon">
                <Icon size={23} />
              </span>
              <span className="nav-label">{shortLabel}</span>
            </Link>
          ))}
          <button
            type="button"
            aria-label="Ouvrir le menu"
            aria-expanded={moreOpen}
            aria-controls="dashboard-mobile-more"
            className={
              moreOpen ||
              [
                '/dashboard/settings',
                '/dashboard/qr',
                '/dashboard/analytics',
              ].some((href) => isActive(path, href))
                ? 'active'
                : ''
            }
            onClick={() => setMoreOpen((current) => !current)}
          >
            <span className="mobile-nav-icon">
              <Menu size={23} />
            </span>
            <span>Plus</span>
          </button>
        </nav>
      </ViewportDock>
      <AnimatePresence>
        {moreOpen && (
          <QardDialog
            modal={false}
            id="dashboard-mobile-more"
            label="Navigation"
            className="qard-menu-sheet"
            onClose={() => setMoreOpen(false)}
          >
            <header>
              <div>
                <QardLogo linked={false} className="qard-menu-brand" />
                <h2 id="mobile-more-title">Votre espace</h2>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fermer le menu"
              >
                <X size={20} strokeWidth={1.7} />
              </button>
            </header>
            <nav aria-label="Navigation secondaire">
              <Link
                href="/dashboard/analytics"
                prefetch={true}
                onClick={() => setMoreOpen(false)}
              >
                <BarChart3 size={21} strokeWidth={1.7} aria-hidden="true" />
                <span>
                  <b>Statistiques</b>
                  <small>Suivre les vues et les clics</small>
                </span>
                <ChevronRight
                  className="qard-menu-chevron"
                  size={17}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/dashboard/qr"
                prefetch={true}
                onClick={() => setMoreOpen(false)}
              >
                <QrCode size={21} strokeWidth={1.7} aria-hidden="true" />
                <span>
                  <b>Mon QR code</b>
                  <small>Télécharger et partager</small>
                </span>
                <ChevronRight
                  className="qard-menu-chevron"
                  size={17}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/dashboard/settings"
                prefetch={true}
                onClick={() => setMoreOpen(false)}
              >
                <Settings2 size={21} strokeWidth={1.7} aria-hidden="true" />
                <span>
                  <b>Réglages</b>
                  <small>Adresse publique et compte</small>
                </span>
                <ChevronRight
                  className="qard-menu-chevron"
                  size={17}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </Link>
              <Link
                href={`/u/${slug}`}
                target="_blank"
                rel="noreferrer"
                prefetch={false}
                onClick={() => setMoreOpen(false)}
              >
                <UserRound size={21} strokeWidth={1.7} aria-hidden="true" />
                <span>
                  <b>Voir ma Qard</b>
                  <small>Ouvrir le profil public</small>
                </span>
                <ArrowUpRight
                  className="qard-menu-chevron"
                  size={18}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </Link>
            </nav>
            <div className="qard-menu-footer">
              <Link href="/dashboard" onClick={() => setMoreOpen(false)}>
                <Home size={17} /> Mon espace
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signingOut}
              >
                <LogOut size={17} />{' '}
                {signingOut ? 'Déconnexion…' : 'Se déconnecter'}
              </button>
            </div>
          </QardDialog>
        )}
      </AnimatePresence>
    </>
  );
}
