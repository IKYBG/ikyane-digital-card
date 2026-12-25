'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type SyntheticEvent,
} from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

import { useAuthArrival } from '@/components/qard/MotionProvider';
import { safeRedirectPath } from '@/lib/security/redirect';

type Mode = 'login' | 'signup' | 'forgot';

import { authErrorMessage } from '@/lib/auth/errors';
import { useAuthHandoff } from './AuthHandoff';

export function AuthForm({ mode }: { mode: Mode }) {
  const authArrival = useAuthArrival();
  const handoff = useAuthHandoff();
  const search = useSearchParams();
  const router = useRouter();
  const [entering, startEntering] = useTransition();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    if (search.get('error') === 'callback')
      return 'La connexion n’a pas pu être finalisée. Réessaie.';
    if (search.get('error') === 'auth-service')
      return 'Le service de connexion est temporairement indisponible.';
    return '';
  });
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (mode === 'login' && handoff.email)
      heading.current?.focus({ preventScroll: true });
  }, [mode, handoff.email]);

  async function googleSignIn() {
    setLoading(true);
    setError('');
    const { error: authError } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
      },
    });
    if (authError) {
      setError(authErrorMessage(authError));
      setLoading(false);
    }
  }

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    const form = new FormData(event.currentTarget);
    const field = (name: string) => {
      const value = form.get(name);
      return typeof value === 'string' ? value : '';
    };
    const email = field('email').trim();
    const password = field('password');
    if (mode === 'signup' && password !== field('confirmPassword')) {
      setError('Les mots de passe ne correspondent pas.');
      setLoading(false);
      return;
    }
    try {
      const supabase = createClient();
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
          },
        });
        if (authError) throw authError;
        if (data.session) {
          authArrival?.begin();
          startEntering(() => {
            router.replace('/onboarding');
          });
        } else
          setSuccess(
            'Vérifie ton email pour confirmer ton compte, puis reviens sur Qard.',
          );
      } else if (mode === 'login') {
        const { data, error: authError } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });
        if (authError) throw authError;
        if (!data.session)
          throw new Error('La session n’a pas pu être créée. Réessaie.');
        handoff.setEmail('');
        const requested = search.get('next');
        const destination = safeRedirectPath(requested);
        if (destination.startsWith('/dashboard')) authArrival?.begin();
        startEntering(() => {
          router.replace(destination);
        });
      } else {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(
          email,
          {
            redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
          },
        );
        if (authError) throw authError;
        setSuccess(
          'Si un compte correspond à cet email, tu recevras un lien de réinitialisation.',
        );
      }
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  const title =
    mode === 'login'
      ? 'Connexion'
      : mode === 'signup'
        ? 'Créer un compte'
        : 'Mot de passe oublié';
  return (
    <form
      className={`auth-form auth-form-card auth-mode-${mode}`}
      data-entering={entering}
      onSubmit={submit}
      aria-busy={loading || entering}
    >
      <div className="auth-heading">
        <span className="auth-kicker">VOTRE ESPACE QARD</span>
        <h1
          ref={heading}
          tabIndex={-1}
          aria-describedby={
            mode === 'login' && handoff.email ? 'login-explanation' : undefined
          }
        >
          {title}
        </h1>
        <p id="login-explanation">
          {mode === 'login'
            ? handoff.email
              ? 'Cette adresse e-mail est déjà associée à un compte. Nous vous avons dirigé vers la connexion pour retrouver votre Qard.'
              : 'Heureux de vous retrouver.'
            : mode === 'signup'
              ? 'Une carte à votre image. Des rencontres qui durent.'
              : 'Recevez un lien pour retrouver votre espace.'}
        </p>
      </div>
      <label>
        Adresse e-mail
        <input
          name="email"
          defaultValue={mode === 'login' ? handoff.email : ''}
          type="email"
          autoComplete="email"
          required
          disabled={loading || entering}
          placeholder="vous@exemple.fr"
        />
      </label>
      {mode !== 'forgot' && (
        <label>
          Mot de passe
          <span className="password-field">
            <input
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              required
              disabled={loading || entering}
              minLength={mode === 'signup' ? 8 : undefined}
              placeholder={
                mode === 'signup' ? '8 caractères minimum' : '••••••••'
              }
            />
            <button
              type="button"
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
      )}
      {mode === 'signup' && (
        <label>
          Confirmer le mot de passe
          <span className="password-field">
            <input
              name="confirmPassword"
              type={showConfirmation ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              disabled={loading || entering}
              placeholder="••••••••"
            />
            <button
              type="button"
              aria-label={
                showConfirmation
                  ? 'Masquer la confirmation'
                  : 'Afficher la confirmation'
              }
              onClick={() => setShowConfirmation(!showConfirmation)}
            >
              {showConfirmation ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </span>
        </label>
      )}
      {mode === 'login' && (
        <Link className="forgot-link" href="/forgot-password">
          Mot de passe oublié ?
        </Link>
      )}
      {error && (
        <p className="form-message error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <output className="form-message success" aria-live="polite">
          {success}
        </output>
      )}
      {mode !== 'forgot' &&
        process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true' && (
          <button
            type="button"
            className="button button-ghost"
            onClick={() => void googleSignIn()}
            disabled={loading || entering}
          >
            Continuer avec Google
          </button>
        )}
      <button className="button" disabled={loading || entering}>
        {loading || entering ? (
          <>
            <Loader2 className="spin" />
            <span>{entering ? 'Votre Qard arrive…' : 'Un instant…'}</span>
          </>
        ) : (
          <>
            {mode === 'login'
              ? 'Se connecter'
              : mode === 'signup'
                ? 'Créer mon compte'
                : 'Envoyer le lien'}{' '}
            <ArrowRight size={17} />
          </>
        )}
      </button>
      {mode === 'signup' && (
        <p className="auth-legal-note">
          En créant votre compte, vous acceptez les{' '}
          <Link href="/terms">conditions d’utilisation</Link> et la{' '}
          <Link href="/privacy">politique de confidentialité</Link>.
        </p>
      )}
      <footer>
        {mode === 'login' ? (
          <>
            <span>
              Pas encore de compte ? <Link href="/signup">Créer un compte</Link>
            </span>
          </>
        ) : mode === 'signup' ? (
          <span>
            Déjà un compte ? <Link href="/login">Se connecter</Link>
          </span>
        ) : (
          <Link href="/login">Retour à la connexion</Link>
        )}
      </footer>
    </form>
  );
}
