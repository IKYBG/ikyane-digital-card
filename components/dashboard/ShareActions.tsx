'use client';
import { haptic } from '@/lib/qard/haptics';
import Link from 'next/link';
import { useState } from 'react';
import { ShareFallback } from './ShareFallback';
import { useFeedback } from '@/components/qard/useFeedback';
import * as motion from 'motion/react-m';
import { qardMotion } from '@/lib/qard/motion';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { Check, CircleAlert, Copy, Share2 } from 'lucide-react';
export function ShareActions({
  url,
  published = true,
}: {
  url: string;
  published?: boolean;
}) {
  const reduced = useReducedMotion();
  const [fallback, setFallback] = useState(false);
  const [feedback, flash] = useFeedback();
  async function share() {
    if (!published) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Ma Qard', url });
        flash('Partage ouvert');
      } else {
        await navigator.clipboard.writeText(url);
        haptic('light');
        flash('Lien copié');
        setFallback(false);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      flash('Partage impossible');
      setFallback(true);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      haptic('light');
      flash('Lien copié');
      setFallback(false);
    } catch {
      flash('Copie impossible');
      setFallback(true);
    }
  }
  if (!published)
    return (
      <div className="share-disabled">
        <span>Votre Qard est masquée.</span>
        <Link scroll={false} href="/dashboard/editor#visibility">
          Gérer sa visibilité
        </Link>
      </div>
    );
  return (
    <div className="inline-actions">
      <button onClick={() => void copy()}>
        <span className="copy-state-icon">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={feedback === 'Lien copié' ? 'done' : 'copy'}
              initial={
                reduced ? false : { opacity: 0, scale: 0.74, rotate: -8 }
              }
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={reduced ? undefined : { opacity: 0, scale: 0.86 }}
              transition={{
                duration: reduced ? 0 : 0.18,
                ease: qardMotion.ease,
              }}
            >
              {feedback === 'Lien copié' ? (
                <Check size={16} />
              ) : (
                <Copy size={16} />
              )}
            </motion.span>
          </AnimatePresence>
        </span>{' '}
        {feedback === 'Lien copié' ? 'Copié' : 'Copier'}
      </button>
      <button onClick={() => void share()}>
        <Share2 size={16} /> Partager le lien
      </button>
      {fallback && <ShareFallback url={url} />}
      <AnimatePresence>
        {feedback && (
          <motion.output
            className="share-feedback"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            aria-live="polite"
          >
            {feedback.includes('impossible') ? (
              <CircleAlert size={14} />
            ) : (
              <Check size={14} />
            )}{' '}
            {feedback}
          </motion.output>
        )}
      </AnimatePresence>
    </div>
  );
}
