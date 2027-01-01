'use client';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  Images,
  Link2,
  Palette,
} from 'lucide-react';
import Link from 'next/link';
import { QardLogo } from '@/components/qard/QardLogo';
import {
  QardPreview,
  type CardPreviewController,
} from '@/components/qard/QardPreview';
import { publicContacts } from '@/lib/qard/contacts';
import { cardTheme, themeFields } from '@/lib/qard/appearance';
import { haptic } from '@/lib/qard/haptics';
import { SERVICE_LIMIT, visibleServices } from '@/lib/qard/services';
import type { QardData } from '@/types/database';
import { useHomeCard } from './WorkspaceData';
import s from './FirstSteps.module.css';

const loadEditors = () => import('./FirstStepsEditors');
const Editors = lazy(loadEditors);
const tasks = [
  ['link', 'Ajouter un lien', Link2],
  ['banner', 'Changer la bannière', Camera],
  ['theme', 'Choisir un thème', Palette],
  ['service', 'Présenter un service', Images],
] as const;
export type Step = (typeof tasks)[number][0];
export type Theme = ReturnType<typeof cardTheme>;

// Existing contacts (including the one from signup) count. A fallback colour
// on an untouched account isn't a theme the owner has explicitly chosen.
export function completedSteps({
  profile,
  links,
  appearance,
  services,
}: QardData) {
  return {
    link: publicContacts(profile, links).length > 0,
    banner: Boolean(profile.banner_url && appearance.show_banner),
    theme:
      appearance.theme === 'qard-light' || appearance.theme === 'qard-dark',
    service: visibleServices(services).length > 0,
  };
}

export function FirstSteps({
  data,
  onSaved,
  onExit,
}: {
  data: QardData;
  onSaved: (next: QardData) => void;
  onExit: () => void;
}) {
  const { face, setFace, tab, setTab } = useHomeCard();
  const controller = useRef<CardPreviewController>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [theme, setTheme] = useState<Theme>(cardTheme(data.appearance));
  const finished = completedSteps(data);
  const count = Object.values(finished).filter(Boolean).length;
  const catalog = data.services;
  const manageServices =
    catalog && (!catalog.visible || catalog.items.length >= SERVICE_LIMIT);
  const preview =
    step === 'theme'
      ? { ...data, appearance: { ...data.appearance, ...themeFields(theme) } }
      : data;

  useEffect(() => {
    // Keep editors off normal dashboard visits, but warm them before the
    // first tap here. No photos, writes or camera permissions on mount.
    void loadEditors().catch(() => {});
  }, []);

  function open(next: Step) {
    if (step) return;
    haptic('soft');
    if (next === 'theme') setTheme(cardTheme(data.appearance));
    if (next === 'banner' || next === 'theme')
      void controller.current?.showFront();
    setStep(next);
  }
  function save(next: QardData) {
    onSaved(next);
    if (step === 'link' && completedSteps(next).link)
      void controller.current?.showBack();
    if (step === 'service' && completedSteps(next).service)
      void controller.current?.showFront('services');
  }
  return (
    <div className={'card-home ' + s.guide}>
      <header data-workspace-arrival>
        <QardLogo linked={false} />
      </header>
      <div className={s.stage} data-workspace-arrival>
        <QardPreview
          data={preview}
          publicView
          previewOnly
          controllerRef={controller}
          initialSide={face}
          onSideChange={setFace}
          initialServices={tab === 'services'}
          onTabChange={setTab}
          guide={{ banner: () => open('banner'), link: () => open('link') }}
        />
      </div>
      <div className={s.tasks} data-workspace-arrival>
        <div className={s.title}>
          <h1 tabIndex={-1}>À vous de jouer</h1>
          <output aria-atomic="true">
            {count} / {tasks.length}
            <span className="sr-only"> étapes terminées</span>
          </output>
        </div>
        <div className={s.list}>
          {tasks.map(([key, title, Icon]) => {
            const done = finished[key];
            const row = (
              <>
                <Icon size={19} strokeWidth={1.7} aria-hidden />
                <span>{title}</span>
                {done ? (
                  <i aria-hidden>
                    <Check size={14} strokeWidth={2.5} />
                  </i>
                ) : (
                  <ChevronRight size={17} strokeWidth={1.6} aria-hidden />
                )}
                {done && <span className="sr-only">Terminé</span>}
              </>
            );
            return key === 'service' && manageServices ? (
              <Link
                key={key}
                href="/dashboard/services"
                scroll={false}
                onNavigate={() => haptic('selection')}
              >
                {row}
              </Link>
            ) : (
              <button
                type="button"
                key={key}
                aria-haspopup="dialog"
                onClick={() => open(key)}
              >
                {row}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className={s.primary}
          onClick={() => {
            haptic('soft');
            onExit();
          }}
        >
          Voir ma Qard
        </button>
      </div>
      {step && (
        <Suspense fallback={<output className={s.wait}>Ouverture…</output>}>
          <Editors
            data={data}
            step={step}
            theme={theme}
            setTheme={setTheme}
            saved={save}
            close={() => setStep(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
