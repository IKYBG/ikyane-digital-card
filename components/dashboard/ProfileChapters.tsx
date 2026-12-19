'use client';

import { Children, useId, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { qardMotion } from '@/lib/qard/motion';

const chapters = [
  {
    label: 'Vous',
    title: 'Comment vous présenter ?',
    hint: 'Votre nom complet et votre métier, si vous souhaitez les partager.',
  },
  {
    label: 'Votre univers',
    title: 'Ce qui vous ressemble.',
    hint: 'Un lieu, une école, quelques passions : donnez envie de vous connaître.',
  },
  {
    label: 'Contact',
    title: 'Gardons le contact.',
    hint: 'Choisissez les coordonnées que vos visiteurs pourront utiliser.',
  },
];

/** Short, freely accessible chapters. Inputs stay mounted so drafts are retained. */
export function ProfileChapters({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();
  const id = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const panels = Children.toArray(children);
  function select(index: number, focus = false) {
    setActive(index);
    if (focus) tabs.current[index]?.focus({ preventScroll: true });
  }
  return (
    <section
      className="profile-chapters"
      aria-label="Personnaliser les informations"
    >
      <p className="profile-chapters-intro">
        À votre rythme. Ces informations sont facultatives.
      </p>
      <div
        className="profile-chapter-tabs"
        role="tablist"
        aria-label="Rubriques du profil"
      >
        {chapters.map((chapter, index) => (
          <button
            key={chapter.label}
            ref={(node) => {
              tabs.current[index] = node;
            }}
            id={`${id}-tab-${index}`}
            type="button"
            role="tab"
            aria-selected={active === index}
            aria-controls={`${id}-panel-${index}`}
            tabIndex={active === index ? 0 : -1}
            onClick={() => select(index)}
            onKeyDown={(event) => {
              let next = active;
              if (event.key === 'ArrowRight')
                next = (active + 1) % chapters.length;
              else if (event.key === 'ArrowLeft')
                next = (active + chapters.length - 1) % chapters.length;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = chapters.length - 1;
              else return;
              event.preventDefault();
              select(next, true);
            }}
          >
            {active === index && (
              <motion.span
                className="profile-chapter-selection"
                layoutId={`${id}-selection`}
                transition={reduced ? { duration: 0 } : qardMotion.spring}
              />
            )}
            <span>{chapter.label}</span>
          </button>
        ))}
      </div>
      {chapters.map((chapter, index) => (
        <motion.div
          key={chapter.label}
          role="tabpanel"
          id={`${id}-panel-${index}`}
          aria-labelledby={`${id}-tab-${index}`}
          hidden={active !== index}
          initial={false}
          animate={{
            opacity: active === index ? 1 : 0,
            y: active === index ? 0 : 4,
          }}
          transition={{ duration: reduced ? 0 : 0.18, ease: qardMotion.ease }}
        >
          <header className="profile-chapter-heading">
            <h2>{chapter.title}</h2>
            <p>{chapter.hint}</p>
          </header>
          <div className="editor-section-body">{panels[index]}</div>
          {index < chapters.length - 1 && (
            <button
              className="profile-chapter-next"
              type="button"
              onClick={() => select(index + 1, true)}
            >
              {index === 0
                ? 'Ajouter quelques détails'
                : 'Choisir mes coordonnées'}{' '}
              <ArrowRight size={17} />
            </button>
          )}
        </motion.div>
      ))}
    </section>
  );
}
