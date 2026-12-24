'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Download, Loader2 } from 'lucide-react';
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
  const changedSlug = slug !== profile.slug;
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
      setStatus(error ? error.message : 'Profil enregistré');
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
    if (email === accountEmail && !password) {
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
      if (email !== accountEmail) changes.email = email;
      if (password) changes.password = password;
      const { error } = await createClient().auth.updateUser(changes);
      setStatusTone(error ? 'error' : 'success');
      setStatus(
        error
          ? error.message
          : changes.email
            ? 'Vérifie le nouvel email pour confirmer.'
            : 'Compte mis à jour',
      );
      if (!error) setPassword('');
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
          <p>Le nom et l’adresse que les autres voient.</p>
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
        {notice('profile')}
      </form>
      <details className="qsettings-disclosure">
        <summary>
          <span>
            <strong>Connexion et sécurité</strong>
            <small>Votre e-mail et votre mot de passe</small>
          </span>
          <ChevronDown size={18} strokeWidth={1.7} aria-hidden="true" />
        </summary>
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
      </details>
      <section className="qsettings-data">
        <header>
          <h2>Vos données</h2>
          <p>Gardez une copie de vos informations.</p>
        </header>
        <a className="qsettings-export" href="/api/account/export" download>
          <Download size={18} strokeWidth={1.7} /> Télécharger mes données
        </a>
      </section>
      <details className="qsettings-disclosure qsettings-delete">
        <summary>
          <span>
            <strong>Fermer mon compte</strong>
            <small>Supprimer votre carte et ses données</small>
          </span>
          <ChevronDown size={18} strokeWidth={1.7} aria-hidden="true" />
        </summary>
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
      </details>
    </div>
  );
}
