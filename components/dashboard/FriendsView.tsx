'use client';
import { RemovalPanel } from './RemovalPanel';
import { useFeedback } from '@/components/qard/useFeedback';
import { RowText, RowIcon } from './RowFeedback';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as motion from 'motion/react-m';
import {
  AnimatePresence,
  LazyMotion,
  domMax,
  useReducedMotion,
} from 'motion/react';
import { createPortal } from 'react-dom';
import { qardMotion } from '@/lib/qard/motion';
import {
  Ban,
  Check,
  QrCode,
  Ellipsis,
  Eye,
  Loader2,
  LockKeyhole,
  Search,
  UserRoundPlus,
  UsersRound,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { QardDialog } from '@/components/qard/QardDialog';
import { BannerScene } from '@/components/qard/BannerScene';
import { QardPreview } from '@/components/qard/QardPreview';
import { haptic } from '@/lib/qard/haptics';
import {
  friendSlug,
  type Friend,
  type FriendCommand,
  type Friends,
} from '@/lib/qard/friends';
import type { Profile, QardData } from '@/types/database';
import { NotificationSetting } from './FriendInbox';
import { FriendQR } from './FriendQR';
import { ActionSheet } from './ActionSheet';
import { DashboardHeader } from './DashboardHeader';
import s from './FriendsView.module.css';

type Sheet =
  | { kind: 'add' }
  | { kind: 'private' | 'manage' | 'remove' | 'block'; person: Friend };
type Preview = { id: string; card: QardData; origin: DOMRect; qr: boolean };
const labels = {
  invite: 'Invitation envoyée',
  accept: 'Acceptée',
  decline: 'Invitation refusée',
  cancel: 'Invitation annulée',
  block: 'Profil bloqué',
  unblock: 'Profil débloqué',
  remove: 'Ami retiré',
  enable: 'Partage activé',
  disable: 'Partage désactivé',
};
const normalize = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

async function request(command: FriendCommand, signal: AbortSignal) {
  const res = await fetch('/api/friends', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal,
    cache: 'no-store',
  });
  return (await res.json()) as
    | Friends
    | { card: QardData }
    | { error: string; code?: string };
}

export function FriendsView({
  profile,
  initialSlug,
}: {
  profile: Profile;
  initialSlug: string | null;
}) {
  const reduced = useReducedMotion();
  const search = useRef<HTMLInputElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [qrPending, setQrPending] = useState(false);
  const [book, setBook] = useState<Friends | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const preset = useRef(initialSlug);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [query, setQuery] = useState('');
  const [input, setInput] = useState(initialSlug ? '@' + initialSlug : '');
  const [busy, setBusy] = useState<FriendCommand | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(false);
  const [feedback, confirmRow] = useFeedback<{ id: string; text: string }>();
  const messageFor = (id: string) =>
    feedback && feedback.id === id ? feedback.text : '';
  const [notice, setNotice] = useState('');
  const active = useRef<AbortController | null>(null);
  const mutation = useRef(false);
  const queuedRead = useRef(false);
  const openId = useRef<{ id: string; slug: string } | null>(null);
  const closeCard = useCallback(() => {
    openId.current = null;
    setPreview(null);
  }, []);
  const run = useCallback(
    async function run(command: FriendCommand, origin?: DOMRect, qr = false) {
      const read = command.action === 'list';
      if (mutation.current || (read && active.current)) {
        // Coalesce invalidations without interrupting an invitation or a card lookup.
        if (read) queuedRead.current = true;
        return;
      }
      if (active.current) {
        queuedRead.current = true;
        active.current.abort();
      }
      const controller = new AbortController();
      active.current = controller;
      mutation.current = !read;
      const timeout = setTimeout(() => controller.abort(), 12000);
      if (!read) {
        setQrPending(qr);
        setBusy(command);
        confirmRow('');
        setNotice('');
        setError('');
        setRetry(false);
      }
      let refresh = false;
      try {
        const data = await request(command, controller.signal);
        if (controller !== active.current) return;
        if ('error' in data) {
          if (read) {
            closeCard();
            setBook(null);
            setSheet(null);
          }
          if (
            data.code === 'stale' ||
            data.code === 'unavailable' ||
            data.code === 'exists'
          ) {
            refresh = true;
            setSheet(null);
            setNotice(data.error);
            setQuery('');
          } else setError(data.error);
          if (!read) haptic('warning');
        } else if ('card' in data) {
          if (command.action === 'card' && origin) {
            haptic('soft');
            openId.current = { id: command.id, slug: data.card.profile.slug };
            setPreview({ id: command.id, card: data.card, origin, qr });
          }
        } else {
          setBook(data);
          if (read) {
            setSheet((old) => {
              if (!old || old.kind === 'add') return old;
              const latest = data.people.find((p) => p.id === old.person.id);
              return latest &&
                latest.status === old.person.status &&
                !(old.kind === 'private' && latest.available)
                ? { ...old, person: latest }
                : null;
            });
          }
          setError('');
          setRetry(false);
          window.dispatchEvent(
            new CustomEvent('qard:invitations-read', {
              detail: {
                user: profile.user_id,
                ids: data.people
                  .filter((p) => p.status === 'received')
                  .map((p) => p.id),
              },
            }),
          );
          if (preset.current && read) {
            const match = data.people.find((p) => p.slug === preset.current);
            if (!match && data.published) setSheet({ kind: 'add' });
            else if (match) {
              if (match.status === 'accepted') setQuery('@' + match.slug);
              setNotice(
                match.status === 'received'
                  ? 'Cette personne vous a déjà invité.'
                  : match.status === 'blocked'
                    ? 'Vous avez bloqué ce profil.'
                    : match.status === 'sent'
                      ? 'Invitation déjà envoyée.'
                      : 'Vous êtes déjà amis.',
              );
              setInput('');
            }
            preset.current = null;
          }
          if (
            openId.current &&
            !data.people.some(
              (p) =>
                p.id === openId.current?.id &&
                p.slug === openId.current.slug &&
                p.available,
            )
          ) {
            closeCard();
            setNotice('Cette carte n’est plus accessible depuis Amis.');
          }
          if (command.action !== 'list' && command.action !== 'card') {
            setSheet(null);
            const target =
              command.action === 'invite'
                ? data.people.find(
                    (p) => p.slug === friendSlug(command.slug).toLowerCase(),
                  )
                : 'id' in command
                  ? data.people.find((p) => p.id === command.id)
                  : undefined;
            const settings =
              command.action === 'enable' || command.action === 'disable';
            confirmRow({
              id: settings ? 'settings' : (target?.id ?? 'list'),
              text: labels[command.action],
            });
            if (command.action === 'invite' || command.action === 'accept') {
              setQuery('');
              setInput('');
              haptic('success');
            } else haptic('selection');
          }
        }
      } catch {
        if (controller !== active.current) return;
        closeCard();
        setRetry(true);
        setError(
          read
            ? 'Connexion interrompue. La liste n’a pas pu être actualisée.'
            : 'Connexion interrompue. Actualisez la liste pour vérifier le dernier changement.',
        );
        if (!read) haptic('error');
      } finally {
        clearTimeout(timeout);
        if (controller === active.current) {
          active.current = null;
          mutation.current = false;
          setBusy(null);
          setRefreshing(false);
          if (refresh || queuedRead.current) {
            queuedRead.current = false;
            void run({ action: 'list' });
          }
        }
      }
    },
    [closeCard, profile.user_id, confirmRow],
  );
  useEffect(() => {
    const reload = () => {
      if (!document.hidden) void run({ action: 'list' });
    };
    window.addEventListener('qard:invitations-changed', reload);
    reload();
    document.addEventListener('visibilitychange', reload);
    window.addEventListener('pageshow', reload);
    window.addEventListener('online', reload);
    return () => {
      window.removeEventListener('qard:invitations-changed', reload);
      document.removeEventListener('visibilitychange', reload);
      window.removeEventListener('pageshow', reload);
      window.removeEventListener('online', reload);
      active.current?.abort();
      active.current = null;
      queuedRead.current = false;
      mutation.current = false;
    };
  }, [run, profile]);
  useEffect(() => {
    if (!preview) return;
    const timer = setInterval(() => {
      if (!document.hidden) void run({ action: 'list' });
    }, 15000);
    return () => clearInterval(timer);
  }, [preview, run]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(
      () => setNotice(''),
      notice.length > 40 ? 3800 : 2400,
    );
    return () => clearTimeout(id);
  }, [notice]);

  function show(next: Sheet | null) {
    setError('');
    confirmRow('');
    setNotice('');
    preset.current = null;
    setSheet(next);
    if (next)
      haptic(
        next.kind === 'remove' || next.kind === 'block' ? 'selection' : 'soft',
      );
  }
  const people = book?.people ?? [];
  const accepted = people.filter((p) => p.status === 'accepted');
  const needle = normalize(friendSlug(query) || query)
    .replace(/^@/, '')
    .replace(/\s+/g, ' ');
  const visible = accepted.filter(
    (p) => !needle || normalize([p.name, p.slug].join(' ')).includes(needle),
  );
  const person = sheet && 'person' in sheet ? sheet.person : null;
  const published = book?.published ?? profile.published;
  const switchBusy = busy?.action === 'enable' || busy?.action === 'disable';
  const move = reduced ? false : ('position' as const);
  const timing = { duration: 0.3, ease: qardMotion.ease };
  const alert = error && (
    <div role="alert" className={s.alert}>
      {error}{' '}
      {(!sheet || retry) && (
        <button
          type="button"
          disabled={refreshing || !!busy}
          onClick={() => {
            setRefreshing(true);
            setSheet(null);
            void run({ action: 'list' });
          }}
        >
          {refreshing ? 'Actualisation…' : 'Actualiser'}
        </button>
      )}
    </div>
  );
  const add = (
    <button
      type="button"
      className={s.add}
      aria-label="Ajouter un ami"
      disabled={!!busy}
      onClick={() => show({ kind: 'add' })}
    >
      <RowIcon active={!!messageFor('list')}>
        <UserRoundPlus size={19} />
      </RowIcon>
      <RowText center message={messageFor('list')} reveal>
        Ajouter un ami
      </RowText>
    </button>
  );
  const groups = [
    ['received', 'Invitations reçues'],
    ['settings', 'Préférences Amis'],
    ['accepted', 'Mes amis'],
    ['sent', 'Invitations envoyées'],
    ['blocked', 'Profils bloqués'],
  ] as const;
  return (
    <div className={'account-page ' + s.page}>
      <DashboardHeader title="Amis" />
      <div className={s.actions} data-workspace-arrival>
        {published ? (
          add
        ) : (
          <Link className={s.add} href="/dashboard/editor#visibility">
            <RowText mark center message={messageFor('list')} reveal>
              Publier ma carte
            </RowText>
          </Link>
        )}
      </div>
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {notice && (
              <motion.output
                key={notice}
                className={s.notice}
                initial={reduced ? false : { y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.24, ease: qardMotion.ease }}
                exit={reduced ? { opacity: 0 } : { y: 6, opacity: 0 }}
              >
                {notice}
              </motion.output>
            )}
          </AnimatePresence>,
          document.body,
        )}
      {!sheet && alert}
      {!book && !error && (
        <output className={s.loading}>
          <Loader2 className="spin" size={18} />
          Chargement des amis…
        </output>
      )}
      {book && (
        <LazyMotion features={domMax}>
          <div className={s.book}>
            {groups.map(([status, title]) => {
              if (status === 'settings')
                return (
                  <motion.section
                    key={status}
                    layout={move}
                    transition={timing}
                    className={s.tools}
                    aria-label="Préférences Amis"
                  >
                    <div className={s.permission}>
                      <button
                        type="button"
                        role="switch"
                        aria-label="Montrer ma carte"
                        aria-checked={book.sharing}
                        aria-describedby="friends-info"
                        aria-busy={switchBusy}
                        disabled={!!busy || (!book.sharing && !published)}
                        onClick={() =>
                          void run({
                            action: book.sharing ? 'disable' : 'enable',
                          })
                        }
                      >
                        <RowIcon active={!!messageFor('settings')}>
                          <Eye size={20} />
                        </RowIcon>
                        <RowText message={messageFor('settings')}>
                          Montrer ma carte
                        </RowText>
                        <i aria-hidden="true">
                          {switchBusy && <Loader2 className="spin" size={15} />}
                        </i>
                      </button>
                      <p id="friends-info">
                        {!published
                          ? 'Carte masquée. Publiez-la pour envoyer ou accepter une invitation.'
                          : 'Autoriser mes amis à partager ma carte et son QR. Les liens déjà envoyés restent publics.'}
                      </p>
                    </div>
                    <NotificationSetting />
                  </motion.section>
                );
              const group =
                status === 'accepted'
                  ? accepted
                  : people.filter((p) => p.status === status);
              if (!group.length) return null;
              const rows = status === 'accepted' ? visible : group;
              return (
                <motion.section
                  layout={move}
                  transition={timing}
                  className={s.group}
                  key={status}
                  aria-label={title}
                >
                  <h2>
                    {title}{' '}
                    <span>
                      {status === 'accepted' && needle
                        ? rows.length + ' / '
                        : ''}
                      {group.length}
                    </span>
                  </h2>
                  {status === 'accepted' && (accepted.length >= 4 || query) && (
                    <div className={s.search}>
                      <Search size={18} />
                      <input
                        ref={search}
                        enterKeyHint="search"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        aria-label="Rechercher un ami"
                        placeholder="Nom, @identifiant ou lien Qard"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                      {query && (
                        <button
                          aria-label="Effacer la recherche"
                          onClick={() => {
                            setQuery('');
                            search.current?.focus();
                          }}
                        >
                          <X size={17} />
                        </button>
                      )}
                    </div>
                  )}
                  {!rows.length && (
                    <p aria-live="polite">
                      Aucun résultat. Essayez un nom, un @identifiant ou un lien
                      Qard.
                    </p>
                  )}
                  <ul className={s.rows}>
                    {rows.map((p) => {
                      const name = p.name || 'Profil masqué';
                      const pending = busy && 'id' in busy && busy.id === p.id;
                      const manage = () => show({ kind: 'manage', person: p });
                      return (
                        <motion.li
                          layout={rows.length <= 30 ? move : false}
                          transition={timing}
                          key={p.id}
                        >
                          <button
                            className={s.person}
                            data-friend-row
                            disabled={!!busy}
                            aria-haspopup="dialog"
                            aria-busy={!!pending && !qrPending}
                            onClick={(e) =>
                              p.available
                                ? void run(
                                    { action: 'card', id: p.id },
                                    e.currentTarget.getBoundingClientRect(),
                                  )
                                : p.status === 'accepted'
                                  ? show({ kind: 'private', person: p })
                                  : manage()
                            }
                          >
                            <RowIcon active={!!messageFor(p.id)}>
                              <span className={s.avatar}>
                                {p.avatar ? (
                                  <Image
                                    src={p.avatar}
                                    width={44}
                                    height={44}
                                    alt=""
                                  />
                                ) : (
                                  name[0]
                                )}
                              </span>
                            </RowIcon>
                            <span>
                              <strong>{name}</strong>
                              <small>
                                <RowText message={messageFor(p.id)} reveal>
                                  {status === 'accepted' && !p.available ? (
                                    <>
                                      <LockKeyhole size={12} /> Carte non
                                      partagée
                                    </>
                                  ) : p.slug ? (
                                    '@' + p.slug
                                  ) : (
                                    'Carte hors ligne'
                                  )}
                                </RowText>
                              </small>
                            </span>
                            {pending &&
                              !qrPending &&
                              busy.action === 'card' && (
                                <Loader2
                                  aria-label="Ouverture de la carte"
                                  size={18}
                                  className="spin"
                                />
                              )}
                          </button>
                          {p.available && (
                            <button
                              className={s.qrButton}
                              disabled={!!busy}
                              aria-haspopup="dialog"
                              aria-label={'QR code de ' + name}
                              aria-busy={!!pending && qrPending}
                              onClick={(e) =>
                                void run(
                                  { action: 'card', id: p.id },
                                  e.currentTarget.getBoundingClientRect(),
                                  true,
                                )
                              }
                            >
                              {pending && qrPending ? (
                                <Loader2
                                  size={20}
                                  className="spin"
                                  aria-label="Préparation du QR code"
                                />
                              ) : (
                                <QrCode size={21} />
                              )}
                            </button>
                          )}
                          {status === 'received' && p.slug && published && (
                            <button
                              disabled={!!busy}
                              className={s.accept}
                              aria-label={'Accepter ' + name}
                              onClick={() =>
                                void run({ action: 'accept', id: p.id })
                              }
                            >
                              {pending && busy.action === 'accept' ? (
                                <Loader2 size={19} className="spin" />
                              ) : (
                                <Check size={19} />
                              )}
                            </button>
                          )}
                          {status === 'sent' ? (
                            <button
                              className={s.cancel}
                              disabled={!!busy}
                              onClick={() =>
                                void run({ action: 'cancel', id: p.id })
                              }
                            >
                              {pending ? (
                                <Loader2 size={18} className="spin" />
                              ) : (
                                'Annuler'
                              )}
                            </button>
                          ) : (
                            <button
                              aria-label={'Options de ' + name}
                              disabled={!!busy}
                              className={s.more}
                              onClick={manage}
                            >
                              <Ellipsis size={20} />
                            </button>
                          )}
                        </motion.li>
                      );
                    })}
                  </ul>
                </motion.section>
              );
            })}
            {!accepted.length &&
              !people.some(
                (p) => p.status === 'received' || p.status === 'sent',
              ) && (
                <div className={s.empty}>
                  <UsersRound size={32} strokeWidth={1.6} />
                  <h2>Retrouvez vos proches</h2>
                  <p>
                    {published
                      ? 'Touchez « Ajouter un ami » et indiquez son @identifiant ou collez son lien Qard.'
                      : 'Publiez votre carte pour inviter un ami.'}
                  </p>
                </div>
              )}
          </div>
        </LazyMotion>
      )}
      <AnimatePresence>
        {sheet && (
          <ActionSheet
            key="options"
            title={
              sheet.kind === 'add'
                ? 'Ajouter un ami'
                : sheet.kind === 'remove'
                  ? 'Retirer cet ami ?'
                  : sheet.kind === 'block'
                    ? 'Bloquer ce profil ?'
                    : person?.name || 'Profil masqué'
            }
            onClose={() => show(null)}
            busy={!!busy}
          >
            <div className={s.sheet} data-step={sheet.kind} aria-busy={!!busy}>
              {sheet.kind === 'add' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run({ action: 'invite', slug: input });
                  }}
                >
                  <label>
                    Identifiant ou lien Qard
                    <input
                      value={input}
                      placeholder="@identifiant"
                      enterKeyHint="send"
                      aria-invalid={!!error}
                      aria-describedby="friend-hint"
                      maxLength={512}
                      required
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      onChange={(e) => {
                        setInput(e.target.value);
                        setError('');
                      }}
                    />
                  </label>
                  <p
                    id="friend-hint"
                    className={s.hint}
                    aria-live="polite"
                    data-error={!!error}
                  >
                    {error && !retry
                      ? error
                      : 'Votre ami verra votre nom, votre photo et votre @identifiant.'}
                  </p>
                  <button disabled={!!busy || !input.trim() || !published}>
                    {busy ? 'Envoi en cours…' : 'Envoyer l’invitation'}
                  </button>
                </form>
              )}
              {person && sheet.kind === 'private' && (
                <>
                  <p>
                    Cette personne ne partage pas sa carte ni son QR code. Vous
                    restez amis.
                  </p>
                  <button onClick={() => show(null)}>Compris</button>
                </>
              )}
              {person && sheet.kind === 'manage' && (
                <>
                  {person.slug && <p>@{person.slug}</p>}
                  {person.status === 'accepted' && !person.available && (
                    <p>Cette personne ne partage pas sa carte dans Amis.</p>
                  )}
                  {person.status === 'sent' && (
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        void run({ action: 'cancel', id: person.id })
                      }
                    >
                      {busy?.action === 'cancel' ? (
                        <Loader2
                          className="spin"
                          size={18}
                          aria-label="En cours"
                        />
                      ) : (
                        'Annuler l’invitation'
                      )}
                    </button>
                  )}
                  {person.status === 'received' && person.slug && published && (
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        void run({ action: 'accept', id: person.id })
                      }
                    >
                      {busy?.action === 'accept' ? (
                        <Loader2
                          className="spin"
                          size={18}
                          aria-label="En cours"
                        />
                      ) : (
                        'Accepter l’invitation'
                      )}
                    </button>
                  )}
                  {person.status === 'received' && (
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        void run({ action: 'decline', id: person.id })
                      }
                    >
                      {busy?.action === 'decline' ? (
                        <Loader2
                          className="spin"
                          size={18}
                          aria-label="En cours"
                        />
                      ) : (
                        'Refuser l’invitation'
                      )}
                    </button>
                  )}
                  {person.status === 'accepted' && (
                    <button
                      disabled={!!busy}
                      className={s.remove}
                      onClick={() => show({ kind: 'remove', person })}
                    >
                      Retirer de mes amis
                    </button>
                  )}
                  {person.status === 'blocked' ? (
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        void run({ action: 'unblock', id: person.id })
                      }
                    >
                      {busy?.action === 'unblock' ? (
                        <Loader2
                          className="spin"
                          size={18}
                          aria-label="En cours"
                        />
                      ) : (
                        'Débloquer'
                      )}
                    </button>
                  ) : (
                    <button
                      disabled={!!busy}
                      onClick={() => show({ kind: 'block', person })}
                    >
                      <Ban size={18} /> Bloquer
                    </button>
                  )}
                </>
              )}
              {person &&
                (sheet.kind === 'remove' || sheet.kind === 'block') && (
                  <RemovalPanel
                    identity={person.name || 'Ce profil'}
                    busy={!!busy}
                    action={sheet.kind === 'block' ? 'Bloquer' : 'Retirer'}
                    cancel={() => show({ kind: 'manage', person })}
                    confirm={() =>
                      void run({
                        action: sheet.kind === 'block' ? 'block' : 'remove',
                        id: person.id,
                      })
                    }
                  >
                    {sheet.kind === 'block'
                      ? 'Ce profil ne pourra plus vous inviter et sera retiré de vos amis.'
                      : 'Une nouvelle invitation sera nécessaire pour redevenir amis.'}
                  </RemovalPanel>
                )}
              {(sheet.kind !== 'add' || retry) && alert}
            </div>
          </ActionSheet>
        )}
        {preview?.qr && (
          <FriendQR
            key={'qr-' + preview.id}
            profile={preview.card.profile}
            close={closeCard}
          />
        )}
        {preview && !preview.qr && (
          <QardDialog
            key={preview.id}
            label={'Carte de ' + preview.card.profile.display_name}
            className="q-preview-dialog"
            pullToClose
            surfaceMotion
            compositorMotion
            prepareBeforeReveal
            origin={preview.origin}
            onClose={closeCard}
          >
            <div className="q-preview-layout">
              <BannerScene
                banner={preview.card.profile.banner_url}
                className="q-preview-surface"
              >
                <button
                  type="button"
                  className="q-preview-close"
                  aria-label="Fermer la carte"
                  onClick={() => {
                    haptic('soft');
                    closeCard();
                  }}
                >
                  <X size={22} />
                </button>
                <QardPreview data={preview.card} modalPreview />
              </BannerScene>
            </div>
          </QardDialog>
        )}
      </AnimatePresence>
    </div>
  );
}
