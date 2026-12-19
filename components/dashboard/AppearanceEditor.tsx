'use client';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion } from 'motion/react';
import { qardMotion } from '@/lib/qard/motion';
import { useCompactViewport } from '@/components/qard/useCompactViewport';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { useMemo, useRef, useState } from 'react';
import { Check, ImageIcon, Lock, Palette, Waves } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  resolveAppearance,
  appearanceThemeCategories,
  appearanceThemes,
  type AppearanceThemeCategory,
} from '@/lib/qard/appearance';
import { appearanceSchema } from '@/lib/qard/validation';
import type { Appearance, QardData } from '@/types/database';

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

export function AppearanceEditor({ data }: { data: QardData }) {
  const router = useRouter();
  const [appearance, setAppearance] = useState(data.appearance);
  const [status, setStatus] = useState('');
  const isMobile = useCompactViewport();
  const initialThemeCategory =
    appearanceThemes.find((theme) => theme.id === data.appearance.theme)
      ?.category ?? 'essential';
  const [themeCategory, setThemeCategory] =
    useState<AppearanceThemeCategory>(initialThemeCategory);
  const [activeSection, setActiveSection] = useState<
    'ambiance' | 'mouvement' | 'details'
  >('ambiance');
  const appearanceRef = useRef(data.appearance);
  const saveSequence = useRef(0);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const presentation = resolveAppearance(appearance);
  const preview = useMemo(() => ({ ...data, appearance }), [data, appearance]);

  function updateDraft(patch: Partial<Appearance>) {
    const next = { ...appearanceRef.current, ...patch };
    appearanceRef.current = next;
    setAppearance(next);
    return next;
  }

  async function save(next: Appearance) {
    appearanceRef.current = next;
    setAppearance(next);
    setStatus('Enregistrement…');
    const sequence = ++saveSequence.current;
    const { id, profile_id, created_at, updated_at, ...payload } = next;
    void profile_id;
    void created_at;
    void updated_at;
    const parsed = appearanceSchema.safeParse(payload);
    if (!parsed.success) {
      setStatus('Erreur : réglage invalide');
      return;
    }
    saveQueue.current = saveQueue.current
      .catch(() => undefined)
      .then(async () => {
        if (sequence !== saveSequence.current) return;
        const { data: saved, error } = await createClient()
          .from('qard_appearance')
          .update(parsed.data)
          .eq('id', id)
          .eq('profile_id', data.profile.id)
          .select()
          .single();
        if (sequence !== saveSequence.current) return;
        if (error || !saved) {
          setStatus(
            error?.message
              ? `Erreur : ${error.message}`
              : 'Erreur d’enregistrement',
          );
          return;
        }
        appearanceRef.current = saved as Appearance;
        setAppearance(saved as Appearance);
        setStatus('Enregistré');
        router.refresh();
      })
      .catch(() => {
        if (sequence === saveSequence.current)
          setStatus('Erreur d’enregistrement. Réessayez.');
      });
    await saveQueue.current;
  }
  function pickTheme(theme: (typeof appearanceThemes)[number]) {
    if (theme.pro && data.profile.plan !== 'pro') {
      setStatus('Réservé au plan Premium');
      return;
    }
    void save({
      ...appearanceRef.current,
      theme: theme.id,
      background_type: theme.bg.startsWith('#') ? 'color' : 'gradient',
      background_value: theme.bg,
      accent_color: theme.accent,
      text_color: theme.text,
      button_style: theme.buttonStyle,
      font_family: theme.fontFamily,
      avatar_shape: theme.avatarShape,
      card_opacity: theme.cardOpacity,
      card_blur: theme.cardBlur,
      card_radius: theme.cardRadius,
    });
  }
  return (
    <div className="appearance-layout">
      <div className="appearance-controls">
        <section className="panel appearance-studio appearance-studio-v2">
          <header className="appearance-studio-head">
            <div>
              <span>Apparence de votre Qard</span>
              <h2>Palette & matière</h2>
              <p>Choisissez une palette, puis ajustez ses finitions.</p>
            </div>
            <div className="appearance-mobile-preview">
              <QardPreviewDialog data={preview} label="Aperçu" />
            </div>
            <output
              aria-live="polite"
              className={status.startsWith('Erreur') ? 'is-error' : ''}
            >
              {status}
            </output>
          </header>
          <nav className="appearance-tabs" aria-label="Catégories d’apparence">
            {[
              ['ambiance', 'Ambiance', Palette],
              ['mouvement', 'Mouvement', Waves],
              ['details', 'Détails', Palette],
            ].map(([id, label, Icon]) => (
              <button
                key={id as string}
                type="button"
                className={activeSection === id ? 'active' : ''}
                onClick={() => setActiveSection(id as typeof activeSection)}
                aria-pressed={activeSection === id}
              >
                {activeSection === id && (
                  <motion.i
                    className="appearance-selection"
                    layoutId="appearance-section"
                    transition={qardMotion.spring}
                  />
                )}
                <Icon size={17} />
                <span>{label as string}</span>
              </button>
            ))}
          </nav>

          <div className="appearance-stage">
            {activeSection === 'details' && (
              <motion.section
                className="appearance-stage-section"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="appearance-stage-heading">
                  <h3>Votre finition</h3>
                  <p>Chaque réglage reste propre à votre carte.</p>
                </div>
                <div className="appearance-detail-grid">
                  <label>
                    Couleur des boutons
                    <input
                      type="color"
                      value={appearance.accent_color}
                      onChange={(e) =>
                        void save(updateDraft({ accent_color: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Couleur du texte
                    <input
                      type="color"
                      value={appearance.text_color}
                      onChange={(e) =>
                        void save(updateDraft({ text_color: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Typographie
                    <select
                      value={appearance.font_family}
                      onChange={(e) =>
                        void save(
                          updateDraft({
                            font_family: e.target
                              .value as Appearance['font_family'],
                          }),
                        )
                      }
                    >
                      <option value="inter">Qard Sans</option>
                      <option value="geist">Système</option>
                      <option value="serif">Éditoriale</option>
                      <option value="mono">Monospace</option>
                    </select>
                  </label>
                  <label>
                    Portrait
                    <select
                      value={appearance.avatar_shape}
                      onChange={(e) =>
                        void save(
                          updateDraft({
                            avatar_shape: e.target
                              .value as Appearance['avatar_shape'],
                          }),
                        )
                      }
                    >
                      <option value="circle">Cercle</option>
                      <option value="rounded">Arrondi</option>
                      <option value="square">Carré</option>
                    </select>
                  </label>
                  <label>
                    Boutons
                    <select
                      value={appearance.button_style}
                      onChange={(e) =>
                        void save(
                          updateDraft({
                            button_style: e.target
                              .value as Appearance['button_style'],
                          }),
                        )
                      }
                    >
                      <option value="solid">Pleins</option>
                      <option value="glass">Verre</option>
                      <option value="outline">Contour</option>
                      <option value="minimal">Discrets</option>
                    </select>
                  </label>
                  <label>
                    Arrondi · {appearance.card_radius}px
                    <input
                      type="range"
                      min="0"
                      max="48"
                      value={appearance.card_radius}
                      onChange={(e) =>
                        updateDraft({ card_radius: Number(e.target.value) })
                      }
                      onPointerUp={() => void save(appearanceRef.current)}
                      onKeyUp={() => void save(appearanceRef.current)}
                    />
                  </label>
                  <label>
                    Opacité · {Math.round(appearance.card_opacity * 100)}%
                    <input
                      type="range"
                      min="35"
                      max="100"
                      value={Math.round(appearance.card_opacity * 100)}
                      onChange={(e) =>
                        updateDraft({
                          card_opacity: Number(e.target.value) / 100,
                        })
                      }
                      onPointerUp={() => void save(appearanceRef.current)}
                      onKeyUp={() => void save(appearanceRef.current)}
                    />
                  </label>
                  <label>
                    Verre · {Math.min(12, appearance.card_blur)}px
                    <input
                      type="range"
                      min="0"
                      max="12"
                      value={Math.min(12, appearance.card_blur)}
                      onChange={(e) =>
                        updateDraft({ card_blur: Number(e.target.value) })
                      }
                      onPointerUp={() => void save(appearanceRef.current)}
                      onKeyUp={() => void save(appearanceRef.current)}
                    />
                  </label>
                </div>
              </motion.section>
            )}
            {activeSection === 'ambiance' && (
              <section className="appearance-stage-section">
                <div className="appearance-stage-heading">
                  <h3>Une palette qui vous ressemble</h3>
                  <p>Des couleurs accordées, du fond jusqu’aux boutons.</p>
                </div>
                <button
                  type="button"
                  className="signature-palette"
                  aria-label="Appliquer la signature Qard marron beige crème"
                  onClick={() =>
                    void save({
                      ...appearanceRef.current,
                      theme: 'apricot-paper',
                      background_type: 'gradient',
                      background_value:
                        'linear-gradient(145deg, #53331c, #936b45)',
                      accent_color: '#59371e',
                      text_color: '#382512',
                      button_style: 'solid',
                      font_family: 'inter',
                      avatar_shape: 'circle',
                      card_radius: 30,
                      card_opacity: 0.96,
                      card_blur: 12,
                    })
                  }
                >
                  <i aria-hidden="true" />
                  <span>
                    <b>La signature Qard</b>
                    <small>Marron, beige et crème</small>
                  </span>
                </button>
                <div
                  className="appearance-theme-categories"
                  role="tablist"
                  aria-label="Familles de styles"
                >
                  {appearanceThemeCategories.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      role="tab"
                      aria-selected={themeCategory === category.id}
                      className={themeCategory === category.id ? 'active' : ''}
                      onClick={() => setThemeCategory(category.id)}
                    >
                      {category.label}
                    </button>
                  ))}
                </div>
                <div className="theme-grid appearance-theme-grid">
                  {appearanceThemes
                    .filter((theme) => theme.category === themeCategory)
                    .map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        className={`appearance-theme-card${appearance.theme === theme.id ? ' selected' : ''}`}
                        onClick={() => pickTheme(theme)}
                      >
                        <span
                          className="appearance-theme-visual"
                          style={{ background: theme.bg, color: theme.text }}
                        >
                          <span className="appearance-theme-visual-head">
                            <small>Qard</small>
                            <i style={{ background: theme.accent }} />
                          </span>
                          <span className="appearance-theme-portrait" />
                          <span className="appearance-theme-lines">
                            <b />
                            <i />
                          </span>
                          <span
                            className="appearance-theme-visual-action"
                            style={{
                              background:
                                theme.buttonStyle === 'solid'
                                  ? theme.accent
                                  : 'transparent',
                              borderColor: theme.accent,
                            }}
                          />
                        </span>
                        <span className="appearance-theme-meta">
                          <b>{theme.name}</b>
                          <small>{theme.description}</small>
                        </span>
                        <span className="appearance-theme-state">
                          {theme.pro && data.profile.plan !== 'pro' && (
                            <Lock size={13} aria-label="Premium" />
                          )}
                          {appearance.theme === theme.id && (
                            <Check size={15} aria-label="Sélectionné" />
                          )}
                        </span>
                      </button>
                    ))}
                </div>
                <label className="visual-toggle">
                  <span className="photo-demo">
                    <ImageIcon size={19} />
                  </span>
                  <span>
                    <b>Afficher ma bannière</b>
                    <small>
                      {data.profile.avatar_url || data.profile.banner_url
                        ? 'La photo de couverture apparaît en haut de votre carte'
                        : 'Ajoutez d’abord une photo dans Profil'}
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    checked={appearance.show_banner}
                    disabled={!data.profile.banner_url}
                    onChange={(e) =>
                      void save(updateDraft({ show_banner: e.target.checked }))
                    }
                  />
                </label>
              </section>
            )}

            {activeSection === 'mouvement' && (
              <section className="appearance-stage-section">
                <div className="appearance-stage-heading">
                  <h3>Mouvement</h3>
                  <p>Définissez l’arrivée de la carte à l’écran.</p>
                </div>
                <div className="visual-option-grid motion-options">
                  {[
                    ['none', 'Fixe'],
                    ['fade', 'Fondu'],
                    ['slide', 'Glissement'],
                    ['subtle-scale', 'Approche'],
                  ].map(([item, label]) => (
                    <button
                      key={item}
                      className={
                        appearance.animation_style === item ? 'selected' : ''
                      }
                      onClick={() =>
                        void save(
                          updateDraft({
                            animation_style: item,
                            animation_enabled: item !== 'none',
                          }),
                        )
                      }
                    >
                      <i className={item} />
                      <span>
                        <b>{label}</b>
                      </span>
                      {appearance.animation_style === item && (
                        <Check size={15} />
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </section>
      </div>
      {!isMobile && (
        <aside className="editor-preview appearance-live-preview">
          <p className="studio-preview-label">Votre Qard · aperçu en direct</p>
          <div
            className="phone-frame"
            style={{
              background: presentation.background,
              color: presentation.canvasText,
            }}
          >
            <QardPreview
              key={`${appearance.animation_enabled}-${appearance.animation_style}`}
              data={preview}
              compact
            />
          </div>
        </aside>
      )}
    </div>
  );
}
