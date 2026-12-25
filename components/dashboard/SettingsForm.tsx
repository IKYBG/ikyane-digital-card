'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { QardDialog } from '@/components/qard/QardDialog';
import { Disclosure } from './Disclosure';
import { authErrorMessage } from '@/lib/auth/errors';
import { Check, Download, Loader2 } from 'lucide-react';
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
  const [name, setName] = useState(profile.display_name);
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
    name: profile.display_name,
    slug: profile.slug,
  });
  const [savedEmail, setSavedEmail] = useState(accountEmail);
  const profileDirty = name !== savedProfile.name || slug !== savedProfile.slug;
  const accountDirty = email !== savedEmail || Boolean(password);
  const changedSlug = slug !== savedProfile.slug;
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
      if (parsed.data === profile.slug) return setSlugState('Disponible');
      try {
        const response = await fetch(
          `/api/slugs/${encodeURIComponent(parsed.data)}`,
          { signal: controller.signal },
        );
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
  }, [slug, profile.slug]);
  async function saveProfile() {
    if (busy) return;
    setStatusScope('profile');
    if (!name.trim()) {
      setStatusTone('error');
      return setStatus('Ajoute un nom affiché.');
    }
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
      setStatus('Enregistrement…');
      if (parsed.data !== profile.slug) {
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
      const { error } = await createClient()
        .from('qard_profiles')
        .update({ display_name: name.trim() })
        .eq('id', profile.id);
      setStatusTone(error ? 'error' : 'success');
      setStatus(
        error
          ? 'Enregistrement impossible. Votre saisie est conservée ; réessayez.'
          : 'Profil enregistré',
      );
      if (!error) setSavedProfile({ name: name.trim(), slug: parsed.data });
      setBusy(null);
      router.refresh();
    } catch {
      setStatusTone('error');
      setStatus('Connexion interrompue. Réessayez.');
    } finally {
      setBusy(null);
    }
  }
  async function saveAccount() {
    if (busy) return;
    setStatusScope('account');
    if (email === savedEmail && !password) {
      setStatusTone('success');
      setStatus('Aucune modification à enregistrer.');
      return;
    }
    if (!email.trim()) {
      setStatusTone('error');
      return setStatus('Ajoute une adresse email valide.');
    }
    setBusy('account');
    try {
      setStatusTone('loading');
      setStatus('Enregistrement…');
      const changes: { email?: string; password?: string } = {};
      if (email !== savedEmail) changes.email = email;
      if (password) changes.password = password;
      const { error } = await createClient().auth.updateUser(changes);
      setStatusTone(error ? 'error' : 'success');
      setStatus(
        error
          ? authErrorMessage(error)
          : changes.email
            ? 'Vérifie le nouvel email pour confirmer.'
            : 'Compte mis à jour',
      );
      if (!error) {
        setPassword('');
        setSavedEmail(email);
      }
    } catch {
      setStatusTone('error');
      setStatus('Connexion interrompue. Réessayez.');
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
      setStatus('Suppression…');
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ confirmation: deleteText }),
      });
      if (!response.ok) {
        setBusy(null);
        setStatusTone('error');
        return setStatus(
          'Suppression impossible. Reconnecte-toi puis réessaie.',
        );
      }
      router.push('/');
      router.refresh();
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
        {statusTone === 'success' && <Check size={15} aria-hidden="true" />}
        {status}
      </output>
    ) : null;
  }
  return (
    <div className="qsettings">
      <AnimatePresence>
        {leavingHref && (
          <QardDialog
            label="Changements non enregistrés"
            className="q-preview-dialog media-remove-dialog"
            surfaceMotion
            onClose={() => setLeavingHref(null)}
          >
            <section>
              <h2>Garder vos changements ?</h2>
              <p>
                Votre saisie n’est pas encore enregistrée. Restez ici pour
                l’enregistrer, ou quittez les paramètres sans la conserver.
              </p>
              <footer>
                <button
                  type="button"
                  className="button"
                  onClick={() => setLeavingHref(null)}
                >
                  Continuer mes réglages
                </button>
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={() => {
                    discarding.current = true;
                    const href = leavingHref;
                    setLeavingHref(null);
                    router.push(href);
                  }}
                >
                  Quitter sans enregistrer
                </button>
              </footer>
            </section>
          </QardDialog>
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
          <h2>Votre profil public</h2>
          <p>
            Le même nom que dans Mon identité. Ici, les changements sont
            enregistrés avec le bouton ci-dessous.
          </p>
        </header>
        <label>
          Nom affiché
          <input
            value={name}
            autoComplete="name"
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            disabled={busy !== null}
            required
          />
        </label>
        <label>
          Adresse de votre carte
          <div className="qsettings-address">
            <span aria-hidden="true">/u/</span>
            <input
              aria-label="Identifiant de votre carte"
              value={slug}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              disabled={busy !== null}
              required
            />
          </div>
          <small className={slugState === 'Disponible' ? 'is-available' : ''}>
            {slugState}
          </small>
        </label>
        <p className="qsettings-url">{getPublicProfileUrl(slug)}</p>
        {changedSlug && (
          <p className="qsettings-hint">
            Les liens et QR codes déjà partagés restent valides après le
            changement d’adresse.
          </p>
        )}
        <button
          type="submit"
          className="button qsettings-save"
          disabled={busy !== null}
        >
          {busy === 'profile' && <Loader2 className="spin" size={17} />}{' '}
          Enregistrer les changements
        </button>
        {profileDirty && (
          <p className="qsettings-hint">Changements non enregistrés</p>
        )}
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
            E-mail de connexion
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy !== null}
              required
            />
          </label>
          <label>
            Nouveau mot de passe
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Laisser vide pour le conserver"
              disabled={busy !== null}
            />
          </label>
          <button
            type="submit"
            className="button qsettings-save"
            disabled={busy !== null}
          >
            {busy === 'account' && <Loader2 className="spin" size={17} />}{' '}
            Mettre à jour mon compte
          </button>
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
        title="Fermer mon compte"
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
            Cette action est définitive : votre compte, votre Qard, vos liens,
            vos images et vos statistiques seront supprimés.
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
            disabled={deleteText !== 'SUPPRIMER' || busy !== null}
          >
            Supprimer définitivement mon compte
          </button>
          {notice('delete')}
        </form>
      </Disclosure>
    </div>
  );
}
