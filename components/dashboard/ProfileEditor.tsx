'use client';
import { useFeedback } from '@/components/qard/useFeedback';
import { RowText, RowIcon } from './RowFeedback';
import { haptic } from '@/lib/qard/haptics';
import { ProfileChapters } from './ProfileChapters';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { SurfaceLight } from '@/components/qard/SurfaceLight';
import { LivingWave } from '@/components/qard/LivingWave';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserRound, GraduationCap, Pencil, Globe2, Save } from 'lucide-react';
import { BannerScene } from '@/components/qard/BannerScene';
import { createClient } from '@/lib/supabase/client';
import { profileSchema } from '@/lib/qard/validation';
import type { QardData } from '@/types/database';
import {
  BannerVisibilityError,
  MediaUploader,
  saveProfileMedia,
} from './MediaUploader';
import { z } from 'zod';
import { withBanner } from './banners';
import BannerPicker from './BannerPicker';

const QardPreview = dynamic(
  () =>
    import('@/components/qard/QardPreview').then(
      (module) => module.QardPreview,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="preview-loading">Chargement de l’aperçu…</div>
    ),
  },
);

type Values = z.infer<typeof profileSchema>;
// Per-profile, in-memory drafts survive navigation without persisting personal data on disk.
const profileDrafts = new Map<string, Values>();
function subscribeToMobileViewport(onChange: () => void) {
  const query = window.matchMedia('(max-width: 1000px)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function getMobileViewport() {
  return window.matchMedia('(max-width: 1000px)').matches;
}

export function ProfileEditor({ data }: { data: QardData }) {
  const [avatar, setAvatar] = useState(data.profile.avatar_url);
  useEffect(() => {
    const reveal = () => {
      if (location.hash === '#visibility') {
        const section =
          document.querySelector<HTMLDetailsElement>('#visibility');
        if (section) {
          section.open = true;
          section.scrollIntoView({ block: 'center' });
          section.querySelector('summary')?.focus({ preventScroll: true });
        }
      } else if (location.hash === '#banner') {
        document
          .querySelector<HTMLButtonElement>(
            '#banner .media-banners .media-image-action',
          )
          ?.focus({ preventScroll: true });
      }
    };
    const frame = requestAnimationFrame(reveal);
    window.addEventListener('hashchange', reveal);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', reveal);
    };
  }, []);
  const [banner, setBanner] = useState(data.profile.banner_url);
  const [choosingBanner, setChoosingBanner] = useState(false);
  const [trial, setTrial] = useState<string | null>(null);
  const [showBanner, setShowBanner] = useState(data.appearance.show_banner);
  const router = useRouter();
  const [status, setStatus] = useState<
    'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'invalid'
  >(() => (profileDrafts.has(data.profile.id) ? 'error' : 'idle'));
  const links = data.links;
  const isMobile = useSyncExternalStore(
    subscribeToMobileViewport,
    getMobileViewport,
    () => true,
  );
  const previewVisible = !isMobile;
  const editedField = useRef('');
  const [savedField, confirmField] = useFeedback();
  const savedLabel = (name: string) =>
    savedField === name ? 'Enregistré' : '';
  const hasEdited = useRef(false);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveRevision = useRef(0);
  const lastQueuedProfile = useRef('');
  const {
    register,
    reset,
    control,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(
      profileSchema.omit({
        email_public: true,
        phone_public: true,
        website: true,
      }),
    ),
    mode: 'onChange',
    defaultValues: {
      display_name: data.profile.display_name,
      first_name: data.profile.first_name ?? '',
      last_name: data.profile.last_name ?? '',
      headline: data.profile.headline ?? '',
      bio: data.profile.bio ?? '',
      company: data.profile.company ?? '',
      job_title: data.profile.job_title ?? '',
      location: data.profile.location ?? '',
      email_public: data.profile.email_public ?? '',
      phone_public: data.profile.phone_public ?? '',
      website: data.profile.website ?? '',
      published: data.profile.published,
      show_branding: data.profile.show_branding,
      ...profileDrafts.get(data.profile.id),
    },
  });
  // `watch()` returns a new object during unrelated renders. That was restarting
  // the autosave timer after every status change and could replay stale values.
  // `useWatch` only publishes actual form changes, keeping saves deterministic.
  const values = useWatch({ control }) as Values;
  const deferredValues = useDeferredValue(values);
  const deferredLinks = useDeferredValue(links);
  const persistProfileValues = useCallback(
    async (nextValues: Values) => {
      const parsed = profileSchema
        .omit({ email_public: true, phone_public: true, website: true })
        .safeParse(nextValues);
      if (!parsed.success) {
        profileDrafts.set(data.profile.id, nextValues);
        // Invalidate queued snapshots immediately: an older request cannot label
        // a rejected visible draft as saved when it eventually completes.
        saveRevision.current++;
        lastQueuedProfile.current = '';
        for (const issue of parsed.error.issues) {
          const field = issue.path[0] as keyof Values;
          if (field)
            setError(field, { type: 'validate', message: issue.message });
        }
        setStatus('invalid');
        return;
      }
      clearErrors();
      const payload = parsed.data;
      const signature = JSON.stringify(payload);
      if (signature === lastQueuedProfile.current) return;
      profileDrafts.set(data.profile.id, nextValues);
      lastQueuedProfile.current = signature;
      setStatus('saving');
      const revision = ++saveRevision.current;
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(async () => {
          const { data: saved, error } = await createClient()
            .from('qard_profiles')
            .update(payload)
            .eq('id', data.profile.id)
            .select('id,bio,updated_at')
            .single();
          const bioWasSaved =
            payload.bio === undefined || saved?.bio === payload.bio;
          const failed = Boolean(error || !saved || !bioWasSaved);
          if (!failed) {
            if (
              JSON.stringify(profileDrafts.get(data.profile.id)) ===
              JSON.stringify(nextValues)
            )
              profileDrafts.delete(data.profile.id);
            router.refresh();
          }
          if (failed && lastQueuedProfile.current === signature)
            lastQueuedProfile.current = '';
          if (revision === saveRevision.current) {
            setStatus(failed ? 'error' : 'saved');
            if (!failed) confirmField(editedField.current);
          }
        })
        .catch(() => {
          if (lastQueuedProfile.current === signature)
            lastQueuedProfile.current = '';
          if (revision === saveRevision.current) setStatus('error');
        });
      await saveQueue.current;
    },
    [data.profile.id, router, setError, clearErrors, confirmField],
  );
  useEffect(() => {
    if (!hasEdited.current) return;
    profileDrafts.set(data.profile.id, values);
    const timer = window.setTimeout(() => {
      void persistProfileValues(values);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [values, persistProfileValues, isDirty, data.profile.id]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!profileDrafts.has(data.profile.id)) return;
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [data.profile.id]);
  const current = useMemo<QardData>(
    () => ({
      ...data,
      links: deferredLinks,
      appearance: {
        ...data.appearance,
        show_banner: showBanner,
      },
      profile: {
        ...data.profile,
        ...deferredValues,
        avatar_url: avatar,
        banner_url: banner,
      },
    }),
    [data, deferredValues, avatar, banner, deferredLinks, showBanner],
  );

  const preview = trial ? withBanner(current, trial) : current;

  async function persistMedia(
    field: 'avatar_url' | 'banner_url',
    nextValue: string | null,
  ) {
    const setValue = field === 'avatar_url' ? setAvatar : setBanner;
    setStatus('saving');

    try {
      await saveProfileMedia(data.profile.id, field, nextValue, showBanner);
      setValue(nextValue);
      if (field === 'banner_url' && nextValue) setShowBanner(true);
    } catch (error) {
      setStatus(profileDrafts.has(data.profile.id) ? 'error' : 'idle');
      if (error instanceof BannerVisibilityError) {
        setValue(nextValue);
        router.refresh();
      }
      throw error;
    }

    setStatus(
      profileDrafts.has(data.profile.id)
        ? 'error'
        : profileSchema
              .omit({ email_public: true, phone_public: true, website: true })
              .safeParse(getValues()).success
          ? 'saved'
          : 'invalid',
    );
    router.refresh();
  }

  return (
    <div className="q-editor-layout">
      <section className="q-editor-column">
        <form
          className="editor-form q-identity-form"
          onSubmit={(e) => e.preventDefault()}
          onChangeCapture={(event) => {
            // Media is persisted only after confirming the crop/animation.
            if (
              event.target instanceof HTMLInputElement &&
              event.target.type === 'file'
            )
              return;
            if (
              event.target instanceof HTMLInputElement ||
              event.target instanceof HTMLTextAreaElement
            ) {
              editedField.current = event.target.name;
              confirmField('');
            }
            hasEdited.current = true;
            saveRevision.current++;
            setStatus('dirty');
          }}
          onBlurCapture={() => {
            if (hasEdited.current) void persistProfileValues(getValues());
          }}
        >
          <header className="q-identity-head" data-workspace-arrival>
            <div>
              <span>Ma Qard</span>
              <h1>Mon identité</h1>
            </div>
            <div className={`save-state ${status}`} aria-live="polite">
              {trial ? <Pencil size={14} /> : <Save size={14} />}
              {trial ? (
                'Aperçu de la bannière'
              ) : status === 'dirty' ? (
                'Modifications…'
              ) : status === 'saving' ? (
                'Enregistrement…'
              ) : status === 'invalid' ? (
                'À corriger · saisie conservée'
              ) : status === 'error' ? (
                <>
                  <span>Non enregistré · brouillon conservé</span>
                  <div className="q-draft-actions">
                    <button
                      type="button"
                      onClick={() => void persistProfileValues(getValues())}
                    >
                      Réessayer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        profileDrafts.delete(data.profile.id);
                        hasEdited.current = false;
                        lastQueuedProfile.current = '';
                        reset({
                          ...getValues(),
                          ...Object.fromEntries(
                            Object.keys(getValues()).map((key) => [
                              key,
                              data.profile[key as keyof typeof data.profile] ??
                                '',
                            ]),
                          ),
                        } as Values);
                        setStatus('idle');
                      }}
                    >
                      Abandonner le brouillon
                    </button>
                  </div>
                </>
              ) : (
                'Enregistrement automatique'
              )}
            </div>
          </header>
          <fieldset
            className="profile-form-section q-identity-section"
            data-workspace-arrival
          >
            <div className="q-edit-card" id="banner">
              <QardPreviewDialog
                data={preview}
                label="Aperçu"
                triggerClassName="q-edit-card-preview-trigger"
              />
              <SurfaceLight />
              <MediaUploader
                bucket="banners"
                variant="card"
                userId={data.profile.user_id}
                value={preview.profile.banner_url}
                onChoose={() => {
                  haptic('soft');
                  setChoosingBanner(true);
                }}
                onChange={(next) => persistMedia('banner_url', next)}
                label="Bannière"
                maxMb={8}
              />
              <MediaUploader
                bucket="avatars"
                variant="card"
                userId={data.profile.user_id}
                value={avatar}
                onChange={(next) => persistMedia('avatar_url', next)}
                label="Photo de profil"
              />
              <div className="q-edit-card-name">
                <strong>{values.display_name}</strong>
                <span>{values.headline}</span>
              </div>
            </div>
          </fieldset>
          <section
            className="q-identity-paper"
            data-workspace-arrival
            aria-label="Informations de la carte"
          >
            <LivingWave />
            <div className="q-edit-fields">
              <label>
                <RowIcon active={savedField === 'display_name'}>
                  <UserRound />
                </RowIcon>
                <span>
                  <RowText mark={false} message={savedLabel('display_name')}>
                    Nom affiché
                  </RowText>
                  <input
                    aria-label="Nom affiché"
                    {...register('display_name')}
                    aria-invalid={Boolean(errors.display_name)}
                    aria-describedby={
                      errors.display_name
                        ? 'identity-display_name-hint'
                        : undefined
                    }
                  />
                  {errors.display_name && (
                    <small
                      id="identity-display_name-hint"
                      className="field-error"
                    >
                      {errors.display_name.message}
                    </small>
                  )}
                </span>
                <Pencil size={19} />
              </label>
              <label>
                <RowIcon active={savedField === 'headline'}>
                  <GraduationCap />
                </RowIcon>
                <span>
                  <RowText mark={false} message={savedLabel('headline')}>
                    Activité
                  </RowText>
                  <input
                    aria-label="Activité"
                    {...register('headline')}
                    aria-invalid={Boolean(errors.headline)}
                    aria-describedby={
                      errors.headline ? 'identity-headline-hint' : undefined
                    }
                    placeholder="Votre activité"
                  />
                  {errors.headline && (
                    <small id="identity-headline-hint" className="field-error">
                      {errors.headline.message}
                    </small>
                  )}
                </span>
                <Pencil size={19} />
              </label>
            </div>
            <ProfileChapters>
              <>
                <div className="field-row two">
                  <label>
                    <RowText mark={true} message={savedLabel('first_name')}>
                      Prénom
                    </RowText>
                    <input
                      aria-label="Prénom"
                      type="text"
                      placeholder="Votre prénom"
                      {...register('first_name')}
                      aria-invalid={Boolean(errors.first_name)}
                      aria-describedby={
                        errors.first_name
                          ? 'identity-first_name-hint'
                          : undefined
                      }
                    />
                    {errors.first_name && (
                      <small
                        id="identity-first_name-hint"
                        className="field-error"
                      >
                        {errors.first_name.message}
                      </small>
                    )}
                  </label>
                  <label>
                    <RowText mark={true} message={savedLabel('last_name')}>
                      Nom
                    </RowText>
                    <input
                      aria-label="Nom"
                      type="text"
                      placeholder="Votre nom"
                      {...register('last_name')}
                      aria-invalid={Boolean(errors.last_name)}
                      aria-describedby={
                        errors.last_name ? 'identity-last_name-hint' : undefined
                      }
                    />
                    {errors.last_name && (
                      <small
                        id="identity-last_name-hint"
                        className="field-error"
                      >
                        {errors.last_name.message}
                      </small>
                    )}
                  </label>
                </div>
                <label>
                  <RowText mark={true} message={savedLabel('job_title')}>
                    Métier
                  </RowText>
                  <input
                    aria-label="Métier"
                    placeholder="Votre métier"
                    autoComplete="organization-title"
                    {...register('job_title')}
                    aria-invalid={Boolean(errors.job_title)}
                    aria-describedby={
                      errors.job_title ? 'identity-job_title-hint' : undefined
                    }
                  />
                  {errors.job_title && (
                    <small id="identity-job_title-hint" className="field-error">
                      {errors.job_title.message}
                    </small>
                  )}
                </label>
              </>
              <>
                <label>
                  <RowText mark={true} message={savedLabel('company')}>
                    Entreprise / école
                  </RowText>
                  <input
                    aria-label="Entreprise / école"
                    placeholder="Votre entreprise ou école"
                    autoComplete="organization"
                    {...register('company')}
                    aria-invalid={Boolean(errors.company)}
                    aria-describedby={
                      errors.company ? 'identity-company-hint' : undefined
                    }
                  />
                  {errors.company && (
                    <small id="identity-company-hint" className="field-error">
                      {errors.company.message}
                    </small>
                  )}
                </label>
                <label>
                  <RowText mark={true} message={savedLabel('location')}>
                    Localisation
                  </RowText>
                  <input
                    aria-label="Localisation"
                    placeholder="Votre ville"
                    autoComplete="address-level2"
                    {...register('location')}
                    aria-invalid={Boolean(errors.location)}
                    aria-describedby={
                      errors.location ? 'identity-location-hint' : undefined
                    }
                  />
                  {errors.location && (
                    <small id="identity-location-hint" className="field-error">
                      {errors.location.message}
                    </small>
                  )}
                </label>
                <label>
                  <RowText mark={true} message={savedLabel('bio')}>
                    Quelques mots sur vous
                  </RowText>
                  <textarea
                    aria-label="Quelques mots sur vous"
                    rows={3}
                    placeholder="Ce qui vous anime, ce que vous aimeriez partager…"
                    {...register('bio')}
                    aria-invalid={Boolean(errors.bio)}
                    aria-describedby={
                      errors.bio ? 'identity-bio-hint' : undefined
                    }
                  />
                  {errors.bio && (
                    <small id="identity-bio-hint" className="field-error">
                      {errors.bio.message}
                    </small>
                  )}
                </label>
              </>
            </ProfileChapters>
            <details
              id="visibility"
              className="editor-section profile-form-section publication-section"
            >
              <summary>
                <span className="section-icon">
                  <Globe2 size={17} />
                </span>
                <span>
                  <b>Visibilité</b>
                  <small>Publication et signature Qard</small>
                </span>
              </summary>
              <div className="editor-section-body">
                <label className="toggle-row">
                  <span>
                    <b>Qard publiée</b>
                    <small>
                      <RowText mark message={savedLabel('published')}>
                        {values.published
                          ? 'Accessible avec votre lien et votre QR code.'
                          : 'Votre lien et votre QR code sont inactifs.'}
                      </RowText>
                    </small>
                  </span>
                  <input
                    aria-label="Publier la Qard"
                    type="checkbox"
                    {...register('published', {
                      onChange: () => haptic('selection'),
                    })}
                  />
                </label>
                <label className="toggle-row">
                  <span>
                    <b>Signature Qard</b>
                    <small>
                      <RowText mark message={savedLabel('show_branding')}>
                        {data.profile.plan === 'free'
                          ? 'Obligatoire avec l’offre gratuite.'
                          : 'Afficher « Créé avec Qard » sous votre carte.'}
                      </RowText>
                    </small>
                  </span>
                  <input
                    name="show_branding"
                    aria-label="Afficher la signature Qard"
                    type="checkbox"
                    checked={values.show_branding}
                    onChange={(e) => {
                      haptic('selection');
                      setValue('show_branding', e.target.checked, {
                        shouldDirty: true,
                      });
                    }}
                    disabled={data.profile.plan === 'free'}
                  />
                </label>
              </div>
            </details>
          </section>
        </form>
      </section>
      {choosingBanner && (
        <BannerPicker
          data={current}
          banner={trial}
          setBanner={setTrial}
          saved={(next) => {
            setBanner(next.profile.banner_url);
            setShowBanner(next.appearance.show_banner);
          }}
          allowRecrop
          close={() => setChoosingBanner(false)}
        />
      )}
      <aside className="editor-preview editor-live-card">
        <BannerScene
          banner={preview.profile.banner_url}
          className="phone-frame q-editor-card-scene"
        >
          {previewVisible && <QardPreview data={preview} compact />}
        </BannerScene>
      </aside>
    </div>
  );
}
