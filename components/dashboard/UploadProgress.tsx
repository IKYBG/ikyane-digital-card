import { useEffect, useEffectEvent, useState } from 'react';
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
          'Qard prépare la partie de l’image que vous avez choisie.',
          'Votre cadrage sera conservé sur la carte.',
          'Qard prépare l’image pour votre carte.',
        ]
      : [
          'Votre photo sera affichée dans le cercle.',
          'Qard prépare votre photo de profil.',
          'Votre cadrage sera repris sur la carte.',
        ];
  const first = opening[variant];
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
  const [message, setMessage] = useState(messages[0]);
  // Read the latest completed work at each tick. A fast upload can finish
  // immediately without flashing through intermediate captions or waiting.
  const advance = useEffectEvent((index: number) => {
    setMessage(messages[Math.min(index, messages.length - 1)]);
  });
  useEffect(() => {
    let index = 0;
    const timer = setInterval(() => advance(++index), 3400);
    return () => clearInterval(timer);
  }, []);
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
