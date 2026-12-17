'use client';
import { LivingWave } from '@/components/qard/LivingWave';
import { useRouter } from 'next/navigation';
import { useFeedback } from '@/components/qard/useFeedback';
import { useState, useId, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { qardMotion } from '@/lib/qard/motion';
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowRight,
  Check,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { normalizeSocialUrl, platformLabels } from '@/lib/qard/social';
import { SocialIcon } from '@/components/qard/SocialIcon';
import { socialLinkSchema } from '@/lib/qard/validation';
import type { Profile, SocialLink } from '@/types/database';

const platforms = Object.keys(platformLabels);
const commonPlatforms = [
  'instagram',
  'linkedin',
  'tiktok',
  'email',
  'phone',
  'website',
];
function contactInputType(platform: string) {
  if (platform === 'email') return 'email';
  if (platform === 'phone' || platform === 'whatsapp') return 'tel';
  if (platform === 'website' || platform === 'custom') return 'url';
  return 'text';
}
function SortableLink({
  link,
  onDelete,
  onToggle,
  onEdit,
  confirmingDelete,
}: {
  link: SocialLink;
  onDelete: (id: string) => void;
  onToggle: (link: SocialLink) => void;
  onEdit: (link: SocialLink) => void;
  confirmingDelete: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: link.id });
  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="sortable-link"
    >
      <button
        className="drag-handle"
        {...attributes}
        {...listeners}
        aria-label="Déplacer"
      >
        <GripVertical size={18} />
      </button>
      <span className="link-platform">
        <SocialIcon platform={link.platform} />
      </span>
      <div>
        <strong>{link.label || platformLabels[link.platform]}</strong>
        <small>{link.username || link.url}</small>
      </div>
      <label className="mini-switch">
        <input
          aria-label={`${link.enabled ? 'Masquer' : 'Afficher'} ${link.label || platformLabels[link.platform]}`}
          type="checkbox"
          checked={link.enabled}
          onChange={() => onToggle(link)}
        />
        <i />
      </label>
      <button
        className="edit-link"
        onClick={() => onEdit(link)}
        aria-label="Modifier"
      >
        <Pencil size={16} />
      </button>
      <button
        className={`icon-danger${confirmingDelete ? ' confirming' : ''}`}
        onClick={() => onDelete(link.id)}
        aria-label={confirmingDelete ? 'Confirmer la suppression' : 'Supprimer'}
      >
        {confirmingDelete ? <Check size={17} /> : <Trash2 size={17} />}
      </button>
    </article>
  );
}
export function LinksManager({
  profile,
  initialLinks,
}: {
  profile: Profile;
  initialLinks: SocialLink[];
}) {
  const dndId = useId();
  const reordering = useRef(false);
  const pending = useRef(new Set<string>());
  const router = useRouter();
  const [links, setLinks] = useState(initialLinks);
  const [platform, setPlatform] = useState('instagram');
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [toast, flash] = useFeedback();
  async function saveLink() {
    if (busy || !value.trim()) return;
    setBusy(true);
    const payload = {
      profile_id: profile.id,
      platform,
      label: label.trim(),
      url: normalizeSocialUrl(platform, value),
      username: value.trim().length <= 80 ? value.trim().replace(/^@/, '') : '',
      position: editingId
        ? (links.find((item) => item.id === editingId)?.position ??
          links.length)
        : links.length,
      enabled: editingId
        ? (links.find((item) => item.id === editingId)?.enabled ?? true)
        : true,
    };
    const parsed = socialLinkSchema.safeParse(payload);
    if (!parsed.success) {
      flash(parsed.error.issues[0]?.message ?? 'Lien invalide');
      setBusy(false);
      return;
    }
    try {
      const query = editingId
        ? createClient()
            .from('qard_social_links')
            .update(parsed.data)
            .eq('id', editingId)
        : createClient()
            .from('qard_social_links')
            .insert({
              ...parsed.data,
              profile_id: profile.id,
              position: payload.position,
            });
      const { data, error } = await query.select().single();
      if (!error && data) {
        setLinks(
          editingId
            ? links.map((item) =>
                item.id === editingId ? (data as SocialLink) : item,
              )
            : [...links, data as SocialLink],
        );
        setValue('');
        setLabel('');
        setEditingId(null);
        flash(editingId ? 'Lien modifié' : 'Lien ajouté');
        router.refresh();
      } else flash(error?.message ?? 'Erreur');
    } catch {
      flash('Enregistrement impossible. Réessayez.');
    } finally {
      setBusy(false);
    }
  }
  function edit(link: SocialLink) {
    setPendingDeleteId(null);
    setEditingId(link.id);
    setPlatform(link.platform);
    setLabel(link.label ?? '');
    setValue(link.username || link.url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function remove(id: string) {
    if (pending.current.has(id)) return;
    if (pendingDeleteId !== id) {
      setPendingDeleteId(id);
      flash('Appuyez à nouveau pour confirmer la suppression');
      return;
    }
    pending.current.add(id);
    try {
      const { error } = await createClient()
        .from('qard_social_links')
        .delete()
        .eq('id', id);
      if (error) throw error;
      setLinks((current) => current.filter((item) => item.id !== id));
      setPendingDeleteId(null);
      flash('Lien supprimé');
      router.refresh();
    } catch {
      flash('Suppression impossible. Réessayez.');
    } finally {
      pending.current.delete(id);
    }
  }
  async function toggle(link: SocialLink) {
    if (pending.current.has(link.id)) return;
    pending.current.add(link.id);
    const enabled = !link.enabled;
    setLinks((current) =>
      current.map((item) =>
        item.id === link.id ? { ...item, enabled } : item,
      ),
    );
    try {
      const { error } = await createClient()
        .from('qard_social_links')
        .update({ enabled })
        .eq('id', link.id);
      if (error) throw error;
      router.refresh();
    } catch {
      setLinks((current) =>
        current.map((item) =>
          item.id === link.id ? { ...item, enabled: link.enabled } : item,
        ),
      );
      flash('Modification non enregistrée. Réessayez.');
    } finally {
      pending.current.delete(link.id);
    }
  }
  async function dragEnd(event: DragEndEvent) {
    if (reordering.current || !event.over || event.active.id === event.over.id)
      return;
    const from = links.findIndex((item) => item.id === event.active.id);
    const to = links.findIndex((item) => item.id === event.over?.id);
    if (from < 0 || to < 0) return;
    reordering.current = true;
    const reordered = arrayMove(links, from, to).map((item, position) => ({
      ...item,
      position,
    }));
    setLinks(reordered);
    const supabase = createClient();
    try {
      const results = await Promise.all(
        reordered.map((item) =>
          supabase
            .from('qard_social_links')
            .update({ position: item.position })
            .eq('id', item.id),
        ),
      );
      if (results.some(({ error }) => error)) throw new Error('order');
      flash('Ordre enregistré');
      router.refresh();
    } catch {
      flash('Ordre non confirmé. Réessayez.');
      try {
        const { data } = await supabase
          .from('qard_social_links')
          .select('*')
          .eq('profile_id', profile.id)
          .order('position');
        if (data) setLinks(data as SocialLink[]);
      } catch {
        /* Keep the visible draft until the next successful refresh. */
      }
    } finally {
      reordering.current = false;
    }
  }
  return (
    <>
      <header className="q-links-heading" data-arrival="0">
        <h1>Mes liens</h1>
        <a href="#mes-contacts">
          Mes contacts <ArrowRight size={16} />
        </a>
      </header>
      <div className="q-links-layout">
        <form
          className="q-link-form"
          onSubmit={(event) => {
            event.preventDefault();
            void saveLink();
          }}
        >
          <div className="control-heading">
            <div>
              <span className="panel-kicker">Carnet public</span>
              <h2>
                {editingId ? 'Modifier le contact' : 'Ajouter un contact'}
              </h2>
              <p>
                Choisissez un service, puis saisissez simplement votre
                identifiant.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setEditingId(null);
                  setLabel('');
                  setValue('');
                }}
              >
                Annuler
              </button>
            )}
          </div>
          <div
            className="q-platform-grid"
            data-arrival="1"
            aria-label="Contacts fréquents"
          >
            {commonPlatforms.map((item) => (
              <button
                key={item}
                type="button"
                className={platform === item ? 'selected' : ''}
                onClick={() => setPlatform(item)}
                aria-pressed={platform === item}
              >
                <span className="platform-icon">
                  {platform === item && (
                    <motion.i
                      className="platform-selection"
                      layoutId="platform-selection"
                      transition={qardMotion.spring}
                    />
                  )}
                  <SocialIcon platform={item} />
                </span>
                <span>{platformLabels[item]}</span>
              </button>
            ))}
          </div>
          <div className="link-entry-surface" data-arrival="2">
            <LivingWave />
            <div className="q-platform-token" aria-live="polite">
              <motion.span layout transition={qardMotion.spring}>
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.i
                    key={platform}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: qardMotion.surface }}
                  >
                    <SocialIcon platform={platform} />
                  </motion.i>
                </AnimatePresence>
              </motion.span>
            </div>
            <div className="link-url-preview">
              <SocialIcon platform={platform} />
              <span>
                {value
                  ? normalizeSocialUrl(platform, value)
                  : platform === 'instagram'
                    ? 'instagram.com/@votreidentifiant'
                    : platformLabels[platform]}
              </span>
            </div>
            {editingId && (
              <button
                className="text-button link-cancel"
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setLabel('');
                  setValue('');
                }}
              >
                Annuler la modification
              </button>
            )}
            <label>
              {platform === 'email'
                ? 'Adresse e-mail'
                : platform === 'phone'
                  ? 'Numéro de téléphone'
                  : `Identifiant ${platformLabels[platform]}`}
              <input
                type={contactInputType(platform)}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={
                  platform === 'email'
                    ? 'vous@exemple.fr'
                    : platform === 'phone'
                      ? '+33…'
                      : platform === 'website'
                        ? 'https://…'
                        : '@votreidentifiant'
                }
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                inputMode={
                  platform === 'phone' || platform === 'whatsapp'
                    ? 'tel'
                    : platform === 'email'
                      ? 'email'
                      : platform === 'website'
                        ? 'url'
                        : 'text'
                }
              />
            </label>

            <button className="button" disabled={busy || !value.trim()}>
              {busy ? (
                <Loader2 className="spin" size={17} />
              ) : editingId ? (
                <Save size={17} />
              ) : (
                <Plus size={17} />
              )}{' '}
              {editingId ? 'Enregistrer' : 'Ajouter le contact'}
            </button>
            <details className="link-options">
              <summary>Autres plateformes et options</summary>
              <div className="field-row two">
                <label>
                  Plateforme
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                  >
                    {platforms.map((item) => (
                      <option key={item} value={item}>
                        {platformLabels[item]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Libellé optionnel
                  <input
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={platformLabels[platform]}
                  />
                </label>
              </div>
            </details>
          </div>
        </form>
        <section className="contacts-panel" id="mes-contacts">
          <div className="list-heading">
            <div>
              <span className="panel-kicker">Visible sur votre Qard</span>
              <h2>Mes contacts</h2>
              <p>Activez, modifiez ou réordonnez sans quitter cette page.</p>
            </div>
            <span>{links.length}</span>
          </div>
          {links.length ? (
            <DndContext
              id={dndId}
              collisionDetection={closestCenter}
              onDragEnd={dragEnd}
            >
              <SortableContext
                items={links.map((item) => item.id)}
                strategy={verticalListSortingStrategy}
              >
                <motion.div layout className="sortable-list">
                  <AnimatePresence initial={false}>
                    {links.map((link) => (
                      <motion.div
                        key={link.id}
                        layout="position"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={qardMotion.spring}
                      >
                        <SortableLink
                          link={link}
                          onDelete={remove}
                          onToggle={toggle}
                          onEdit={edit}
                          confirmingDelete={pendingDeleteId === link.id}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              </SortableContext>
            </DndContext>
          ) : (
            <div className="empty-state">
              <SocialIcon platform="custom" size={24} />
              <h3>Aucun lien pour le moment.</h3>
              <p>Ajoutez votre premier contact avec le formulaire.</p>
            </div>
          )}
        </section>
        {toast && (
          <output className="qard-toast" aria-live="polite">
            <Check size={15} />
            {toast}
          </output>
        )}
      </div>
    </>
  );
}
