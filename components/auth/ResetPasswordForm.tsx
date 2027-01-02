'use client';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AuthButtonContent } from './AuthButtonContent';
import { AuthFeedback } from './AuthFeedback';
import { authFieldErrors, type AuthErrors } from '@/lib/auth/form-validation';
import {
  beginRecovery,
  recoveryError,
  recoveryToken,
} from '@/lib/auth/recovery';

export function ResetPasswordForm({
  authorized = false,
  token,
  onRestart,
}: {
  authorized?: boolean;
  token?: string;
  onRestart?: () => void;
}) {
  const [secret, setSecret] = useState<string | null | undefined>(token);
  const [expired, setExpired] = useState(false);
  const recovery = useRef<ReturnType<typeof beginRecovery> | null>(null);
  useEffect(() => {
    if (token) return;
    const url = new URL(window.location.href);
    // Read the fragment only in the browser. Strict Mode can run setup twice.
    const frame = requestAnimationFrame(() => {
      if (url.hash) {
        const link = recoveryToken(url.href);
        window.history.replaceState(window.history.state, '', url.pathname);
        if (!link) setExpired(true);
        setSecret(link);
      } else {
        setSecret(null);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [token]);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AuthErrors>({});
  const busy = useRef(false);
  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if ((!secret && !authorized) || expired || busy.current) return;
    setMessage('');
    const fields = new FormData(event.currentTarget);
    const value = fields.get('password');
    const confirmationValue = fields.get('passwordConfirmation');
    const password = typeof value === 'string' ? value : '';
    const confirmation =
      typeof confirmationValue === 'string' ? confirmationValue : '';
    const errors = authFieldErrors('reset', {
      email: '',
      password,
      confirmPassword: confirmation,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      const input = event.currentTarget.elements.namedItem(
        errors.password ? 'password' : 'passwordConfirmation',
      );
      if (input instanceof HTMLInputElement)
        input.focus({ preventScroll: true });
      return;
    }
    const form = event.currentTarget;
    busy.current = true;
    setLoading(true);
    try {
      if (secret) {
        recovery.current ??= beginRecovery(secret);
        const result = await recovery.current(password);
        if (result === 'expired') {
          recovery.current = null;
          setExpired(true);
          return;
        }
        if (result !== 'saved') {
          setMessage(result);
          return;
        }
        recovery.current = null;
      } else {
        const { error } = await createClient().auth.updateUser({ password });
        if (error) {
          setMessage(recoveryError(error));
          return;
        }
      }
      form.reset();
      setShowPassword(false);
      setSuccess(true);
    } catch {
      setMessage(recoveryError({}));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }
  if (success)
    return (
      <section className="auth-form auth-form-card">
        <div className="auth-heading">
          <h1>Mot de passe modifié</h1>
          <p aria-live="polite">
            Votre nouveau mot de passe est enregistré.
            {secret &&
              ' Vous pouvez vous connecter dans l’application ou sur le site.'}
          </p>
        </div>
        <div className="auth-actions">
          <Link href={secret ? '/login' : '/dashboard'} className="button">
            {secret ? 'Se connecter' : 'Retrouver ma Qard'}
          </Link>
        </div>
      </section>
    );
  if (secret === undefined)
    return (
      <output className="auth-form auth-form-card">Ouverture du lien…</output>
    );
  if (expired || (!authorized && !secret))
    return (
      <section className="auth-form auth-form-card">
        <div className="auth-heading">
          <h1>Lien invalide ou expiré</h1>
          <p>
            Ce lien est incomplet, trop ancien ou déjà utilisé. Demandez un
            nouveau lien et utilisez uniquement le dernier e-mail reçu.
          </p>
        </div>
        <div className="auth-actions">
          {onRestart ? (
            <button className="button" type="button" onClick={onRestart}>
              Recevoir un nouveau lien
            </button>
          ) : (
            <Link className="button" href="/forgot-password">
              Recevoir un nouveau lien
            </Link>
          )}
          <Link href="/login">Revenir à la connexion</Link>
        </div>
      </section>
    );
  return (
    <form
      className="auth-form auth-form-card"
      method="post"
      onSubmit={submit}
      noValidate
      aria-busy={loading}
    >
      <div className="auth-heading">
        <h1>Nouveau mot de passe</h1>
        <p>Choisissez un mot de passe unique d’au moins huit caractères.</p>
      </div>
      <label>
        Mot de passe
        <span className="password-field">
          <input
            name="password"
            type={showPassword ? 'text' : 'password'}
            minLength={8}
            required
            disabled={loading}
            autoComplete="new-password"
            aria-invalid={!!fieldErrors.password}
            aria-describedby={
              fieldErrors.password ? 'reset-password-error' : undefined
            }
            onChange={() => {
              setMessage('');
              setFieldErrors((current) => ({
                ...current,
                password: undefined,
              }));
            }}
          />
          <button
            type="button"
            disabled={loading}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((current) => !current)}
            aria-label={
              showPassword
                ? 'Masquer le mot de passe'
                : 'Afficher le mot de passe'
            }
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </span>
      </label>
      <AuthFeedback id="reset-password-error" message={fieldErrors.password} />
      <label>
        Confirmer le mot de passe
        <input
          name="passwordConfirmation"
          type={showPassword ? 'text' : 'password'}
          minLength={8}
          required
          disabled={loading}
          autoComplete="new-password"
          aria-invalid={!!fieldErrors.confirmPassword}
          aria-describedby={
            fieldErrors.confirmPassword ? 'reset-confirm-error' : undefined
          }
          onChange={() => {
            setMessage('');
            setFieldErrors((current) => ({
              ...current,
              confirmPassword: undefined,
            }));
          }}
        />
      </label>
      <AuthFeedback
        id="reset-confirm-error"
        message={fieldErrors.confirmPassword}
      />
      <AuthFeedback message={message} />
      <div className="auth-actions">
        <button type="submit" className="button" disabled={loading}>
          <AuthButtonContent
            label="Mettre à jour le mot de passe"
            busyLabel="Enregistrement…"
            pending={loading}
          />
        </button>
      </div>
    </form>
  );
}
