'use client';
import { RowText, RowIcon } from './RowFeedback';
import { useFeedback } from '@/components/qard/useFeedback';
import { haptic } from '@/lib/qard/haptics';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ActionSheet } from './ActionSheet';
import { Disclosure } from './Disclosure';
import { authErrorMessage } from '@/lib/auth/errors';
import { Download, Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { getPublicProfileUrl } from '@/lib/qard/url';
import { slugSchema } from '@/lib/qard/validation';
import type { Profile } from '@/types/database';

export function SettingsForm({
  profile,
  accountEmail,
}: {
  profile: Profile;
  accountEmail: string;
}) {
  const router = useRouter();
  const [leavingHref, setLeavingHref] = useState<string | null>(null);
  const discarding = useRef(false);
  const [slug, setSlug] = useState(profile.slug);
  const [email, setEmail] = useState(accountEmail);
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [statusScope, setStatusScope] = useState<
    'profile' | 'account' | 'delete'
  >('profile');
  const [statusTone, setStatusTone] = useState<'success' | 'error' | 'loading'>(
    'success',
  );
  const [busy, setBusy] = useState<'profile' | 'account' | 'delete' | null>(
    null,
  );
  const [slugState, setSlugState] = useState('');
  const [deleteText, setDeleteText] = useState('');
  const slugRequest = useRef(0);
  const [savedProfile, setSavedProfile] = useState({
    slug: profile.slug,
  });
  const [savedEmail, setSavedEmail] = useState(accountEmail);
  const profileDirty = slug !== savedProfile.slug;
  const [reveal, setReveal] = useState(false);
  const accountDirty = email !== savedEmail || Boolean(password);
  const [addressSaved, confirmAddress] = useFeedback();
  const [passwordSaved, confirmPassword] = useFeedback();
  const [pendingEmail, setPendingEmail] = useState(false);
  const [emailSent, confirmEmail] = useFeedback();
  useEffect(() => {
    if (!profileDirty && !accountDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!discarding.current) {
        event.preventDefault();
        // oxlint-disable-next-line typescript/no-deprecated -- older browsers also require returnValue for the native reload safeguard.
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    // Same-document navigation has the same draft boundary as a reload.
    const navigate = (event: MouseEvent) => {
      const target = event.target as Element;
      const link = target.closest('a[href]');
      if (
        !link ||
        link.hasAttribute('download') ||
        link.getAttribute('href')?.startsWith('#') ||
        link.getAttribute('target') === '_blank' ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      if (!discarding.current) {
        event.preventDefault();
        event.stopPropagation();
        setLeavingHref(link.getAttribute('href'));
      }
    };
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', navigate, true);
    };
  }, [profileDirty, accountDirty]);
  useEffect(() => {
    const controller = new AbortController();
    const request = ++slugRequest.current;
    const timer = setTimeout(async () => {
      const parsed = slugSchema.safeParse(slug);
      if (!parsed.success) return setSlugState(parsed.error.issues[0].message);
      if (parsed.data === savedProfile.slug) return setSlugState('Disponible');
      try {
        const response = await fetch(
          `/api/slugs/${encodeURIComponent(parsed.data)}`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error('slug-check');
        const result = await response.json();
        if (request === slugRequest.current)
          setSlugState(
            result.available
              ? 'Disponible'
              : (result.error ?? 'Cet identifiant est pris.'),
          );
      } catch (error) {
        if (
          !(error instanceof DOMException && error.name === 'AbortError') &&
          request === slugRequest.current
        )
          setSlugState('Vérification indisponible');
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [slug, savedProfile.slug]);
  async function saveProfile() {
    if (busy || !profileDirty) return;
    setStatusScope('profile');
    const parsed = slugSchema.safeParse(slug);
    if (!parsed.success || slugState !== 'Disponible') {
      setStatusTone('error');
      return setStatus(
        parsed.success ? slugState : parsed.error.issues[0].message,
      );
    }
    setBusy('profile');
    try {
      setStatusTone('loading');
      setStatus('');
      if (parsed.data !== savedProfile.slug) {
        const response = await fetch('/api/profile/slug', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ slug: parsed.data }),
        });
        if (!response.ok) {
          setBusy(null);
          setStatusTone('error');
          return setStatus((await response.json()).error);
        }
      }
      setStatusTone('success');
      haptic('success');
      confirmAddress('Adresse enregistrée');
      setSlug(parsed.data);
      setSavedProfile({ slug: parsed.data });
      setBusy(null);
      router.refresh();
    } catch {
      setStatusTone('error');
      setStatus(
        'Enregistrement impossible. Votre saisie est conservée. Réessayez.',
      );
    } finally {
      setBusy(null);
    }
  }
  async function saveAccount() {
    if (busy || !accountDirty) return;
    setStatusScope('account');
    if (!email.trim()) {
      setStatusTone('error');
      return setStatus('Indiquez une adresse e-mail valide.');
    }
    setBusy('account');
    try {
      setStatusTone('loading');
      setStatus('');
      const changes: { email?: string; password?: string } = {};
      if (email !== savedEmail) changes.email = email;
      if (password) changes.password = password;
      const { error } = await createClient().auth.updateUser(changes);
      setStatusTone(error ? 'error' : 'success');
      setStatus(error ? authErrorMessage(error) : '');
      if (!error) {
        haptic('success');
        if (changes.email) {
          setPendingEmail(true);
          confirmEmail('E-mail envoyé');
        }
        if (changes.password) confirmPassword('Mot de passe modifié');
        setPassword('');
        setReveal(false);
        setSavedEmail(email);
      }
    } catch {
      setStatusTone('error');
      setStatus(
        'Enregistrement impossible. Votre saisie est conservée. Réessayez.',
      );
    } finally {
      setBusy(null);
    }
  }
  async function removeAccount() {
    if (busy || deleteText !== 'SUPPRIMER') return;
    setStatusScope('delete');
    setBusy('delete');
    try {
      setStatusTone('loading');
      setStatus('');
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ confirmation: deleteText }),
      });
      if (response.status === 202) {
        setDeleteText('');
        setStatusTone('error');
        return setStatus(
          'Votre carte est masquée. La suppression reste incomplète. Réessayez ou écrivez à skylone.off@gmail.com.',
        );
      }
      if (response.status !== 204) {
        setBusy(null);
        setStatusTone('error');
        return setStatus(
          response.status === 503
            ? 'La suppression est suspendue par précaution. Réessayez plus tard.'
            : 'Reconnectez-vous sur cet appareil, puis réessayez.',
        );
      }
      window.location.replace('/');
    } catch {
      setStatusTone('error');
      setStatus('Suppression non confirmée. Reconnectez-vous pour vérifier.');
    } finally {
      setBusy(null);
    }
  }
  function notice(scope: typeof statusScope) {
    return status && statusScope === scope ? (
      <output
        className={`qsettings-notice ${statusTone === 'error' ? 'is-error' : ''}`}
        aria-live="polite"
      >
        {status}
      </output>
    ) : null;
  }
  return (
    <div
      className="qsettings"
      data-guard-return={profileDirty || accountDirty || undefined}
    >
      <AnimatePresence>
        {leavingHref && (
          <ActionSheet
            title="Garder vos changements ?"
            onClose={() => setLeavingHref(null)}
          >
            <p>
              Votre saisie n’est pas encore enregistrée. Restez ici pour
              l’enregistrer, ou quittez les paramètres sans la conserver.
            </p>
            <div className="card-decision">
              <button
                type="button"
                className="card-primary"
                onClick={() => setLeavingHref(null)}
              >
                Continuer mes réglages
              </button>
              <button
                type="button"
                className="card-cancel"
                onClick={() => {
                  discarding.current = true;
                  const href = leavingHref;
                  setLeavingHref(null);
                  router.push(href);
                }}
              >
                Quitter sans enregistrer
              </button>
            </div>
          </ActionSheet>
        )}
      </AnimatePresence>
      <form
        className="qsettings-profile"
        onSubmit={(event) => {
          event.preventDefault();
          void saveProfile();
        }}
        aria-busy={busy === 'profile'}
      >
        <header>
          <h2>Adresse de votre Qard</h2>
          <p>
            Pour votre nom et vos informations,{' '}
            <Link scroll={false} href="/dashboard/editor">
              modifier mon identité
            </Link>
            .
          </p>
        </header>
        <label>
          Adresse de votre carte
          <div className="qsettings-address">
            <RowIcon active={!!addressSaved}>/u/</RowIcon>
            <input
              aria-label="Identifiant de votre carte"
              value={slug}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => {
                const next = e.target.value.toLowerCase();
                if (next === slug) return;
                ++slugRequest.current;
                confirmAddress('');
                if (statusScope === 'profile') setStatus('');
                setSlugState('Vérification…');
                setSlug(next);
              }}
              disabled={busy !== null}
              required
            />
          </div>
          <small className={slugState === 'Disponible' ? 'is-available' : ''}>
            <RowText message={addressSaved}>
              {busy === 'profile'
                ? 'Enregistrement…'
                : profileDirty
                  ? slugState
                  : 'Adresse actuelle'}
            </RowText>
          </small>
        </label>
        <p className="qsettings-url">{getPublicProfileUrl(slug)}</p>
        <p className="qsettings-hint">
          Vos anciens liens et QR codes resteront valides.
        </p>
        <button
          type="submit"
          className="button qsettings-save"
          aria-busy={busy === 'profile'}
          disabled={
            busy !== null || !profileDirty || slugState !== 'Disponible'
          }
        >
          <RowText center message={busy === 'profile' ? 'Enregistrement…' : ''}>
            Enregistrer les changements
          </RowText>
        </button>
        {notice('profile')}
      </form>
      <Disclosure
        title="Connexion et sécurité"
        description="Votre e-mail et votre mot de passe"
      >
        <form
          className="qsettings-fields"
          onSubmit={(event) => {
            event.preventDefault();
            void saveAccount();
          }}
          aria-busy={busy === 'account'}
        >
          <label>
            <RowText mark message={emailSent}>
              E-mail de connexion
            </RowText>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                if (statusScope === 'account') setStatus('');
                setEmail(e.target.value);
              }}
              disabled={busy !== null}
              required
            />
          </label>
          <div
            className="qsettings-password"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setReveal(false);
            }}
          >
            <label htmlFor="settings-password">
              <RowText mark message={passwordSaved}>
                Nouveau mot de passe
              </RowText>
            </label>
            <div>
              <input
                id="settings-password"
                type={reveal ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(e) => {
                  confirmPassword('');
                  if (statusScope === 'account') setStatus('');
                  setPassword(e.target.value);
                  if (!e.target.value) setReveal(false);
                }}
                placeholder="Laisser vide pour le conserver"
                disabled={busy !== null}
              />
              {password && (
                <button
                  type="button"
                  aria-label={
                    reveal
                      ? 'Masquer le mot de passe'
                      : 'Afficher le mot de passe'
                  }
                  disabled={busy !== null}
                  onClick={() => setReveal((v) => !v)}
                >
                  {reveal ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              )}
            </div>
          </div>
          <button
            type="submit"
            className="button qsettings-save"
            aria-busy={busy === 'account'}
            disabled={busy !== null || !accountDirty}
          >
            <RowText center message={busy === 'account' ? 'Mise à jour…' : ''}>
              Mettre à jour mon compte
            </RowText>
          </button>
          {pendingEmail && (
            <p aria-live="polite" className="qsettings-hint">
              Consultez votre nouvel e-mail pour confirmer le changement.
            </p>
          )}
          {notice('account')}
        </form>
      </Disclosure>
      <section className="qsettings-data">
        <header>
          <h2>Vos données</h2>
          <p>Gardez une copie de vos informations.</p>
        </header>
        <a className="qsettings-export" href="/api/account/export" download>
          <Download size={18} strokeWidth={1.7} /> Télécharger mes données
        </a>
      </section>
      <Disclosure
        title="Supprimer mon compte"
        description="Supprimer votre carte et ses données"
        className="qsettings-delete"
      >
        <form
          className="qsettings-fields"
          onSubmit={(event) => {
            event.preventDefault();
            void removeAccount();
          }}
          aria-busy={busy === 'delete'}
        >
          <p>
            La carte sera masquée dès la prise en charge. La suppression
            définitive porte sur le compte Qard, ses liens, images, amis et
            statistiques. Reconnectez-vous si votre dernière connexion date de
            plus de 30 minutes sur cet appareil.
          </p>
          <label>
            Écrivez SUPPRIMER pour confirmer
            <input
              value={deleteText}
              autoComplete="off"
              onChange={(e) => setDeleteText(e.target.value)}
              disabled={busy !== null}
            />
          </label>
          <button
            type="submit"
            className="qsettings-delete-button"
            aria-busy={busy === 'delete'}
            disabled={deleteText !== 'SUPPRIMER' || busy !== null}
          >
            <RowText
              center
              message={busy === 'delete' ? 'Suppression en cours…' : ''}
            >
              Supprimer définitivement mon compte
            </RowText>
          </button>
          {notice('delete')}
        </form>
      </Disclosure>
    </div>
  );
}
