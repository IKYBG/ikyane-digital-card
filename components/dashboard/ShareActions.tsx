'use client';
import { haptic } from '@/lib/qard/haptics';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { ShareFallback } from './ShareFallback';
import { useFeedback } from '@/components/qard/useFeedback';
import { RowText, RowIcon } from './RowFeedback';
import { ArrowUpRight, Copy, Share2 } from 'lucide-react';
export function ShareActions({
  url,
  published = true,
}: {
  url: string;
  published?: boolean;
}) {
  const pending = useRef(false);
  const [fallback, setFallback] = useState(false);
  const [feedback, flash] = useFeedback();
  async function share(copy = false) {
    if (!published || pending.current) return;
    pending.current = true;
    flash('');
    setFallback(false);
    try {
      if (!copy && navigator.share) {
        await navigator.share({ title: 'Ma Qard', url });
        flash('Partage ouvert');
      } else {
        await navigator.clipboard.writeText(url);
        haptic('light');
        flash('Lien copié');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setFallback(true);
    } finally {
      pending.current = false;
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
    <>
      <div className="inline-actions">
        <button onClick={() => void share(true)}>
          <Copy size={16} /> Copier
        </button>
        <button onClick={() => void share()}>
          <Share2 size={16} /> Partager le lien
        </button>
        {fallback && <ShareFallback url={url} />}
      </div>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="card-public-link"
        aria-label="Ouvrir ma Qard publique"
      >
        <RowText message={feedback}>{url.replace(/^https?:\/\//, '')}</RowText>
        <RowIcon active={!!feedback}>
          <ArrowUpRight size={17} />
        </RowIcon>
      </a>
    </>
  );
}
