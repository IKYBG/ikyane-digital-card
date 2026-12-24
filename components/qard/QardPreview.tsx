'use client';

/* oxlint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-static-element-interactions, next/no-html-link-for-pages -- the interactive card contains nested contact controls */
import Image from 'next/image';
import {
  memo,
  useRef,
  useEffect,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { turnCard } from '@/lib/qard/card-turn';
import * as motion from 'motion/react-m';
import { useReducedMotion } from 'motion/react';
import styles from './QardPreview.module.css';
import { qardMotion } from '@/lib/qard/motion';
import {
  ArrowRight,
  BriefcaseBusiness,
  GraduationCap,
  Sparkles,
  UserRound,
  ArrowLeft,
  MapPin,
} from 'lucide-react';
import type { QardData, SocialLink } from '@/types/database';
import { CardOrnament } from './CardOrnament';
import { resolveAppearance, cardTheme } from '@/lib/qard/appearance';
import { isSafePublicUrl, platformLabels } from '@/lib/qard/social';
import { SocialIcon } from './SocialIcon';

const directPlatforms = new Set(['email', 'phone', 'website']);

type DisplayLink = Pick<
  SocialLink,
  'id' | 'platform' | 'label' | 'url' | 'username'
>;

export const QardPreview = memo(function QardPreview({
  data,
  compact = false,
  analyticsAttributes = false,
  publicView = false,
}: {
  data: QardData;
  compact?: boolean;
  analyticsAttributes?: boolean;
  publicView?: boolean;
}) {
  const { profile, appearance } = data;
  const structuredName = [profile.first_name, profile.last_name]
    .map((part) => part?.trim())
    .filter(Boolean);
  const fullName =
    (structuredName.length === 2 ? structuredName.join(' ') : '') ||
    profile.display_name.trim() ||
    structuredName.join(' ');
  const cardRef = useRef<HTMLDivElement>(null);
  const dragFlippedRef = useRef(false);
  const gestureRef = useRef<{ x: number; y: number; time: number } | null>(
    null,
  );
  const reducedMotion = useReducedMotion();
  const [side, setSide] = useState<'front' | 'back'>('front');
  const turningRef = useRef(false);
  const turnAbortRef = useRef<AbortController | null>(null);
  const flipRef = useRef<HTMLDivElement>(null);
  const [motionReport, setMotionReport] = useState('');
  useEffect(() => {
    const element = flipRef.current;
    const report = (event: Event) =>
      setMotionReport(JSON.stringify((event as CustomEvent).detail, null, 2));
    element?.addEventListener('qard-motion-report', report);
    return () => {
      turnAbortRef.current?.abort();
      element?.removeEventListener('qard-motion-report', report);
    };
  }, []);
  const focusAfterFlip = useRef(false);
  const gestureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (gestureTimer.current !== null) clearTimeout(gestureTimer.current);
    },
    [],
  );
  const finishFlip = () => {
    turningRef.current = false;
    if (!focusAfterFlip.current) return;
    cardRef.current
      ?.querySelector<HTMLElement>(
        'section:not([inert]) a, section:not([inert]) button',
      )
      ?.focus({ preventScroll: true });
    focusAfterFlip.current = false;
  };
  const enabledLinks = data.links.filter(
    (link) => link.enabled && isSafePublicUrl(link.platform, link.url),
  );
  const networkLinks = enabledLinks.filter(
    (link) => !directPlatforms.has(link.platform),
  );
  const configuredDirect = enabledLinks.filter((link) =>
    directPlatforms.has(link.platform),
  );
  const directLinks: DisplayLink[] = [...configuredDirect];

  if (
    profile.email_public &&
    !directLinks.some((link) => link.platform === 'email')
  ) {
    directLinks.push({
      id: 'profile-email',
      platform: 'email',
      label: 'E-mail',
      url: `mailto:${profile.email_public}`,
      username: profile.email_public,
    });
  }
  if (
    profile.phone_public &&
    !directLinks.some((link) => link.platform === 'phone')
  ) {
    directLinks.push({
      id: 'profile-phone',
      platform: 'phone',
      label: 'Téléphone',
      url: `tel:${profile.phone_public.replace(/\s/g, '')}`,
      username: profile.phone_public,
    });
  }
  if (
    profile.website &&
    !directLinks.some((link) => link.platform === 'website')
  ) {
    directLinks.push({
      id: 'profile-website',
      platform: 'website',
      label: 'Site web',
      url: profile.website,
      username: profile.website.replace(/^https?:\/\//, ''),
    });
  }

  const visual = appearance.show_banner ? profile.banner_url : null;
  const avatarVisual = profile.avatar_url;
  const presentation = resolveAppearance(appearance);
  const vars = {
    '--preview-accent': presentation.accent,
    '--public-ink': presentation.canvasText,
    '--preview-text': presentation.text,
    '--preview-on-accent': presentation.onAccent,
    '--preview-surface': presentation.surface,
    '--preview-radius': `${presentation.radius}px`,
    '--preview-opacity': presentation.opacity,
    '--preview-blur': `${presentation.blur}px`,
    '--preview-bg': presentation.background,
    '--electric': presentation.accent,
    '--text-primary': presentation.text,
  } as React.CSSProperties;

  const flip = () => {
    const element = flipRef.current;
    if (turningRef.current || !element) return;
    turningRef.current = true;
    focusAfterFlip.current = Boolean(
      cardRef.current?.contains(document.activeElement),
    );
    const controller = new AbortController();
    turnAbortRef.current = controller;
    void turnCard(element, {
      signal: controller.signal,
      reducedMotion: Boolean(reducedMotion),
      swap: () =>
        flushSync(() =>
          setSide((current) => (current === 'front' ? 'back' : 'front')),
        ),
      finish: finishFlip,
    });
  };
  const handleCardKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      flip();
    }
  };
  const handleGestureStart = (event: PointerEvent<HTMLDivElement>) => {
    gestureRef.current = {
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
    };
  };
  const handleGestureEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = gestureRef.current;
    gestureRef.current = null;
    if (!start) return;
    if ((event.target as HTMLElement).closest('a, button')) return;
    const distance = event.clientX - start.x;
    const verticalDistance = event.clientY - start.y;
    const duration = Math.max(1, performance.now() - start.time);
    const velocity = (distance / duration) * 1000;
    const isClick = Math.abs(distance) < 8 && Math.abs(verticalDistance) < 8;
    const isHorizontalDrag =
      Math.abs(distance) > Math.abs(verticalDistance) * 1.4 &&
      (Math.abs(distance) >= 38 ||
        (Math.abs(distance) > 22 && Math.abs(velocity) > 420));
    if (!isClick && !isHorizontalDrag) return;
    dragFlippedRef.current = true;
    flip();
    if (gestureTimer.current !== null) clearTimeout(gestureTimer.current);
    gestureTimer.current = setTimeout(() => {
      dragFlippedRef.current = false;
    }, 320);
  };
  const handleGestureClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (!dragFlippedRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    dragFlippedRef.current = false;
  };
  const frontTabIndex = side === 'front' ? 0 : -1;
  const backTabIndex = side === 'back' ? 0 : -1;
  const displayLinks = [...networkLinks, ...directLinks].filter((link) =>
    isSafePublicUrl(link.platform, link.url),
  );
  const denseContacts = displayLinks.length >= 6;
  const renderLink = (link: DisplayLink) => (
    <a
      tabIndex={backTabIndex}
      href={link.url}
      target={link.url.startsWith('http') ? '_blank' : undefined}
      rel="noreferrer"
      key={link.id}
      className={`${styles.contactItem} ${link.platform}`}
      title={`${link.label || platformLabels[link.platform] || 'Lien'} : ${link.username || link.url}`}
      data-qard-link-id={
        analyticsAttributes && !link.id.startsWith('profile-')
          ? link.id
          : undefined
      }
    >
      <span className={styles.contactIcon}>
        <SocialIcon platform={link.platform} />
      </span>
      <div>
        <strong>{link.label || platformLabels[link.platform] || 'Lien'}</strong>
        <small>
          {link.username || link.url.replace(/^(mailto:|tel:|https?:\/\/)/, '')}
        </small>
      </div>
      <ArrowRight className={styles.contactChevron} size={21} />
    </a>
  );

  return (
    <motion.article
      initial={
        publicView ||
        reducedMotion ||
        !appearance.animation_enabled ||
        appearance.animation_style === 'none'
          ? false
          : {
              opacity: 0,
              y: appearance.animation_style === 'slide' ? 12 : 0,
              scale: appearance.animation_style === 'subtle-scale' ? 0.97 : 1,
            }
      }
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: qardMotion.page, ease: qardMotion.ease }}
      className={`${styles.root} buttons-solid avatar-circle font-inter${compact ? ` ${styles.compact}` : ''}${publicView ? ` ${styles.publicView}` : ''}`}
      data-public-card={publicView || undefined}
      data-many-contacts={displayLinks.length > 4 || undefined}
      data-contact-grid={displayLinks.length > 8 || undefined}
      style={
        {
          ...vars,
          '--contact-count': Math.max(1, displayLinks.length),
          '--contact-paired-rows': Math.max(
            1,
            Math.ceil(displayLinks.length / 2),
          ),
        } as React.CSSProperties
      }
      data-material={cardTheme(appearance)}
    >
      <div
        className={styles.shell}
        onPointerDown={handleGestureStart}
        onPointerUp={handleGestureEnd}
        onPointerCancel={() => {
          gestureRef.current = null;
        }}
        onClickCapture={handleGestureClickCapture}
      >
        <div
          className={styles.ambientShadow}
          aria-hidden="true"
          style={{ opacity: 0.46 }}
        />
        <div
          className={styles.groundShadow}
          aria-hidden="true"
          style={{ opacity: 0.52 }}
        />
        <div className={styles.stage} ref={cardRef} onKeyDown={handleCardKey}>
          <div className={styles.flip} data-side={side} ref={flipRef}>
            {/* The metal belongs to the card, not to either face. Keeping one
                continuously visible surface avoids revealing/rasterizing a
                filtered SVG exactly at the narrow midpoint on Safari. */}
            <CardOrnament
              motif={appearance.ornament}
              still={!appearance.animation_enabled}
            />
            <section
              data-card-face="front"
              className={`${styles.face} ${styles.front}`}
              aria-hidden={side !== 'front'}
              inert={side !== 'front'}
            >
              <div className={styles.banner}>
                {visual ? (
                  <Image
                    src={visual}
                    alt={`Bannière de ${fullName}`}
                    fill
                    priority
                    sizes="(max-width: 640px) 90vw, 430px"
                  />
                ) : (
                  <div className={styles.bannerPlaceholder} />
                )}
              </div>
              <div className={styles.frontPanel}>
                <div className={styles.identity}>
                  <div className={styles.avatar}>
                    {avatarVisual ? (
                      <Image
                        src={avatarVisual}
                        alt=""
                        fill
                        priority
                        sizes="120px"
                      />
                    ) : (
                      <span>{fullName.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <div className={styles.nameRow}>
                    <h1>{fullName}</h1>
                    {profile.headline && <p>{profile.headline}</p>}
                  </div>
                </div>
                <div className={styles.identityFacts}>
                  {profile.job_title &&
                    profile.job_title !== profile.headline && (
                      <p>
                        <BriefcaseBusiness />
                        <span>{profile.job_title}</span>
                      </p>
                    )}
                  {profile.company && (
                    <p>
                      <GraduationCap />
                      <span>{profile.company}</span>
                    </p>
                  )}
                  {profile.location && (
                    <p>
                      <MapPin />
                      <span>{profile.location}</span>
                    </p>
                  )}
                  {profile.bio && (
                    <p className={styles.bio}>
                      <Sparkles />
                      <span>{profile.bio}</span>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  tabIndex={frontTabIndex}
                  className={styles.contactButton}
                  onClick={flip}
                >
                  <UserRound />
                  <span>Entrer en contact</span>
                  <ArrowRight />
                </button>
              </div>
            </section>
            <section
              data-card-face="back"
              className={`${styles.face} ${styles.back}${denseContacts ? ` ${styles.backDense}` : ''}`}
              aria-hidden={side !== 'back'}
              inert={side !== 'back'}
            >
              <div className={styles.banner}>
                {visual ? (
                  <Image
                    src={visual}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 90vw, 430px"
                  />
                ) : (
                  <div className={styles.bannerPlaceholder} />
                )}
              </div>
              <div className={styles.frontPanel}>
                <div className={styles.identity}>
                  <div className={styles.avatar}>
                    {avatarVisual ? (
                      <Image src={avatarVisual} alt="" fill sizes="120px" />
                    ) : (
                      <span>{fullName.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <div className={styles.nameRow}>
                    <h2>{fullName}</h2>
                    {profile.headline && <p>{profile.headline}</p>}
                  </div>
                </div>
                <div className={styles.contactList}>
                  {displayLinks.map(renderLink)}
                  {displayLinks.length === 0 && (
                    <p className={styles.emptyContact}>
                      Aucun contact public pour le moment.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  tabIndex={backTabIndex}
                  className={`${styles.contactButton} ${styles.backFlip}`}
                  onClick={flip}
                >
                  <ArrowLeft />
                  <span>Retour au profil</span>
                  <span className={styles.buttonSpacer} aria-hidden="true" />
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
      {analyticsAttributes && side === 'back' && (
        <a
          className={styles.download}
          href={`/api/vcard/${encodeURIComponent(profile.slug)}`}
          download
        >
          Enregistrer le contact
        </a>
      )}
      {motionReport && (
        <details
          style={{
            position: 'relative',
            marginTop: 16,
            overflowWrap: 'anywhere',
          }}
        >
          <summary>Diagnostic du retournement</summary>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(motionReport)}
          >
            Copier le diagnostic
          </button>
          <pre
            style={{
              maxHeight: 180,
              overflow: 'auto',
              fontSize: 10,
              whiteSpace: 'pre-wrap',
            }}
          >
            {motionReport}
          </pre>
        </details>
      )}
      {profile.show_branding && (
        <a className={styles.branding} href="/">
          Créé avec <b>Qard</b>
        </a>
      )}
    </motion.article>
  );
});
