'use client';
import { useId, useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import {
  findEditorPlatforms,
  type PlatformFilter,
} from '@/lib/qard/link-editor';
import { platformLabels } from '@/lib/qard/social';
import { SocialIcon } from '@/components/qard/SocialIcon';
import { LivingBackground } from '@/components/qard/LivingBackground';
export function PlatformTile({
  platform,
  added = false,
  onChoose,
}: {
  platform: string;
  added?: boolean;
  onChoose: (platform: string) => void;
}) {
  const name = platformLabels[platform] ?? 'Autre lien';
  return (
    <button
      type="button"
      className="link-platform-tile"
      onClick={() => onChoose(platform)}
      aria-label={`${name}${added ? ' — Déjà ajouté' : ''}`}
    >
      <span className="link-platform-icon" aria-hidden="true">
        <LivingBackground compact="icon" />
        <SocialIcon platform={platform} size={26} />
      </span>
      <span>
        <strong>{name}</strong>
        {added && (
          <small>
            <Check size={12} /> Déjà ajouté
          </small>
        )}
      </span>
      <i aria-hidden="true">
        {added ? <Check size={15} /> : <Plus size={16} />}
      </i>
    </button>
  );
}
export function PlatformPicker({
  onChoose,
  addedPlatforms = [],
  query = '',
  onQueryChange,
}: {
  onChoose: (platform: string) => void;
  addedPlatforms?: string[];
  query?: string;
  onQueryChange: (query: string) => void;
}) {
  const [filter, setFilter] = useState<PlatformFilter>('all');
  const uid = useId();
  const platforms = findEditorPlatforms(query, filter);
  const filters = [
    ['all', 'Toutes'],
    ['networks', 'Réseaux'],
    ['contact', 'Contact'],
  ] as const;
  return (
    <section
      className="link-platform-picker"
      aria-label="Choisir une plateforme"
    >
      <label className="link-platform-search">
        <Search size={20} />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Rechercher une plateforme"
          aria-label="Rechercher une plateforme"
        />
      </label>
      <div
        className="link-platform-filters"
        role="tablist"
        aria-label="Types de plateformes"
      >
        {filters.map(([id, label], i) => (
          <button
            type="button"
            key={id}
            id={`${uid}-${id}`}
            role="tab"
            aria-selected={filter === id}
            aria-controls={`${uid}-results`}
            tabIndex={filter === id ? 0 : -1}
            onClick={() => setFilter(id)}
            onKeyDown={(event) => {
              if (
                ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
              ) {
                event.preventDefault();
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? 2
                      : (i + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
                setFilter(filters[next][0]);
                document.getElementById(`${uid}-${filters[next][0]}`)?.focus();
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="link-platform-count" aria-live="polite">
        {platforms.length}{' '}
        {platforms.length === 1
          ? 'plateforme disponible'
          : 'plateformes disponibles'}
      </p>
      <div
        key={`${filter}-${query}`}
        id={`${uid}-results`}
        role="tabpanel"
        aria-labelledby={`${uid}-${filter}`}
        className="link-platform-results"
      >
        <div className="link-platform-grid">
          {platforms.map((platform) => (
            <PlatformTile
              key={platform}
              platform={platform}
              added={addedPlatforms.includes(platform)}
              onChoose={onChoose}
            />
          ))}
        </div>
        {!platforms.length && (
          <p className="link-platform-empty">
            Aucune plateforme trouvée.{' '}
            <button type="button" onClick={() => onChoose('custom')}>
              Ajouter un autre lien
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
