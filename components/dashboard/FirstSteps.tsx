'use client';
import { useFeedback } from '@/components/qard/useFeedback';
import { RowText } from './RowFeedback';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  Images,
  Link2,
  Palette,
} from 'lucide-react';
import type { LinkDrafts } from './LinksManager';
import { QardLogo } from '@/components/qard/QardLogo';
import {
  QardPreview,
  type CardPreviewController,
} from '@/components/qard/QardPreview';
import { publicContacts } from '@/lib/qard/contacts';
import { cardTheme, themeFields } from '@/lib/qard/appearance';
import { haptic } from '@/lib/qard/haptics';
import { visibleServices } from '@/lib/qard/services';
import type { QardData } from '@/types/database';
import { withBanner } from './banners';
import { serviceStep } from './first-steps';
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
export type Step = (typeof tasks)[number][0] | 'manage';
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
  const [linkDrafts] = useState<LinkDrafts>(() => new Map());
  const [banner, setBanner] = useState<string | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [theme, setTheme] = useState<Theme>(cardTheme(data.appearance));
  const [confirmed, confirmStep] = useFeedback();
  const finished = completedSteps(data);
  const preview =
    step === 'theme'
      ? { ...data, appearance: { ...data.appearance, ...themeFields(theme) } }
      : step === 'banner' && banner
        ? withBanner(data, banner)
        : data;

  useEffect(() => {
    // Keep editors off normal dashboard visits, but warm them before the
    // first tap here. No photos, writes or camera permissions on mount.
    void loadEditors().catch(() => {});
  }, []);

  function open(next: Step) {
    if (step) return;
    confirmStep('');
    haptic('soft');
    if (next === 'theme') setTheme(cardTheme(data.appearance));
    if (next === 'banner') setBanner(null);
    // Resolve once on entry. Saving the final free slot must close the editor,
    // not replace it mid-dismissal with a second sheet.
    setStep(next === 'service' ? serviceStep(data.services) : next);
  }
  function save(next: QardData) {
    if (step) confirmStep(step === 'manage' ? 'service' : step);
    onSaved(next);
    if (step === 'link' && completedSteps(next).link)
      void controller.current?.showBack();
    if (step === 'service' && next.services?.items.at(-1)?.enabled)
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
          <span>Tout est facultatif</span>
        </div>
        <div className={s.list}>
          {tasks.map(([key, title, Icon]) => {
            const done = finished[key];
            const manage =
              key === 'service' && serviceStep(data.services) === 'manage';
            return (
              <button
                type="button"
                key={key}
                aria-haspopup="dialog"
                onClick={() => open(key)}
              >
                <Icon size={19} strokeWidth={1.7} aria-hidden />
                <RowText message={confirmed === key ? 'Enregistré' : ''}>
                  {manage
                    ? data.services?.visible
                      ? 'Gérer mes services'
                      : 'Services masqués'
                    : title}
                </RowText>
                {done ? (
                  <i aria-hidden>
                    <Check size={14} strokeWidth={2.5} />
                  </i>
                ) : (
                  <ChevronRight size={17} strokeWidth={1.6} aria-hidden />
                )}
                {done && <span className="sr-only">Terminé</span>}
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
            linkDrafts={linkDrafts}
            banner={banner}
            setBanner={setBanner}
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
