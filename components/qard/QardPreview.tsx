'use client';
import { haptic } from '@/lib/qard/haptics';
import { publicContacts } from '@/lib/qard/contacts';

/* oxlint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-static-element-interactions, next/no-html-link-for-pages -- the interactive card contains nested contact controls */
import Image from 'next/image';
import Link from 'next/link';
import { Camera, Link2, Pencil, Rotate3D } from 'lucide-react';
import { bannerSizes, avatarSizes } from '@/lib/qard/preview-images';
import {
  memo,
  useRef,
  useEffect,
  useState,
  useImperativeHandle,
  type Ref,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { turnCard } from '@/lib/qard/card-turn';
import {
  blocksCardGesture,
  cardTurnGesture,
} from '@/lib/qard/card-interaction';
import * as motion from 'motion/react-m';
import { useReducedMotion } from 'motion/react';
import styles from './QardPreview.module.css';
import { qardMotion } from '@/lib/qard/motion';
import { IdentityFacts } from './IdentityFacts';
import type { QardData } from '@/types/database';
import { CardDecoration } from './CardDecoration';
import { resolveAppearance, cardTheme } from '@/lib/qard/appearance';
import { isSafePublicUrl } from '@/lib/qard/social';
import { visibleServices } from '@/lib/qard/services';
import { ServicePanel, type FrontTab } from './ServicePanel';
import { CardContacts } from './CardContacts';
import { SlideCommit } from './SlideCommit';
import { useCardTilt } from './useCardTilt';
export type CardPreviewController = {
  showFront: (tab?: FrontTab) => Promise<void>;
  showBack: () => Promise<void>;
};

export const QardPreview = memo(function QardPreview({
  data,
  editable = false,
  compact = false,
  analyticsAttributes = false,
  publicView = false,
  initialServices = false,
  initialSide = 'front',
  focusLinkId,
  controllerRef,
  previewOnly = false,
  modalPreview = false,
  onSideChange,
  onTabChange,
  guide,
}: {
  guide?: { banner: () => void; link: () => void };
  data: QardData;
  editable?: boolean;
  compact?: boolean;
  analyticsAttributes?: boolean;
  publicView?: boolean;
  initialServices?: boolean;
  initialSide?: 'front' | 'back';
  focusLinkId?: string;
  controllerRef?: Ref<CardPreviewController>;
  previewOnly?: boolean;
  modalPreview?: boolean;
  onSideChange?: (side: 'front' | 'back') => void;
  onTabChange?: (tab: FrontTab) => void;
}) {
  const { profile, appearance } = data;
  const structuredName = [profile.first_name, profile.last_name]
    .map((part) => part?.trim())
    .filter(Boolean);
  const fullName = profile.display_name.trim() || structuredName.join(' ');
  const cardRef = useRef<HTMLDivElement>(null);
  const dragFlippedRef = useRef(false);
  const gestureRef = useRef<{
    x: number;
    y: number;
    time: number;
    peak: number;
  } | null>(null);
  const reducedMotion = useReducedMotion();
  const tilt = useCardTilt(
    Boolean(reducedMotion) || !appearance.animation_enabled,
  );
  const shellRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<'front' | 'back'>(initialSide);
  const services = visibleServices(data.services);
  // Until the first visit, leave the gallery unmounted so a profile view
  // makes no requests for service photos.
  const [frontTab, setFrontTab] = useState<FrontTab | undefined>(
    initialServices ? 'services' : undefined,
  );
  const activeTab = services.length ? frontTab : undefined;
  const sideRef = useRef(side);
  const turnPromise = useRef<Promise<void>>(Promise.resolve());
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
    tilt.reset();
    if (!focusAfterFlip.current) return;
    cardRef.current
      ?.querySelector<HTMLElement>(
        'section:not([inert]) a, section:not([inert]) button:not(:disabled)',
      )
      ?.focus({ preventScroll: true });
    focusAfterFlip.current = false;
  };
  const enabledLinks = publicContacts(profile, data.links);
  const displayLinks = enabledLinks.filter((link) =>
    isSafePublicUrl(link.platform, link.url),
  );
  const addFirstLink = guide && !displayLinks.length ? guide.link : undefined;
  const guideHint =
    guide &&
    !(
      (profile.job_title && profile.job_title !== profile.headline) ||
      profile.company ||
      profile.location ||
      profile.bio
    );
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

  const flip = (
    direction?: 'left' | 'right',
    source: 'slider' | 'button' | 'card' | 'automatic' = 'card',
  ) => {
    const element = flipRef.current;
    if (turningRef.current || !element) return turnPromise.current;
    if (
      addFirstLink &&
      sideRef.current === 'front' &&
      (source === 'button' || source === 'slider')
    ) {
      addFirstLink();
      return Promise.resolve();
    }
    turningRef.current = true;
    // Send feedback in the accepted gesture, before the asynchronous turn.
    // Automatic resets (closing the preview) must remain silent.
    if (source !== 'automatic') haptic('light', 'card');
    tilt.reset(true);
    focusAfterFlip.current = Boolean(
      cardRef.current?.contains(document.activeElement),
    );
    const controller = new AbortController();
    turnAbortRef.current = controller;
    turnPromise.current = turnCard(element, {
      signal: controller.signal,
      reducedMotion: Boolean(reducedMotion),
      direction,
      swap: () => {
        sideRef.current = sideRef.current === 'front' ? 'back' : 'front';
        onSideChange?.(sideRef.current);
        flushSync(() => setSide(sideRef.current));
      },
      finish: finishFlip,
    });
    return turnPromise.current;
  };
  useImperativeHandle(controllerRef, () => ({
    async showBack() {
      await turnPromise.current;
      if (sideRef.current === 'front') await flip('right', 'automatic');
    },
    async showFront(tab) {
      await turnPromise.current;
      if (tab) {
        setFrontTab(tab);
        onTabChange?.(tab);
      }
      if (sideRef.current === 'back') await flip(undefined, 'automatic');
    },
  }));
  const handleCardKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.repeat || event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      void flip();
    }
  };
  const handleGestureStart = (event: PointerEvent<HTMLDivElement>) => {
    if (
      turningRef.current ||
      !event.isPrimary ||
      event.button !== 0 ||
      blocksCardGesture(event.target as Element, event.currentTarget)
    ) {
      gestureRef.current = null;
      return;
    }
    gestureRef.current = {
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      peak: 0,
    };
  };
  const handleGestureEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = gestureRef.current;
    gestureRef.current = null;
    if (!start) return;
    if ((event.target as HTMLElement).closest('a, button, [data-card-control]'))
      return;
    const gesture = cardTurnGesture(
      event.clientX - start.x,
      event.clientY - start.y,
      performance.now() - start.time,
      start.peak,
    );
    if (!gesture) return;
    dragFlippedRef.current = true;
    void flip(gesture === 'tap' ? undefined : gesture);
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

  return (
    <motion.article
      initial={
        modalPreview ||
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
      className={`${styles.root}${guide ? ` ${styles.guide}` : ''} buttons-solid avatar-circle font-inter${compact ? ` ${styles.compact}` : ''}${publicView ? ` ${styles.publicView}` : ''}`}
      data-public-card={publicView || undefined}
      style={vars}
      data-material={cardTheme(appearance)}
    >
      <div
        className={styles.shell}
        ref={shellRef}
        onPointerDownCapture={(event) => {
          if ((event.target as HTMLElement).closest('[data-card-control]'))
            tilt.reset(true);
        }}
        onPointerDown={handleGestureStart}
        onPointerMove={(event) => {
          const start = gestureRef.current;
          if (start && event.isPrimary) {
            start.peak = Math.max(
              start.peak,
              Math.abs(event.clientX - start.x),
              Math.abs(event.clientY - start.y),
            );
          }
          if (
            event.pointerType !== 'mouse' ||
            turningRef.current ||
            !event.isPrimary ||
            blocksCardGesture(event.target as Element, event.currentTarget)
          )
            return;
          // Touch gestures never tilt the card. Avoid a forced layout on every
          // swipe sample while the compositor is preparing the turn.
          const rect = shellRef.current?.getBoundingClientRect();
          if (rect) tilt.follow(event.clientX, event.clientY, rect, false);
        }}
        onPointerLeave={() => tilt.reset(turningRef.current)}
        onPointerUp={(event) => {
          handleGestureEnd(event);
          if (event.pointerType !== 'mouse') tilt.reset(turningRef.current);
        }}
        onPointerCancel={() => {
          gestureRef.current = null;
          tilt.reset(turningRef.current);
        }}
        onClickCapture={handleGestureClickCapture}
      >
        <motion.div
          className={styles.stage}
          ref={cardRef}
          onKeyDown={handleCardKey}
          style={tilt.style}
        >
          <div className={styles.flip} data-side={side} ref={flipRef}>
            {/* The metal belongs to the card, not to either face. Keeping one
                continuously visible surface avoids revealing/rasterizing a
                filtered SVG exactly at the narrow midpoint on Safari. */}
            <CardDecoration
              liveMaterial={
                previewOnly
                  ? cardTheme(appearance) + presentation.accent
                  : undefined
              }
              motif={appearance.ornament}
              still={!appearance.animation_enabled}
            />
            <section
              data-card-face="front"
              data-profile-only={services.length === 0 || undefined}
              className={`${styles.face} ${styles.front}`}
              aria-hidden={side !== 'front'}
              inert={side !== 'front'}
            >
              <div className={styles.banner}>
                {visual ? (
                  <Image
                    src={visual}
                    alt={`Bannière de ${fullName}`}
                    data-card-banner=""
                    decoding="sync"
                    fill
                    priority
                    sizes={bannerSizes}
                  />
                ) : (
                  <div className={styles.bannerPlaceholder} />
                )}
              </div>
              {guide && (
                <button
                  type="button"
                  onClick={guide.banner}
                  tabIndex={frontTabIndex}
                  className="card-camera"
                  data-card-control
                  aria-label="Choisir une bannière"
                >
                  <Camera size={13} />
                </button>
              )}
              {editable && (
                <Link
                  onNavigate={() => haptic('selection')}
                  href="/dashboard/editor#banner"
                  scroll={false}
                  tabIndex={frontTabIndex}
                  className="card-camera"
                  data-card-control
                  aria-label="Changer de bannière"
                >
                  <Camera size={17} />
                </Link>
              )}
              <div className={styles.frontPanel}>
                <div className={styles.identity}>
                  <div className={styles.avatar}>
                    {avatarVisual ? (
                      <Image
                        src={avatarVisual}
                        alt=""
                        fill
                        priority
                        sizes={avatarSizes}
                      />
                    ) : (
                      <span>{fullName.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  {editable && (
                    <Link
                      onNavigate={() => haptic('selection')}
                      href="/dashboard/editor"
                      scroll={false}
                      tabIndex={frontTabIndex}
                      className="card-pencil"
                      data-card-control
                      aria-label="Modifier mon identité"
                    >
                      <Pencil size={13} />
                    </Link>
                  )}
                  <div className={styles.nameRow}>
                    {guide ? (
                      <h2 title={fullName}>{fullName}</h2>
                    ) : (
                      <h1 title={fullName}>{fullName}</h1>
                    )}
                    {profile.headline ? (
                      <p>{profile.headline}</p>
                    ) : (
                      guide && <p>@{profile.slug}</p>
                    )}
                  </div>
                </div>
                <ServicePanel
                  items={services}
                  tab={activeTab}
                  onSelect={(tab) => {
                    setFrontTab(tab);
                    onTabChange?.(tab);
                  }}
                  name={fullName}
                  links={displayLinks}
                  analytics={analyticsAttributes}
                >
                  {guideHint ? (
                    activeTab !== 'services' && (
                      <div className={styles.guideHint}>
                        <Rotate3D size={18} aria-hidden />
                        {addFirstLink
                          ? 'Vos liens apparaîtront au dos de la carte.'
                          : 'Touchez la carte pour voir vos liens.'}
                      </div>
                    )
                  ) : (
                    <IdentityFacts
                      profile={profile}
                      hidden={activeTab === 'services'}
                    />
                  )}
                </ServicePanel>
                <SlideCommit
                  tabIndex={frontTabIndex}
                  label={
                    addFirstLink
                      ? 'Ajouter un lien'
                      : previewOnly
                        ? 'Voir mes contacts'
                        : 'Entrer en contact'
                  }
                  gestureLabel={
                    addFirstLink ? 'Glisser pour ajouter un lien' : undefined
                  }
                  onConfirm={(source) => flip('right', source)}
                />
              </div>
            </section>
            <section
              data-card-face="back"
              className={`${styles.face} ${styles.back}`}
              aria-hidden={side !== 'back'}
              inert={side !== 'back'}
            >
              <div className={styles.banner}>
                {visual ? (
                  <Image src={visual} alt="" fill sizes={bannerSizes} />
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
                        sizes={avatarSizes}
                      />
                    ) : (
                      <span>{fullName.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <div className={styles.nameRow}>
                    <h2 title={fullName}>{fullName}</h2>
                    <p>@{profile.slug}</p>
                  </div>
                </div>
                {addFirstLink ? (
                  <button
                    type="button"
                    className={styles.firstContact}
                    tabIndex={backTabIndex}
                    data-card-control
                    onClick={addFirstLink}
                  >
                    <Link2 size={16} aria-hidden /> Ajouter un lien
                  </button>
                ) : (
                  <CardContacts
                    links={displayLinks}
                    active={side === 'back'}
                    focusLinkId={focusLinkId}
                    analyticsAttributes={analyticsAttributes}
                  />
                )}
                <SlideCommit
                  tabIndex={backTabIndex}
                  reverse
                  label={
                    activeTab === 'services'
                      ? 'Retour aux services'
                      : 'Retour au profil'
                  }
                  onConfirm={(source) => flip('left', source)}
                />
              </div>
            </section>
          </div>
        </motion.div>
      </div>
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
      {profile.show_branding && !editable && !modalPreview && !guide && (
        <a className={styles.branding} href="/">
          Créé avec <b>Qard</b>
        </a>
      )}
    </motion.article>
  );
});
