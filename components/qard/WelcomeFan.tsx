'use client';

import Link from 'next/link';
import {
  memo,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence } from 'motion/react';
import NextImage from 'next/image';
import {
  acceptSwipe,
  cascadePose,
  createCascade,
  deckStep,
  swipeAxis,
} from './welcome-cascade';
import { bindWelcomeTouch, type FanInput } from './welcome-touch';
import { CardSheet, sheetTint } from './CardSheet';
import { useWelcomeSelection } from './WelcomeSelection';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ChevronsRight,
} from 'lucide-react';
import { turnCard } from '@/lib/qard/card-turn';
import { haptic } from '@/lib/qard/haptics';
import { QardLogo } from './QardLogo';
import { IdentityFacts } from './IdentityFacts';
import { SocialIcon } from './SocialIcon';
import card from './QardPreview.module.css';
import services from './ServicePanel.module.css';
import contacts from './CardContacts.module.css';
import slide from './SlideCommit.module.css';
import s from './WelcomeFan.module.css';

// Keep this a demo: no live profile lookup, tracking or outgoing contacts.
const samples = [
  {
    id: 'ikyane',
    name: 'Ikyane"',
    headline: '@ikyane',
    job_title: 'Étudiant',
    company: 'Epita - Data Engineering School',
    location: 'Lyon',
    bio: 'Japonais (N5), muscu et dev',
    links: [
      ['Instagram', 'ikyane.hsb'],
      ['Snapchat', 'ikyane.hsb'],
    ],
    extra: ['website', 'tiktok', 'github', 'email', 'youtube'],
  },
  {
    id: 'kilian',
    name: 'Kilian Varenne',
    headline: 'Treks et traversées alpines',
    username: '@killianvarennne',
    job_title: 'Accompagnateur en montagne',
    company: 'Versant Nord',
    location: 'Chamonix, France',
    bio: 'J’accompagne des randonneurs et équipes de tournage en altitude.',
    links: [
      ['Instagram', 'kilian.varenne.alpes'],
      ['YouTube', 'KilianVarenneAlpes'],
    ],
    extra: ['email', 'linkedin', 'website'],
  },
  {
    id: 'romain',
    name: 'Romain Delorme',
    headline: 'Bâti ancien et intérieurs',
    username: '@romain-delorme',
    job_title: 'Architecte',
    company: 'Atelier Delorme',
    location: 'Paris, France',
    bio: 'Je rénove les appartements anciens et chine leur mobilier.',
    links: [
      ['Instagram', 'atelier.delorme.paris'],
      ['LinkedIn', 'romain-delorme-archi'],
    ],
    extra: ['email', 'website', 'youtube'],
  },
] as const;
type Sample = (typeof samples)[number];

const portfolios = {
  ikyane: [],
  kilian: [
    [
      '/design/eventail/kilian-cretes.webp',
      'Crêtes',
      'Sur devis',
      'Une journée en petit groupe sur les crêtes au-dessus de Chamonix. On choisit ensemble le dénivelé et le rythme. J’adapte le parcours aux conditions du jour.',
    ],
    [
      '/design/eventail/kilian-traversee.webp',
      'Traversée',
      'Sur devis',
      'Trois jours de refuge en refuge dans les Alpes. Je prépare les étapes et les variantes avec vous, puis je vous accompagne du premier départ à la dernière descente.',
    ],
    [
      '/design/eventail/kilian-reperage.webp',
      'Repérage',
      'Sur devis',
      'Pour vos tournages en montagne, je repère les accès à pied, les angles de prise de vue et les heures de lumière. Le jour venu, j’accompagne votre équipe sur le terrain.',
    ],
  ],
  romain: [
    [
      '/design/eventail/romain-bati.webp',
      'Bâti ancien',
      'Sur devis',
      'Des fondations à la charpente, je relève les traces des transformations du bâtiment. Mes croquis d’églises et de cours parisiennes nourrissent ce travail de restauration.',
    ],
    [
      '/design/eventail/romain-plans.webp',
      'Intérieurs',
      'Sur devis',
      'Je repense le plan de votre appartement, pièce par pièce. Deux esquisses pour comparer les circulations, la lumière et les rangements sur mesure.',
    ],
    [
      '/design/eventail/romain-mobilier.webp',
      'Mobilier',
      'Sur devis',
      'Je chine pour vous des pièces des années 1950 à 1970. Vous recevez une sélection avec dimensions, prix et croquis de mise en place.',
    ],
  ],
} as const;
type ExampleService = (typeof portfolios)[keyof typeof portfolios][number];

function SampleProfile({ sample, work }: { sample: Sample; work: boolean }) {
  const gallery = portfolios[sample.id];
  const tabs = gallery.length > 0;
  return (
    <div className={services.panel}>
      {tabs && (
        <div className={services.tabs} data-services={work}>
          <span className={s.segment} data-active={!work}>
            Profil
          </span>
          <span className={s.segment} data-active={work}>
            Services <small>{gallery.length}</small>
          </span>
        </div>
      )}
      <div
        className={services.surface}
        data-switched={tabs ? (work ? 'services' : 'profile') : undefined}
      >
        <IdentityFacts profile={sample} hidden={work} className={s.facts} />
        {tabs && (
          <div className={services.gallery} hidden={!work}>
            {work &&
              gallery.map(([photo, title, price]) => (
                <div key={photo} className={s.service}>
                  <div
                    className={services.photo}
                    style={{
                      backgroundImage: `url("${photo}"), var(--cover)`,
                      backgroundPosition: 'center',
                      backgroundSize: 'cover',
                    }}
                  />
                  <strong>{title}</strong>
                  <small>{price}</small>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SampleLinks({ sample }: { sample: Sample }) {
  return (
    <div className={contacts.root}>
      <div className={contacts.featured}>
        {sample.links.map(([name, handle]) => (
          <div className={contacts.row} key={name}>
            <span className={contacts.icon}>
              <SocialIcon platform={name.toLowerCase()} />
            </span>
            <div className={contacts.label}>
              <strong>{name}</strong>
              <small>{handle}</small>
            </div>
            <ArrowUpRight />
          </div>
        ))}
      </div>
      <div className={contacts.heading}>
        <span>{sample.extra.length} autres liens</span>
        <span className={s.all}>
          Tout voir <ChevronRight />
        </span>
      </div>
      <div className={contacts.strip}>
        {sample.extra.map((platform) => (
          <span key={platform} className={contacts.key}>
            <SocialIcon platform={platform} />
          </span>
        ))}
      </div>
    </div>
  );
}

// Share the actual faces and proportions. The deck has just one set of
// gesture targets instead of six simultaneous sliders and editable cards.
const Face = memo(function Face({
  sample,
  back,
  active,
  work,
}: {
  sample: Sample;
  back: boolean;
  active: boolean;
  work: boolean;
}) {
  return (
    <div
      className={`${card.flip} ${back ? card.back : card.front} ${s.face}`}
      data-profile-only={(!back && !portfolios[sample.id].length) || undefined}
      data-card-face={back ? 'back' : 'front'}
      inert={!active}
    >
      <div className={card.banner + ' ' + s.cover} />
      <div className={card.frontPanel}>
        <div className={card.identity}>
          <div className={card.avatar + ' ' + s.portrait} />
          <div className={card.nameRow}>
            <h2>{sample.name}</h2>
            <p>
              {back && 'username' in sample ? sample.username : sample.headline}
            </p>
          </div>
        </div>
        {back ? (
          <SampleLinks sample={sample} />
        ) : (
          <SampleProfile sample={sample} work={work} />
        )}
        <div className={slide.track}>
          <div className={slide.action + ' ' + s.label}>
            {!back
              ? 'Entrer en contact'
              : work
                ? 'Retour aux services'
                : 'Retour au profil'}
            <ChevronsRight />
          </div>
          <div className={slide.thumb + ' ' + s.thumb}>
            <ArrowRight />
          </div>
        </div>
      </div>
    </div>
  );
});

const wrap = (index: number) => (index + samples.length) % samples.length;
const reduceMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export function WelcomeFan() {
  const [{ index, reverse, work: serviceTabs, seen }, update] =
    useWelcomeSelection();
  const work = serviceTabs[index];
  const [intro, setIntro] = useState(!seen);
  const [cascade] = useState(() => createCascade(index));
  const [initialPoses] = useState(() =>
    samples.map((_, i) => cascadePose(i, index)),
  );
  useEffect(() => {
    update((current) => (current.seen ? current : { ...current, seen: true }));
    return () => {
      cascade.stop();
    };
  }, [cascade, update]);
  const [detail, setDetail] = useState<{
    item: ExampleService;
    owner: string;
    tint: string;
  } | null>(null);
  const sample = samples[index],
    back = reverse[index];
  const gallery = portfolios[sample.id];
  const turns = useRef(new Set<AbortController>());
  useEffect(() => {
    // Warm the small local thumbnails after hydration. The first opening
    // of Services should not wait for a round trip or an image decode.
    if (matchMedia('(max-width: 1000px)').matches) {
      for (const [url] of Object.values(portfolios).flat()) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = url;
        void image.decode().catch(() => {});
      }
    }
    const active = turns.current;
    return () => {
      active.forEach((controller) => controller.abort());
      active.clear();
    };
  }, []);
  const stack = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const turnButton = useRef<HTMLButtonElement>(null);
  const grip = useRef<{
    id: number;
    x: number;
    y: number;
    axis?: 'x' | 'y';
    tabs: boolean;
    peak: number;
    reduced: boolean;
    thumb: HTMLElement | null;
    travel: number;
    distance: number;
    basis: number;
    time: number;
    last: number;
    velocity: number;
  } | null>(null);
  const suppress = useRef(false);
  const previous = wrap(index - 1),
    next = wrap(index + 1);

  function show(n: number, velocity = 0) {
    if (!stack.current) return;
    cascade.settle(stack.current, n, velocity, reduceMotion());
    if (index === n) return;
    update((value) => ({ ...value, index: n }));
    haptic('selection');
  }
  function flip() {
    const plane = stack.current?.querySelector<HTMLElement>(
      '[data-slot="0"] [data-back]',
    );
    if (!plane || plane.dataset.turning || cascade.moving()) return;
    const controller = new AbortController();
    turns.current.add(controller);
    haptic('light', 'card');
    // The real card swaps two faces on one plane. Nested 3D faces can
    // leave the reverse side mirrored in WebKit after the turn.
    void turnCard(plane, {
      signal: controller.signal,
      reducedMotion: reduceMotion(),
      direction: back ? 'left' : 'right',
      swap: () =>
        flushSync(() =>
          update((current) => ({
            ...current,
            reverse: current.reverse.map((value, i) =>
              index === i ? !value : value,
            ),
          })),
        ),
      finish: () => turns.current.delete(controller),
    });
  }
  function selectTab(value: boolean) {
    if (value === work || cascade.moving()) return;
    update((previous) => ({
      ...previous,
      work: previous.work.map((tab, i) => (i === index ? value : tab)),
    }));
    haptic('selection');
  }

  function start(e: FanInput) {
    suppress.current = false;
    const target = e.target as HTMLElement;
    const stage = stack.current!;
    const bounds = turnButton.current!.getBoundingClientRect();
    const resting = !cascade.moving() && !turns.current.size;
    const slider =
      resting &&
      target.classList.contains(s.turn) &&
      e.clientY >= bounds.bottom - bounds.height * 0.16 &&
      (back ? bounds.right - e.clientX : e.clientX - bounds.left) <= 48;
    const thumb = slider
      ? stage.querySelector<HTMLElement>(
          `[data-slot="0"] [data-card-face]:not([inert]) .${slide.thumb}`,
        )
      : null;
    grip.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      tabs: resting && !!target.closest('.' + s.parts),
      peak: 0,
      reduced: reduceMotion(),
      thumb,
      travel: bounds.width * 0.73,
      distance: Math.max(140, bounds.width),
      basis: 0,
      time: e.timeStamp,
      last: e.clientX,
      velocity: 0,
    };
  }
  function move(e: FanInput) {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.axis) {
      g.axis = swipeAxis(dx, dy);
      if (!g.axis) return;
      suppress.current = true;
      if (g.axis === 'x') {
        // A gesture away from the contact handle or the selected tab
        // must still move the deck.
        if (g.thumb && dx < 0 !== back) g.thumb = null;
        if (g.tabs && dx > 0 === work) g.tabs = false;
        if (!g.thumb && !g.tabs) g.basis = cascade.begin();
      }
    }
    g.peak = Math.max(g.peak, Math.abs(dx));
    if (g.axis === 'y' || g.tabs || e.type !== 'pointermove') return;
    const elapsed = e.timeStamp - g.time;
    if (elapsed > 0)
      g.velocity = 0.32 * g.velocity + (0.68 * (e.clientX - g.last)) / elapsed;
    g.last = e.clientX;
    g.time = e.timeStamp;
    if (g.reduced) return;
    if (g.thumb) {
      const x =
        (back ? -1 : 1) * Math.min(g.travel, Math.max(0, back ? -dx : dx));
      g.thumb.style.transform = 'translate3d(' + x + 'px,0,0)';
    } else {
      const progress = Math.min(0.57, (Math.abs(dx) / g.distance) * 0.5);
      cascade.drag(stack.current!, g.basis - Math.sign(dx) * progress);
    }
  }
  function end(e: FanInput, forceCancel = false) {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    // A fast flick can be coalesced into down/up with no intermediate move.
    if (!g.axis && e.type === 'pointerup') move(e);
    grip.current = null;
    if (g.axis !== 'x') return;
    const released = e.type === 'pointerup';
    const dx = (released ? e.clientX : g.last) - g.x;
    const elapsed = e.timeStamp - g.time;
    const velocity =
      elapsed >= 100 ? 0 : g.velocity || dx / Math.max(1, elapsed);
    if (g.tabs) {
      if (released && Math.abs(dx) >= 15 && Math.abs(dx) >= g.peak * 0.55)
        selectTab(dx > 0);
      return;
    }
    if (!g.thumb) {
      const step = forceCancel ? 0 : deckStep(dx, g.peak, velocity, !released);
      show(wrap(index + step), (-velocity * 0.5) / g.distance);
      return;
    }
    const layer = g.thumb;
    const from = layer.style.transform;
    layer.style.transform = '';
    const turn =
      released && acceptSwipe(dx, g.peak, velocity) && back === dx < 0;
    if (from && !g.reduced) {
      layer.animate(
        [
          { transform: from },
          {
            transform:
              'translateX(' + (turn ? g.travel * (back ? -1 : 1) : 0) + 'px)',
          },
        ],
        { duration: turn ? 220 : 280, easing: 'cubic-bezier(.2,.8,.25,1)' },
      );
    }
    if (turn) flip();
  }
  const touch = useEffectEvent((event: FanInput, multi: boolean) => {
    if (event.type === 'pointerdown') {
      start(event);
      return false;
    }
    const g = grip.current;
    if (!g || g.id !== event.pointerId) return false;
    if (event.type === 'pointermove') move(event);
    else end(event, multi);
    return g.axis === 'x';
  });
  useEffect(() => {
    const host = surface.current!;
    return bindWelcomeTouch(host, (event, multi) => touch(event, multi));
  }, []);
  function navigate(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    show(e.key === 'ArrowRight' ? next : previous);
    turnButton.current?.focus({ preventScroll: true });
  }
  return (
    <section
      className={`welcome-card ${s.welcome}`}
      data-sample={sample.id}
      data-cascade=""
      data-intro={intro || undefined}
      onPointerDownCapture={() => setIntro(false)}
      onKeyDownCapture={() => setIntro(false)}
      aria-label="Bienvenue sur Qard"
    >
      <span className={s.curtain} aria-hidden="true" />
      <button
        type="button"
        className={s.replay}
        aria-label="Qard · Rejouer l’entrée"
        onClick={() => {
          if (!cascade.moving() && !turns.current.size && !reduceMotion())
            setIntro(true);
        }}
      >
        <QardLogo linked={false} />
      </button>
      <div className={s.art} data-welcome-fan="">
        <span className="sr-only" aria-live="polite">
          Exemple de Qard de {sample.name}.{' '}
          {back
            ? sample.links
                .map(([name, handle]) => name + ' ' + handle)
                .join(', ')
            : work
              ? gallery.map((item) => item[1]).join(', ')
              : [
                  sample.job_title,
                  sample.company,
                  sample.location,
                  sample.bio,
                ].join(', ')}
        </span>
        <div
          className={s.gesture}
          ref={surface}
          data-card-control="slide"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0 || e.pointerType === 'touch')
              return;
            start(e);
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'touch') return;
            move(e);
            if (
              grip.current?.axis === 'x' &&
              grip.current.id === e.pointerId &&
              !e.currentTarget.hasPointerCapture(e.pointerId)
            )
              e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            if (e.pointerType !== 'touch') end(e);
          }}
          onPointerCancel={(e) => {
            if (e.pointerType !== 'touch') end(e, true);
          }}
          onLostPointerCapture={(e) => {
            // Ignore the old button losing capture as we transfer to the deck.
            if (e.pointerType !== 'touch' && e.target === e.currentTarget)
              end(e, true);
          }}
          onClickCapture={(e) => {
            if (suppress.current && e.detail) {
              e.preventDefault();
              e.stopPropagation();
              suppress.current = false;
            }
          }}
        >
          <div className={s.stack} ref={stack} aria-hidden="true">
            {samples.map((item, i) => (
              <div
                className={`${card.root} ${card.compact} ${s.leaf}`}
                key={item.id}
                style={{
                  transform: initialPoses[i].transform,
                  zIndex: initialPoses[i].zIndex,
                }}
                onAnimationEnd={(e) => {
                  if (e.target === e.currentTarget && i === index)
                    setIntro(false);
                }}
                data-person={item.id}
                data-slot={i === index ? 0 : i === previous ? -1 : 1}
              >
                <div className={s.hinge} data-back={reverse[i]}>
                  <Face
                    sample={item}
                    back={false}
                    active={!reverse[i]}
                    work={serviceTabs[i]}
                  />
                  <Face
                    sample={item}
                    back
                    active={reverse[i]}
                    work={serviceTabs[i]}
                  />
                </div>
                <span
                  className={s.shade}
                  style={{ opacity: initialPoses[i].opacity }}
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            className={s.prev}
            onKeyDown={navigate}
            aria-label={'Afficher la Qard de ' + samples[previous].name}
            onClick={() => show(previous)}
          />
          <button
            type="button"
            ref={turnButton}
            className={s.turn}
            onKeyDown={navigate}
            aria-label={
              sample.name +
              (back
                ? work
                  ? ' · Retour aux services'
                  : ' · Retour au profil'
                : ' · Voir les contacts')
            }
            onClick={flip}
          />
          {gallery.length > 0 && !back && (
            <div className={s.parts}>
              <button
                type="button"
                aria-pressed={!work}
                aria-label={'Profil de ' + sample.name}
                onClick={() => selectTab(false)}
              />
              <button
                type="button"
                aria-pressed={work}
                aria-label={'Services de ' + sample.name}
                onClick={() => selectTab(true)}
              />
            </div>
          )}
          {!back && work && (
            <div className={s.tiles}>
              {gallery.map((item) => (
                <button
                  key={item[0]}
                  type="button"
                  aria-label={item[1] + ' · ' + item[2]}
                  onClick={() => {
                    const leaf =
                      stack.current?.querySelector('[data-slot="0"]');
                    if (
                      !leaf ||
                      cascade.moving() ||
                      leaf.firstElementChild?.hasAttribute('data-turning')
                    )
                      return;
                    haptic('soft');
                    setDetail({
                      item,
                      owner: sample.name,
                      tint: sheetTint(leaf),
                    });
                  }}
                />
              ))}
            </div>
          )}
          <button
            type="button"
            className={s.next}
            onKeyDown={navigate}
            aria-label={'Afficher la Qard de ' + samples[next].name}
            onClick={() => show(next)}
          />
        </div>
        <div className={s.pages}>
          {samples.map((item, i) => (
            <button
              type="button"
              key={item.id}
              aria-label={item.name}
              onKeyDown={navigate}
              aria-pressed={i === index}
              onClick={() => show(i)}
            />
          ))}
        </div>
      </div>
      <h1>
        <span className={s.headline}>
          Une carte qui
          <br />
          vous ressemble.
        </span>
        <span>Vos coordonnées et réseaux réunis sur une Qard.</span>
      </h1>
      <Link href="/signup">Créer un compte</Link>
      <Link href="/login">Me connecter</Link>
      <AnimatePresence>
        {detail && (
          <CardSheet
            title={detail.item[1]}
            tint={detail.tint}
            onClose={() => setDetail(null)}
          >
            <div className={s.example}>
              <NextImage
                src={detail.item[0]}
                unoptimized
                alt=""
                width={90}
                height={90}
                onError={(event) => {
                  event.currentTarget.hidden = true;
                }}
              />
              <div>
                <strong>{detail.item[2]}</strong>
                {detail.item[3] && <p>{detail.item[3]}</p>}
                <small>Exemple de la Qard de {detail.owner}</small>
              </div>
            </div>
          </CardSheet>
        )}
      </AnimatePresence>
    </section>
  );
}
