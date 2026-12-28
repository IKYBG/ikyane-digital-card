'use client';
import { haptic } from '@/lib/qard/haptics';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, useId, useEffect } from 'react';
import { HeightMotion } from './HeightMotion';
import { Collapse } from './Collapse';
import * as motion from 'motion/react-m';
import { LazyMotion, domMax, useReducedMotion } from 'motion/react';
import { qardMotion } from '@/lib/qard/motion';
import { LiveCardPreview } from './LiveCardPreview';
import { Check, ChevronDown, ChevronUp, Palette, Layers2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCompactViewport } from '@/components/qard/useCompactViewport';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { CardOrnament } from '@/components/qard/CardOrnament';
import { BannerScene } from '@/components/qard/BannerScene';
import { LivingWave } from '@/components/qard/LivingWave';
import { cardTheme } from '@/lib/qard/appearance';
import { ornaments, ornamentId } from '@/lib/qard/ornaments';
import { appearanceSchema } from '@/lib/qard/validation';
import type { Appearance, QardData } from '@/types/database';
import type { CardPreviewController } from '@/components/qard/QardPreview';

const appearanceDrafts = new Map<string, Appearance>();
const styleSections = ['motif', 'theme'] as const;

export function AppearanceEditor({ data }: { data: QardData }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [appearance, setAppearance] = useState(
    () => appearanceDrafts.get(data.profile.id) ?? data.appearance,
  );
  const [status, setStatus] = useState(() =>
    appearanceDrafts.has(data.profile.id)
      ? 'Aperçu non enregistré'
      : 'Choisissez un style pour l’essayer',
  );
  const [savedAppearance, setSavedAppearance] = useState(data.appearance);
  const saving = useRef(false);
  const dirty = JSON.stringify(appearance) !== JSON.stringify(savedAppearance);
  const [section, setSection] = useState<'theme' | 'motif'>('motif');
  const isMobile = useCompactViewport();
  const [allMotifs, setAllMotifs] = useState(false);
  const uid = useId();
  const appearanceRef = useRef(appearance);
  const cardController = useRef<CardPreviewController>(null);
  const choiceSequence = useRef(0);
  useEffect(
    () => () => {
      choiceSequence.current++;
    },
    [],
  );
  async function choose(next: Appearance) {
    if (saving.current) return;
    if (JSON.stringify(next) === JSON.stringify(appearanceRef.current)) return;
    haptic('selection');
    appearanceRef.current = next;
    appearanceDrafts.set(data.profile.id, next);
    const choice = ++choiceSequence.current;
    await cardController.current?.showFront();
    if (choice !== choiceSequence.current) return;
    setAppearance(next);
    setStatus('Aperçu non enregistré');
  }
  function discard() {
    if (saving.current) return;
    ++choiceSequence.current;
    appearanceDrafts.delete(data.profile.id);
    appearanceRef.current = savedAppearance;
    setAppearance(savedAppearance);
    setStatus('Style enregistré rétabli');
  }
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const saveSequence = useRef(0);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const preview = useMemo(() => ({ ...data, appearance }), [data, appearance]);
  const theme = cardTheme(appearance);
  async function save(next: Appearance) {
    if (saving.current) return;
    saving.current = true;
    appearanceRef.current = next;
    setAppearance(next);
    setStatus('Enregistrement…');
    const sequence = ++saveSequence.current;
    const choiceAtSave = choiceSequence.current;
    const { id, profile_id, created_at, updated_at, ...payload } = next;
    void profile_id;
    void created_at;
    void updated_at;
    const parsed = appearanceSchema.safeParse(payload);
    if (!parsed.success) {
      saving.current = false;
      setStatus('Erreur : réglage invalide');
      return;
    }
    saveQueue.current = saveQueue.current
      .catch(() => undefined)
      .then(async () => {
        if (
          sequence !== saveSequence.current ||
          choiceAtSave !== choiceSequence.current
        )
          return;
        const { data: saved, error } = await createClient()
          .from('qard_appearance')
          .update(parsed.data)
          .eq('id', id)
          .eq('profile_id', data.profile.id)
          .select()
          .single();
        if (!error && saved) {
          if (
            JSON.stringify(appearanceDrafts.get(data.profile.id)) ===
            JSON.stringify(next)
          )
            appearanceDrafts.delete(data.profile.id);
          router.refresh();
        }
        if (
          sequence !== saveSequence.current ||
          choiceAtSave !== choiceSequence.current
        )
          return;
        if (error || !saved) {
          haptic('error');
          setStatus(
            error?.message
              ? 'Erreur : enregistrement impossible. Réessayez.'
              : 'Erreur d’enregistrement',
          );
          return;
        }
        appearanceRef.current = saved as Appearance;
        setAppearance(saved as Appearance);
        setSavedAppearance(saved as Appearance);
        setStatus('Enregistré');
        haptic('success');
      })
      .catch(() => {
        if (
          sequence === saveSequence.current &&
          choiceAtSave === choiceSequence.current
        )
          setStatus('Erreur d’enregistrement. Réessayez.');
      });
    await saveQueue.current;
    saving.current = false;
  }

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
            <output
              aria-live="polite"
              className={status.startsWith('Erreur') ? 'is-error' : ''}
            >
              {status}
            </output>
            <Collapse open={dirty}>
              <div className="q-style-save-actions">
                <button
                  type="button"
                  className="button"
                  disabled={status === 'Enregistrement…'}
                  onClick={() => void save(appearanceRef.current)}
                >
                  {status === 'Enregistrement…'
                    ? 'Enregistrement…'
                    : status.startsWith('Erreur')
                      ? 'Réessayer'
                      : 'Appliquer ce style'}
                </button>
                <button
                  type="button"
                  disabled={status === 'Enregistrement…'}
                  onClick={discard}
                >
                  Annuler l’essai
                </button>
              </div>
            </Collapse>
          </header>
          <LazyMotion features={domMax}>
            <div
              className="qstyle-tabs q-segmented-tabs"
              role="tablist"
              aria-label="Style de la carte"
            >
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
                  onClick={() => { if (section !== id) haptic('selection'); setSection(id); }}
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
                      document.getElementById(`${uid}-${next}`)?.focus();
                    }
                  }}
                >
                  {section === id && (
                    <motion.span
                      className="qstyle-selection q-segmented-selection"
                      layoutId={`${uid}-style-selection`}
                      transition={reduced ? { duration: 0 } : qardMotion.spring}
                    />
                  )}
                  {id === 'theme' ? (
                    <Palette size={18} />
                  ) : (
                    <Layers2 size={18} strokeWidth={1.7} />
                  )}
                  <span>{id === 'theme' ? 'Thème' : 'Motif'}</span>
                </button>
              ))}
            </div>
          </LazyMotion>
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
                        disabled={status === 'Enregistrement…'}
                        aria-pressed={theme === id}
                        onClick={() =>
                          void choose({
                            ...appearanceRef.current,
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
                        disabled={status === 'Enregistrement…'}
                        aria-pressed={
                          ornamentId(appearance.ornament) === motif.id
                        }
                        onClick={() =>
                          void choose({
                            ...appearanceRef.current,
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
