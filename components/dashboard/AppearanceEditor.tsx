'use client';
import { haptic } from '@/lib/qard/haptics';
import { useRouter } from 'next/navigation';
import {
  useMemo,
  useRef,
  useState,
  useId,
  useEffect,
  useSyncExternalStore,
} from 'react';
import { HeightMotion } from './HeightMotion';
import { LiveCardPreview } from './LiveCardPreview';
import { Check, ChevronDown, ChevronUp, Palette, Layers2 } from 'lucide-react';
import { styleSave } from './style-save';
import { useCompactViewport } from '@/components/qard/useCompactViewport';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { CardOrnament } from '@/components/qard/CardOrnament';
import { BannerScene } from '@/components/qard/BannerScene';
import { LivingWave } from '@/components/qard/LivingWave';
import { cardTheme } from '@/lib/qard/appearance';
import { warmRelief } from '@/lib/qard/ornament-relief';
import { ornaments, ornamentId } from '@/lib/qard/ornaments';
import type { Appearance, QardData } from '@/types/database';
import type { CardPreviewController } from '@/components/qard/QardPreview';

const styleSections = ['motif', 'theme'] as const;

export function AppearanceEditor({ data }: { data: QardData }) {
  const router = useRouter();
  const [store] = useState(() =>
    styleSave(data.profile.id, data.appearance, () => router.refresh()),
  );
  const { appearance, status } = useSyncExternalStore(
    store.subscribe,
    store.read,
    store.read,
  );
  const unsaved =
    status === 'pending' || status === 'saving' || status === 'error';
  const [section, setSection] = useState<'theme' | 'motif'>('motif');
  const isMobile = useCompactViewport();
  const [allMotifs, setAllMotifs] = useState(false);
  const uid = useId();
  const cardController = useRef<CardPreviewController>(null);
  function choose(next: Appearance) {
    const current = store.read().appearance;
    if (
      next.ornament === current.ornament &&
      cardTheme(next) === cardTheme(current)
    )
      return;
    haptic('selection');
    void warmRelief(ornamentId(next.ornament));
    void cardController.current?.showFront();
    store.choose(next);
  }
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (store.read().status === 'saved') return;
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [store, unsaved]);
  const preview = useMemo(() => ({ ...data, appearance }), [data, appearance]);
  const theme = cardTheme(appearance);

  return (
    <div className={`qstyle-layout ${isMobile ? 'qstyle-canvas-layout' : ''}`}>
      {!isMobile && <LivingWave className="qstyle-desktop-wave" />}
      {isMobile && (
        <aside
          className="qstyle-mobile-canvas"
          aria-label="Votre carte en direct"
        >
          <LiveCardPreview data={preview} controllerRef={cardController} />
        </aside>
      )}
      <div className="qstyle-controls qstyle-paper q-paper-tail">
        {isMobile && <LivingWave className="q-paper-wave" />}
        <section className="qstyle-studio qstyle-refined">
          <header className="qstyle-studio-head">
            <h2>Votre carte</h2>
            {!isMobile && (
              <div className="qstyle-mobile-preview">
                <QardPreviewDialog data={preview} label="Aperçu" />
              </div>
            )}
            <div className="style-commit" data-dirty={status === 'error'}>
              <output
                aria-live="polite"
                className={status === 'error' ? 'is-error' : ''}
              >
                <span
                  key={status === 'pending' ? 'saving' : status}
                  className="style-save-message"
                >
                  {status === 'error' ? (
                    'Style non enregistré. Votre choix est conservé ici.'
                  ) : status === 'saved' ? (
                    <>
                      <Check size={15} aria-hidden="true" /> Style enregistré
                    </>
                  ) : status === 'saving' || status === 'pending' ? (
                    'Enregistrement…'
                  ) : (
                    'Enregistrement automatique'
                  )}
                </span>
              </output>
              {status === 'error' && (
                <div className="q-style-save-actions">
                  <button
                    type="button"
                    className="button"
                    onClick={store.flush}
                  >
                    Réessayer
                  </button>
                  <button type="button" onClick={store.discard}>
                    Annuler le changement
                  </button>
                </div>
              )}
            </div>
          </header>

          <div
            className="qstyle-tabs q-segmented-tabs"
            role="tablist"
            aria-label="Style de la carte"
          >
            <span
              aria-hidden="true"
              className="qstyle-selection q-segmented-selection"
              data-second={section === 'theme'}
            />
            {styleSections.map((id, i) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`${uid}-${id}`}
                aria-selected={section === id}
                aria-controls={`${uid}-panel`}
                tabIndex={section === id ? 0 : -1}
                className={section === id ? 'active' : ''}
                onClick={() => {
                  if (section !== id) haptic('selection');
                  setSection(id);
                }}
                onKeyDown={(event) => {
                  if (
                    ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(
                      event.key,
                    )
                  ) {
                    event.preventDefault();
                    const next =
                      event.key === 'Home'
                        ? styleSections[0]
                        : event.key === 'End'
                          ? styleSections[styleSections.length - 1]
                          : styleSections[(i + 1) % styleSections.length];
                    if (section !== next) haptic('selection');
                    setSection(next);
                    document
                      .getElementById(`${uid}-${next}`)
                      ?.focus({ preventScroll: true });
                  }
                }}
              >
                {id === 'theme' ? (
                  <Palette size={18} />
                ) : (
                  <Layers2 size={18} strokeWidth={1.7} />
                )}
                <span>{id === 'theme' ? 'Thème' : 'Motif'}</span>
              </button>
            ))}
          </div>

          <HeightMotion>
            <div
              key={section}
              className="qstyle-tab-content"
              data-section={section}
              id={`${uid}-panel`}
              role="tabpanel"
              aria-labelledby={`${uid}-${section}`}
            >
              {section === 'theme' ? (
                <>
                  <div className="qstyle-theme-caption">
                    2 thèmes · Aperçu en direct
                  </div>
                  <div className="qstyle-material-grid">
                    {(['qard-light', 'qard-dark'] as const).map((id) => (
                      <button
                        key={id}
                        type="button"
                        className="qstyle-choice"
                        aria-pressed={theme === id}
                        onClick={() =>
                          choose({
                            ...store.read().appearance,
                            theme: id,
                            text_color:
                              id === 'qard-light' ? '#252728' : '#f7f9fc',
                            accent_color:
                              id === 'qard-light' ? '#303638' : '#f7f9fc',
                            button_style: 'solid',
                            font_family: 'inter',
                            avatar_shape: 'circle',
                            card_radius: 30,
                            card_opacity: 1,
                            card_blur: 0,
                          })
                        }
                      >
                        <span className="qstyle-sample" data-material={id}>
                          {theme === id && (
                            <span
                              className="qstyle-selected"
                              aria-hidden="true"
                            >
                              <Check size={12} />
                            </span>
                          )}
                          <span className="qstyle-sample-banner" />
                          <span className="qstyle-sample-avatar" />
                          <span className="qstyle-sample-line" />
                          <span className="qstyle-sample-line short" />
                          <span className="qstyle-sample-cta" />
                        </span>
                        <span className="qstyle-choice-label">
                          {id === 'qard-light' ? 'Clair' : 'Sombre'}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="qstyle-catalog-head">
                    <span>{ornaments.length} motifs</span>
                    <button
                      type="button"
                      aria-expanded={allMotifs}
                      aria-controls={`${uid}-motifs`}
                      onClick={() => {
                        haptic('selection');
                        setAllMotifs((value) => !value);
                        if (allMotifs)
                          requestAnimationFrame(() => {
                            const grid = document.getElementById(
                              `${uid}-motifs`,
                            );
                            const selected = grid?.querySelector<HTMLElement>(
                              '[aria-pressed="true"]',
                            );
                            if (grid && selected)
                              grid.scrollLeft =
                                selected.offsetLeft - grid.offsetLeft - 8;
                          });
                      }}
                    >
                      {allMotifs ? 'Réduire' : 'Tout voir'}
                      {allMotifs ? (
                        <ChevronUp size={15} />
                      ) : (
                        <ChevronDown size={15} />
                      )}
                    </button>
                  </div>
                  <div
                    id={`${uid}-motifs`}
                    className={`qstyle-motif-grid ${allMotifs ? 'is-expanded' : ''}`}
                  >
                    {ornaments.map((motif) => (
                      <button
                        type="button"
                        key={motif.id}
                        className="qstyle-choice"
                        aria-pressed={
                          ornamentId(appearance.ornament) === motif.id
                        }
                        onClick={() =>
                          choose({
                            ...store.read().appearance,
                            ornament: motif.id,
                          })
                        }
                      >
                        <span
                          className="qstyle-sample qstyle-motif-sample"
                          data-material={theme}
                        >
                          <span className="qstyle-sample-banner" />
                          <span className="qstyle-sample-avatar" />
                          <span className="qstyle-sample-line" />
                          <span className="qstyle-sample-line short" />
                          <span className="qstyle-sample-cta" />
                          <CardOrnament motif={motif.id} still thumbnail />
                          {ornamentId(appearance.ornament) === motif.id && (
                            <span
                              className="qstyle-selected"
                              aria-hidden="true"
                            >
                              <Check size={12} />
                            </span>
                          )}
                        </span>
                        <span className="qstyle-choice-label">
                          {motif.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </HeightMotion>
        </section>
      </div>
      {!isMobile && (
        <aside className="qstyle-live-preview">
          <BannerScene
            banner={data.profile.banner_url}
            className="qstyle-preview-frame"
          >
            <LiveCardPreview data={preview} controllerRef={cardController} />
          </BannerScene>
        </aside>
      )}
    </div>
  );
}
