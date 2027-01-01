'use client';
import { InvitationBadge } from './FriendInbox';
import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { withBanner } from './banners';
import steps from './FirstSteps.module.css';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence } from 'motion/react';
import {
  Compass,
  UsersRound,
  Pencil,
  Share,
  UserRound,
  Link2,
  Palette,
  Images,
  ImageIcon,
  Eye,
  ChevronRight,
  ArrowUpRight,
} from 'lucide-react';
import { QardLogo } from '@/components/qard/QardLogo';
import { QardPreview } from '@/components/qard/QardPreview';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { haptic } from '@/lib/qard/haptics';
import { publicContacts } from '@/lib/qard/contacts';
import type { QardData } from '@/types/database';
import { useHomeCard } from './WorkspaceData';
import { AccountProfile } from './AccountProfile';
import { QRManager } from './QRManager';
import { ActionSheet } from './ActionSheet';
import { ShareActions } from './ShareActions';

const loadPicker = () => import('./BannerPicker');
const BannerPicker = dynamic(loadPicker, {
  loading: () => <output className={steps.wait}>Ouverture…</output>,
});

export function DashboardOverview({
  data,
  url,
  onGuide,
  onSaved,
}: {
  onSaved: (next: QardData) => void;
  onGuide?: () => void;
  data: QardData;
  url: string;
}) {
  const { profile } = data;
  const afterEdit = useRef<'guide' | 'banner' | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const { face, setFace, tab, setTab } = useHomeCard();
  const [sheet, setSheet] = useState<'edit' | 'share' | 'banner' | null>(null);
  const count = publicContacts(profile, data.links).length;
  const status = profile.published ? 'En ligne' : 'Masquée';
  function open(next: 'edit' | 'share' | 'banner') {
    if (sheet || afterEdit.current) return;
    haptic('soft');
    setSheet(next);
  }
  function fromEdit(next: 'guide' | 'banner') {
    if (afterEdit.current) return;
    haptic('selection');
    if (next === 'banner') void loadPicker().catch(() => {});
    afterEdit.current = next;
    setSheet(null);
  }
  const entries = [
    {
      icon: UserRound,
      href: '/dashboard/editor',
      title: 'Mon identité',
      detail: [profile.display_name, profile.location]
        .filter(Boolean)
        .join(' · '),
    },
    {
      icon: Link2,
      href: '/dashboard/links',
      title: 'Mes liens',
      detail:
        count === 1 ? '1 lien sur la carte' : count + ' liens sur la carte',
    },
    {
      icon: Images,
      href: '/dashboard/services',
      title: 'Mes services',
      detail: 'Photos, descriptions et tarifs',
    },
    {
      icon: Palette,
      href: '/dashboard/appearance',
      title: 'Style',
      detail: 'Motif et thème',
    },
    {
      icon: ImageIcon,
      href: null,
      title: 'Changer de bannière',
    },
    {
      icon: Eye,
      href: '/dashboard/editor#visibility',
      title: 'Visibilité',
      detail: status,
    },
  ];
  return (
    <div className="card-home">
      <header data-workspace-arrival>
        <Link
          prefetch={true}
          onNavigate={() => haptic('selection')}
          className="card-round"
          href="/dashboard/menu"
          scroll={false}
          aria-label="Mon compte"
        >
          {profile.avatar_url ? (
            <Image
              src={profile.avatar_url}
              alt=""
              width={44}
              height={44}
              loading="eager"
            />
          ) : (
            profile.display_name.charAt(0).toUpperCase()
          )}
        </Link>
        <QardLogo linked={false} />
        <Link
          prefetch={true}
          onNavigate={() => haptic('selection')}
          className="card-round"
          href="/dashboard/friends"
          scroll={false}
          aria-label="Amis"
          style={{ position: 'relative', overflow: 'visible' }}
        >
          <UsersRound size={21} />
          <InvitationBadge />
        </Link>
      </header>
      <p data-workspace-arrival className="card-status">
        <i data-online={profile.published} />
        {status} · @{profile.slug}
      </p>
      <div className="card-home-frame" data-workspace-arrival>
        <QardPreview
          data={banner ? withBanner(data, banner) : data}
          initialSide={face}
          onSideChange={setFace}
          initialServices={tab === 'services'}
          onTabChange={setTab}
          publicView
          previewOnly
          editable={{ banner: () => open('banner') }}
        />
      </div>
      <div className="card-home-actions" data-workspace-arrival>
        <button aria-haspopup="dialog" onClick={() => open('edit')}>
          <Pencil size={17} />
          Modifier
        </button>
        <button aria-haspopup="dialog" onClick={() => open('share')}>
          <Share size={19} />
          Partager
        </button>
      </div>
      {sheet === 'banner' && (
        <BannerPicker
          data={data}
          banner={banner}
          setBanner={setBanner}
          saved={onSaved}
          allowRecrop
          close={() => setSheet(null)}
        />
      )}
      <AnimatePresence
        onExitComplete={() => {
          const next = afterEdit.current;
          afterEdit.current = null;
          if (next === 'guide') onGuide?.();
          if (next === 'banner') setSheet('banner');
        }}
      >
        {sheet === 'edit' && (
          <ActionSheet
            key="edit"
            title="Modifier ma carte"
            onClose={() => setSheet(null)}
          >
            <div className="account-profile">
              <AccountProfile profile={profile} />
            </div>
            <nav className="card-menu-list" aria-label="Modifier ma carte">
              {entries.map(({ icon: Icon, href, title, detail }) => {
                const content = (
                  <>
                    <Icon size={20} />
                    <span>
                      {title}
                      {detail && <small>{detail}</small>}
                    </span>
                    <ChevronRight size={16} />
                  </>
                );
                return href ? (
                  <Link
                    prefetch={true}
                    onNavigate={() => haptic('selection')}
                    key={href}
                    href={href}
                    scroll={false}
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    key={title}
                    aria-haspopup="dialog"
                    onClick={() => fromEdit('banner')}
                  >
                    {content}
                  </button>
                );
              })}
              {onGuide && (
                <Link
                  href="/dashboard?bienvenue=1"
                  prefetch={false}
                  scroll={false}
                  onNavigate={(event) => {
                    event.preventDefault();
                    fromEdit('guide');
                  }}
                >
                  <Compass size={20} />
                  <span>Premiers pas</span>
                  <ChevronRight size={16} />
                </Link>
              )}
            </nav>
            <QardPreviewDialog
              data={data}
              primeStyle
              label="Voir le résultat"
              triggerClassName="card-primary"
            >
              <Eye size={18} />
              Voir le résultat
            </QardPreviewDialog>
          </ActionSheet>
        )}
        {sheet === 'share' && (
          <ActionSheet
            key="share"
            title="Partager ma carte"
            onClose={() => setSheet(null)}
          >
            {profile.published && (
              <QRManager profile={profile} url={url} compact />
            )}
            <ShareActions url={url} published={profile.published} />
            {profile.published && (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="card-public-link"
                aria-label="Ouvrir ma Qard publique"
              >
                <span>{url.replace(/^https?:\/\//, '')}</span>
                <ArrowUpRight size={17} />
              </a>
            )}
          </ActionSheet>
        )}
      </AnimatePresence>
    </div>
  );
}
