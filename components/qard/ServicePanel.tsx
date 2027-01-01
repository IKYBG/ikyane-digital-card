'use client';
import { useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { AnimatePresence } from 'motion/react';
import { ChevronRight } from 'lucide-react';
import { serviceImage, servicePrice, type Service } from '@/lib/qard/services';
import type { CardContact } from '@/lib/qard/card-contacts';
import { haptic } from '@/lib/qard/haptics';
import { ContactRows } from './CardContacts';
import { CardSheet, sheetTint } from './CardSheet';
import s from './ServicePanel.module.css';

export type FrontTab = 'profile' | 'services';

export function ServicePhoto({
  item,
  full = false,
}: {
  item: Service;
  full?: boolean;
}) {
  const url = serviceImage(item.photo, full);
  const [failed, setFailed] = useState('');
  return failed === url ? (
    <span className={s.unavailable}>Photo indisponible</span>
  ) : (
    <Image
      src={url}
      alt=""
      width={full ? 960 : 210}
      height={full ? 960 : 210}
      unoptimized
      loading="eager"
      onError={() => setFailed(url)}
    />
  );
}
export function ServicePanel({
  children,
  items,
  tab,
  onSelect,
  name,
  links,
  analytics,
}: {
  children: ReactNode;
  items: Service[];
  tab?: FrontTab;
  onSelect: (tab: FrontTab) => void;
  name: string;
  links: CardContact[];
  analytics: boolean;
}) {
  const [overlay, setOverlay] = useState<{
    id?: string;
    tint: string;
    fromList: boolean;
    contact?: boolean;
  } | null>(null);
  const open = tab === 'services';
  // An already selected tab is part of the returning screen, not a new tap.
  const [switched, setSwitched] = useState(false);
  const swipe = useRef<{
    id: number;
    x: number;
    y: number;
    peak: number;
  } | null>(null);
  const suppressClick = useRef(false);
  const selected = items.find((i) => i.id === overlay?.id);
  const more = items.length > 3;
  function choose(value: boolean) {
    if (value !== open) {
      setSwitched(true);
      haptic('selection');
      onSelect(value ? 'services' : 'profile');
    }
  }
  function show(target: Element, id?: string) {
    setOverlay({ id, tint: sheetTint(target), fromList: !id });
    haptic('soft');
  }
  return (
    <div className={s.panel}>
      {items.length > 0 && (
        <fieldset
          className={s.tabs}
          aria-label="Contenu de la carte"
          data-services={open}
          data-card-control="tabs"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            suppressClick.current = false;
            swipe.current = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              peak: 0,
            };
          }}
          onPointerMove={(event) => {
            const start = swipe.current;
            if (!start || event.pointerId !== start.id) return;
            const dx = Math.abs(event.clientX - start.x);
            start.peak = Math.max(start.peak, dx);
            if (dx > 8 && !event.currentTarget.hasPointerCapture(start.id))
              event.currentTarget.setPointerCapture(start.id);
          }}
          onPointerCancel={() => {
            swipe.current = null;
          }}
          onPointerUp={(event) => {
            const start = swipe.current;
            if (!start || event.pointerId !== start.id) return;
            swipe.current = null;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            // A retreat cancels the gesture, including the browser's trailing click.
            suppressClick.current =
              Math.max(start.peak, Math.abs(dx), Math.abs(dy)) > 14;
            if (
              Math.abs(dx) > Math.max(14, Math.abs(dy) * 1.25) &&
              start.peak - Math.abs(dx) < 14
            )
              choose(dx > 0);
          }}
          onClickCapture={(event) => {
            if (suppressClick.current && event.detail) event.stopPropagation();
            suppressClick.current = false;
          }}
        >
          <button
            type="button"
            aria-pressed={!open}
            onClick={() => choose(false)}
          >
            Profil
          </button>
          <button
            type="button"
            aria-pressed={open}
            onClick={() => choose(true)}
          >
            Services <span>{items.length}</span>
          </button>
        </fieldset>
      )}
      <div className={s.surface} data-switched={switched ? tab : undefined}>
        {children}
        {/* The photo endpoint is private and no-store. Reuse mounted images
            only inside this card, and drop them if visibility is revoked. */}
        {tab && (
          <div className={s.gallery} key="services" hidden={!open}>
            {items.slice(0, 3).map((item, i) => {
              const all = more && i === 2;
              return (
                <button
                  type="button"
                  key={item.id}
                  aria-haspopup="dialog"
                  onClick={(e) =>
                    show(e.currentTarget, all ? undefined : item.id)
                  }
                >
                  <span className={s.photo}>
                    {/* The single service fills the entire row. Portrait thumbnails
                      can be less than 100px wide after resizing. */}
                    <ServicePhoto item={item} full={items.length === 1} />
                    {all && <b>+{items.length - 2}</b>}
                  </span>
                  <strong>{all ? 'Tout voir' : item.title}</strong>
                  <small>
                    {all ? items.length + ' services' : servicePrice(item)}
                  </small>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <AnimatePresence>
        {overlay && open && (
          <CardSheet
            tint={overlay.tint}
            title={
              overlay.contact
                ? 'Contacter ' + name
                : (selected?.title ?? 'Mes services')
            }
            onClose={() => setOverlay(null)}
            back={
              overlay.contact
                ? () => setOverlay({ ...overlay, contact: false })
                : selected && overlay.fromList
                  ? () => setOverlay({ ...overlay, id: undefined })
                  : undefined
            }
          >
            {selected ? (
              overlay.contact ? (
                <ContactRows
                  links={links}
                  analytics={analytics}
                  subject={selected.title}
                  expanded
                />
              ) : (
                <div className={s.detail}>
                  <div className={s.original}>
                    <ServicePhoto key={selected.photo} item={selected} full />
                  </div>
                  <strong>{servicePrice(selected)}</strong>
                  {selected.info && <p>{selected.info}</p>}
                  {links.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        haptic('soft');
                        setOverlay({ ...overlay, contact: true });
                      }}
                    >
                      Contacter {name.split(' ')[0]}
                    </button>
                  )}
                </div>
              )
            ) : (
              <div className={s.list}>
                {items.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => {
                      haptic('selection');
                      setOverlay({ ...overlay, id: item.id });
                    }}
                  >
                    <ServicePhoto item={item} />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{servicePrice(item)}</small>
                    </span>
                    <ChevronRight size={18} />
                  </button>
                ))}
              </div>
            )}
          </CardSheet>
        )}
      </AnimatePresence>
    </div>
  );
}
