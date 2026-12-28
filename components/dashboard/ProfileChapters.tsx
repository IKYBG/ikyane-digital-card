'use client';
import { haptic } from '@/lib/qard/haptics';

import Link from 'next/link';
import { HeightMotion } from './HeightMotion';
import { Children, useId, useRef, useState, type ReactNode } from 'react';
import * as motion from 'motion/react-m';
import { useReducedMotion, LazyMotion, domMax } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { qardMotion } from '@/lib/qard/motion';

const chapters = [{ label: 'Vous' }, { label: 'Votre univers' }];

/** Short, freely accessible chapters. Inputs stay mounted so drafts are retained. */
export function ProfileChapters({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();
  const id = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const panels = Children.toArray(children);
  function select(index: number, focus = false) {
    if (index !== active) haptic('selection');
    setActive(index);
    if (focus) tabs.current[index]?.focus({ preventScroll: true });
  }
  return (
    <LazyMotion features={domMax}>
      <section
        className="profile-chapters"
        aria-label="Personnaliser les informations"
      >
        <div
          className="profile-chapter-tabs q-segmented-tabs"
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
                  className="profile-chapter-selection q-segmented-selection"
                  layoutId={`${id}-selection`}
                  transition={reduced ? { duration: 0 } : qardMotion.spring}
                />
              )}
              <span>{chapter.label}</span>
            </button>
          ))}
        </div>
        <HeightMotion>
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
              transition={{
                duration: reduced ? 0 : 0.18,
                ease: qardMotion.ease,
              }}
            >
              <div className="editor-section-body">{panels[index]}</div>
              {index < chapters.length - 1 && (
                <button
                  className="profile-chapter-next"
                  type="button"
                  onClick={() => select(index + 1, true)}
                >
                  {index === 0
                    ? 'Ajouter quelques détails'
                    : 'Gérer mes contacts'}{' '}
                  <ArrowRight size={17} />
                </button>
              )}
            </motion.div>
          ))}
        </HeightMotion>
        <Link
          scroll={false}
          href="/dashboard/links"
          className="profile-chapter-next"
        >
          Gérer mes liens et coordonnées <ArrowRight size={17} />
        </Link>
      </section>
    </LazyMotion>
  );
}
