'use client';
import { haptic } from '@/lib/qard/haptics';
import { memo, useRef, useEffect, useLayoutEffect } from 'react';
import { pushEase } from '@/lib/qard/motion';
import { Popover } from '@base-ui/react/popover';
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
  confirmation,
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
  onExpand: (open: boolean) => void;
  confirmation?: 'added' | 'edited';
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
    transition: reduced ? null : { duration: 260, easing: pushEase },
  });
  const face = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (confirmation !== 'added' || reduced) return;
    const row = face.current?.parentElement;
    if (!row) return;
    // Measure the actual row, including long labels. Translate is independent
    // of dnd-kit's transform and cancelled on pickup.
    const distance = row.offsetHeight;
    const animations: Animation[] = [];
    for (
      let next = row.nextElementSibling;
      next;
      next = next.nextElementSibling
    ) {
      animations.push(
        next.animate(
          [{ translate: `0 -${distance}px` }, { translate: '0 0' }],
          { duration: 420, delay: 100, easing: pushEase, fill: 'backwards' },
        ),
      );
    }
    return () => animations.forEach((animation) => animation.cancel());
  }, [confirmation, reduced]);
  useEffect(() => {
    if (!confirmation) return;
    // The catalog can be far below the list. Let the native sheet release
    // its scroll lock before revealing an off-screen result.
    const timer = setTimeout(
      () => {
        const row = face.current;
        if (!row) return;
        const { top, bottom } = row.getBoundingClientRect();
        if (top < 76 || bottom > window.innerHeight - 80)
          row.scrollIntoView({
            block: 'center',
            behavior: reduced ? 'instant' : 'smooth',
          });
      },
      reduced ? 0 : 280,
    );
    return () => clearTimeout(timer);
  }, [confirmation, reduced]);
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
        landing.current = node.animate(
          [
            { transform: 'none' },
            { transform: 'translateY(-2px) scale(1.016)' },
          ],
          {
            duration: 180,
            easing: pushEase,
            fill: 'forwards',
          },
        );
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
    // Release from the actual pose, including a pickup interrupted mid-lift.
    // Sample one damped spring off the drag path. Overshoot is proportional
    // to the distance left to travel, with no forced squash on an exact drop.
    const pose = getComputedStyle(node).transform;
    const matrix = new DOMMatrixReadOnly(pose === 'none' ? undefined : pose);
    landing.current?.cancel();
    const frames = Array.from({ length: 27 }, (_, i) => {
      const t = i * 0.016;
      const spring =
        i === 26
          ? 0
          : Math.exp(-13 * t) *
            (Math.cos(14 * t) + (13 / 14) * Math.sin(14 * t));
      const y = (distance + matrix.m42) * spring;
      const scale = 1 + (matrix.a - 1) * Math.max(0, spring);
      return { transform: `translateY(${y}px) scale(${scale})` };
    });
    landing.current = node.animate(frames, { duration: 416 });
    // dnd-kit clears the transform in a later render. Only another pickup
    // should interrupt this animation, not that bookkeeping render.
  }, [isDragging, reduced, travel]);
  const removeOption = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  useEffect(() => {
    if (confirmingDelete) cancel.current?.focus({ preventScroll: true });
    else if (wasConfirming.current && expanded)
      removeOption.current?.focus({ preventScroll: true });
    wasConfirming.current = confirmingDelete;
  }, [confirmingDelete, expanded]);
  const name = platformLabels[link.platform] || 'Lien';
  const handle = link.username || link.url;
  return (
    <Popover.Root
      open={expanded}
      onOpenChange={(open) => {
        if (open && !expanded) haptic('soft');
        onExpand(open);
      }}
    >
      <article
        ref={setNodeRef}
        style={{
          transform: CSS.Translate.toString(transform),
          transition: transition ?? 'none',
        }}
        className="sortable-link contact-line"
        data-confirmation={confirmation}
        data-dragging={isDragging || undefined}
      >
        <div
          className="contact-line-main"
          ref={face}
          data-no-pull-refresh={sortable || undefined}
          onContextMenu={
            sortable ? (event) => event.preventDefault() : undefined
          }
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
            <ContactIdentity link={link} confirmation={confirmation} />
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
            <Popover.Trigger
              type="button"
              className="contact-line-tool"
              aria-label={`Options pour ${name} ${handle}`}
            >
              <MoreHorizontal size={21} strokeWidth={1.7} />
            </Popover.Trigger>
          )}
        </div>
      </article>
      <Popover.Portal>
        <Popover.Positioner
          align="end"
          sideOffset={4}
          collisionPadding={{ left: 14, right: 14, top: 48, bottom: 96 }}
          className="link-actions-anchor"
        >
          <Popover.Popup
            className="contact-line-options"
            aria-label={`Options pour ${name}`}
          >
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
                <button
                  type="button"
                  onClick={() => {
                    onExpand(false);
                    onToggle(link);
                  }}
                >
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
                  ref={removeOption}
                  className="contact-line-remove-option"
                  onClick={() => onDelete(link.id)}
                >
                  <Trash2 size={17} strokeWidth={1.7} /> Supprimer le contact
                </button>
              </>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

// Drag coordinates change every frame. Keep URL validation, SVG and
// animated gradients independent of the sortable transform.
const ContactIdentity = memo(function ContactIdentity({
  link,
  confirmation,
}: {
  link: SocialLink;
  confirmation?: 'added' | 'edited';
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
        {confirmation && (
          <span className="contact-saved-mark">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path pathLength="1" d="m5 12 4.5 4.5L19 7" />
            </svg>
          </span>
        )}
      </span>
      <span className="contact-line-title">
        <strong>{name}</strong>
      </span>
      <small title={handle}>
        <span className="contact-saved-value">
          {link.label && link.label !== name ? link.label : displayHandle}
          {!isSafePublicUrl(link.platform, link.url) ? (
            <span className="contact-needs-fix"> · À corriger</span>
          ) : (
            !link.enabled && <span> · Masqué</span>
          )}
        </span>
        {confirmation && (
          <span aria-hidden="true" className="contact-saved-label">
            {confirmation === 'added' ? 'Ajouté à la Qard' : 'Lien modifié'}
          </span>
        )}
      </small>
    </>
  );
});
