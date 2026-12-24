'use client';
import { ContactRow } from './ContactRow';
import { ContactAddedFeedback } from './ContactAddedFeedback';
import { sameContact } from '@/lib/qard/contact-identity';
import { PlatformPicker } from './PlatformPicker';
import styles from './PlatformPicker.module.css';
import { useRouter } from 'next/navigation';
import { useFeedback } from '@/components/qard/useFeedback';
import { useState, useId, useRef, useEffect } from 'react';
import * as motion from 'motion/react-m';
import { AnimatePresence, LazyMotion, domMax } from 'motion/react';
import { qardMotion } from '@/lib/qard/motion';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { ArrowRight, ArrowLeft, Loader2, Plus, Save } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { normalizeSocialUrl, platformLabels } from '@/lib/qard/social';
import { SocialIcon } from '@/components/qard/SocialIcon';
import { socialLinkSchema } from '@/lib/qard/validation';
import type { Appearance, Profile, SocialLink } from '@/types/database';

const contactSensors = [
  { sensor: PointerSensor, options: { activationConstraint: { distance: 6 } } },
  {
    sensor: KeyboardSensor,
    options: { coordinateGetter: sortableKeyboardCoordinates },
  },
];

function contactInputType(platform: string) {
  if (platform === 'email') return 'email';
  if (platform === 'phone' || platform === 'whatsapp') return 'tel';
  if (platform === 'website' || platform === 'custom') return 'url';
  return 'text';
}
export function LinksManager({
  profile,
  initialLinks,
  appearance,
}: {
  profile: Profile;
  initialLinks: SocialLink[];
  appearance: Appearance;
}) {
  const [savedContact, setSavedContact] = useState<{
    id: string;
    message: string;
    revision: number;
  } | null>(null);
  const [entryError, setEntryError] = useState('');
  const [organizing, setOrganizing] = useState(false);
  const [expandedContactId, setExpandedContactId] = useState<string | null>(
    null,
  );
  const saving = useRef(false);
  const dndId = useId();
  const reordering = useRef(false);
  const pending = useRef(new Set<string>());
  const router = useRouter();
  const [links, setLinks] = useState(initialLinks);
  const [platform, setPlatform] = useState('instagram');
  const [choosing, setChoosing] = useState(true);
  const entryHeading = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const formMounted = useRef(false);
  useEffect(() => {
    if (!formMounted.current) {
      formMounted.current = true;
      return;
    }
    if (savedContact) return;
    const form = formRef.current;
    form?.querySelector('h2')?.focus({ preventScroll: true });
    // A tile near the bottom of the catalogue must lead back to the field,
    // without opening the mobile keyboard or leaving the heading off screen.
    if (form && form.getBoundingClientRect().top < 16) {
      form.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    }
  }, [choosing, savedContact]);
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [toast, flash] = useFeedback();
  useEffect(() => {
    // Merge a fresh server snapshot without clearing the current input draft.
    if (!reordering.current && !pending.current.size) setLinks(initialLinks);
  }, [initialLinks]);
  async function saveLink() {
    if (saving.current || busy || !value.trim()) return;
    setEntryError('');
    setSavedContact(null);
    const duplicate = links.find(
      (link) =>
        link.id !== editingId &&
        sameContact(
          link.platform,
          link.url,
          platform,
          normalizeSocialUrl(platform, value),
        ),
    );
    if (duplicate) {
      setEntryError(
        'Ce contact est déjà ajouté. Vous pouvez le modifier ci-dessous.',
      );
      return;
    }
    saving.current = true;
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
      setEntryError(parsed.error.issues[0]?.message ?? 'Lien invalide');
      saving.current = false;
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
        setLinks((current) =>
          editingId
            ? current.map((item) =>
                item.id === editingId ? (data as SocialLink) : item,
              )
            : [...current, data as SocialLink],
        );
        setValue('');
        setLabel('');
        setEditingId(null);
        setChoosing(true);
        setOrganizing(false);
        setExpandedContactId(null);
        setSavedContact({
          id: data.id,
          revision: Date.now(),
          message: `${platformLabels[platform] ?? 'Contact'} ${editingId ? 'modifié' : 'ajouté'}`,
        });
        router.refresh();
      } else
        setEntryError(
          'Enregistrement impossible. Votre saisie est conservée. Réessayez.',
        );
    } catch {
      setEntryError(
        'Enregistrement impossible. Votre saisie est conservée. Réessayez.',
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  function edit(link: SocialLink) {
    setExpandedContactId(null);
    if (saving.current) return;
    setSavedContact(null);
    setChoosing(false);
    setPendingDeleteId(null);
    setEditingId(link.id);
    setPlatform(link.platform);
    setLabel(link.label ?? '');
    setValue(link.username || link.url);
    window.scrollTo({
      top: 0,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }
  async function remove(id: string) {
    if (pending.current.has(id)) return;
    if (pendingDeleteId !== id) {
      setPendingDeleteId(id);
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
      setSavedContact((current) => (current?.id === id ? null : current));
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
    <LazyMotion features={domMax}>
      <header className="q-links-heading">
        <h1>Mes liens</h1>
        <a href="#mes-contacts">
          Mes contacts <ArrowRight size={16} />
        </a>
      </header>
      <div className={`q-links-layout ${styles.layout}`}>
        <form
          className="q-link-form"
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            if (!choosing) void saveLink();
          }}
        >
          {entryError && (
            <p className="contact-entry-error" role="alert">
              {entryError}
            </p>
          )}
          {choosing ? (
            <PlatformPicker
              addedPlatforms={links.map((link) => link.platform)}
              onChoose={(next) => {
                setSavedContact(null);
                setEditingId(null);
                setValue('');
                setLabel('');
                setEntryError('');
                setPlatform(next);
                setChoosing(false);
              }}
            />
          ) : (
            <div className={styles.entry}>
              <button
                type="button"
                className={styles.back}
                onClick={() => setChoosing(true)}
                disabled={busy}
              >
                <ArrowLeft size={17} /> Toutes les plateformes
              </button>
              <div>
                <span className={styles.emblem} aria-hidden="true">
                  <SocialIcon platform={platform} size={30} />
                </span>
                <h2 ref={entryHeading} tabIndex={-1}>
                  {editingId ? 'Modifier' : 'Ajouter'}{' '}
                  {platformLabels[platform]}
                </h2>
                <p className={styles.intro}>
                  Renseignez votre contact pour l’afficher sur votre Qard.
                </p>
              </div>
              {!editingId &&
                links.some((link) => link.platform === platform) && (
                  <div className="contact-existing">
                    <p>Déjà sur votre carte :</p>
                    {links
                      .filter((link) => link.platform === platform)
                      .map((link) => (
                        <button
                          key={link.id}
                          type="button"
                          onClick={() => {
                            setEntryError('');
                            edit(link);
                          }}
                        >
                          Modifier {link.username || link.url}
                          {!link.enabled && ' (masqué)'}
                        </button>
                      ))}
                    <small>
                      Pour ajouter un autre compte, renseignez son identifiant
                      ci-dessous.
                    </small>
                  </div>
                )}
              <label>
                {platform === 'email'
                  ? 'Adresse e-mail'
                  : ['phone', 'whatsapp'].includes(platform)
                    ? 'Numéro de téléphone'
                    : ['website', 'custom', 'discord'].includes(platform)
                      ? 'Adresse du lien'
                      : `Identifiant ${platformLabels[platform]}`}
                <input
                  disabled={busy}
                  type={contactInputType(platform)}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={
                    platform === 'email'
                      ? 'vous@exemple.fr'
                      : ['phone', 'whatsapp'].includes(platform)
                        ? '+33…'
                        : ['website', 'custom', 'discord'].includes(platform)
                          ? 'https://…'
                          : '@votreidentifiant'
                  }
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  inputMode={
                    ['phone', 'whatsapp'].includes(platform)
                      ? 'tel'
                      : platform === 'email'
                        ? 'email'
                        : ['website', 'custom', 'discord'].includes(platform)
                          ? 'url'
                          : 'text'
                  }
                />
              </label>
              <label>
                Libellé <span>(facultatif)</span>
                <input
                  disabled={busy}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={platformLabels[platform]}
                />
              </label>
              <button className="button" disabled={busy || !value.trim()}>
                {busy ? (
                  <Loader2 className="spin" size={17} />
                ) : editingId ? (
                  <Save size={17} />
                ) : (
                  <Plus size={17} />
                )}
                {editingId ? 'Enregistrer' : 'Ajouter le contact'}
              </button>
              {editingId && (
                <button
                  className={styles.textButton}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditingId(null);
                    setLabel('');
                    setValue('');
                    setChoosing(true);
                  }}
                >
                  Annuler la modification
                </button>
              )}
            </div>
          )}
        </form>
        <section className="contacts-panel" id="mes-contacts">
          <div className="list-heading">
            <div>
              <span className="panel-kicker">Visible sur votre Qard</span>
              <h2>Mes contacts</h2>
            </div>
            <button
              type="button"
              className="contacts-organize"
              aria-pressed={organizing}
              disabled={links.length < 2}
              onClick={() => {
                setOrganizing((current) => !current);
                setExpandedContactId(null);
                setPendingDeleteId(null);
              }}
            >
              {organizing ? 'Terminer' : 'Organiser'}
            </button>
          </div>
          <p className="contacts-guidance">
            {organizing
              ? 'Glissez les poignées pour choisir l’ordre sur votre carte.'
              : `${links.length} ${links.length === 1 ? 'contact' : 'contacts'} · Touchez un contact pour le modifier.`}
          </p>
          {links.length ? (
            <DndContext
              id={dndId}
              sensors={contactSensors}
              collisionDetection={closestCenter}
              onDragEnd={dragEnd}
            >
              <SortableContext
                items={links.map((item) => item.id)}
                strategy={verticalListSortingStrategy}
              >
                <motion.div layout className="sortable-list contact-ledger">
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
                        <ContactRow
                          link={link}
                          onDelete={remove}
                          onToggle={toggle}
                          onEdit={edit}
                          onCancelDelete={() => setPendingDeleteId(null)}
                          confirmingDelete={pendingDeleteId === link.id}
                          organizing={organizing}
                          expanded={expandedContactId === link.id}
                          onExpand={() => {
                            setExpandedContactId((current) =>
                              current === link.id ? null : link.id,
                            );
                            setPendingDeleteId(null);
                          }}
                          feedback={
                            savedContact?.id === link.id ? (
                              <ContactAddedFeedback
                                key={savedContact.revision}
                                data={{ profile, appearance, links }}
                                linkId={link.id}
                                message={savedContact.message}
                                onContinue={() => {
                                  setSavedContact(null);
                                  setChoosing(true);
                                  formRef.current?.scrollIntoView({
                                    block: 'start',
                                    behavior: matchMedia(
                                      '(prefers-reduced-motion: reduce)',
                                    ).matches
                                      ? 'instant'
                                      : 'smooth',
                                  });
                                  formRef.current
                                    ?.querySelector('h2')
                                    ?.focus({ preventScroll: true });
                                }}
                              />
                            ) : undefined
                          }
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
            {toast}
          </output>
        )}
      </div>
    </LazyMotion>
  );
}
