'use client';
import { useId, useRef, useEffect, useState } from 'react';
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
import type { SocialLink } from '@/types/database';

export function ContactRow({
  link,
  onDelete,
  onToggle,
  onEdit,
  onCancelDelete,
  confirmingDelete,
  organizing,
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
    disabled: !organizing,
    transition: reduced
      ? null
      : { duration: 185, easing: 'cubic-bezier(.22,.7,.25,1)' },
  });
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
  let displayHandle = handle;
  if (['website', 'custom'].includes(link.platform)) {
    try {
      displayHandle = new URL(link.url).hostname.replace(/^www\./, '');
    } catch {
      /* Preserve non-URL values. */
    }
  }
  return (
    <article
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: transition ?? 'none',
      }}
      className="sortable-link contact-line"
      data-dragging={isDragging || undefined}
      data-no-pull-refresh={organizing || undefined}
    >
      <div className="contact-line-main">
        <span className="contact-line-platform" aria-hidden="true">
          <SocialIcon platform={link.platform} size={23} />
        </span>
        <button
          type="button"
          className="contact-line-identity"
          disabled={organizing}
          style={organizing ? { opacity: 1 } : undefined}
          onClick={() => onEdit(link)}
          aria-label={`Modifier ${name} ${handle}`}
        >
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
        </button>
        {organizing ? (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="drag-handle contact-line-tool"
            {...attributes}
            {...listeners}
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
