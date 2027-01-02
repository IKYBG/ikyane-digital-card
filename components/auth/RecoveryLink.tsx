'use client';

import Link from 'next/link';
import { useState, type SyntheticEvent } from 'react';
import { recoveryToken } from '@/lib/auth/recovery';
import { AuthButtonContent } from './AuthButtonContent';
import { AuthFeedback } from './AuthFeedback';
import { ResetPasswordForm } from './ResetPasswordForm';

export function RecoveryLink({
  notice,
  onBack,
}: {
  notice: string;
  onBack: () => void;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState('');

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = new FormData(form).get('link');
    const secret = typeof value === 'string' && recoveryToken(value);
    if (!secret) {
      setError(
        'Copiez le lien complet depuis le dernier e-mail de réinitialisation Qard.',
      );
      return;
    }
    form.reset();
    setToken(secret);
  }

  if (token) return <ResetPasswordForm token={token} onRestart={onBack} />;
  return (
    <form
      className="auth-form auth-form-card"
      method="post"
      onSubmit={submit}
      noValidate
    >
      <div className="auth-heading">
        <h1>{notice ? 'Vérifiez vos e-mails' : 'Utiliser un lien reçu'}</h1>
        {notice && <p aria-live="polite">{notice}</p>}
        <p>
          Dans le dernier e-mail de Qard, cliquez sur « Changer mon mot de
          passe ». Pour rester ici, copiez le lien affiché sous ce bouton et
          collez-le ci-dessous.
        </p>
      </div>
      <label>
        Lien de réinitialisation
        <input
          name="link"
          type="url"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Collez le lien ici"
          aria-invalid={!!error}
          aria-describedby={error ? 'link-error' : undefined}
          onChange={() => setError('')}
        />
      </label>
      <AuthFeedback id="link-error" message={error} />
      <div className="auth-actions">
        <button className="button" type="submit">
          <AuthButtonContent label="Choisir mon mot de passe" />
        </button>
        <button type="button" className="forgot-link" onClick={onBack}>
          Demander un autre lien
        </button>
        <footer>
          <Link href="/login">Retour à la connexion</Link>
        </footer>
      </div>
    </form>
  );
}
