'use client';
import { haptic } from '@/lib/qard/haptics';

import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type SyntheticEvent,
} from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

import { useAuthArrival } from '@/components/qard/MotionProvider';
import { safeRedirectPath } from '@/lib/security/redirect';

type Mode = 'login' | 'signup' | 'forgot';

import { authErrorMessage } from '@/lib/auth/errors';
import { RecoveryLink } from './RecoveryLink';
import { useAuthHandoff } from './AuthHandoff';
import { AuthButtonContent } from './AuthButtonContent';
import { AuthFeedback } from './AuthFeedback';
import {
  authFieldErrors,
  type AuthErrors,
  type AuthField,
} from '@/lib/auth/form-validation';

export function AuthForm({ mode }: { mode: Mode }) {
  const authArrival = useAuthArrival();
  const handoff = useAuthHandoff();
  const search = useSearchParams();
  const router = useRouter();
  const [entering, startEntering] = useTransition();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    if (search.get('error') === 'callback')
      return 'La connexion n’a pas pu être finalisée. Réessayez.';
    if (search.get('error') === 'auth-service')
      return 'Le service de connexion est temporairement indisponible.';
    return '';
  });
  const [success, setSuccess] = useState('');
  const [pasteLink, setPasteLink] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AuthErrors>({});
  const busy = useRef(false);

  function readFields(form: HTMLFormElement) {
    const values = new FormData(form);
    const field = (name: string) => {
      const value = values.get(name);
      return typeof value === 'string' ? value : '';
    };
    return {
      email: field('email').trim(),
      password: field('password'),
      confirmPassword: field('confirmPassword'),
    };
  }
  function clearField(name: AuthField) {
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setError('');
    setSuccess('');
  }

  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (mode === 'login' && handoff.email)
      heading.current?.focus({ preventScroll: true });
  }, [mode, handoff.email]);

  async function googleSignIn() {
    if (busy.current || entering) return;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      const { error: authError } = await createClient().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      if (authError) throw authError;
    } catch (caught) {
      setError(authErrorMessage(caught, mode));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || entering) return;
    setError('');
    setSuccess('');
    const fields = readFields(event.currentTarget);
    const errors = authFieldErrors(mode, fields);
    setFieldErrors(errors);
    const first = Object.keys(errors)[0];
    if (first) {
      const input = event.currentTarget.elements.namedItem(first);
      if (input instanceof HTMLInputElement)
        input.focus({ preventScroll: true });
      return;
    }
    const { email, password } = fields;
    busy.current = true;
    setLoading(true);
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
          haptic('success');
          authArrival?.begin();
          startEntering(() => {
            router.replace('/onboarding');
          });
        } else
          setSuccess(
            'Consultez votre e-mail pour confirmer votre compte, puis revenez sur Qard.',
          );
      } else if (mode === 'login') {
        const { data, error: authError } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });
        if (authError) throw authError;
        if (!data.session)
          throw new Error('La session n’a pas pu être créée. Réessayez.');
        haptic('light');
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
          'Si un compte correspond à cette adresse, vous recevrez un e-mail. Pensez à vérifier vos courriers indésirables.',
        );
      }
    } catch (caught) {
      setError(authErrorMessage(caught, mode));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  if (mode === 'forgot' && (success || pasteLink))
    return (
      <RecoveryLink
        notice={success}
        onBack={() => {
          setPasteLink(false);
          setSuccess('');
        }}
      />
    );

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
      noValidate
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
          defaultValue={
            mode === 'signup' ? '' : handoff.email || handoff.draft || ''
          }
          type="email"
          autoComplete="email"
          required
          disabled={loading || entering}
          placeholder="vous@exemple.fr"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!fieldErrors.email}
          aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
          onChange={(event) => {
            clearField('email');
            if (event?.target && mode !== 'signup')
              handoff.remember(event.target.value);
          }}
        />
      </label>
      <AuthFeedback id="auth-email-error" message={fieldErrors.email} />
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
              aria-invalid={!!fieldErrors.password}
              aria-describedby={
                fieldErrors.password ? 'auth-password-error' : undefined
              }
              onChange={() => clearField('password')}
            />
            <button
              type="button"
              disabled={loading || entering}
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
      )}
      {mode !== 'forgot' && (
        <AuthFeedback id="auth-password-error" message={fieldErrors.password} />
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
              aria-invalid={!!fieldErrors.confirmPassword}
              aria-describedby={
                fieldErrors.confirmPassword ? 'auth-confirm-error' : undefined
              }
              onChange={() => clearField('confirmPassword')}
            />
            <button
              type="button"
              disabled={loading || entering}
              aria-pressed={showConfirmation}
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
      {mode === 'signup' && (
        <AuthFeedback
          id="auth-confirm-error"
          message={fieldErrors.confirmPassword}
        />
      )}
      {mode === 'login' && (
        <Link className="forgot-link" href="/forgot-password">
          Mot de passe oublié ?
        </Link>
      )}
      {mode === 'forgot' && (
        <button
          type="button"
          className="forgot-link"
          disabled={loading}
          onClick={() => setPasteLink(true)}
        >
          J’ai déjà reçu un lien
        </button>
      )}
      <AuthFeedback message={error} />
      <AuthFeedback message={success} success />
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
      {mode === 'signup' && (
        <p className="auth-legal-note">
          En créant votre compte, vous acceptez les{' '}
          <Link href="/terms">conditions d’utilisation</Link> et la{' '}
          <Link href="/privacy">politique de confidentialité</Link>.
        </p>
      )}
      <div className="auth-actions">
        <button type="submit" className="button" disabled={loading || entering}>
          <AuthButtonContent
            pending={loading || entering}
            confirmed={entering}
            label={
              mode === 'login'
                ? 'Se connecter'
                : mode === 'signup'
                  ? 'Créer mon compte'
                  : 'Envoyer le lien'
            }
            busyLabel={
              entering
                ? mode === 'login'
                  ? 'Connexion réussie'
                  : 'Compte créé'
                : mode === 'forgot'
                  ? 'Envoi en cours…'
                  : 'Connexion en cours…'
            }
          />
        </button>
        <footer>
          {mode === 'login' ? (
            <>
              <span>
                Pas encore de compte ?{' '}
                <Link href="/signup">Créer un compte</Link>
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
      </div>
    </form>
  );
}
