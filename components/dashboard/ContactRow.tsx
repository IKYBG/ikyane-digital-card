'use client';
import {
  memo,
  useId,
  useRef,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import { Collapse } from './Collapse';
import { useSortable } from '@dnd-kit/sortable';
import { useReducedMotion } from 'motion/react';
import { CSS } from '@dnd-kit/utilities';
import {
  Eye,
  EyeOff,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Trash2,
  Check,
} from 'lucide-react';
import { isSafePublicUrl, platformLabels } from '@/lib/qard/social';
import { SocialIcon } from '@/components/qard/SocialIcon';
import { LivingBackground } from '@/components/qard/LivingBackground';
import type { SocialLink } from '@/types/database';

export function ContactRow({
  link,
  onDelete,
  onToggle,
  onEdit,
  onCancelDelete,
  confirmingDelete,
  organizing,
  sortable,
  expanded,
  onExpand,
  isNew = false,
}: {
  link: SocialLink;
  onDelete: (id: string) => void;
  onToggle: (link: SocialLink) => void;
  onEdit: (link: SocialLink) => void;
  onCancelDelete: () => void;
  confirmingDelete: boolean;
  organizing: boolean;
  sortable: boolean;
  expanded: boolean;
  onExpand: () => void;
  isNew?: boolean;
}) {
  const reduced = useReducedMotion();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: link.id,
    disabled: !sortable,
    transition: reduced
      ? null
      : { duration: 260, easing: 'cubic-bezier(.24,.76,.28,1.13)' },
  });
  const face = useRef<HTMLDivElement>(null);
  const held = useRef(false);
  const lift = useRef<{ top: number; delta: number } | null>(null);
  const landing = useRef<Animation | null>(null);
  const travel = transform?.y ?? 0;
  useLayoutEffect(() => {
    if (isDragging) held.current = true;
    const node = face.current;
    const row = node?.parentElement;
    if (!node || !row || reduced) {
      landing.current?.cancel();
      lift.current = null;
      return;
    }
    if (isDragging) {
      // Only measure layout at pickup and release, never while following a finger.
      if (!lift.current) {
        landing.current?.cancel();
        lift.current = { top: row.offsetTop, delta: 0 };
      }
      lift.current.delta = travel;
      return;
    }
    const start = lift.current;
    lift.current = null;
    if (!start) return;
    // The sortable node has already reached its new slot. Ease the remaining
    // distance on the inner surface, independently of the neighbour transforms.
    // dnd-kit already animates a cancelled move across slots, but snaps
    // short movements inside the starting slot back in a single frame.
    const remaining = start.top + start.delta - row.offsetTop;
    const returning = row
      .getAnimations()
      .some(
        (animation) =>
          'transitionProperty' in animation &&
          animation.transitionProperty === 'transform',
      );
    const distance = returning ? 0 : remaining;
    // Even an exact drop has a little weight. A short compression and a
    // smaller return keep the landing visible without moving the hit target.
    const impact = Math.min(4.5, 2.8 + Math.abs(distance) * 0.08);
    const direction = distance > 1 ? -1 : 1;
    const frame = (y: number, scale: number, offset: number) => ({
      transform: `translateY(${y}px) scale(${scale})`,
      offset,
      easing: 'cubic-bezier(.34,0,.26,1)',
    });
    landing.current = node.animate(
      [
        {
          ...frame(distance - 1.5, 1.035, 0),
          easing: 'cubic-bezier(.2,.52,.28,1)',
        },
        frame(direction * impact, 0.985, 0.36),
        frame(-direction * 1.45, 1.007, 0.65),
        frame(0, 1, 1),
      ],
      { duration: 440 },
    );
    // dnd-kit clears the transform in a later render. Only another pickup
    // should interrupt this animation, not that bookkeeping render.
  }, [isDragging, reduced, travel]);
  const uid = useId();
  const options = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  // Mount on first use and keep the controls through subsequent closes.
  const [visited, setVisited] = useState(false);
  const wasConfirming = useRef(false);
  useEffect(() => {
    if (confirmingDelete) cancel.current?.focus({ preventScroll: true });
    else if (wasConfirming.current)
      options.current?.focus({ preventScroll: true });
    wasConfirming.current = confirmingDelete;
  }, [confirmingDelete]);
  const name = platformLabels[link.platform] || 'Lien';
  const handle = link.username || link.url;
  return (
    <article
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: transition ?? 'none',
      }}
      className="sortable-link contact-line"
      data-dragging={isDragging || undefined}
    >
      <div
        className="contact-line-main"
        ref={face}
        data-no-pull-refresh={sortable || undefined}
        onContextMenu={sortable ? (event) => event.preventDefault() : undefined}
        onClickCapture={(event) => {
          // WebKit can synthesize a click after a stationary long press.
          // A fresh pointer down or keyboard activation is always independent.
          if (held.current && event.detail !== 0) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onPointerDown={
          sortable
            ? (event) => {
                held.current = false;
                // The grip keeps its short, direct drag. On the rest of the row
                // only a held touch can take over from native scrolling.
                if (
                  event.pointerType !== 'touch' ||
                  (event.target as Element).closest('.drag-handle')
                )
                  listeners?.onPointerDown?.(event);
              }
            : undefined
        }
        onTouchStart={
          sortable
            ? (event) => {
                if (!(event.target as Element).closest('.drag-handle'))
                  listeners?.onTouchStart?.(event);
              }
            : undefined
        }
      >
        <button
          type="button"
          className="contact-line-identity"
          disabled={organizing}
          style={organizing ? { opacity: 1 } : undefined}
          onClick={() => onEdit(link)}
          aria-label={`Modifier ${name} ${handle}`}
        >
          <ContactIdentity link={link} isNew={isNew} />
        </button>
        {organizing ? (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="drag-handle contact-line-tool"
            {...attributes}
            onKeyDown={(event) => listeners?.onKeyDown?.(event)}
            aria-label={`Déplacer ${name} ${handle}`}
          >
            <GripVertical size={19} strokeWidth={1.7} />
          </button>
        ) : (
          <button
            type="button"
            className="contact-line-tool"
            ref={options}
            onClick={() => {
              setVisited(true);
              onExpand();
            }}
            aria-label={`Options pour ${name} ${handle}`}
            aria-expanded={expanded}
            aria-controls={`${uid}-options`}
          >
            <MoreHorizontal size={21} strokeWidth={1.7} />
          </button>
        )}
      </div>
      <Collapse open={expanded} id={`${uid}-options`}>
        {(expanded || visited) && (
          <div className="contact-line-options">
            {confirmingDelete ? (
              <div className="contact-line-confirm">
                <p>Supprimer ce contact ?</p>
                <div>
                  <button ref={cancel} type="button" onClick={onCancelDelete}>
                    Annuler
                  </button>
                  <button
                    type="button"
                    className="contact-line-remove"
                    onClick={() => onDelete(link.id)}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button type="button" onClick={() => onEdit(link)}>
                  <Pencil size={16} strokeWidth={1.7} /> Modifier le contact
                </button>
                <button type="button" onClick={() => onToggle(link)}>
                  {link.enabled ? (
                    <EyeOff size={17} strokeWidth={1.7} />
                  ) : (
                    <Eye size={17} strokeWidth={1.7} />
                  )}
                  {link.enabled
                    ? 'Masquer sur ma carte'
                    : 'Afficher sur ma carte'}
                </button>
                <button
                  type="button"
                  className="contact-line-remove-option"
                  onClick={() => onDelete(link.id)}
                >
                  <Trash2 size={17} strokeWidth={1.7} /> Supprimer le contact
                </button>
              </>
            )}
          </div>
        )}
      </Collapse>
    </article>
  );
}

// Drag coordinates change every frame. Keep URL validation, SVG and
// animated gradients independent of the sortable transform.
const ContactIdentity = memo(function ContactIdentity({
  link,
  isNew,
}: {
  link: SocialLink;
  isNew: boolean;
}) {
  const name = platformLabels[link.platform] || 'Lien';
  const handle = link.username || link.url;
  let displayHandle = handle;
  if (['website', 'custom'].includes(link.platform)) {
    try {
      displayHandle = new URL(link.url).hostname.replace(/^www\./, '');
    } catch {
      /* Preserve non-URL values. */
    }
  }
  return (
    <>
      <span className="contact-line-platform" aria-hidden="true">
        <LivingBackground compact="icon" />
        <SocialIcon platform={link.platform} size={23} />
      </span>
      <span className="contact-line-title">
        <strong>{name}</strong>
        {isNew && (
          <span className="link-new-badge">
            <Check size={12} /> Nouveau
          </span>
        )}
      </span>
      <small title={handle}>
        {link.label && link.label !== name ? link.label : displayHandle}
        {!isSafePublicUrl(link.platform, link.url) ? (
          <span className="contact-needs-fix"> · À corriger</span>
        ) : (
          !link.enabled && <span> · Masqué</span>
        )}
      </small>
    </>
  );
});
