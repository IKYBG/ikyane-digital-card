'use client';
import { useState } from 'react';
import { Search, Plus, Link as LinkIcon } from 'lucide-react';
import { platformGroups } from '@/lib/qard/contact-categories';
import { platformLabels } from '@/lib/qard/social';
import { SocialIcon } from '@/components/qard/SocialIcon';
import styles from './PlatformPicker.module.css';

export function PlatformPicker({
  onChoose,
  addedPlatforms = [],
}: {
  onChoose: (platform: string) => void;
  addedPlatforms?: string[];
}) {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const search = query.trim().toLocaleLowerCase('fr');
  const groups = platformGroups
    .filter((group) => showAll || search || !group.extra)
    .map((group) => ({
      ...group,
      platforms: group.platforms.filter((platform) =>
        `${platform} ${platformLabels[platform]}`
          .toLocaleLowerCase('fr')
          .includes(search),
      ),
    }))
    .filter((group) => group.platforms.length);
  return (
    <section className={styles.catalog} aria-label="Choisir une plateforme">
      <span className={styles.emblem} aria-hidden="true">
        <LinkIcon size={28} />
      </span>
      <h2 tabIndex={-1}>Ajouter un contact</h2>
      <p className={styles.intro}>Choisissez votre plateforme</p>
      <label className={styles.search}>
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher une plateforme"
          aria-label="Rechercher une plateforme"
        />
      </label>
      {groups.map((group) => (
        <section key={group.label} className={styles.group}>
          <h3>{group.label}</h3>
          <div className={styles.grid}>
            {group.platforms.map((platform) => (
              <button
                type="button"
                key={platform}
                onClick={() => onChoose(platform)}
              >
                <SocialIcon platform={platform} size={24} />
                <span>
                  {platform === 'custom'
                    ? 'Autre lien'
                    : platformLabels[platform]}
                </span>
                {addedPlatforms.includes(platform) && (
                  <small className="platform-added">Ajouté</small>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
      {!showAll && !search && (
        <button
          className={styles.more}
          type="button"
          onClick={() => setShowAll(true)}
        >
          <Plus size={16} /> Voir les 18 plateformes <span>18</span>
        </button>
      )}
      {!groups.length && (
        <output>
          Aucune plateforme trouvée. Vous pouvez ajouter un{' '}
          <button
            type="button"
            className={styles.textButton}
            onClick={() => onChoose('custom')}
          >
            autre lien
          </button>
          .
        </output>
      )}
    </section>
  );
}
