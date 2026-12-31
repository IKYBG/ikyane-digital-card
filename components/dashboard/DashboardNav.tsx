'use client';
import { haptic } from '@/lib/qard/haptics';

import {
  useSectionParent,
  useShortcutReturn,
} from '@/components/qard/RouteReturn';
import { sectionParent } from '@/lib/qard/route-motion';
import { useState } from 'react';
import Link from 'next/link';
import * as motion from 'motion/react-m';
import { qardMotion } from '@/lib/qard/motion';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import {
  BarChart3,
  UsersRound,
  Eye,
  Home,
  UserRound,
  Link2,
  LogOut,
  Palette,
  Images,
  QrCode,
  Settings,
} from 'lucide-react';
import type { QardData } from '@/types/database';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { ArrowLeft } from 'lucide-react';
import { QardLogo } from '@/components/qard/QardLogo';

const items = [
  {
    href: '/dashboard',
    label: 'Ma carte',
    shortLabel: 'Accueil',
    icon: Home,
  },
  {
    href: '/dashboard/editor',
    label: 'Mon identité',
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
    href: '/dashboard/services',
    label: 'Mes services',
    shortLabel: 'Services',
    icon: Images,
  },
  {
    href: '/dashboard/appearance',
    label: 'Style',
    shortLabel: 'Style',
    icon: Palette,
  },
  {
    href: '/dashboard/friends',
    label: 'Amis',
    shortLabel: 'Amis',
    icon: UsersRound,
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
  const titles: Record<string, string> = {
    '/dashboard/editor': 'Mon identité',
    '/dashboard/links': 'Mes liens',
    '/dashboard/services': 'Mes services',
    '/dashboard/appearance': 'Style',
    '/dashboard/settings': 'Paramètres',
    '/dashboard/qr': 'Mon QR code',
    '/dashboard/friends': 'Amis',
    '/dashboard/analytics': 'Statistiques',
  };
  const period = useSearchParams().get('period');
  const [lastPeriod, setLastPeriod] = useState<string | null>(null);
  if (path === '/dashboard/analytics' && period !== lastPeriod)
    setLastPeriod(period);
  const router = useRouter();
  const returnToHome = useShortcutReturn();
  const back = useSectionParent() ?? sectionParent(null, path);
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
      {path !== '/dashboard' && (
        <div className="card-topbar">
          <Link
            prefetch={true}
            scroll={false}
            className="card-round"
            onNavigate={(event) => {
              if (
                back === '/dashboard' &&
                returnToHome(() => router.push('/dashboard', { scroll: false }))
              )
                event.preventDefault();
            }}
            aria-label={
              back === '/dashboard'
                ? 'Retour à ma carte'
                : back === '/dashboard/menu'
                  ? 'Retour au compte'
                  : 'Retour à ' + (titles[back] ?? 'la section précédente')
            }
            href={
              back === '/dashboard/analytics' &&
              lastPeriod &&
              ['7', '30', '90'].includes(lastPeriod)
                ? back + '?period=' + lastPeriod
                : back
            }
          >
            <ArrowLeft size={20} />
          </Link>
          <h1>{titles[path] ?? 'Mon compte'}</h1>
          {path === '/dashboard/menu' ? (
            <Link
              className="account-plan"
              onNavigate={() => haptic('selection')}
              href="/pricing"
            >
              {plan === 'pro' ? 'Qard Pro' : 'Offres'}
            </Link>
          ) : (
            <QardPreviewDialog
              data={data}
              label="Aperçu"
              initialServices={path === '/dashboard/services'}
              triggerClassName="card-round"
            >
              <Eye size={19} />
              <span className="sr-only">Aperçu</span>
            </QardPreviewDialog>
          )}
        </div>
      )}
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
              prefetch={true}
              scroll={false}
              key={href}
              href={href}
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
          <Link prefetch={true} scroll={false} href="/dashboard">
            <Home size={17} /> Mon espace
          </Link>
          <Link prefetch={true} scroll={false} href="/dashboard/qr">
            <QrCode size={17} /> Mon QR code
          </Link>
          <Link prefetch={true} scroll={false} href="/dashboard/settings">
            <Settings size={17} /> Réglages
          </Link>
          <QardPreviewDialog
            data={data}
            label="Aperçu"
            initialServices={path === '/dashboard/services'}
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
    </>
  );
}
