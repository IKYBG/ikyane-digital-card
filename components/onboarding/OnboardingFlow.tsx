'use client';
import {
  backQuestionFrames,
  questionFrames,
  questionTiming,
} from '@/lib/qard/motion';
import { AuthButtonContent } from '@/components/auth/AuthButtonContent';
import { haptic } from '@/lib/qard/haptics';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import Image from 'next/image';
import { ZodError } from 'zod';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Camera, UserRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuthArrival } from '@/components/qard/MotionProvider';
import { getPublicProfileUrl } from '@/lib/qard/url';
import { contactInputError, normalizeSocialUrl } from '@/lib/qard/social';
import { slugSchema, socialLinkSchema } from '@/lib/qard/validation';
import type { Profile } from '@/types/database';
import styles from './onboarding.module.css';

const steps = [
  {
    label: 'Identité',
    title: 'Sous quel nom vous présenter ?',
    description: 'Choisissez le nom visible sur votre carte.',
  },
  {
    label: 'Adresse',
    title: 'Une adresse à votre image.',
    description: 'Un identifiant simple, pour partager votre Qard partout.',
  },
  {
    label: 'Photo',
    title: 'Un visage, une rencontre.',
    description:
      'Ajoutez une photo pour être reconnu. Vous pourrez aussi le faire plus tard.',
  },
  {
    label: 'Contact',
    title: 'Gardez le lien.',
    description: 'Ce premier contact est facultatif.',
  },
];
const platforms = [
  ['instagram', 'Instagram'],
  ['linkedin', 'LinkedIn'],
  ['github', 'GitHub'],
  ['phone', 'Téléphone'],
  ['email', 'E-mail'],
  ['website', 'Site web'],
];

export function OnboardingFlow({ profile }: { profile: Profile }) {
  const router = useRouter();
  const arrival = useAuthArrival();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.display_name);
  const [slug, setSlug] = useState(profile.slug);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const [contactType, setContactType] = useState('instagram');
  const drafts = useRef(new Map<string, string>());
  const [contact, setContact] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [firstName, setFirstName] = useState(profile.first_name ?? '');
  const [lastName, setLastName] = useState(profile.last_name ?? '');
  const customName = useRef(
    Boolean(
      (profile.first_name || profile.last_name) &&
      profile.display_name.trim() !==
        [profile.first_name, profile.last_name]
          .map((part) => part?.trim())
          .filter(Boolean)
          .join(' '),
    ),
  );
  const locked = useRef(false);
  const savedContact = useRef('');
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const previous = useRef(0);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = step;
    if (before === step) return;
    heading.current?.focus({ preventScroll: true });
    // Keep the new question in view after closing the mobile keyboard.
    if (panel.current && panel.current.getBoundingClientRect().top < 0) {
      panel.current.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = panel.current?.animate(
      before > step ? backQuestionFrames : questionFrames,
      questionTiming,
    );
    return () => animation?.cancel();
  }, [step]);

  const checkSlug = useCallback(
    async (value: string, signal?: AbortSignal) => {
      const parsed = slugSchema.safeParse(value);
      if (!parsed.success) return parsed.error.issues[0].message;
      if (parsed.data === profile.slug) return '';
      const response = await fetch(
        `/api/slugs/${encodeURIComponent(parsed.data)}`,
        { signal },
      );
      if (!response.ok)
        throw new Error('Vérification indisponible. Réessayez.');
      const result = await response.json();
      return result.available
        ? ''
        : (result.error ?? 'Cet identifiant est déjà pris.');
    },
    [profile.slug],
  );
  useEffect(() => {
    if (step !== 1 || !slug.trim()) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const error = await checkSlug(slug, controller.signal);
        if (!controller.signal.aborted) setStatus(error || 'Disponible');
      } catch {
        if (!controller.signal.aborted)
          setStatus(
            'Vérification indisponible. Vous pouvez réessayer avec Continuer.',
          );
      }
    }, 350);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [slug, step, checkSlug]);

  function back() {
    if (locked.current) return;
    setStatus('');
    setStep((value) => Math.max(0, value - 1));
  }
  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || locked.current) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 5_242_880
    ) {
      setStatus('Choisissez une image JPG, PNG ou WebP de moins de 5 Mo.');
      return;
    }
    locked.current = true;
    setBusy(true);
    setStatus('');
    try {
      const supabase = createClient();
      const { data: user } = await supabase.auth.getUser();
      if (!user.user)
        throw new Error('Votre session a expiré. Reconnectez-vous.');
      const path = `${user.user.id}/${crypto.randomUUID()}.${file.type.split('/')[1]}`;
      const { error } = await supabase.storage
        .from('avatars')
        .upload(path, file);
      if (error) throw error;
      setAvatarUrl(
        supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl,
      );
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : 'La photo n’a pas pu être ajoutée. Réessayez.',
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || leaving) return;
    setStatus('');
    if (!name.trim()) {
      setStep(0);
      setStatus('Indiquez le nom à afficher sur votre carte.');
      return;
    }
    const submitter = (event.nativeEvent as SubmitEvent | undefined)?.submitter;
    const publish = submitter?.getAttribute('value') !== 'draft';
    setSavingDraft(!publish);
    locked.current = true;
    setBusy(true);
    try {
      if (step < 3) {
        if (step === 1) {
          const error = await checkSlug(slug);
          if (error) {
            setStatus(error);
            return;
          }
        }
        setStep(step + 1);
        return;
      }
      if (contact.trim()) {
        const error = contactInputError(contactType, contact);
        if (error) throw new Error(error);
      }
      const cleanSlug = slugSchema.parse(slug);
      const link = contact.trim()
        ? socialLinkSchema.parse({
            platform: contactType,
            url: normalizeSocialUrl(contactType, contact.trim()),
            enabled: true,
          })
        : null;
      const supabase = createClient();
      if (cleanSlug !== profile.slug) {
        const response = await fetch('/api/profile/slug', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ slug: cleanSlug }),
        });
        if (!response.ok)
          throw new Error(
            (await response.json()).error ??
              'Cette adresse n’a pas pu être enregistrée.',
          );
      }
      // Do not complete onboarding until the optional contact has been saved.
      // A retry after a profile error must not insert the same contact twice.
      const signature = link ? `${link.platform}:${link.url}` : '';
      if (link && savedContact.current !== signature) {
        const { error } = await supabase.from('qard_social_links').insert({
          ...link,
          profile_id: profile.id,
          label: null,
          username:
            contact.trim().length <= 80 ? contact.trim().replace(/^@/, '') : '',
          position: 0,
        });
        if (error) throw error;
        savedContact.current = signature;
      }
      const { error } = await supabase
        .from('qard_profiles')
        .update({
          display_name: name.trim(),
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          avatar_url: avatarUrl,
          onboarding_completed: true,
          published: publish,
        })
        .eq('id', profile.id);
      if (error) throw error;
      haptic('success');
      setLeaving(true);
      arrival?.begin();
      // The authenticated layout loads after this write. A second refresh
      // would discard that navigation and fetch the same profile again.
      router.replace('/dashboard?bienvenue=1');
    } catch (error) {
      setStatus(
        error instanceof ZodError
          ? (error.issues[0]?.message ?? 'Vérifiez les informations saisies.')
          : error instanceof Error
            ? error.message
            : 'L’enregistrement a échoué. Vos informations sont conservées, réessayez.',
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const current = steps[step];
  const pending = busy || leaving;
  return (
    <form
      className={`auth-form auth-form-card ${styles.form}`}
      onSubmit={submit}
      noValidate
      aria-busy={pending}
    >
      <div className={styles.topline}>
        <span className="auth-kicker">VOTRE PREMIÈRE QARD</span>
        <span className={styles.count}>Étape {step + 1} sur 4</span>
      </div>
      <ol
        className={styles.progress}
        aria-label="Personnalisation de votre carte"
      >
        {steps.map((item, index) => (
          <li
            key={item.label}
            aria-current={index === step ? 'step' : undefined}
            data-done={index < step}
          >
            <span>
              {index < step ? (
                <Check size={12} aria-hidden="true" />
              ) : (
                index + 1
              )}
            </span>
            {item.label}
          </li>
        ))}
      </ol>
      <div className={styles.stage} ref={panel}>
        <div className="auth-heading">
          <h1 ref={heading} tabIndex={-1}>
            {current.title}
          </h1>
          <p>{current.description}</p>
        </div>
        <fieldset className={styles.fields} disabled={pending}>
          <legend className={styles.visuallyHidden}>{current.label}</legend>
          {step === 0 && (
            <>
              <div className={styles.names}>
                <label htmlFor="onboarding-first-name">
                  Prénom
                  <input
                    type="text"
                    id="onboarding-first-name"
                    name="firstName"
                    // Standard HTML name tokens; oxlint currently rejects these valid values.
                    // oxlint-disable-next-line jsx-a11y/autocomplete-valid
                    autoComplete="given-name"
                    maxLength={60}
                    value={firstName}
                    onChange={(e) => {
                      setStatus('');
                      setFirstName(e.target.value);
                      if (!customName.current)
                        setName(
                          [e.target.value.trim(), lastName.trim()]
                            .filter(Boolean)
                            .join(' ')
                            .slice(0, 80),
                        );
                    }}
                  />
                </label>
                <label htmlFor="onboarding-last-name">
                  Nom (facultatif)
                  <input
                    type="text"
                    id="onboarding-last-name"
                    name="lastName"
                    // oxlint-disable-next-line jsx-a11y/autocomplete-valid
                    autoComplete="family-name"
                    maxLength={60}
                    value={lastName}
                    onChange={(e) => {
                      setStatus('');
                      setLastName(e.target.value);
                      if (!customName.current)
                        setName(
                          [firstName.trim(), e.target.value.trim()]
                            .filter(Boolean)
                            .join(' ')
                            .slice(0, 80),
                        );
                    }}
                  />
                </label>
              </div>
              <label htmlFor="onboarding-name">
                Nom affiché
                <input
                  id="onboarding-name"
                  name="displayName"
                  autoComplete="name"
                  placeholder="Votre prénom et votre nom"
                  maxLength={80}
                  value={name}
                  onChange={(e) => {
                    setStatus('');
                    customName.current = true;
                    setName(e.target.value);
                  }}
                />
              </label>
            </>
          )}
          {step === 1 && (
            <label htmlFor="onboarding-slug">
              Identifiant public
              <input
                id="onboarding-slug"
                name="slug"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={30}
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value.toLowerCase());
                  setStatus(e.target.value.trim() ? 'Vérification…' : '');
                }}
                aria-describedby="qard-address"
              />
              <small id="qard-address" className={styles.address}>
                {getPublicProfileUrl(slug || 'votre-nom')}
              </small>
            </label>
          )}
          {step === 2 && (
            <label className={styles.upload}>
              <span className={styles.avatar}>
                {avatarUrl ? (
                  <Image
                    src={avatarUrl}
                    alt="Votre portrait"
                    sizes="76px"
                    width={76}
                    height={76}
                  />
                ) : (
                  <UserRound size={30} aria-hidden="true" />
                )}
                <span className={styles.camera}>
                  <Camera size={13} aria-hidden="true" />
                </span>
              </span>
              <span>
                <strong>
                  {busy
                    ? 'Ajout de la photo…'
                    : avatarUrl
                      ? 'Changer ma photo'
                      : 'Choisir ma photo'}
                </strong>
                <small>JPG, PNG ou WebP · 5 Mo max</small>
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={upload}
                aria-label={avatarUrl ? 'Changer ma photo' : 'Choisir ma photo'}
              />
            </label>
          )}
          {step === 3 && (
            <>
              <label htmlFor="onboarding-platform">
                Où vous retrouver ?
                <select
                  id="onboarding-platform"
                  value={contactType}
                  onChange={(e) => {
                    drafts.current.set(contactType, contact);
                    setContactType(e.target.value);
                    setContact(drafts.current.get(e.target.value) ?? '');
                    setStatus('');
                  }}
                >
                  {platforms.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="onboarding-contact">
                {contactType === 'email'
                  ? 'Adresse e-mail'
                  : contactType === 'phone'
                    ? 'Numéro de téléphone'
                    : contactType === 'website'
                      ? 'Adresse du site'
                      : 'Identifiant ou lien'}
                <input
                  id="onboarding-contact"
                  name="contact"
                  type={
                    contactType === 'email'
                      ? 'email'
                      : contactType === 'phone'
                        ? 'tel'
                        : 'text'
                  }
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={500}
                  value={contact}
                  onChange={(e) => {
                    setStatus('');
                    setContact(e.target.value);
                  }}
                  placeholder={
                    contactType === 'email'
                      ? 'vous@exemple.fr'
                      : contactType === 'phone'
                        ? '+33 6 12 34 56 78'
                        : contactType === 'website'
                          ? 'https://votre-site.fr'
                          : '@votreidentifiant'
                  }
                />
              </label>
            </>
          )}
        </fieldset>
        <output
          className={styles.feedback}
          aria-live="polite"
          data-success={status === 'Disponible'}
        >
          {status === 'Disponible' && <Check size={14} aria-hidden="true" />}
          {status}
        </output>
        {step === 3 && (
          <section
            className={styles.summary}
            aria-label="Résumé avant publication"
          >
            <div>
              <strong>{name}</strong> <span>/u/{slug}</span>
            </div>
            <small>
              {contact.trim()
                ? 'Votre carte et ce contact seront publics via ce lien.'
                : 'Votre carte sera publique, sans contact pour le moment.'}
            </small>
          </section>
        )}
      </div>
      <div className="auth-actions">
        <button type="submit" className={styles.primary} disabled={pending}>
          <AuthButtonContent
            label={
              step === 3
                ? 'Publier ma Qard'
                : step === 2 && !avatarUrl
                  ? 'Continuer sans photo'
                  : 'Continuer'
            }
            pending={pending && !savingDraft}
            confirmed={leaving && !savingDraft}
            busyLabel={
              leaving
                ? 'Votre espace arrive…'
                : step === 1
                  ? 'Vérification…'
                  : step === 3
                    ? 'Publication…'
                    : 'Un instant…'
            }
          />
        </button>
        <div className={styles.secondary}>
          {step > 0 ? (
            <button
              type="button"
              data-step-back=""
              className={styles.back}
              onClick={back}
              disabled={pending}
            >
              <ArrowLeft size={17} /> Retour
            </button>
          ) : (
            <p className={styles.note}>
              Vous pourrez modifier ces informations.
            </p>
          )}
          {step === 3 && (
            <button
              type="submit"
              value="draft"
              className={styles.back}
              disabled={pending}
              aria-busy={pending && savingDraft}
            >
              <span aria-live="polite">
                {pending && savingDraft
                  ? leaving
                    ? 'Brouillon enregistré'
                    : 'Enregistrement…'
                  : 'Continuer en brouillon'}
              </span>
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
