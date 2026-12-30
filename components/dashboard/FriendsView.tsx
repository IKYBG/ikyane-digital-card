'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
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
import type { Friend, FriendCommand, Friends } from '@/lib/qard/friends';
import type { Profile, QardData } from '@/types/database';
import { NotificationSetting } from './FriendInbox';
import { FriendQR } from './FriendQR';
import { ActionSheet } from './ActionSheet';
import { DashboardHeader } from './DashboardHeader';
import s from './FriendsView.module.css';

type Sheet =
  | { kind: 'add' }
  | { kind: 'manage' | 'remove' | 'block'; person: Friend };
type Preview = { id: string; card: QardData; origin: DOMRect; qr: boolean };
const labels = {
  invite: 'Invitation envoyée.',
  accept: 'Invitation acceptée.',
  decline: 'Invitation refusée.',
  cancel: 'Invitation annulée.',
  block: 'Profil bloqué.',
  unblock: 'Profil débloqué.',
  remove: 'Ami retiré.',
  enable: 'Vos amis peuvent maintenant montrer votre carte.',
  disable: 'Votre carte n’est plus accessible depuis Amis.',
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
  const [book, setBook] = useState<Friends | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const preset = useRef(initialSlug);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [query, setQuery] = useState('');
  const [input, setInput] = useState(initialSlug ? '@' + initialSlug : '');
  const [busy, setBusy] = useState<FriendCommand | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(false);
  const [notice, setNotice] = useState('');
  const active = useRef<AbortController | null>(null);
  const mutation = useRef(false);
  const openId = useRef<{ id: string; slug: string } | null>(null);
  const closeCard = useCallback(() => {
    openId.current = null;
    setPreview(null);
  }, []);
  const run = useCallback(
    async function run(command: FriendCommand, origin?: DOMRect, qr = false) {
      const read = command.action === 'list';
      if (mutation.current) return;
      active.current?.abort();
      const controller = new AbortController();
      active.current = controller;
      mutation.current = !read;
      const timeout = setTimeout(() => controller.abort(), 12000);
      if (!read) {
        setBusy(command);
        setNotice('');
      }
      setError('');
      setRetry(false);
      let refresh = false;
      try {
        const data = await request(command, controller.signal);
        if (controller !== active.current) return;
        if ('error' in data) {
          if (read) {
            closeCard();
            setBook(null);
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
            setNotice(labels[command.action]);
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
          'Connexion interrompue. Actualisez la liste pour vérifier le dernier changement.',
        );
        if (!read) haptic('error');
      } finally {
        clearTimeout(timeout);
        if (controller === active.current) {
          active.current = null;
          mutation.current = false;
          setBusy(null);
          if (refresh) void run({ action: 'list' });
        }
      }
    },
    [closeCard, profile.user_id],
  );
  useEffect(() => {
    const reload = () => {
      if (!document.hidden) void run({ action: 'list' });
    };
    const changed = () => {
      if (!active.current) reload();
    };
    window.addEventListener('qard:invitations-changed', changed);
    reload();
    document.addEventListener('visibilitychange', reload);
    window.addEventListener('pageshow', reload);
    window.addEventListener('online', reload);
    return () => {
      window.removeEventListener('qard:invitations-changed', changed);
      document.removeEventListener('visibilitychange', reload);
      window.removeEventListener('pageshow', reload);
      window.removeEventListener('online', reload);
      active.current?.abort();
      active.current = null;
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
    const id = setTimeout(() => setNotice(''), 4200);
    return () => clearTimeout(id);
  }, [notice]);

  function show(next: Sheet | null) {
    setError('');
    setNotice('');
    preset.current = null;
    setSheet(next);
    if (next) haptic('soft');
  }
  const people = book?.people ?? [];
  const accepted = people.filter((p) => p.status === 'accepted');
  const needle = normalize(query).replace(/^@/, '');
  const visible = accepted.filter(
    (p) => !needle || normalize([p.name, p.slug].join(' ')).includes(needle),
  );
  const person = sheet && 'person' in sheet ? sheet.person : null;
  const published = book?.published ?? profile.published;
  const alert = error && (
    <div role="alert" className={s.alert}>
      {error}{' '}
      {(!sheet || retry) && (
        <button
          type="button"
          onClick={() => {
            setSheet(null);
            void run({ action: 'list' });
          }}
        >
          Actualiser
        </button>
      )}
    </div>
  );
  const add = (
    <button
      type="button"
      className={s.add}
      disabled={!!busy}
      onClick={() => show({ kind: 'add' })}
    >
      <UserRoundPlus size={19} />
      Ajouter un ami
    </button>
  );
  const groups = [
    ['received', 'Invitations reçues'],
    ['accepted', 'Mes amis'],
    ['sent', 'Invitations envoyées'],
    ['blocked', 'Profils bloqués'],
  ] as const;
  return (
    <div className={'account-page ' + s.page}>
      <DashboardHeader title="Amis" />
      <section className={s.tools} data-workspace-arrival>
        {published ? (
          add
        ) : (
          <Link className={s.add} href="/dashboard/editor#visibility">
            Publier ma carte
          </Link>
        )}
        <div className={s.permission}>
          <button
            type="button"
            role="switch"
            aria-checked={book?.sharing ?? false}
            aria-describedby="friends-info"
            disabled={!book || !!busy || (!book.sharing && !published)}
            onClick={() =>
              void run({ action: book?.sharing ? 'disable' : 'enable' })
            }
          >
            <Eye size={20} /> Montrer ma carte <i aria-hidden="true" />
          </button>
          <p id="friends-info">
            {!published
              ? 'Carte masquée. Publiez-la pour envoyer ou accepter une invitation.'
              : 'Vos amis pourront montrer votre carte et partager son QR code. Les liens déjà partagés restent publics.'}
          </p>
        </div>
        <NotificationSetting />
      </section>
      {!sheet && alert}
      <output className={s.notice}>{notice}</output>
      {!book && !error && (
        <output className={s.loading}>
          <Loader2 className="spin" size={18} />
          Chargement des amis…
        </output>
      )}
      {book && (
        <div data-workspace-arrival>
          {!accepted.length &&
            !people.some(
              (p) => p.status === 'received' || p.status === 'sent',
            ) && (
              <div className={s.empty}>
                <UsersRound size={32} strokeWidth={1.6} />
                <h2>Retrouvez vos proches</h2>
                <p>
                  Invitez quelqu’un avec son @identifiant ou son lien Qard. Une
                  fois l’invitation acceptée, vous pourrez montrer sa carte si
                  cette personne l’autorise.
                </p>
              </div>
            )}
          {groups.map(([status, title]) => {
            const group =
              status === 'accepted'
                ? accepted
                : people.filter((p) => p.status === status);
            if (!group.length) return null;
            const rows = status === 'accepted' ? visible : group;
            return (
              <section className={s.group} key={status} aria-label={title}>
                <h2>
                  {title} <span>{group.length}</span>
                </h2>
                {status === 'accepted' && (accepted.length >= 4 || query) && (
                  <div className={s.search}>
                    <Search size={18} />
                    <input
                      aria-label="Rechercher un ami"
                      placeholder="Nom ou @identifiant"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {query && (
                      <button
                        aria-label="Effacer la recherche"
                        onClick={() => setQuery('')}
                      >
                        <X size={17} />
                      </button>
                    )}
                  </div>
                )}
                {!rows.length && (
                  <p>Aucun ami trouvé. Essayez son identifiant.</p>
                )}
                <ul className={s.rows}>
                  {rows.map((p) => {
                    const name = p.name || 'Profil masqué';
                    const pending = busy && 'id' in busy && busy.id === p.id;
                    const manage = () => show({ kind: 'manage', person: p });
                    return (
                      <li key={p.id}>
                        <button
                          className={s.person}
                          disabled={!!busy}
                          aria-haspopup="dialog"
                          onClick={(e) =>
                            p.available
                              ? void run(
                                  { action: 'card', id: p.id },
                                  e.currentTarget.getBoundingClientRect(),
                                )
                              : manage()
                          }
                        >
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
                          <span>
                            <strong>{name}</strong>
                            <small>
                              {status === 'accepted' && !p.available ? (
                                <>
                                  <LockKeyhole size={12} /> Carte non partagée
                                </>
                              ) : p.slug ? (
                                '@' + p.slug
                              ) : (
                                'Carte hors ligne'
                              )}
                            </small>
                          </span>
                          {pending && <Loader2 size={18} className="spin" />}
                        </button>
                        {p.available && (
                          <button
                            className={s.qrButton}
                            disabled={!!busy}
                            aria-haspopup="dialog"
                            aria-label={'QR code de ' + name}
                            onClick={(e) =>
                              void run(
                                { action: 'card', id: p.id },
                                e.currentTarget.getBoundingClientRect(),
                                true,
                              )
                            }
                          >
                            <QrCode size={21} />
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
                            <Check size={19} />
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
                            Annuler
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
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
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
            <div className={s.sheet}>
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
                  <p>
                    Votre nom, votre photo et votre identifiant seront visibles
                    dans l’invitation.
                  </p>
                  <button disabled={!!busy || !input.trim() || !published}>
                    {busy ? 'Envoi en cours…' : 'Envoyer l’invitation'}
                  </button>
                </form>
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
                      Annuler l’invitation
                    </button>
                  )}
                  {person.status === 'received' && person.slug && published && (
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        void run({ action: 'accept', id: person.id })
                      }
                    >
                      Accepter l’invitation
                    </button>
                  )}
                  {person.status === 'received' && (
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        void run({ action: 'decline', id: person.id })
                      }
                    >
                      Refuser l’invitation
                    </button>
                  )}
                  {person.status === 'accepted' && (
                    <button
                      disabled={!!busy}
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
                      Débloquer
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
                  <>
                    <p>
                      {person.name ?? 'Ce profil'}{' '}
                      {sheet.kind === 'block'
                        ? 'ne pourra plus vous inviter. Votre relation sera supprimée.'
                        : 'disparaîtra de votre liste. Une nouvelle invitation sera nécessaire pour vous reconnecter.'}
                    </p>
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        void run({
                          action: sheet.kind === 'block' ? 'block' : 'remove',
                          id: person.id,
                        })
                      }
                    >
                      {sheet.kind === 'block' ? 'Bloquer' : 'Retirer'}
                    </button>
                    <button disabled={!!busy} onClick={() => show(null)}>
                      Annuler
                    </button>
                  </>
                )}
              {alert}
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
