'use client';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2 } from 'lucide-react';
import { platformLabels } from '@/lib/qard/social';
import { SocialIcon } from '@/components/qard/SocialIcon';
import type { SocialLink } from '@/types/database';

export function ContactRow({
  link,
  onDelete,
  onToggle,
  onEdit,
  onCancelDelete,
  confirmingDelete,
}: {
  link: SocialLink;
  onDelete: (id: string) => void;
  onToggle: (link: SocialLink) => void;
  onEdit: (link: SocialLink) => void;
  onCancelDelete: () => void;
  confirmingDelete: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: link.id });
  const name = link.label || platformLabels[link.platform] || 'Lien';
  const handle = link.username || link.url;
  let displayHandle = handle;
  if (['website', 'custom'].includes(link.platform)) {
    try {
      displayHandle = new URL(link.url).hostname.replace(/^www\./, '');
    } catch {
      /* Keep non-URL values readable. */
    }
  }
  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="sortable-link contact-row"
      data-dragging={isDragging || undefined}
    >
      <span className="contact-row-platform" aria-hidden="true">
        <SocialIcon platform={link.platform} size={22} />
      </span>
      <div className="contact-row-identity">
        <strong>{name}</strong>
        <small title={handle}>{displayHandle}</small>
      </div>
      <button
        type="button"
        className="drag-handle contact-row-drag"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Déplacer ${name} ${handle}`}
      >
        <GripVertical size={18} strokeWidth={1.7} />
      </button>
      {confirmingDelete ? (
        <div className="contact-row-confirm">
          <p>Supprimer ce contact de votre carte ?</p>
          <div>
            <button type="button" onClick={onCancelDelete}>
              Annuler
            </button>
            <button
              type="button"
              className="contact-row-delete-confirm"
              onClick={() => onDelete(link.id)}
            >
              Supprimer
            </button>
          </div>
        </div>
      ) : (
        <div className="contact-row-actions">
          <label className="contact-row-visibility">
            <input
              aria-label={`${link.enabled ? 'Masquer' : 'Afficher'} ${name} ${handle}`}
              type="checkbox"
              checked={link.enabled}
              onChange={() => onToggle(link)}
            />
            <span className="contact-row-switch" aria-hidden="true" />
            <span>{link.enabled ? 'Visible' : 'Masqué'}</span>
          </label>
          <button
            type="button"
            className="contact-row-edit"
            onClick={() => onEdit(link)}
            aria-label={`Modifier ${name} ${handle}`}
          >
            Modifier
          </button>
          <button
            type="button"
            className="contact-row-delete"
            onClick={() => onDelete(link.id)}
            aria-label={`Supprimer ${name} ${handle}`}
          >
            <Trash2 size={17} strokeWidth={1.7} />
          </button>
        </div>
      )}
    </article>
  );
}
