'use client';
import { useState, useRef, useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { haptic } from '@/lib/qard/haptics';
import { platformLabels } from '@/lib/qard/social';
import { cardContacts, type CardContact } from '@/lib/qard/card-contacts';
import { CardSheet, sheetTint } from './CardSheet';
import { SocialIcon } from './SocialIcon';
import s from './CardContacts.module.css';

function name(link: CardContact) {
  return link.label || platformLabels[link.platform] || 'Lien';
}
function handle(link: CardContact) {
  return link.username || link.url.replace(/^(mailto:|tel:|https?:\/\/)/, '');
}
function attributes(link: CardContact, analytics: boolean) {
  return {
    href: link.url,
    target: link.url.startsWith('http') ? '_blank' : undefined,
    rel: 'noreferrer',
    'aria-label': name(link) + ' : ' + handle(link),
    'data-qard-link-id':
      analytics && !link.id.startsWith('profile-') ? link.id : undefined,
  };
}
export function ContactRows({
  links,
  analytics,
  focusLinkId,
  expanded = false,
  subject,
}: {
  links: CardContact[];
  analytics: boolean;
  focusLinkId?: string;
  expanded?: boolean;
  subject?: string;
}) {
  return (
    <div className={expanded ? s.list : s.featured}>
      {links.map((link) => {
        const attrs = attributes(link, analytics);
        if (
          subject &&
          link.platform === 'email' &&
          /^mailto:[^?]+$/i.test(link.url)
        )
          attrs.href += '?subject=' + encodeURIComponent(subject);
        return (
          <a
            key={link.id}
            {...attrs}
            data-highlighted={link.id === focusLinkId || undefined}
            className={s.row}
          >
            <span className={s.icon}>
              <SocialIcon platform={link.platform} size={21} />
            </span>
            <span className={s.label}>
              <strong>{name(link)}</strong>
              <small>{handle(link)}</small>
            </span>
            <ArrowUpRight size={20} aria-hidden />
          </a>
        );
      })}
    </div>
  );
}
export function CardContacts({
  links,
  active,
  focusLinkId,
  analyticsAttributes,
}: {
  links: CardContact[];
  active: boolean;
  focusLinkId?: string;
  analyticsAttributes: boolean;
}) {
  const [tint, setTint] = useState('');
  const { all, featured, shortcuts } = cardContacts(links);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = strip.current;
    if (!node || !active || !focusLinkId) return;
    const target = node.querySelector<HTMLElement>('[data-highlighted]');
    if (target) node.scrollLeft = target.offsetLeft;
  }, [focusLinkId, active]);
  return (
    <div className={s.root} data-card-contacts>
      {featured.length > 0 && (
        <ContactRows
          links={featured}
          analytics={analyticsAttributes}
          focusLinkId={focusLinkId}
        />
      )}
      {!all.length && (
        <p className={s.empty}>Aucun contact public pour le moment.</p>
      )}
      {shortcuts.length > 0 && (
        <>
          <div className={s.heading}>
            <span>
              {shortcuts.length}{' '}
              {shortcuts.length === 1 ? 'autre lien' : 'autres liens'}
            </span>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={(e) => {
                setTint(sheetTint(e.currentTarget));
                haptic('soft');
              }}
            >
              Tout voir <ChevronRight size={14} />
            </button>
          </div>
          <div className={s.strip} ref={strip}>
            {shortcuts.map((link) => (
              <a
                key={link.id}
                className={s.key}
                {...attributes(link, analyticsAttributes)}
                draggable={false}
                title={name(link) + ' : ' + handle(link)}
                data-highlighted={link.id === focusLinkId || undefined}
              >
                <SocialIcon platform={link.platform} size={23} />
              </a>
            ))}
          </div>
        </>
      )}
      <AnimatePresence>
        {tint && active && (
          <CardSheet
            title="Tous les liens"
            tint={tint}
            onClose={() => setTint('')}
          >
            <ContactRows links={all} analytics={analyticsAttributes} expanded />
          </CardSheet>
        )}
      </AnimatePresence>
    </div>
  );
}
