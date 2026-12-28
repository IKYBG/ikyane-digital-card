'use client';
import { useState } from 'react';
export function ShareFallback({ url }: { url: string }) {
  const [message, setMessage] = useState('');
  return (
    <div className="q-share-fallback">
      <label>
        Votre lien à sélectionner
        <input
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <button
        type="button"
        onClick={async () => {
          try {
            if (navigator.share)
              await navigator.share({ title: 'Ma Qard', url });
            else
              setMessage(
                'Maintenez le lien appuyé pour le sélectionner et le copier.',
              );
          } catch (error) {
            if (!(error instanceof DOMException && error.name === 'AbortError'))
              setMessage(
                'Sélectionnez le lien ci-dessus pour le copier manuellement.',
              );
          }
        }}
      >
        Partager autrement
      </button>
      <output aria-live="polite">{message}</output>
    </div>
  );
}
