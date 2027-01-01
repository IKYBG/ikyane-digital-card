'use client';
import Image from 'next/image';
import { warmImage, avatarSizes, bannerSizes } from '@/lib/qard/preview-images';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence } from 'motion/react';
import { QardDialog } from '@/components/qard/QardDialog';
import { useRef, useState, useEffect } from 'react';
import { Check, ImagePlus, Pencil, Loader2, Trash2, X } from 'lucide-react';
import { ProfileUploadError, uploadProfileImage } from '@/lib/qard/upload';
import { TouchCropper } from './TouchCropper';
import { createClient } from '@/lib/supabase/client';

import { ConfirmationMark } from '@/components/qard/ConfirmationMark';
import { haptic } from '@/lib/qard/haptics';
import {
  readBannerColour,
  rememberBannerColour,
} from '@/lib/qard/banner-sample';
import { bannerTokens } from '@/lib/qard/banner-palette';
import {
  finishPalette,
  UploadProgress,
  type UploadStep,
} from './UploadProgress';
import { bannerSaved } from './BannerPalette';
import styles from './MediaUploader.module.css';

// The image is already referenced by the profile. A failed visibility update
// must not delete its file or claim that publication succeeded.
export class BannerVisibilityError extends Error {}

export async function saveProfileMedia(
  profileId: string,
  field: 'avatar_url' | 'banner_url',
  nextValue: string | null,
  showBanner: boolean,
) {
  const supabase = createClient();
  const payload =
    field === 'avatar_url'
      ? { avatar_url: nextValue }
      : { banner_url: nextValue };
  const { data: savedProfile, error: profileError } = await supabase
    .from('qard_profiles')
    .update(payload)
    .eq('id', profileId)
    .select('id')
    .single();

  if (profileError || !savedProfile) {
    throw new Error('L’image n’a pas pu être enregistrée. Réessayez.');
  }

  if (field === 'banner_url' && nextValue && !showBanner) {
    const { error: appearanceError } = await supabase
      .from('qard_appearance')
      .update({ show_banner: true })
      .eq('profile_id', profileId);
    if (appearanceError) {
      throw new BannerVisibilityError(
        'Bannière enregistrée mais masquée. Réessayez pour l’afficher.',
      );
    }
  }
}

export function MediaUploader({
  bucket,
  value,
  onChange,
  onComplete,
  onChoose,
  recropSource,
  disabled = false,
  label,
  maxMb = 5,
  variant,
}: {
  bucket: 'avatars' | 'banners';
  userId: string;
  value: string | null;
  onChange: (url: string | null) => void | Promise<void>;
  label: string;
  maxMb?: number;
  variant?: 'card' | 'guide';
  onComplete?: () => void;
  onChoose?: () => void;
  // The image being tried may differ from the saved one used for upload cleanup.
  recropSource?: string | null;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const paletteRef = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();
  const [editingImage, setEditingImage] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const removalTitle =
    bucket === 'avatars' ? 'Supprimer la photo ?' : 'Supprimer la bannière ?';
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<UploadStep | null>(null);
  const lastVariant = useRef(-1);
  const [confirmed, setConfirmed] = useState(false);
  const [local, setLocal] = useState<{ url: string; preview: string } | null>(
    null,
  );
  const uploading = useRef(false);
  useEffect(() => {
    if (!confirmed) return;
    const timeout = setTimeout(() => setConfirmed(false), 1800);
    return () => clearTimeout(timeout);
  }, [confirmed]);
  useEffect(() => {
    if (!local) return;
    return () => URL.revokeObjectURL(local.preview);
  }, [local]);
  const [error, setError] = useState('');
  const [sessionExpired, setSessionExpired] = useState(false);
  const [selection, setSelection] = useState<{
    file: File;
    preview: string;
  } | null>(null);
  const [crop, setCrop] = useState({ zoom: 1, x: 0, y: 0 });
  useEffect(() => {
    if (!selection) return;
    return () => URL.revokeObjectURL(selection.preview);
  }, [selection]);
  function objectPath(url: string) {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const index = url.indexOf(marker);
    return index < 0
      ? null
      : decodeURIComponent(url.slice(index + marker.length).split('?')[0]);
  }
  function choose() {
    setError('');
    if (onChoose) onChoose();
    else input.current?.click();
  }
  function select(file?: File) {
    if (!file) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(
        file.type,
      ) ||
      file.size >
        (file.type === 'image/gif' ? Math.min(maxMb, 3) : maxMb) * 1024 * 1024
    )
      return setError(`Photos : ${maxMb} Mo · GIF : 3 Mo, 20 s maximum.`);
    setError('');
    setSessionExpired(false);
    setCrop({ zoom: 1, x: 0, y: 0 });
    setSelection({ file, preview: URL.createObjectURL(file) });
  }
  function closeCropper() {
    setSelection(null);
    if (input.current) input.current.value = '';
  }
  const cropRequest = useRef<AbortController | null>(null);
  useEffect(() => () => cropRequest.current?.abort(), [recropSource, value]);
  async function recrop() {
    const source = recropSource ?? value;
    if (!source || loading || disabled) return;
    const controller = new AbortController();
    cropRequest.current = controller;
    const timer = setTimeout(() => controller.abort('timeout'), 10000);
    setLoading(true);
    setError('');
    try {
      const response = await fetch(source, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('image');
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) {
        setError(
          'Cette animation doit être remplacée pour changer son cadrage.',
        );
        return;
      }
      select(new File([blob], 'image-actuelle', { type: blob.type }));
      setEditingImage(false);
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === 'timeout')
        setError(
          'Image indisponible. Réessayez ou choisissez une autre photo.',
        );
    } finally {
      clearTimeout(timer);
      cropRequest.current = null;
      setLoading(false);
    }
  }
  async function upload() {
    if (!selection || uploading.current) return;
    uploading.current = true;
    setConfirmed(false);
    const variant =
      lastVariant.current < 0
        ? Math.floor(Math.random() * 3)
        : (lastVariant.current + 1 + Math.floor(Math.random() * 2)) % 3;
    lastVariant.current = variant;
    setStep({ phase: 'prepare', variant });
    setLoading(true);
    setError('');
    setSessionExpired(false);
    try {
      const animated = selection.file.type === 'image/gif';
      const { blob, colour, dimensions } = animated
        ? { blob: selection.file, colour: undefined, dimensions: undefined }
        : await prepareImage(selection.file, bucket, crop);
      const palette = colour && bannerTokens(colour);
      const swatches = palette
        ? [
            palette['--q-personal-ambient-glow'],
            palette['--q-personal-ambient-secondary'],
            palette['--q-personal-accent'],
            palette['--q-personal-card-ink'],
          ]
        : undefined;
      setStep({ phase: 'send', variant, swatches, dimensions });
      const supabase = createClient();
      const { path, url: nextUrl } = await uploadProfileImage(bucket, blob);
      setStep({ phase: 'save', variant, swatches, dimensions });
      if (colour !== undefined) rememberBannerColour(nextUrl, colour);
      warmImage(nextUrl, bucket === 'banners' ? bannerSizes : avatarSizes);
      const previousPath = value ? objectPath(value) : null;
      try {
        await onChange(nextUrl);
      } catch (persistError) {
        if (!(persistError instanceof BannerVisibilityError))
          void supabase.storage
            .from(bucket)
            .remove([path])
            .catch(() => {});
        throw persistError;
      }
      // The confirmed image stays visible until its optimized URL has decoded.
      if (input.current)
        setLocal({ url: nextUrl, preview: URL.createObjectURL(blob) });
      if (swatches) await finishPalette(paletteRef.current);
      if (bucket === 'banners') bannerSaved(nextUrl);
      closeCropper();
      setConfirmed(true);
      if (input.current) {
        haptic('light');
        onComplete?.();
      }
      if (previousPath)
        void supabase.storage
          .from(bucket)
          .remove([previousPath])
          .catch(() => {});
    } catch (caught) {
      setSessionExpired(
        caught instanceof ProfileUploadError && caught.code === 'session',
      );
      setError(
        caught instanceof ProfileUploadError ||
          caught instanceof BannerVisibilityError
          ? caught.message
          : 'Impossible d’enregistrer cette image. Votre cadrage est conservé. Réessayez.',
      );
    } finally {
      uploading.current = false;
      setStep(null);
      setLoading(false);
    }
  }
  async function remove() {
    if (!value) return;
    setLoading(true);
    setError('');
    try {
      const path = objectPath(value);
      await onChange(null);
      setConfirmed(false);
      setLocal(null);
      if (bucket === 'banners') bannerSaved(null);
      setConfirmRemoval(false);
      if (path)
        void createClient()
          .storage.from(bucket)
          .remove([path])
          .catch(() => {});
    } catch {
      setError('Suppression non confirmée. Réessayez dans un instant.');
    } finally {
      setLoading(false);
    }
  }
  return (
    <div
      className={
        variant
          ? `q-photo-control media-${bucket} media-card`
          : `media-uploader media-${bucket}`
      }
    >
      <div
        className={`${variant ? 'q-photo-preview' : 'media-uploader-preview'} ${bucket === 'banners' ? 'banner' : 'avatar'}`}
      >
        {value ? (
          <Image
            key={value}
            src={value}
            onLoad={() =>
              setLocal((current) => (current?.url === value ? null : current))
            }
            alt={`Aperçu — ${label}`}
            fill
            sizes={bucket === 'banners' ? bannerSizes : avatarSizes}
            loading="eager"
            unoptimized={/\.gif(?:[?#]|$)/i.test(value)}
          />
        ) : (
          <ImagePlus size={20} aria-hidden="true" />
        )}
        {local && value === local.url && (
          <Image
            unoptimized
            fill
            src={local.preview}
            alt=""
            className={styles.local}
          />
        )}
        {variant === 'card' && (
          <button
            type="button"
            className="media-image-action"
            aria-label={`Changer ${label}`}
            disabled={disabled || loading}
            aria-haspopup={onChoose ? 'dialog' : undefined}
            onClick={choose}
          />
        )}
      </div>
      <div>
        <span>{label}</span>
        <small>
          {bucket === 'avatars'
            ? 'Photo ou GIF animé · 3 Mo pour une animation'
            : 'Photo ou GIF animé · 3 Mo, 20 s pour une animation'}
        </small>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(event) => {
          select(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={disabled || loading}
        aria-label={
          variant === 'guide' ? 'Choisir une photo' : `Modifier ${label}`
        }
        aria-haspopup={onChoose ? 'dialog' : undefined}
        onClick={() => {
          if (value && variant !== 'guide' && !onChoose) {
            setError('');
            setEditingImage(true);
          } else choose();
        }}
      >
        {loading ? (
          <Loader2 className="spin" size={17} />
        ) : confirmed ? (
          <ConfirmationMark size={17} />
        ) : (
          <Pencil size={17} />
        )}
        {variant === 'guide'
          ? 'Choisir une photo'
          : variant
            ? bucket === 'banners'
              ? confirmed
                ? 'Enregistrée'
                : 'Bannière'
              : ''
            : value
              ? 'Remplacer'
              : 'Ajouter'}
      </button>
      {variant === 'guide' &&
        recropSource &&
        !/\.gif(?:[?#]|$)/i.test(recropSource) && (
          <button
            type="button"
            aria-label="Recadrer"
            disabled={disabled || loading}
            onClick={() => void recrop()}
          >
            Recadrer
          </button>
        )}
      {value && variant !== 'guide' && (
        <button
          type="button"
          aria-label={`Supprimer ${label}`}
          disabled={loading}
          onClick={() => {
            setError('');
            setConfirmRemoval(true);
          }}
        >
          {variant ? <X size={17} /> : <Trash2 size={17} />}
        </button>
      )}
      <output className="sr-only">
        {confirmed ? label + ' enregistrée' : ''}
      </output>
      {error && !selection && !editingImage && !confirmRemoval && (
        <small className="field-error" role="alert">
          {error}
        </small>
      )}
      <AnimatePresence>
        {editingImage && (
          <QardDialog
            label={`Modifier ${label}`}
            className="q-preview-dialog media-remove-dialog"
            dismissOnBackdrop
            surfaceMotion="panel"
            onClose={() => {
              if (!loading) {
                setError('');
                setEditingImage(false);
              }
            }}
          >
            <section>
              <button
                type="button"
                className="media-dialog-close"
                aria-label="Fermer"
                disabled={loading}
                onClick={() => {
                  setError('');
                  setEditingImage(false);
                }}
              >
                <X size={20} />
              </button>
              <h2>{label}</h2>
              <p>
                Ajustez le cadrage de l’image actuelle ou choisissez un autre
                fichier.
              </p>
              <footer>
                <button
                  type="button"
                  className="button"
                  disabled={loading}
                  onClick={() => void recrop()}
                >
                  {loading ? 'Chargement…' : 'Recadrer'}
                </button>
                <button
                  type="button"
                  className="button button-ghost"
                  disabled={loading}
                  onClick={() => {
                    setEditingImage(false);
                    input.current?.click();
                  }}
                >
                  Remplacer
                </button>
              </footer>
              {error && <p role="alert">{error}</p>}
            </section>
          </QardDialog>
        )}
        {confirmRemoval && (
          <QardDialog
            label={removalTitle}
            className="q-preview-dialog media-remove-dialog"
            onClose={() => {
              if (!loading) {
                setError('');
                setConfirmRemoval(false);
              }
            }}
            dismissOnBackdrop
            surfaceMotion="panel"
          >
            <section>
              <h2>{removalTitle}</h2>
              <p>
                Votre carte utilisera son visuel par défaut. Vous pourrez
                ajouter une autre image ensuite.
              </p>
              {error && <p role="alert">{error}</p>}
              <footer>
                <button
                  type="button"
                  className="button button-ghost"
                  disabled={loading}
                  onClick={() => {
                    setError('');
                    setConfirmRemoval(false);
                  }}
                >
                  Garder l’image
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={loading}
                  data-remove-image=""
                  onClick={() => {
                    void remove();
                  }}
                >
                  {loading ? 'Suppression…' : 'Supprimer l’image'}
                </button>
              </footer>
            </section>
          </QardDialog>
        )}
        {selection && (
          <QardDialog
            className="image-cropper"
            label={`Ajuster ${label}`}
            onClose={() => {
              if (!loading) closeCropper();
            }}
          >
            <section className={step ? styles.processing : undefined}>
              <header>
                <div>
                  <span>
                    {step
                      ? bucket === 'banners'
                        ? 'Votre bannière'
                        : 'Votre photo'
                      : selection.file.type === 'image/gif'
                        ? 'Votre animation'
                        : 'Ajuster l’image'}
                  </span>
                  <small
                    className={styles.hint}
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {step ? (
                      <UploadProgress
                        step={step}
                        animated={selection.file.type === 'image/gif'}
                        banner={bucket === 'banners'}
                      />
                    ) : error && !sessionExpired ? (
                      <span role="alert" className={styles.failure}>
                        {error}
                      </span>
                    ) : selection.file.type === 'image/gif' ? (
                      'Animation conservée. Le GIF est ajusté au cadre sans recadrage.'
                    ) : bucket === 'avatars' ? (
                      'Placez votre visage au centre du cercle.'
                    ) : (
                      'Tout ce cadre sera visible, jusque dans les coins arrondis.'
                    )}
                  </small>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={closeCropper}
                  aria-label="Fermer"
                >
                  <X size={18} />
                </button>
              </header>
              <div className={styles.frame}>
                <TouchCropper
                  src={selection.preview}
                  bucket={bucket}
                  crop={crop}
                  onChange={setCrop}
                  disabled={loading}
                  animated={selection.file.type === 'image/gif'}
                />
                {step && selection.file.type !== 'image/gif' && (
                  <div className={styles.result}>
                    {step.swatches ? (
                      <>
                        <span>Palette de votre carte</span>
                        <span
                          ref={paletteRef}
                          className={styles.palette}
                          aria-hidden="true"
                        >
                          {step.swatches.map((background, index) => (
                            <i key={index} style={{ background }} />
                          ))}
                        </span>
                      </>
                    ) : step.dimensions ? (
                      <span>{step.dimensions}</span>
                    ) : null}
                  </div>
                )}
              </div>
              {error && sessionExpired && (
                <div className="media-upload-error" role="alert">
                  <p>{error}</p>
                  <Link
                    href={`/login?next=${encodeURIComponent(pathname)}`}
                    className="button button-ghost"
                  >
                    Me reconnecter
                  </Link>
                </div>
              )}
              <footer className={styles.actions}>
                <button
                  type="button"
                  className="button button-ghost"
                  disabled={loading}
                  onClick={closeCropper}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => void upload()}
                  aria-busy={loading}
                  className={`button ${styles.submit}`}
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 className="spin" size={17} />
                  ) : (
                    <Check size={17} />
                  )}
                  {loading
                    ? 'Enregistrement…'
                    : selection.file.type === 'image/gif'
                      ? 'Utiliser ce GIF'
                      : 'Appliquer'}
                </button>
              </footer>
            </section>
          </QardDialog>
        )}
      </AnimatePresence>
    </div>
  );
}

async function prepareImage(
  file: File,
  bucket: 'avatars' | 'banners',
  crop: { zoom: number; x: number; y: number },
) {
  const targetWidth = bucket === 'avatars' ? 1200 : 1560;
  // The banner extends below the front panel so its image remains visible in
  // the rounded shoulders. This output ratio mirrors that exact CSS surface.
  const targetHeight = bucket === 'avatars' ? 1200 : 1076;
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  const sourceRatio = bitmap.width / bitmap.height;
  const targetRatio = targetWidth / targetHeight;
  let sourceWidth = bitmap.width;
  let sourceHeight = bitmap.height;
  let sourceX = 0;
  let sourceY = 0;
  if (sourceRatio > targetRatio) {
    sourceWidth = bitmap.height * targetRatio;
  } else {
    sourceHeight = bitmap.width / targetRatio;
  }
  sourceWidth /= crop.zoom;
  sourceHeight /= crop.zoom;
  const availableX = Math.max(0, bitmap.width - sourceWidth);
  const availableY = Math.max(0, bitmap.height - sourceHeight);
  sourceX = (availableX * (crop.x / 100 + 1)) / 2;
  sourceY = (availableY * (crop.y / 100 + 1)) / 2;
  const canvas = document.createElement('canvas');
  // Do not upload upscaled pixels for a small photo or a tight crop.
  canvas.width = Math.max(1, Math.min(targetWidth, Math.round(sourceWidth)));
  canvas.height = Math.max(1, Math.min(targetHeight, Math.round(sourceHeight)));
  const context = canvas.getContext('2d');
  try {
    if (!context) throw new Error('Redimensionnement impossible');
    context.drawImage(
      bitmap,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  } finally {
    bitmap.close();
  }
  let colour;
  if (bucket === 'banners') {
    try {
      colour = readBannerColour(canvas);
    } catch {
      /* Fall back to the remote sample. */
    }
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.88),
  );
  if (!blob) throw new Error('Redimensionnement impossible');
  return { blob, colour, dimensions: `${canvas.width} × ${canvas.height} px` };
}
