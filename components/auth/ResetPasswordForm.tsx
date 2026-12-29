'use client';
import { useRef, useState, type SyntheticEvent } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AuthButtonContent } from './AuthButtonContent';
import { AuthFeedback } from './AuthFeedback';
import { authFieldErrors, type AuthErrors } from '@/lib/auth/form-validation';

export function ResetPasswordForm({
  authorized = false,
}: {
  authorized?: boolean;
}) {
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AuthErrors>({});
  const busy = useRef(false);
  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authorized || busy.current) return;
    setMessage('');
    const value = new FormData(event.currentTarget).get('password');
    const confirmationValue = new FormData(event.currentTarget).get(
      'passwordConfirmation',
    );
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
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      form.reset();
      setShowPassword(false);
      setSuccess(true);
    } catch (error) {
      const text = error instanceof Error ? error.message.toLowerCase() : '';
      setMessage(
        text.includes('password should be')
          ? 'Choisissez un mot de passe d’au moins 8 caractères.'
          : 'Impossible de modifier le mot de passe. Demandez un nouveau lien.',
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }
  if (success)
    return (
      <section className="auth-form auth-form-card">
        <h1>Mot de passe modifié</h1>
        <p>Votre nouveau mot de passe est enregistré.</p>
        <div className="auth-actions">
          <Link href="/dashboard/settings" className="button">
            Continuer vers les paramètres
          </Link>
        </div>
      </section>
    );
  if (!authorized)
    return (
      <section className="auth-form auth-form-card">
        <span className="eyebrow">Votre compte</span>
        <h1>Un nouveau lien est nécessaire.</h1>
        <p>
          Le lien a expiré ou cette page a été ouverte directement. Demandez un
          nouveau lien pour choisir votre mot de passe.
        </p>
        <div className="auth-actions">
          <Link className="button" href="/forgot-password">
            Recevoir un nouveau lien
          </Link>
          <Link href="/login">Revenir à la connexion</Link>
        </div>
      </section>
    );
  return (
    <form
      className="auth-form auth-form-card"
      onSubmit={submit}
      noValidate
      aria-busy={loading}
    >
      <div>
        <span className="eyebrow">Qard</span>
        <h1>Nouveau mot de passe.</h1>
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
      {message && <Link href="/forgot-password">Recevoir un nouveau lien</Link>}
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
