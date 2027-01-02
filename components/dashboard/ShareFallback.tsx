'use client';
import { useState, useRef } from 'react';
import { RowText } from './RowFeedback';
import { useFeedback } from '@/components/qard/useFeedback';
import { haptic } from '@/lib/qard/haptics';
export function ShareFallback({ url }: { url: string }) {
  const [message, setMessage] = useState('');
  const [feedback, flash] = useFeedback();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  return (
    <div className="q-share-fallback">
      <label>
        Votre lien à sélectionner
        <input
          ref={input}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={async () => {
          if (lock.current) return;
          flash('');
          setMessage('');
          if (!navigator.share) {
            input.current?.focus();
            input.current?.select();
            setMessage(
              'Le lien est sélectionné. Choisissez « Copier » pour le partager.',
            );
            return;
          }
          lock.current = true;
          setPending(true);
          try {
            await navigator.share({ title: 'Ma Qard', url });
            flash('Partage ouvert');
            haptic('light');
          } catch (error) {
            if (!(error instanceof Error && error.name === 'AbortError'))
              setMessage(
                'Sélectionnez le lien ci-dessus pour le copier manuellement.',
              );
          } finally {
            lock.current = false;
            setPending(false);
          }
        }}
      >
        <RowText
          center
          mark={!!feedback}
          message={pending ? 'Ouverture…' : feedback}
        >
          Partager autrement
        </RowText>
      </button>
      <output aria-live="polite">{message}</output>
    </div>
  );
}
