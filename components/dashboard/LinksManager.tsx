'use client';
import { LivingWave } from '@/components/qard/LivingWave';
import { LivingBackground } from '@/components/qard/LivingBackground';
import { Collapse } from './Collapse';
import {
  managedContacts,
  publicContacts,
  isInherited,
  legacyFields,
} from '@/lib/qard/contacts';
import { ContactRow, contactConfirmation } from './ContactRow';
import { CardSheet } from '@/components/qard/CardSheet';
import { RowText } from './RowFeedback';
import { RemovalPanel } from './RemovalPanel';
import { sameContact } from '@/lib/qard/contact-identity';
import { PlatformPicker, PlatformTile } from './PlatformPicker';
import { LinkEditorSheet } from './LinkEditorSheet';
import { findEditorPlatforms, overviewLinks } from '@/lib/qard/link-editor';
import { useRouter } from 'next/navigation';
import { useFeedback } from '@/components/qard/useFeedback';
import { haptic } from '@/lib/qard/haptics';
import { useState, useId, useRef, useEffect, useLayoutEffect } from 'react';
import * as motion from 'motion/react-m';
import {
  AnimatePresence,
  LazyMotion,
  domMax,
  useReducedMotion,
} from 'motion/react';
import { qardMotion, resizeTiming } from '@/lib/qard/motion';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  type Modifier,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import {
  ArrowRight,
  ArrowLeft,
  Loader2,
  Plus,
  Save,
  Search,
  Layers2,
  X,
  Check,
  ChevronDown,
  LayoutGrid,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  normalizeSocialUrl,
  normalizePhone,
  isSafePublicUrl,
  contactInputError,
  platformLabels,
} from '@/lib/qard/social';
import { SocialIcon } from '@/components/qard/SocialIcon';
import { socialLinkSchema } from '@/lib/qard/validation';
import type { Profile, SocialLink } from '@/types/database';

const followList: Modifier = ({
  transform,
  draggingNodeRect: row,
  containerNodeRect: list,
}) => ({
  ...transform,
  x: 0,
  y:
    row && list
      ? Math.max(
          list.top - row.top,
          Math.min(transform.y, list.bottom - row.bottom),
        )
      : transform.y,
});
const contactModifiers = [followList];
const contactSensors = [
  { sensor: PointerSensor, options: { activationConstraint: { distance: 4 } } },
  // TouchSensor defers preventDefault until activation, including on WebKit.
  {
    sensor: TouchSensor,
    options: { activationConstraint: { delay: 250, tolerance: 8 } },
  },
  {
    sensor: KeyboardSensor,
    options: { coordinateGetter: sortableKeyboardCoordinates },
  },
];

function contactInputType(platform: string) {
  if (platform === 'email') return 'email';
  if (platform === 'phone' || platform === 'whatsapp') return 'tel';
  if (['website', 'custom', 'discord', 'spotify'].includes(platform))
    return 'url';
  return 'text';
}
export type LinkDrafts = Map<
  string,
  {
    value: string;
    label: string;
    country: 'FR' | 'international';
  }
>;

export function LinksManager({
  profile,
  initialLinks,
  quick,
}: {
  quick?: {
    drafts: LinkDrafts;
    saved: (link: SocialLink) => void;
    close: () => void;
  };
  profile: Profile;
  initialLinks: SocialLink[];
}) {
  const [savedContact, setSavedContact] = useState<{
    id: string;
    action: keyof typeof contactConfirmation;
    name: string;
  } | null>(null);
  const reduced = useReducedMotion();
  const [sheetOpen, setSheetOpen] = useState(Boolean(quick));
  const [listMode, setListMode] = useState<'short' | 'open' | 'closing'>(
    'short',
  );
  const allLinks = listMode === 'open';
  const [catalogQuery, setCatalogQuery] = useState('');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [entryError, setEntryError] = useState('');
  const [organizing, setOrganizing] = useState(false);
  const [expandedContactId, setExpandedContactId] = useState<string | null>(
    null,
  );
  const saving = useRef(false);
  const dndId = useId();
  const reordering = useRef<SocialLink[] | null>(null);
  const lastMoved = useRef('');
  const [savingOrder, setSavingOrder] = useState(false);
  const ledger = useRef<HTMLDivElement>(null);
  const revealFrom = useRef(0);
  const pending = useRef(new Set<string>());
  const router = useRouter();
  const [legacyProfile, setLegacyProfile] = useState(profile);
  const [links, setLinks] = useState(() =>
    managedContacts(profile, initialLinks),
  );
  const drafts = useRef<LinkDrafts>(quick?.drafts ?? new Map());
  const [phoneCountry, setPhoneCountry] = useState<'FR' | 'international'>(
    'FR',
  );
  const [platform, setPlatform] = useState('instagram');
  const [choosing, setChoosing] = useState(true);
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const normalizedValue =
    ['phone', 'whatsapp'].includes(platform) && !/^https?:/.test(value)
      ? (normalizePhone(value, phoneCountry) ?? value)
      : value;
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const removalTrigger = useRef<HTMLButtonElement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const selectedContact = links.find((item) => item.id === pendingDeleteId);
  function cancelRemoval() {
    if (!deleting) {
      setPendingDeleteId(null);
      setDeleteError('');
    }
  }
  const [toast, flash] = useFeedback();
  const [removedMessage, confirmRemoval] = useFeedback();
  // Keep the new link first after the confirmation fades. Reordering
  // explicitly clears highlightedId, independently of this short cue.
  useEffect(() => {
    if (!savedContact) return;
    const timer = setTimeout(() => setSavedContact(null), 2150);
    return () => clearTimeout(timer);
  }, [savedContact]);
  function showList(open: boolean) {
    if (allLinks === open && listMode !== 'closing') return;
    revealFrom.current = ledger.current?.offsetHeight ?? 0;
    setListMode(open ? 'open' : reduced ? 'short' : 'closing');
  }
  useLayoutEffect(() => {
    const node = ledger.current;
    const height = revealFrom.current;
    revealFrom.current = 0;
    const fifth = node?.children[4] as HTMLElement | undefined;
    if (!node || !height || !fifth || reduced || listMode === 'short') return;
    const target = listMode === 'closing' ? fifth.offsetTop : node.offsetHeight;
    const animation = node.animate(
      [
        { height: height + 'px', overflow: 'clip' },
        { height: target + 'px', overflow: 'clip' },
      ],
      {
        ...resizeTiming,
        fill: listMode === 'closing' ? 'both' : 'backwards',
      },
    );
    if (listMode === 'closing') {
      animation.onfinish = () => setListMode('short');
    }
    return () => animation.cancel();
  }, [listMode, reduced]);
  useEffect(() => {
    // Merge a fresh server snapshot without clearing the current input draft.
    if (!reordering.current && !saving.current && !pending.current.size) {
      setLegacyProfile(profile);
      setLinks(managedContacts(profile, initialLinks));
    }
  }, [initialLinks, profile]);
  async function saveLink() {
    if (saving.current || busy || !value.trim()) return;
    if (reordering.current) {
      setEntryError(
        'Enregistrement de l’ordre en cours. Réessayez dans un instant.',
      );
      return;
    }
    setEntryError('');
    const inputError = contactInputError(platform, value);
    if (inputError) {
      setEntryError(inputError);
      return;
    }
    setSavedContact(null);
    const duplicate = links.find(
      (link) =>
        link.id !== editingId &&
        sameContact(
          link.platform,
          link.url,
          platform,
          normalizeSocialUrl(platform, normalizedValue),
        ),
    );
    if (duplicate) {
      setEntryError(
        'Ce lien est déjà ajouté sur votre Qard. Utilisez Modifier pour le mettre à jour.',
      );
      return;
    }
    saving.current = true;
    setBusy(true);
    const payload = {
      profile_id: profile.id,
      platform,
      label: label.trim(),
      url: normalizeSocialUrl(platform, normalizedValue),
      username: value.trim().length <= 80 ? value.trim().replace(/^@/, '') : '',
      position: editingId
        ? (links.find((item) => item.id === editingId)?.position ??
          links.length)
        : links.length,
      enabled: editingId
        ? (links.find((item) => item.id === editingId)?.enabled ?? true)
        : true,
    };
    if (
      ['phone', 'whatsapp'].includes(platform) &&
      !/^https?:/.test(value) &&
      !normalizePhone(value, phoneCountry)
    ) {
      setEntryError(
        'Vérifiez le numéro et l’indicatif du pays. France : 06… ou +33 6… ; autres pays : +indicatif…',
      );
      saving.current = false;
      setBusy(false);
      return;
    }
    const parsed = socialLinkSchema.safeParse(payload);
    if (!parsed.success) {
      setEntryError(parsed.error.issues[0]?.message ?? 'Lien invalide');
      saving.current = false;
      setBusy(false);
      return;
    }
    try {
      // Preserve an inherited coordinate when adding another account on the
      // same platform, rather than losing it on the next server snapshot.
      const inherited =
        !editingId &&
        links.find((item) => isInherited(item) && item.platform === platform);
      if (inherited) {
        const { data: promoted, error: promotionError } = await createClient()
          .from('qard_social_links')
          .insert({
            profile_id: profile.id,
            platform: inherited.platform,
            label: inherited.label,
            url: inherited.url,
            username: inherited.username,
            position: inherited.position,
            enabled: inherited.enabled,
          })
          .select()
          .single();
        if (promotionError || !promoted)
          throw promotionError ?? new Error('promotion');
        setLinks((current) =>
          current.map((item) =>
            item.id === inherited.id ? (promoted as SocialLink) : item,
          ),
        );
      }
      const query =
        editingId && !editingId.startsWith('profile-')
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
        drafts.current.delete(editingId ?? platform);
        setValue('');
        setLabel('');
        setEditingId(null);
        setChoosing(true);
        setSheetOpen(false);
        setCatalogQuery('');
        if (!editingId) setHighlightedId(data.id);
        setOrganizing(false);
        setExpandedContactId(null);
        haptic('success');
        if (quick) {
          quick.saved(data as SocialLink);
        } else
          setSavedContact({
            id: data.id,
            action: editingId ? 'edited' : 'added',
            name: platformLabels[platform] ?? 'Contact',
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
  function openSheet() {
    setSavedContact(null);
    haptic(sheetOpen ? 'selection' : 'soft');
    setSheetOpen(true);
  }
  function edit(link: SocialLink) {
    setExpandedContactId(null);
    if (saving.current || pending.current.has(link.id)) return;
    setEntryError('');
    setChoosing(false);
    openSheet();
    setPendingDeleteId(null);
    setEditingId(link.id);
    setPlatform(link.platform);
    const draft = drafts.current.get(link.id);
    setLabel(draft?.label ?? link.label ?? '');
    setValue(
      draft?.value ??
        (link.username ||
          (link.platform === 'email'
            ? link.url.replace(/^mailto:/i, '')
            : link.platform === 'phone'
              ? link.url.replace(/^tel:/i, '')
              : link.url)),
    );
  }
  function askRemoval(id: string) {
    if (reordering.current || pending.current.has(id)) return;
    haptic('selection');
    const origin = Array.from(ledger.current?.children ?? []).find(
      (node) => node.getAttribute('data-link-id') === id,
    );
    removalTrigger.current =
      origin?.querySelector<HTMLButtonElement>('.contact-line-tool') ?? null;
    setExpandedContactId(null);
    setDeleteError('');
    setSavedContact(null);
    flash('');
    setPendingDeleteId(id);
    confirmRemoval('');
  }
  async function remove(id: string) {
    if (pendingDeleteId !== id || reordering.current || pending.current.has(id))
      return;
    pending.current.add(id);
    setDeleting(true);
    setDeleteError('');
    try {
      const removed = links.find((item) => item.id === id);
      if (removed && removed.platform in legacyFields) {
        const field =
          legacyFields[removed.platform as keyof typeof legacyFields];
        const { error: legacyError } = await createClient()
          .from('qard_profiles')
          .update({ [field]: null })
          .eq('id', profile.id)
          .select('id')
          .single();
        if (legacyError) throw legacyError;
        setLegacyProfile((current) => ({ ...current, [field]: null }));
      }
      const { error } = id.startsWith('profile-')
        ? { error: null }
        : await createClient()
            .from('qard_social_links')
            .delete()
            .eq('id', id)
            .select('id')
            .single();
      if (error) throw error;
      // The sheet holds focus while the committed row closes. Never collapse on a failed write.
      const row = Array.from(ledger.current?.children ?? []).find(
        (node) => node.getAttribute('data-link-id') === id,
      );
      if (row?.animate && !reduced) {
        const exit = row.animate(
          [
            { height: row.clientHeight + 'px', opacity: 1, overflow: 'hidden' },
            { height: '0px', opacity: 0, overflow: 'hidden' },
          ],
          {
            duration: 245,
            easing: 'cubic-bezier(.22,.74,.18,1)',
            fill: 'forwards',
          },
        );
        await exit.finished.catch(() => undefined);
      }
      haptic('success');
      setLinks((current) => current.filter((item) => item.id !== id));
      setPendingDeleteId(null);
      setSavedContact((current) => (current?.id === id ? null : current));
      confirmRemoval('Supprimé');
      router.refresh();
    } catch {
      setDeleteError('Suppression impossible. Réessayez.');
    } finally {
      setDeleting(false);
      pending.current.delete(id);
    }
  }
  async function toggle(link: SocialLink) {
    if (reordering.current || pending.current.has(link.id)) return;
    pending.current.add(link.id);
    const enabled = !link.enabled;
    if (enabled && !isSafePublicUrl(link.platform, link.url)) {
      pending.current.delete(link.id);
      edit(link);
      setEntryError('Corrigez ce lien avant de l’afficher sur votre Qard.');
      return;
    }
    setSavedContact(null);
    flash('');
    setLinks((current) =>
      current.map((item) =>
        item.id === link.id ? { ...item, enabled } : item,
      ),
    );
    try {
      const { data: saved, error } = isInherited(link)
        ? await createClient()
            .from('qard_social_links')
            .insert({
              profile_id: profile.id,
              platform: link.platform,
              label: link.label,
              url: link.url,
              username: link.username,
              position: link.position,
              enabled,
            })
            .select()
            .single()
        : await createClient()
            .from('qard_social_links')
            .update({ enabled })
            .eq('id', link.id)
            .select()
            .single();
      if (error || !saved) throw error ?? new Error('missing');
      setLinks((current) =>
        current.map((item) =>
          item.id === link.id ? (saved as SocialLink) : item,
        ),
      );
      haptic('selection');
      setSavedContact({
        id: saved.id,
        action: enabled ? 'shown' : 'hidden',
        name: platformLabels[link.platform] ?? 'Contact',
      });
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
    if (
      saving.current ||
      pending.current.size ||
      !event.over ||
      event.active.id === event.over.id
    )
      return;
    // A freshly added link is shown first until the user chooses an order.
    const from = displayed.findIndex((item) => item.id === event.active.id);
    const to = displayed.findIndex((item) => item.id === event.over?.id);
    if (from < 0 || to < 0) return;
    const reordered = arrayMove(displayed, from, to).map((item, position) => ({
      ...item,
      position,
    }));
    const previous = reordering.current;
    if (previous?.every((item, i) => item.id === reordered[i]?.id)) return;
    lastMoved.current = String(event.active.id);
    setSavedContact(null);
    reordering.current = reordered;
    setHighlightedId(null);
    setLinks(reordered);
    // Tactile feedback marks the drop. Only the server confirms the save.
    haptic('light');
    // Let the next gesture start immediately. Serialize writes and coalesce
    // intermediate drops so a slower request can't restore an older order.
    if (previous) return;
    setSavingOrder(true);
    flash('');
    const supabase = createClient();
    const promoted = new Map<string, SocialLink>();
    let confirmed = links;
    try {
      while (reordering.current) {
        const requested: SocialLink[] = reordering.current;
        const order = requested.map((item) => ({
          ...item,
          id: promoted.get(item.id)?.id ?? item.id,
        }));
        const changes = order.filter(
          (item, index) =>
            isInherited(item) ||
            confirmed[index]?.id !== item.id ||
            confirmed[index].position !== index,
        );
        const results = await Promise.all(
          changes.map((item) =>
            isInherited(item)
              ? supabase
                  .from('qard_social_links')
                  .insert({
                    profile_id: profile.id,
                    platform: item.platform,
                    label: item.label,
                    url: item.url,
                    username: item.username,
                    enabled: item.enabled,
                    position: item.position,
                  })
                  .select()
                  .single()
              : supabase
                  .from('qard_social_links')
                  .update({ position: item.position })
                  .eq('id', item.id)
                  .select('id')
                  .single(),
          ),
        );
        results.forEach(({ data }, index) => {
          if (isInherited(changes[index]) && data)
            promoted.set(changes[index].id, data as SocialLink);
        });
        if (results.some(({ error }) => error)) throw new Error('order');
        confirmed = order.map((item) => promoted.get(item.id) ?? item);
        if (reordering.current === requested) break;
      }
      if (promoted.size) {
        setLinks(confirmed);
        setEditingId((id) => (id ? (promoted.get(id)?.id ?? id) : null));
      }
      const movedId = promoted.get(lastMoved.current)?.id ?? lastMoved.current;
      const moved = confirmed.find((item) => item.id === movedId);
      if (moved)
        setSavedContact({
          id: moved.id,
          action: 'ordered',
          name: platformLabels[moved.platform] ?? 'Contact',
        });
      router.refresh();
    } catch {
      flash('Ordre non confirmé. Vérifiez la connexion puis réessayez.');
      setLinks(confirmed.map((item) => promoted.get(item.id) ?? item));
      // Reconcile partial writes without blocking the next gesture on a read.
      if (navigator.onLine) router.refresh();
    } finally {
      reordering.current = null;
      setSavingOrder(false);
    }
  }
  const paperTail = useRef<HTMLDivElement>(null);
  const paperHeading = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const tail = paperTail.current;
    const heading = paperHeading.current;
    if (!tail || !heading) return;
    // Follow the search field's real height, including wrapping or text zoom.
    const measure = () => {
      // Layout offsets exclude the arrival slide: reading painted rectangles
      // could permanently retain its temporary vertical displacement.
      let edge = heading.offsetHeight + 6.5;
      let node: HTMLElement | null = heading;
      while (node && node !== tail) {
        edge += node.offsetTop;
        const parent = node.offsetParent as HTMLElement | null;
        if (parent && parent !== tail) edge += parent.clientTop;
        node = parent;
      }
      tail.style.setProperty('--links-paper-edge', `${edge}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(heading);
    return () => observer.disconnect();
  }, []);
  const visibleCount = publicContacts(legacyProfile, links).length;
  const hiddenCount = links.filter((link) => !link.enabled).length;
  const invalidCount = links.filter(
    (link) => link.enabled && !isSafePublicUrl(link.platform, link.url),
  ).length;
  const displayed = overviewLinks(links, highlightedId, true);
  const rows = listMode === 'short' ? displayed.slice(0, 4) : displayed;
  const renderContact = (link: (typeof displayed)[number]) => (
    <ContactRow
      key={link.id}
      link={link}
      onDelete={askRemoval}
      onToggle={toggle}
      onEdit={edit}
      organizing={organizing}
      sortable={links.length > 1}
      expanded={expandedContactId === link.id}
      confirmation={
        savedContact?.id === link.id ? savedContact.action : undefined
      }
      onExpand={(open) => {
        setExpandedContactId((current) =>
          open ? link.id : current === link.id ? null : current,
        );
      }}
    />
  );
  const searchResults = findEditorPlatforms(catalogQuery);
  const suggestions = catalogQuery.trim()
    ? searchResults
    : findEditorPlatforms('').filter(
        (item) => !links.some((link) => link.platform === item),
      );
  const quickPlatforms = catalogQuery.trim()
    ? suggestions.slice(0, 3)
    : ['email', 'youtube', 'whatsapp']
        .filter((item) =>
          suggestions.includes(item as (typeof suggestions)[number]),
        )
        .concat(
          suggestions.filter(
            (item) =>
              !['email', 'youtube', 'whatsapp', 'website'].includes(item),
          ),
        )
        .slice(0, 3);
  const otherPlatforms = searchResults.filter(
    (item) => !quickPlatforms.includes(item),
  );
  const existing = links.filter((link) => link.platform === platform);
  const sheetTitle = choosing
    ? 'Ajouter un lien'
    : `${editingId ? 'Modifier' : 'Ajouter'} ${platformLabels[platform] ?? 'un lien'}`;
  function rememberDraft() {
    // Don't overwrite the previous entry with the empty picker on remount.
    if (!choosing)
      drafts.current.set(editingId ?? platform, {
        value,
        label,
        country: phoneCountry,
      });
  }
  function choose(next: string) {
    if (saving.current) return;
    rememberDraft();
    setEditingId(null);
    const draft = drafts.current.get(next);
    setPhoneCountry(draft?.country ?? 'FR');
    setValue(draft?.value ?? '');
    setLabel(draft?.label ?? platformLabels[next] ?? '');
    setEntryError('');
    setPlatform(next);
    setChoosing(false);
    openSheet();
  }
  function closeSheet() {
    if (!saving.current) {
      rememberDraft();
      setSheetOpen(false);
    }
  }
  function workspace() {
    return (
      <div className="links-workspace">
        <header className="links-page-heading" data-workspace-arrival>
          <h1>Mes liens</h1>
          <p aria-live="polite" aria-atomic="true">
            <span className="links-counter">
              <span className="links-number" key={visibleCount}>
                {visibleCount}
              </span>{' '}
              {visibleCount === 1 ? 'lien visible' : 'liens visibles'}
            </span>
            {hiddenCount > 0 &&
              ` · ${hiddenCount} masqué${hiddenCount > 1 ? 's' : ''}`}
            {invalidCount > 0 && ` · ${invalidCount} à corriger`}
          </p>
        </header>
        <output className="links-announcement" aria-atomic="true">
          {savedContact &&
            [savedContact.name, contactConfirmation[savedContact.action]].join(
              ' · ',
            )}
        </output>
        <button
          type="button"
          className="links-add-button"
          data-workspace-arrival
          onClick={() => {
            setChoosing(true);
            openSheet();
            setCatalogQuery('');
            setEntryError('');
          }}
        >
          <Plus size={23} />
          <span>Ajouter un lien</span>
          <ArrowRight size={22} />
        </button>
        <section
          className="links-card links-on-card"
          data-workspace-arrival
          aria-labelledby={`${dndId}-heading`}
        >
          <header className="links-section-heading">
            <h2 id={`${dndId}-heading`}>
              <RowText mark message={removedMessage} reveal>
                Sur ma Qard
              </RowText>
            </h2>
            <button
              type="button"
              className="links-organize"
              aria-pressed={organizing}
              disabled={links.length < 2}
              onClick={() => {
                haptic('selection');
                setOrganizing((current) => !current);
                showList(true);
                setExpandedContactId(null);
                setPendingDeleteId(null);
              }}
            >
              <Layers2 size={17} />
              {organizing ? 'Terminer' : 'Organiser'}
            </button>
          </header>
          {(links.length > 1 || savingOrder || toast) && (
            <p className="links-organize-help" aria-live="polite">
              {savingOrder
                ? 'Enregistrement de l’ordre…'
                : toast || 'Maintenez un lien, puis faites-le glisser.'}
              {organizing && (
                <span className="links-keyboard-help">
                  {' '}
                  Au clavier, utilisez Espace puis les flèches. Validez avec
                  Espace ou annulez avec Échap.
                </span>
              )}
            </p>
          )}
          {links.length ? (
            <DndContext
              id={dndId}
              sensors={contactSensors}
              modifiers={contactModifiers}
              collisionDetection={closestCenter}
              accessibility={{
                screenReaderInstructions: {
                  draggable:
                    'Espace pour déplacer le contact, flèches pour choisir sa position, Espace pour valider, Échap pour annuler.',
                },
                announcements: {
                  onDragStart: ({ active }) =>
                    `${platformLabels[displayed.find((link) => link.id === active.id)?.platform ?? ''] ?? 'Contact'} sélectionné.`,
                  onDragOver: ({ over }) =>
                    over
                      ? `Position ${displayed.findIndex((link) => link.id === over.id) + 1} sur ${links.length}.`
                      : 'Hors de la liste.',
                  onDragEnd: ({ over }) =>
                    over
                      ? `Contact placé en position ${displayed.findIndex((link) => link.id === over.id) + 1}.`
                      : 'Déplacement annulé.',
                  onDragCancel: () => 'Déplacement annulé.',
                },
              }}
              onDragStart={() => {
                setSavedContact(null);
                setExpandedContactId(null);
                setPendingDeleteId(null);
                if (links.length > 4) showList(true);
                haptic('soft');
              }}
              onDragEnd={dragEnd}
            >
              <SortableContext
                items={rows.map((item) => item.id)}
                strategy={verticalListSortingStrategy}
              >
                <div
                  className="links-ledger"
                  ref={ledger}
                  data-organizing={organizing || undefined}
                  data-sortable={links.length > 1 || undefined}
                >
                  {/* Keep every sortable under one parent during a drag so
                      crossing row four preserves the node and its transform. */}
                  {rows.map(renderContact)}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <div className="links-empty">
              <p>Votre premier lien commence ici.</p>
              <button
                type="button"
                onClick={() => {
                  setChoosing(true);
                  openSheet();
                }}
              >
                Ajouter mon premier lien <ArrowRight size={17} />
              </button>
            </div>
          )}
          {links.length > 4 && (
            <Collapse open={!organizing}>
              <button
                className="links-see-all"
                type="button"
                aria-expanded={allLinks}
                onClick={() => {
                  haptic('selection');
                  showList(!allLinks);
                  setExpandedContactId(null);
                }}
              >
                <span>
                  {allLinks
                    ? 'Réduire la liste'
                    : `Voir les ${links.length} liens enregistrés`}
                </span>
                <ArrowRight size={21} />
              </button>
            </Collapse>
          )}
        </section>
        <div className="q-paper-tail links-paper-tail" ref={paperTail}>
          <LivingWave className="q-paper-wave" />
          <section
            className="links-card links-quick-add"
            data-workspace-arrival
            aria-labelledby={`${dndId}-quick`}
          >
            <header className="links-platform-heading" ref={paperHeading}>
              <h2 id={`${dndId}-quick`}>Ajouter une plateforme</h2>
              <label className="link-platform-search">
                <Search size={20} />
                <input
                  type="search"
                  value={catalogQuery}
                  onChange={(event) => setCatalogQuery(event.target.value)}
                  placeholder="Rechercher une plateforme"
                  aria-label="Rechercher une plateforme"
                />
              </label>
            </header>
            <div className="link-platform-grid">
              {quickPlatforms.map((item) => (
                <PlatformTile
                  key={item}
                  platform={item}
                  added={links.some((link) => link.platform === item)}
                  onChoose={choose}
                />
              ))}
              {otherPlatforms.length > 0 && (
                <button
                  type="button"
                  className="link-platform-tile links-platform-toggle"
                  aria-haspopup="dialog"
                  onClick={() => {
                    setChoosing(true);
                    openSheet();
                  }}
                >
                  <span className="link-platform-icon" aria-hidden="true">
                    <LivingBackground compact="icon" />
                    <LayoutGrid size={24} />
                  </span>
                  <span>
                    <strong>Tout voir</strong>
                  </span>
                  <ChevronDown size={17} />
                </button>
              )}
            </div>

            {catalogQuery.trim() && !searchResults.length && (
              <p className="links-no-result">
                Aucune plateforme trouvée.{' '}
                <button type="button" onClick={() => choose('custom')}>
                  Ajouter un autre lien
                </button>
              </p>
            )}
          </section>
        </div>
      </div>
    );
  }
  return (
    <LazyMotion features={domMax}>
      {!quick && workspace()}
      <AnimatePresence
        onExitComplete={() => {
          if (quick) quick.close();
          else if (removalTrigger.current) {
            const trigger = removalTrigger.current;
            removalTrigger.current = null;
            // Wait for the native dialog to release the rest of the page.
            requestAnimationFrame(() => {
              const focusTarget = trigger.isConnected
                ? trigger
                : (ledger.current?.querySelector<HTMLButtonElement>(
                    '.contact-line-tool',
                  ) ??
                  document.querySelector<HTMLButtonElement>(
                    '.links-add-button',
                  ));
              focusTarget?.focus({ preventScroll: true });
            });
          }
        }}
      >
        {selectedContact && (
          <CardSheet
            key="remove-contact"
            title="Supprimer ce contact ?"
            busy={deleting}
            onClose={cancelRemoval}
          >
            <RemovalPanel
              identity={platformLabels[selectedContact.platform] ?? 'Lien'}
              icon={
                <SocialIcon platform={selectedContact.platform} size={24} />
              }
              busy={deleting}
              error={deleteError}
              cancel={cancelRemoval}
              confirm={() => void remove(selectedContact.id)}
            >
              {selectedContact.username || selectedContact.url} ne figurera plus
              sur votre Qard.
            </RemovalPanel>
          </CardSheet>
        )}
        {sheetOpen && (
          <LinkEditorSheet
            key="link-editor"
            title={sheetTitle}
            busy={busy}
            catalog={choosing}
            onClose={closeSheet}
          >
            <motion.div
              key={choosing ? 'catalog' : `${platform}-${editingId ?? 'new'}`}
              initial={reduced ? false : { scale: 0.96, y: 16 }}
              style={{ transformOrigin: '50% 0' }}
              animate={{ scale: 1, y: 0 }}
              transition={{
                duration: reduced ? 0 : qardMotion.page,
                ease: qardMotion.ease,
              }}
            >
              <header
                className={`link-sheet-header ${!choosing ? 'has-platform' : ''}`}
              >
                {!choosing && (
                  <button
                    type="button"
                    className="link-sheet-back"
                    aria-label="Toutes les plateformes"
                    disabled={busy}
                    onClick={() => {
                      rememberDraft();
                      setChoosing(true);
                      setEntryError('');
                    }}
                  >
                    <ArrowLeft size={24} />
                  </button>
                )}
                {!choosing && (
                  <span className="link-sheet-platform">
                    <LivingBackground compact="icon" />
                    <SocialIcon platform={platform} size={29} />
                  </span>
                )}
                <h2 tabIndex={-1}>{sheetTitle}</h2>
                <button
                  type="button"
                  className={quick ? 'link-sheet-done' : 'link-sheet-close'}
                  aria-label="Fermer l’ajout de lien"
                  disabled={busy}
                  onClick={closeSheet}
                >
                  {quick ? 'Fermer' : <X size={25} />}
                </button>
              </header>
              <div className="link-sheet-scroll">
                {choosing ? (
                  <PlatformPicker
                    addedPlatforms={links.map((link) => link.platform)}
                    onChoose={choose}
                    query={catalogQuery}
                    onQueryChange={setCatalogQuery}
                  />
                ) : (
                  <form
                    className="link-entry-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void saveLink();
                    }}
                    aria-busy={busy}
                  >
                    {!editingId && existing.length > 0 && (
                      <>
                        <div className="link-existing-accounts">
                          {existing.map((link) => (
                            <div
                              key={link.id}
                              className="link-existing-account"
                            >
                              <span className="link-existing-check">
                                <Check size={18} />
                              </span>
                              <div>
                                <strong>Déjà sur votre Qard</strong>
                                <small>
                                  {link.username || link.url}
                                  {!link.enabled && ' · Masqué'}
                                </small>
                              </div>
                              <button type="button" onClick={() => edit(link)}>
                                Modifier
                              </button>
                            </div>
                          ))}
                        </div>
                        <h3>Ajouter un autre compte</h3>
                      </>
                    )}
                    {entryError && (
                      <p className="link-entry-error" role="alert">
                        {entryError}
                      </p>
                    )}
                    {['phone', 'whatsapp'].includes(platform) && (
                      <label>
                        Pays du numéro
                        <select
                          value={phoneCountry}
                          onChange={(event) =>
                            setPhoneCountry(
                              event.target.value as typeof phoneCountry,
                            )
                          }
                        >
                          <option value="FR">France (+33)</option>
                          <option value="international">
                            Autre pays (indicatif requis)
                          </option>
                        </select>
                      </label>
                    )}
                    <label>
                      {platform === 'email'
                        ? 'Adresse e-mail'
                        : ['phone', 'whatsapp'].includes(platform)
                          ? 'Numéro de téléphone'
                          : [
                                'website',
                                'custom',
                                'discord',
                                'spotify',
                              ].includes(platform)
                            ? 'Adresse du lien'
                            : `Identifiant ${platformLabels[platform]}`}
                      <input
                        disabled={busy}
                        type={contactInputType(platform)}
                        value={value}
                        onChange={(event) => {
                          setValue(event.target.value);
                          setEntryError('');
                        }}
                        placeholder={
                          platform === 'email'
                            ? 'vous@exemple.fr'
                            : ['phone', 'whatsapp'].includes(platform)
                              ? '+33…'
                              : [
                                    'website',
                                    'custom',
                                    'discord',
                                    'spotify',
                                  ].includes(platform)
                                ? 'https://…'
                                : '@votreidentifiant'
                        }
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        aria-invalid={Boolean(entryError)}
                        aria-describedby={`${dndId}-input-help`}
                        required
                        inputMode={
                          ['phone', 'whatsapp'].includes(platform)
                            ? 'tel'
                            : platform === 'email'
                              ? 'email'
                              : [
                                    'website',
                                    'custom',
                                    'discord',
                                    'spotify',
                                  ].includes(platform)
                                ? 'url'
                                : 'text'
                        }
                      />
                    </label>
                    <div className="link-entry-meta">
                      <small
                        id={`${dndId}-input-help`}
                        className="link-input-help"
                      >
                        {['phone', 'whatsapp'].includes(platform)
                          ? normalizePhone(value, phoneCountry)
                            ? `Numéro utilisé : ${normalizePhone(value, phoneCountry)}`
                            : 'Choisissez le pays ou saisissez le numéro avec +indicatif.'
                          : platform === 'discord'
                            ? 'Collez un lien discord.com ou discord.gg.'
                            : platform === 'spotify'
                              ? 'Collez le lien complet depuis Spotify.'
                              : ['email', 'website', 'custom'].includes(
                                    platform,
                                  )
                                ? 'Ce contact sera accessible depuis votre Qard.'
                                : 'Votre identifiant ou le lien complet de votre profil.'}
                      </small>

                      <button
                        disabled={!value || busy}
                        className="link-draft-discard"
                        type="button"
                        onClick={() => {
                          drafts.current.delete(editingId ?? platform);
                          setValue('');
                          setLabel(platformLabels[platform] ?? '');
                          setEntryError('');
                        }}
                      >
                        Effacer la saisie
                      </button>
                    </div>
                    <label>
                      Libellé (facultatif)
                      <input
                        disabled={busy}
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                        placeholder={platformLabels[platform]}
                      />
                    </label>
                    <button
                      type="submit"
                      className="link-entry-submit"
                      disabled={busy || !value.trim()}
                    >
                      {busy ? (
                        <Loader2 size={20} className="spin" />
                      ) : editingId ? (
                        <Save size={19} />
                      ) : (
                        <Plus size={20} />
                      )}{' '}
                      {busy
                        ? 'Enregistrement…'
                        : editingId
                          ? 'Enregistrer le lien'
                          : 'Ajouter le lien'}
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          </LinkEditorSheet>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}
