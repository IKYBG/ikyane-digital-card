'use client';
import { haptic } from '@/lib/qard/haptics';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { AnimatePresence } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import {
  cardContacts,
  cardContactCapacity,
  type CardContact,
} from '@/lib/qard/card-contacts';
import { platformLabels } from '@/lib/qard/social';
import { SocialIcon } from './SocialIcon';
import { SheetGrip } from './SheetGrip';
import { QardDialog } from './QardDialog';
import styles from './CardContacts.module.css';

export function CardContacts({
  links,
  active,
  focusLinkId,
  analyticsAttributes,
  variables,
}: {
  links: CardContact[];
  active: boolean;
  focusLinkId?: string;
  analyticsAttributes: boolean;
  variables: CSSProperties;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [capacity, setCapacity] = useState({ featured: 2, shortcuts: 8 });
  const [selectedPage, setSelectedPage] = useState(focusLinkId ? -1 : 0);
  const [open, setOpen] = useState(false);
  const [sheetPalette, setSheetPalette] = useState<CSSProperties>({});
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const consumed = useRef(false);
  const groups = cardContacts(links, capacity.featured);
  const lastPage = Math.max(
    0,
    Math.ceil(groups.shortcuts.length / capacity.shortcuts) - 1,
  );
  const focused = groups.shortcuts.findIndex((link) => link.id === focusLinkId);
  const page = Math.min(
    lastPage,
    selectedPage < 0 && focused >= 0
      ? Math.floor(focused / capacity.shortcuts)
      : Math.max(0, selectedPage),
  );
  const shown = groups.shortcuts.slice(
    page * capacity.shortcuts,
    (page + 1) * capacity.shortcuts,
  );
  const tabIndex = active ? 0 : -1;

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = cardContactCapacity(
        Math.round(entry.contentRect.height),
        links.length,
      );
      setCapacity((previous) =>
        previous.featured === next.featured &&
        previous.shortcuts === next.shortcuts
          ? previous
          : next,
      );
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [links.length]);
  useEffect(() => {
    if (active || !open) return;
    const frameId = requestAnimationFrame(() => setOpen(false));
    return () => cancelAnimationFrame(frameId);
  }, [active, open]);

  function attributes(link: CardContact) {
    return {
      href: link.url,
      target: link.url.startsWith('http') ? '_blank' : undefined,
      rel: 'noreferrer',
      'data-highlighted': link.id === focusLinkId || undefined,
      'data-qard-link-id':
        analyticsAttributes && !link.id.startsWith('profile-')
          ? link.id
          : undefined,
    };
  }
  const name = (link: CardContact) =>
    link.label || platformLabels[link.platform] || 'Lien';
  const handle = (link: CardContact) =>
    link.username || link.url.replace(/^(mailto:|tel:|https?:\/\/)/, '');

  function selectPage(next: number) {
    if (next === page || next < 0 || next > lastPage) return;
    haptic('selection');
    setSelectedPage(next);
  }
  const endGesture = (event: PointerEvent<HTMLDivElement>) => {
    const start = gesture.current;
    gesture.current = null;
    if (!start || lastPage === 0) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    if (Math.abs(dx) < 35 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    event.stopPropagation();
    consumed.current = true;
    selectPage(page + (dx < 0 ? 1 : -1));
  };

  return (
    <div className={styles.root} ref={frame} data-card-contacts>
      <div className={styles.featured}>
        {groups.featured.map((link) => (
          <a
            key={link.id}
            {...attributes(link)}
            tabIndex={tabIndex}
            className={styles.featuredLink}
            aria-label={`${name(link)} : ${handle(link)}`}
          >
            <span className={styles.featuredIcon}>
              <SocialIcon platform={link.platform} size={25} />
            </span>
            <span className={styles.identity}>
              <strong>{name(link)}</strong>
              <small>{handle(link)}</small>
            </span>
            <ArrowRight size={19} aria-hidden="true" />
          </a>
        ))}
      </div>
      {groups.shortcuts.length > 0 && (
        <>
          <div className={styles.heading}>
            <span>
              {groups.shortcuts.length}{' '}
              {groups.featured.length
                ? groups.shortcuts.length === 1
                  ? 'autre lien'
                  : 'autres liens'
                : groups.shortcuts.length === 1
                  ? 'lien'
                  : 'liens'}
            </span>
            <button
              type="button"
              tabIndex={tabIndex}
              onClick={() => {
                // A public card's BannerScene is locally scoped. Resolve its
                // material before portalling outside that scene, on frame one.
                if (frame.current) {
                  const palette = getComputedStyle(frame.current);
                  setSheetPalette(
                    Object.fromEntries(
                      [
                        '--preview-surface',
                        '--preview-text',
                        '--preview-accent',
                        '--preview-on-accent',
                      ].map((token) => [
                        token,
                        palette.getPropertyValue(token).trim(),
                      ]),
                    ) as CSSProperties,
                  );
                }
                setOpen(true);
                haptic('soft');
              }}
              aria-haspopup="dialog"
            >
              Tout voir
            </button>
          </div>
          <div
            className={styles.viewport}
            onPointerDown={(event) => {
              consumed.current = false;
              gesture.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerUp={endGesture}
            onPointerCancel={() => {
              gesture.current = null;
            }}
            onClickCapture={(event) => {
              if (consumed.current) {
                event.preventDefault();
                event.stopPropagation();
                consumed.current = false;
              }
            }}
          >
            <div
              className={styles.shortcuts}
              key={`${page}-${capacity.shortcuts}`}
            >
              {shown.map((link) => (
                <a
                  key={link.id}
                  {...attributes(link)}
                  tabIndex={tabIndex}
                  draggable={false}
                  className={styles.shortcut}
                  aria-label={`${name(link)} : ${handle(link)}`}
                  title={`${name(link)} : ${handle(link)}`}
                >
                  <SocialIcon platform={link.platform} size={24} />
                  <ArrowUpRight
                    size={10}
                    className={styles.external}
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </div>
          {lastPage > 0 && (
            <div className={styles.pager}>
              <button
                type="button"
                tabIndex={tabIndex}
                aria-label="Contacts précédents"
                disabled={page === 0}
                onClick={() => selectPage(page - 1)}
              >
                <ArrowLeft size={14} />
              </button>
              <span className={styles.track} aria-hidden="true">
                <span
                  style={{
                    width: `${100 / (lastPage + 1)}%`,
                    transform: `translateX(${page * 100}%)`,
                  }}
                />
              </span>
              <output className={styles.srOnly}>
                {page * capacity.shortcuts + 1}–
                {Math.min(
                  (page + 1) * capacity.shortcuts,
                  groups.shortcuts.length,
                )}{' '}
                sur {groups.shortcuts.length}
              </output>
              <button
                type="button"
                tabIndex={tabIndex}
                aria-label="Contacts suivants"
                disabled={page === lastPage}
                onClick={() => selectPage(page + 1)}
              >
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </>
      )}
      {!groups.all.length && (
        <p className={styles.empty}>Aucun contact public pour le moment.</p>
      )}
      <AnimatePresence>
        {open && active && (
          <QardDialog
            label="Tous les liens"
            className={styles.sheet}
            onClose={() => setOpen(false)}
            style={{ ...variables, ...sheetPalette }}
            sheetMotion="full"
            dismissOnBackdrop
          >
            <div className={styles.sheetBody}>
              <SheetGrip
                className={styles.handle}
                onClose={() => setOpen(false)}
              />
              <header>
                <h2>Tous les liens</h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fermer tous les liens"
                >
                  <X size={23} />
                </button>
              </header>
              <div className={styles.sheetGrid}>
                {groups.networks.map((link) => (
                  <a
                    key={link.id}
                    {...attributes(link)}
                    className={styles.sheetLink}
                    aria-label={`${name(link)} : ${handle(link)}`}
                  >
                    <span className={styles.shortcut}>
                      <SocialIcon platform={link.platform} size={27} />
                      <ArrowUpRight
                        size={12}
                        className={styles.external}
                        aria-hidden="true"
                      />
                    </span>
                    <span>{name(link)}</span>
                    {groups.networks.filter(
                      (item) => item.platform === link.platform,
                    ).length > 1 && <small>{handle(link)}</small>}
                  </a>
                ))}
              </div>
              {groups.direct.length > 0 && (
                <div className={styles.direct}>
                  {groups.direct.map((link) => (
                    <a
                      key={link.id}
                      {...attributes(link)}
                      aria-label={`${name(link)} : ${handle(link)}`}
                    >
                      <SocialIcon platform={link.platform} size={21} />
                      <span>
                        {name(link)}
                        {groups.direct.filter(
                          (item) => item.platform === link.platform,
                        ).length > 1 && <small>{handle(link)}</small>}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </QardDialog>
        )}
      </AnimatePresence>
    </div>
  );
}
