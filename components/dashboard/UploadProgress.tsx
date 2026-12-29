import { useEffect, useState } from 'react';
import * as motion from 'motion/react-m';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import styles from './MediaUploader.module.css';

export type UploadStep = {
  phase: 'prepare' | 'send' | 'save';
  variant: number;
  swatches?: string[];
  dimensions?: string;
};

// Only the last swatch has the full stagger. The upload runs in parallel,
// so a slow request or reduced motion needs no additional presentation time.
export async function finishPalette(palette: HTMLElement | null) {
  if (!palette || palette.ownerDocument.hidden) return;
  // Backgrounding the app can pause CSS animations. Never strand a saved
  // banner in the cropper, even if the device suspends or cancels the effect.
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const sample = palette.lastElementChild?.getAnimations?.()[0];
    if (!sample || sample.playState !== 'running') return;
    await Promise.race([
      sample.finished,
      new Promise<void>((resolve) => {
        timeout = setTimeout(resolve, 900);
      }),
    ]);
  } catch {
    // A cancelled animation does not invalidate the successful save.
  } finally {
    clearTimeout(timeout);
  }
}

export function uploadMessages(
  { phase, variant, swatches, dimensions }: UploadStep,
  animated: boolean,
  banner: boolean,
) {
  const opening = animated
    ? [
        'Votre GIF garde son animation.',
        'Le GIF est envoyé sans recadrage.',
        'Votre animation conserve son format.',
      ]
    : banner
      ? [
          'Qard analyse les couleurs de votre bannière.',
          'Qard adapte le fond aux teintes de votre image.',
          'Qard recalcule la palette de votre carte.',
        ]
      : [
          'Votre photo sera affichée dans le cercle.',
          'Qard prépare votre photo de profil.',
          'Votre cadrage sera repris sur la carte.',
        ];
  const first =
    banner && !animated && phase !== 'prepare' && !swatches
      ? 'Qard conserve votre cadrage.'
      : opening[variant];
  if (phase === 'prepare') return [first, 'Préparation de l’image en cours…'];
  const details = animated
    ? ['Le GIF s’adapte au cadre de votre carte.']
    : swatches
      ? [
          'Les couleurs du fond viennent de votre image.',
          'La teinte dominante guide la couleur des boutons.',
          dimensions
            ? `Bannière préparée au format ${dimensions}.`
            : 'La palette de votre carte est prête.',
        ]
      : ['Le cadrage est prêt. L’image a été optimisée pour la carte.'];
  const messages = details
    .slice(variant % details.length)
    .concat(details.slice(0, variant % details.length));
  return [
    first,
    ...messages,
    phase === 'save'
      ? 'Image reçue. Mise à jour de votre carte…'
      : 'Envoi en cours. Gardez cette fenêtre ouverte.',
  ];
}

export function UploadProgress({
  step,
  animated,
  banner,
}: {
  step: UploadStep;
  animated: boolean;
  banner: boolean;
}) {
  const reduced = useReducedMotion();
  const messages = uploadMessages(step, animated, banner);
  const [index, setIndex] = useState(0);
  const message = messages[Math.min(index, messages.length - 1)];
  useEffect(() => {
    if (index >= messages.length - 1) return;
    const timer = setTimeout(() => setIndex((current) => current + 1), 3400);
    return () => clearTimeout(timer);
  }, [index, messages.length]);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={message}
        className={styles.stage}
        initial={{ opacity: 0, y: reduced ? 0 : 3 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduced ? 0 : -2 }}
        transition={{ duration: reduced ? 0 : 0.18, ease: 'easeOut' }}
      >
        {message}
      </motion.span>
    </AnimatePresence>
  );
}
