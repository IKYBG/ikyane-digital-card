'use client';
import { haptic } from '@/lib/qard/haptics';

import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  useTransition,
  type SyntheticEvent,
} from 'react';
import Link from 'next/link';
import { AnimatePresence } from 'motion/react';
import { QardDialog } from '@/components/qard/QardDialog';
import { TermsContent } from './TermsContent';
import { PrivacyContent } from './PrivacyContent';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Eye, EyeOff, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { authErrorMessage } from '@/lib/auth/errors';
import {
  signupError,
  type SignupStep,
  type SignupFields,
} from '@/lib/auth/signup';
import { useAuthArrival } from '@/components/qard/MotionProvider';
import styles from './signup-form.module.css';
import { useAuthHandoff } from './AuthHandoff';
import { ConfirmationMark } from '@/components/qard/ConfirmationMark';
import { AuthButtonContent } from './AuthButtonContent';

const headings = [
  'Créer un compte',
  'Votre mot de passe',
  'Confirmez le mot de passe',
];
const descriptions = [
  'Une carte à votre image. Des rencontres qui durent.',
  'Protégez votre espace Qard.',
  'Encore une étape avant de vous retrouver.',
];
const names = ['email', 'password', 'confirmation'] as const;
const labels = ['Adresse e-mail', 'Mot de passe', 'Confirmer le mot de passe'];

export function SignupForm() {
  const [legal, setLegal] = useState<'terms' | 'privacy' | null>(null);
  const resendDeadline = useRef(0);
  const [resendWait, setResendWait] = useState(0);
  const [resendMessage, setResendMessage] = useState('');
  const [step, setStep] = useState<SignupStep>(0);
  const [fields, setFields] = useState<SignupFields>({
    email: '',
    password: '',
    confirmation: '',
  });
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [result, setResult] = useState<'session' | 'email' | null>(null);
  const [entering, startEntering] = useTransition();
  const router = useRouter();
  const handoff = useAuthHandoff();
  const arrival = useAuthArrival();
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(0);
  const busy = useRef(false);
  const stage = result ? 3 : step;
  const validationMessage = signupError(step === 0 ? 0 : 2, fields);
  const invalidField =
    step === 0 ? 'email' : signupError(1, fields) ? 'password' : 'confirmation';

  useLayoutEffect(() => {
    if (previous.current === stage) return;
    const direction = stage > previous.current ? 1 : -1;
    previous.current = stage;
    // Focus the heading without opening the mobile keyboard or jumping scroll.
    heading.current?.focus({ preventScroll: true });
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const bounds = panel.current?.getBoundingClientRect();
    // On a short screen the Continue button can sit below the next heading.
    // Bring that heading back only when it would otherwise be off screen.
    if (bounds && (bounds.top < 16 || bounds.top > window.innerHeight - 180))
      panel.current?.scrollIntoView({
        block: 'start',
        behavior: reduced ? 'instant' : 'smooth',
      });
    if (reduced) return;
    // The confirmation draws its own mark, without a second panel slide.
    if (stage === 3) return;
    const animation = panel.current?.animate(
      [
        { opacity: 0.65, transform: `translate3d(${direction * 14}px, 0, 0)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 240, easing: 'cubic-bezier(.22, 1, .36, 1)' },
    );
    return () => animation?.cancel();
  }, [stage]);

  function move(next: SignupStep) {
    if (busy.current || entering) return;
    setError('');
    setVisible(false);
    setStep(next);
  }
  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || entering || redirecting || result) return;
    if (validationMessage) {
      setError(validationMessage);
      panel.current
        ?.querySelector<HTMLInputElement>(`#signup-${invalidField}`)
        ?.focus();
      return;
    }
    if (step === 0) {
      busy.current = true;
      setLoading(true);
      setError('');
      try {
        const email = fields.email.trim().toLowerCase();
        const response = await fetch('/api/auth/email-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) {
          setError(
            response.status === 429
              ? 'Trop de vérifications. Patientez quelques minutes avant de réessayer.'
              : 'Vérification indisponible. Réessayez dans un instant.',
          );
          return;
        }
        const { exists } = await response.json();
        if (typeof exists !== 'boolean')
          throw new Error('Invalid email status');
        if (exists) {
          handoff.setEmail(email);
          router.prefetch('/login');
          setRedirecting(true);
          startEntering(() => router.replace('/login'));
        } else {
          setStep(1);
          setVisible(false);
        }
      } catch {
        setError(
          'Vérification indisponible. Vérifiez votre connexion et réessayez.',
        );
      } finally {
        busy.current = false;
        setLoading(false);
      }
      return;
    }
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      const { data, error: failure } = await createClient().auth.signUp({
        email: fields.email.trim(),
        password: fields.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      if (failure) throw failure;
      if (!data.user && !data.session) throw new Error('Missing signup result');
      // Confirmation-required projects must never promise authenticated access.
      haptic(data.session ? 'success' : 'light');
      setResult(data.session ? 'session' : 'email');
      resendDeadline.current = Date.now() + 60000;
      setResendWait(60);
      setFields((current) => ({ ...current, password: '', confirmation: '' }));
    } catch (caught) {
      setError(authErrorMessage(caught, 'signup'));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }
  async function googleSignIn() {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      const { error: failure } = await createClient().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      if (failure) throw failure;
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }
  useLayoutEffect(() => {
    if (result === 'session') router.prefetch('/onboarding');
  }, [result, router]);
  function enter() {
    if (entering) return;
    arrival?.begin();
    startEntering(() => router.replace('/onboarding'));
  }
  useEffect(() => {
    if (!resendWait) return;
    const timer = setTimeout(
      () =>
        setResendWait(
          Math.max(0, Math.ceil((resendDeadline.current - Date.now()) / 1000)),
        ),
      1000,
    );
    return () => clearTimeout(timer);
  }, [resendWait]);
  async function resend() {
    if (busy.current || resendWait) return;
    busy.current = true;
    setLoading(true);
    setResendMessage('Envoi…');
    try {
      const { error: failure } = await createClient().auth.resend({
        type: 'signup',
        email: fields.email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      if (failure) throw failure;
      setResendMessage(
        'Un nouveau lien a été envoyé. Consultez aussi les indésirables.',
      );
      resendDeadline.current = Date.now() + 60000;
      setResendWait(60);
    } catch (caught) {
      setResendMessage(authErrorMessage(caught, 'resend'));
      resendDeadline.current = Date.now() + 60000;
      setResendWait(60);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }
  const validPassword = fields.password.length >= 8;
  const matches =
    !!fields.confirmation && fields.password === fields.confirmation;
  const pending = loading || entering || redirecting;
  return (
    <>
      <AnimatePresence>
        {legal && (
          <QardDialog
            label={
              legal === 'terms' ? 'Conditions d’utilisation' : 'Confidentialité'
            }
            className="q-preview-dialog q-legal-dialog"
            surfaceMotion="panel"
            dismissOnBackdrop
            onClose={() => setLegal(null)}
          >
            <section className="q-legal-paper">
              <button
                className="button"
                type="button"
                onClick={() => setLegal(null)}
              >
                Retour à mon inscription
              </button>
              {legal === 'terms' ? <TermsContent /> : <PrivacyContent />}
            </section>
          </QardDialog>
        )}
      </AnimatePresence>
      <form
        className={`auth-form auth-form-card ${styles.form}`}
        onSubmit={submit}
        noValidate
        aria-busy={pending}
        data-handoff={entering || undefined}
      >
        <div className={styles.topline}>
          <span className="auth-kicker">VOTRE ESPACE QARD</span>
          <span className={styles.stepCount} aria-live="polite">
            {result === 'email'
              ? 'E-mail envoyé'
              : result
                ? 'Terminé'
                : `Étape ${step + 1} sur 2`}
          </span>
        </div>
        <div
          className={styles.progress}
          aria-label={
            result === 'email'
              ? 'Confirmation en attente'
              : result
                ? 'Inscription terminée'
                : `Étape ${step + 1} sur 2`
          }
        >
          <ol>
            {[0, 1].map((index) => (
              <li
                key={index}
                data-state={
                  stage > index ? 'done' : stage === index ? 'current' : 'next'
                }
              >
                <button
                  type="button"
                  disabled={pending || !!result || index >= step}
                  aria-current={stage === index ? 'step' : undefined}
                  aria-label={`${index < step ? 'Revenir à l’étape' : 'Étape'} ${index + 1} : ${labels[index]}`}
                  onClick={() => move(index as SignupStep)}
                >
                  <span className={styles.stepNumber} aria-hidden="true">
                    {stage > index ? <Check size={12} /> : index + 1}
                  </span>
                  <span>
                    {['E-mail', 'Mot de passe', 'Confirmation'][index]}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div ref={panel} className={styles.stage} data-confirmed={!!result}>
          <div className="auth-heading">
            <h1 ref={heading} tabIndex={-1}>
              {result
                ? result === 'session'
                  ? 'Votre compte est créé'
                  : 'Confirmez votre e-mail'
                : headings[step]}
            </h1>
            <p>
              {result
                ? result === 'session'
                  ? 'Personnalisez votre carte avant de rejoindre votre espace.'
                  : 'Un lien vous attend dans votre boîte mail pour activer votre compte.'
                : descriptions[step]}
            </p>
          </div>
          {result ? (
            <output className={styles.success}>
              <span className={styles.successMark}>
                {result === 'session' ? (
                  <>
                    <ConfirmationMark size={46} />
                    <sup className={styles.signature} aria-hidden="true">
                      *
                    </sup>
                  </>
                ) : (
                  <Mail aria-hidden="true" />
                )}
              </span>
              {result === 'email' && (
                <p>
                  Envoyé à <strong>{fields.email}</strong>. Consultez votre
                  messagerie, y compris les courriers indésirables.
                </p>
              )}
              {result === 'email' && (
                <span aria-live="polite">{resendMessage}</span>
              )}
            </output>
          ) : (
            <div className={styles.fields}>
              {/* Keep field values mounted for autofill; only the current field is interactive. */}
              {names.map((name, index) => (
                <label
                  key={name}
                  hidden={step !== Math.min(index, 1)}
                  htmlFor={`signup-${name}`}
                >
                  {labels[index]}
                  <span className="password-field">
                    <input
                      id={`signup-${name}`}
                      name={name}
                      type={
                        index === 0
                          ? 'email'
                          : step === Math.min(index, 1) && visible
                            ? 'text'
                            : 'password'
                      }
                      autoComplete={index === 0 ? 'email' : 'new-password'}
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      disabled={pending || step !== Math.min(index, 1)}
                      value={fields[name]}
                      minLength={index ? 8 : undefined}
                      placeholder={
                        index === 0
                          ? 'vous@exemple.fr'
                          : index === 1
                            ? '8 caractères minimum'
                            : 'Confirmez-le'
                      }
                      aria-invalid={
                        !!error &&
                        error === validationMessage &&
                        name === invalidField
                      }
                      aria-describedby={
                        step === Math.min(index, 1)
                          ? error
                            ? 'signup-error'
                            : index
                              ? 'signup-hint'
                              : undefined
                          : undefined
                      }
                      onChange={(event) => {
                        setFields((current) => ({
                          ...current,
                          [name]: event.target.value,
                        }));
                        setError('');
                      }}
                      onBlur={(event) => {
                        if (
                          event.currentTarget.value &&
                          step === Math.min(index, 1)
                        )
                          setError(signupError(step, fields));
                      }}
                    />
                    {index > 0 && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => setVisible((value) => !value)}
                        aria-label={
                          visible
                            ? 'Masquer le mot de passe'
                            : 'Afficher le mot de passe'
                        }
                        aria-pressed={visible}
                      >
                        {visible ? <EyeOff /> : <Eye />}
                      </button>
                    )}
                  </span>
                </label>
              ))}
              <div className={styles.feedback} aria-live="polite">
                {error ? (
                  <p id="signup-error" role="alert" className={styles.error}>
                    {error}
                  </p>
                ) : (
                  step > 0 && (
                    <p id="signup-hint" data-valid={validPassword && matches}>
                      {validPassword && matches && <Check size={14} />}
                      {matches
                        ? 'Les mots de passe correspondent.'
                        : 'Au moins 8 caractères.'}
                    </p>
                  )
                )}
              </div>
            </div>
          )}
          {!result && step === 1 && (
            <p className="auth-legal-note">
              Vous acceptez les{' '}
              <button
                type="button"
                className="q-text-link"
                onClick={() => setLegal('terms')}
              >
                conditions d’utilisation
              </button>{' '}
              et la{' '}
              <button
                type="button"
                className="q-text-link"
                onClick={() => setLegal('privacy')}
              >
                politique de confidentialité
              </button>
              .
            </p>
          )}
          {!result &&
            step === 0 &&
            process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true' && (
              <button
                type="button"
                disabled={pending}
                className={styles.google}
                onClick={googleSignIn}
              >
                Continuer avec Google
              </button>
            )}
        </div>
        <div className="auth-actions">
          {result === 'email' ? (
            <>
              <button
                type="button"
                className={styles.primary}
                disabled={pending || resendWait > 0}
                onClick={() => void resend()}
              >
                {resendWait
                  ? `Renvoyer dans ${resendWait} s`
                  : 'Renvoyer le lien'}
              </button>
              <div className={styles.emailOptions}>
                <button
                  type="button"
                  className={styles.back}
                  disabled={pending}
                  onClick={() => {
                    setResult(null);
                    setStep(0);
                    setError('');
                  }}
                >
                  Changer d’adresse
                </button>
                <Link href="/login">Se connecter</Link>
              </div>
            </>
          ) : (
            <button
              type={result ? 'button' : 'submit'}
              onClick={result ? enter : undefined}
              className={styles.primary}
              disabled={pending}
            >
              <AuthButtonContent
                pending={pending}
                label={
                  result
                    ? 'Personnaliser ma Qard'
                    : step === 1
                      ? 'Créer mon compte'
                      : 'Continuer'
                }
                busyLabel={
                  redirecting
                    ? 'Vers la connexion…'
                    : entering
                      ? 'Préparation de votre carte…'
                      : step === 0
                        ? 'Vérification…'
                        : 'Création en cours…'
                }
              />
            </button>
          )}
          {!result &&
            (step === 0 ? (
              <footer>
                Déjà un compte ? <Link href="/login">Se connecter</Link>
              </footer>
            ) : (
              <button
                type="button"
                disabled={pending}
                className={styles.back}
                onClick={() => move((step - 1) as SignupStep)}
              >
                <ArrowLeft size={18} /> Retour
              </button>
            ))}
        </div>
      </form>
    </>
  );
}
