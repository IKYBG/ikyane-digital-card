'use client';
import { RemovalPanel } from './RemovalPanel';
import { RowText, RowIcon } from './RowFeedback';
import { useFeedback } from '@/components/qard/useFeedback';
import { useRef, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  ImagePlus,
  Plus,
  Images,
  Loader2,
  Trash2,
} from 'lucide-react';
import { haptic } from '@/lib/qard/haptics';
import {
  servicePrice,
  validServiceAmount,
  reorderServices,
  SERVICE_LIMIT,
  serviceInput,
  type Catalog,
  type Service,
} from '@/lib/qard/services';
import { CardSheet } from '@/components/qard/CardSheet';
import { ServicePhoto } from '@/components/qard/ServicePanel';
import s from './ServiceManager.module.css';

type Draft = Omit<Service, 'photo'> & { photo: string | null };
type Change = { items: Draft[]; visible: boolean };
function Switch({
  label,
  message,
  checked,
  disabled,
  toggle,
}: {
  label: string;
  message?: string;
  checked: boolean;
  disabled?: boolean;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      className={s.toggle}
      aria-label={label}
      aria-pressed={checked}
      disabled={disabled}
      onClick={toggle}
    >
      {message !== undefined ? (
        <RowText mark message={message} reveal>
          {label}
        </RowText>
      ) : (
        label
      )}
      <i aria-hidden />
    </button>
  );
}
function Row({
  item,
  message,
  disabled,
  edit,
}: {
  item: Service;
  message: string;
  disabled: boolean;
  edit: () => void;
}) {
  const reduced = useReducedMotion();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled,
    transition: {
      duration: reduced ? 0 : 280,
      easing: 'cubic-bezier(.22,.82,.22,1)',
    },
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={s.row}
      {...attributes}
      {...listeners}
      disabled={disabled}
      data-moving={isDragging || undefined}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: reduced ? 'none' : transition,
      }}
      onClick={edit}
      onContextMenu={(e) => e.preventDefault()}
    >
      <RowIcon active={!!message}>
        <ServicePhoto item={item} />
      </RowIcon>
      <span>
        <strong>{item.title}</strong>
        <small>
          <RowText message={message} reveal>
            {servicePrice(item)}
            {!item.enabled && ' · Masqué'}
          </RowText>
        </small>
      </span>
      <GripVertical size={18} aria-hidden />
    </button>
  );
}

// iOS can supply camera originals much larger than the request limit.
// Decode locally, retain the whole frame and release each object URL.
async function resize(source: File) {
  if (source.size > 32 * 1024 * 1024)
    throw new Error('Choisissez une photo de moins de 32 Mo.');
  if (!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(source.type))
    throw new Error('Choisissez une photo JPEG, PNG ou WebP.');
  const url = URL.createObjectURL(source);
  try {
    const img = new window.Image();
    img.src = url;
    await img.decode();
    if (
      source.size <= 3 * 1024 * 1024 &&
      img.width * img.height <= 40000000 &&
      /^image\/(jpeg|png|webp)$/i.test(source.type)
    )
      return source;
    const scale = Math.min(
      1,
      1440 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );
    if (!blob || blob.size > 3 * 1024 * 1024) throw new Error();
    return new File([blob], 'service.jpg', { type: blob.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Editor({
  optional,
  initial,
  busy,
  error,
  save,
  remove,
  close,
  stale,
}: {
  optional: boolean;
  initial: Draft;
  busy: boolean;
  error: string;
  save: (item: Draft, file?: File) => void;
  remove: () => void;
  close: () => void;
  stale: boolean;
}) {
  const [item, setItem] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [invalid, setInvalid] = useState<
    'title' | 'price' | 'photo' | 'form' | 'image'
  >();
  const previousPrice = useRef(initial.price);
  function flag(
    form: HTMLFormElement,
    field: 'title' | 'price' | 'photo' | 'form',
  ) {
    setInvalid(field);
    const input = form.elements.namedItem(field);
    if (input instanceof HTMLInputElement) input.focus();
  }

  const [photo, setPhoto] = useState<{ url: string; file: File }>();
  const [reading, setReading] = useState(false);
  const changed =
    Boolean(photo) || JSON.stringify(initial) !== JSON.stringify(item);
  const photoRequest = useRef(0);
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url);
    },
    [photo],
  );
  useEffect(
    () => () => {
      photoRequest.current++;
    },
    [],
  );
  async function choose(file?: File) {
    if (!file) return;
    const request = ++photoRequest.current;
    setReading(true);
    setInvalid(undefined);
    try {
      const resized = await resize(file);
      if (request === photoRequest.current)
        setPhoto({ url: URL.createObjectURL(resized), file: resized });
    } catch {
      if (request === photoRequest.current) setInvalid('image');
    } finally {
      if (request === photoRequest.current) setReading(false);
    }
  }
  return (
    <CardSheet
      title={
        discard
          ? 'Quitter sans enregistrer ?'
          : confirm
            ? 'Supprimer ce service ?'
            : initial.photo
              ? 'Modifier le service'
              : 'Ajouter un service'
      }
      onClose={() => {
        if (busy) return;
        if (confirm) {
          setConfirm(false);
          return;
        }
        if (discard) {
          setDiscard(false);
          return;
        }
        if (!stale && changed) {
          setDiscard(true);
          return;
        }
        close();
      }}
      busy={busy}
    >
      {discard ? (
        <div className={s.form}>
          <button
            type="button"
            className={s.save}
            onClick={() => setDiscard(false)}
          >
            Continuer la modification
          </button>
          <button type="button" className={s.remove} onClick={close}>
            Abandonner les modifications
          </button>
        </div>
      ) : confirm ? (
        <RemovalPanel
          identity={initial.title}
          busy={busy}
          disabled={stale}
          error={error}
          confirm={remove}
          cancel={() => setConfirm(false)}
        >
          Ce service et sa photo seront supprimés définitivement.
        </RemovalPanel>
      ) : (
        <form
          noValidate
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault();
            if (reading || busy) return;
            if (!photo && !item.photo) return flag(e.currentTarget, 'photo');
            if (!item.title.trim()) return flag(e.currentTarget, 'title');
            if (item.kind !== 'quote' && !validServiceAmount(item.price))
              return flag(e.currentTarget, 'price');
            const input = serviceInput.safeParse({
              ...item,
              photo: photo ? null : item.photo,
            });
            if (!input.success) {
              setInvalid('form');
              return;
            }
            setInvalid(undefined);
            save(input.data, photo?.file);
          }}
        >
          <fieldset disabled={busy || stale}>
            <label className={s.pick}>
              {photo ? (
                <Image
                  src={photo.url}
                  width={66}
                  height={66}
                  unoptimized
                  alt=""
                />
              ) : initial.photo ? (
                <ServicePhoto item={initial as Service} />
              ) : (
                <ImagePlus size={27} />
              )}
              {reading
                ? 'Préparation…'
                : initial.photo || photo
                  ? 'Changer la photo'
                  : 'Ajouter une photo'}
              <input
                type="file"
                name="photo"
                aria-invalid={invalid === 'photo' || invalid === 'image'}
                aria-describedby={
                  invalid === 'photo' || invalid === 'image'
                    ? 'photo-error'
                    : undefined
                }
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
                disabled={reading}
                onChange={(e) => {
                  void choose(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {(invalid === 'photo' || invalid === 'image') && (
              <p id="photo-error" role="alert">
                {invalid === 'image'
                  ? 'Impossible de lire cette image. Essayez un JPEG, PNG ou WebP de moins de 32 Mo.'
                  : 'Ajoutez une photo pour présenter ce service.'}
              </p>
            )}
            <label>
              Nom du service
              <input
                required
                maxLength={42}
                name="title"
                aria-invalid={invalid === 'title'}
                aria-describedby={
                  invalid === 'title' ? 'title-error' : undefined
                }
                value={item.title}
                placeholder="Portrait"
                onChange={(e) => {
                  if (invalid === 'title' && e.target.value.trim())
                    setInvalid(undefined);
                  setItem({ ...item, title: e.target.value });
                }}
              />
            </label>
            {invalid === 'title' && (
              <p id="title-error" role="alert">
                Ajoutez un nom à ce service.
              </p>
            )}
            <label>
              Description (facultative)
              <textarea
                value={item.info}
                maxLength={210}
                rows={2}
                placeholder="Ce qui est inclus…"
                onChange={(e) => setItem({ ...item, info: e.target.value })}
              />
            </label>
            <div className={s.price}>
              <label>
                Tarif
                <select
                  value={item.kind}
                  onChange={(e) => {
                    const kind = e.target.value as Service['kind'];
                    if (item.kind !== 'quote')
                      previousPrice.current = item.price;
                    if (kind === 'quote' && invalid === 'price')
                      setInvalid(undefined);
                    setItem({
                      ...item,
                      kind,
                      price: kind === 'quote' ? '' : previousPrice.current,
                    });
                  }}
                >
                  <option value="quote">Sur devis</option>
                  <option value="fixed">Prix fixe</option>
                  <option value="from">À partir de</option>
                </select>
              </label>
              {item.kind !== 'quote' && (
                <label>
                  Prix en €
                  <input
                    inputMode="decimal"
                    name="price"
                    aria-invalid={invalid === 'price'}
                    aria-describedby={
                      invalid === 'price' ? 'price-error' : undefined
                    }
                    maxLength={10}
                    placeholder="Ex. 150"
                    value={item.price}
                    onChange={(e) => {
                      if (
                        invalid === 'price' &&
                        validServiceAmount(e.target.value)
                      )
                        setInvalid(undefined);
                      setItem({ ...item, price: e.target.value });
                    }}
                    required
                  />
                </label>
              )}
            </div>
            {invalid === 'price' && (
              <p id="price-error" role="alert">
                Saisissez un prix comme 150 ou 149,90.
              </p>
            )}
            <Switch
              label="Visible dans mes services"
              checked={item.enabled}
              toggle={() => {
                setItem({ ...item, enabled: !item.enabled });
                haptic('selection');
              }}
            />
          </fieldset>
          {(invalid === 'form' || error) && (
            <p role="alert">
              {invalid === 'form'
                ? 'Vérifiez les informations du service.'
                : error}
            </p>
          )}
          {stale && (
            <button
              type="button"
              className={s.save}
              onClick={() => window.location.reload()}
            >
              Recharger la liste
            </button>
          )}
          {optional && !changed ? (
            <button
              type="button"
              className={s.save}
              disabled={reading || busy}
              onClick={() => {
                haptic('soft');
                close();
              }}
            >
              Passer cette étape
            </button>
          ) : (
            <button
              type="submit"
              className={s.save}
              disabled={reading || busy || stale}
            >
              {busy ? (
                <>
                  <Loader2 className="spin" size={18} />
                  Enregistrement…
                </>
              ) : (
                'Enregistrer'
              )}
            </button>
          )}
          {initial.photo && (
            <button
              type="button"
              className={s.remove}
              disabled={busy || stale}
              onClick={() => {
                haptic('selection');
                setConfirm(true);
              }}
            >
              <Trash2 size={16} />
              Supprimer le service
            </button>
          )}
        </form>
      )}
    </CardSheet>
  );
}

function emptyDraft(): Draft {
  return {
    id: crypto.randomUUID(),
    photo: null,
    title: '',
    info: '',
    price: '',
    kind: 'quote',
    enabled: true,
  };
}

export function ServiceManager({
  initial,
  published,
  quick,
}: {
  quick?: { saved: (catalog: Catalog) => void; close: () => void };
  initial: Catalog;
  published: boolean;
}) {
  const router = useRouter();
  const [feedback, confirmRow] = useFeedback<{ id: string; text: string }>();
  const messageFor = (id: string) =>
    feedback && feedback.id === id ? feedback.text : '';
  const [saved, setSaved] = useState(initial);
  const current = initial.revision > saved.revision ? initial : saved;
  const [pending, setPending] = useState<Catalog | null>(null);
  const [draft, setDraft] = useState<{ item: Draft; revision: number } | null>(
    () => (quick ? { item: emptyDraft(), revision: initial.revision } : null),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const writing = useRef(false);
  const { items, visible } = pending ?? current;
  const count = visible ? items.filter((i) => i.enabled).length : 0;
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 290, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: {
        start: ['Space'],
        cancel: ['Escape'],
        end: ['Space', 'Enter'],
      },
    }),
  );
  async function persist(change: Change, file?: File, movedId?: string) {
    if (writing.current) return;
    writing.current = true;
    confirmRow('');
    setError('');
    setBusy(true);
    if (!draft) setPending({ ...current, ...change } as Catalog);
    try {
      const body = new FormData();
      body.set(
        'catalog',
        JSON.stringify({
          ...change,
          revision: draft?.revision ?? current.revision,
        }),
      );
      if (file) body.set('file', file);
      const response = await fetch('/api/services', { method: 'POST', body });
      const result = await response.json();
      if (!response.ok) {
        setStale(response.status === 409);
        setError(result.error || 'Enregistrement impossible.');
        return;
      }
      setSaved(result);
      if (!quick) {
        if (draft) {
          const id = draft.item.id;
          const removed = !change.items.some((i) => i.id === id);
          confirmRow(
            removed
              ? { id: 'catalog', text: 'Service supprimé' }
              : {
                  id,
                  text: current.items.some((i) => i.id === id)
                    ? 'Service modifié'
                    : 'Service ajouté',
                },
          );
        } else if (movedId)
          confirmRow({ id: movedId, text: 'Ordre enregistré' });
        else
          confirmRow({
            id: 'catalog',
            text: change.visible ? 'Services affichés' : 'Services masqués',
          });
      }
      quick?.saved(result);
      setDraft(null);
      if (draft) haptic('success');
      router.refresh();
    } catch {
      setError(
        'Enregistrement non confirmé. Vérifiez votre connexion et réessayez.',
      );
    } finally {
      setBusy(false);
      setPending(null);
      writing.current = false;
    }
  }
  function edit(item?: Service) {
    if (busy || stale) return;
    haptic('soft');
    confirmRow('');
    setError('');
    setDraft({
      revision: current.revision,
      item: item ?? emptyDraft(),
    });
  }
  const editor = (
    <AnimatePresence onExitComplete={quick?.close}>
      {draft && (
        <Editor
          optional={Boolean(quick)}
          initial={draft.item}
          busy={busy}
          error={error}
          stale={stale}
          close={() => {
            setDraft(null);
            setError(stale ? error : '');
          }}
          save={(item, file) => {
            const next = items.some((i) => i.id === item.id)
              ? items.map((i) => (i.id === item.id ? item : i))
              : [...items, item];
            void persist({ items: next, visible }, file);
          }}
          remove={() =>
            void persist({
              items: items.filter((i) => i.id !== draft.item.id),
              visible,
            })
          }
        />
      )}
    </AnimatePresence>
  );
  if (quick) return editor;
  return (
    <div className={s.page} aria-busy={busy} data-workspace-arrival>
      <h1>Mes services</h1>
      <Switch
        label="Afficher sur ma Qard"
        message={messageFor('catalog')}
        checked={visible}
        disabled={busy || stale}
        toggle={() => {
          haptic('selection');
          void persist({ items, visible: !visible });
        }}
      />
      {!published && (
        <p>Votre Qard est masquée. Seul votre aperçu est visible.</p>
      )}
      {items.length > 0 ? (
        <>
          <div className={s.meta}>
            <span>Ordre d’affichage</span>
            <span>
              {count} visible{count !== 1 ? 's' : ''}
            </span>
          </div>
          <DndContext
            id="qard-services"
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={() => haptic('light')}
            onDragEnd={({ active, over }) => {
              if (!over || active.id === over.id) return;
              const sorted = reorderServices(
                items,
                items.findIndex((i) => i.id === active.id),
                items.findIndex((i) => i.id === over.id),
              );
              if (sorted === items) return;
              haptic('soft');
              void persist(
                { items: sorted, visible },
                undefined,
                String(active.id),
              );
            }}
          >
            <SortableContext
              items={items}
              strategy={verticalListSortingStrategy}
            >
              <div className={s.group}>
                {items.map((item) => (
                  <Row
                    key={item.id}
                    message={messageFor(item.id)}
                    item={item}
                    edit={() => edit(item)}
                    disabled={busy || stale}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          <p>
            {!visible
              ? 'Vos services restent enregistrés et masqués.'
              : !count
                ? 'Ouvrez un service pour le rendre visible.'
                : items.length > 1
                  ? 'Maintenez un service pour le déplacer.'
                  : 'Touchez le service pour le modifier.'}
          </p>
        </>
      ) : (
        <div className={s.empty}>
          <Images size={35} />
          <h2>Présentez votre travail</h2>
          <p>
            Ajoutez une photo, un nom et un tarif. Vos services apparaîtront à
            côté de votre profil.
          </p>
        </div>
      )}
      {error && !draft && <p role="alert">{error}</p>}
      {stale && !draft ? (
        <button className={s.save} onClick={() => window.location.reload()}>
          Recharger la liste
        </button>
      ) : items.length < SERVICE_LIMIT ? (
        <button
          type="button"
          className={s.add}
          disabled={busy}
          onClick={() => edit()}
        >
          <Plus size={20} />
          Ajouter un service
        </button>
      ) : (
        <p>
          {SERVICE_LIMIT} services sur {SERVICE_LIMIT}
        </p>
      )}
      {editor}
    </div>
  );
}
