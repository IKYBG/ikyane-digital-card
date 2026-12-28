'use client';
import { haptic } from '@/lib/qard/haptics';
import { useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Home, UserRound, Link2, Palette, Menu } from 'lucide-react';
import { NavBubble } from './NavBubble';
import { LivingBackground } from '@/components/qard/LivingBackground';
const destinations = [
  { href: '/dashboard', label: 'Vue d’ensemble', short: 'Accueil', icon: Home },
  {
    href: '/dashboard/editor',
    label: 'Ma Qard',
    short: 'Qard',
    icon: UserRound,
  },
  { href: '/dashboard/links', label: 'Liens', short: 'Liens', icon: Link2 },
  {
    href: '/dashboard/appearance',
    label: 'Style',
    short: 'Style',
    icon: Palette,
  },
  { href: '/dashboard/menu', label: 'Menu', short: 'Menu', icon: Menu },
];
const subscribe = () => () => {};
export function ViewportDock({ children }: { children: ReactNode }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return hydrated ? createPortal(children, document.body) : children;
}
export function MobileDashboardNav({
  path,
  onNavigate,
  disabled = false,
}: {
  path: string;
  onNavigate?: () => void;
  disabled?: boolean;
}) {
  const found = destinations.findIndex(({ href }) =>
    href === '/dashboard' ? path === href : path.startsWith(href),
  );
  const index = found < 0 ? 4 : found;
  return (
    <nav className="mobile-dashboard-nav" aria-label="Navigation dashboard">
      <LivingBackground compact />
      <NavBubble index={index} />
      {destinations.map(({ href, label, short, icon: Icon }, i) => (
        <Link
          scroll={false}
          key={href}
          href={href}
          prefetch
          aria-label={label}
          aria-current={i === index ? 'page' : undefined}
          className={i === index ? 'active' : ''}
          aria-disabled={disabled || undefined}
          tabIndex={disabled ? -1 : undefined}
          onClick={(event) => {
            if (disabled) event.preventDefault();
            else {
              if (i !== index && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) haptic('selection');
              onNavigate?.();
            }
          }}
        >
          <span className="mobile-nav-icon">
            <Icon size={23} />
          </span>
          <span className="nav-label">{short}</span>
        </Link>
      ))}
    </nav>
  );
}
