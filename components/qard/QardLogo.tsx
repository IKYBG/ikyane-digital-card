import Link from 'next/link';
import { cn } from '@/lib/utils';
export function QardLogo({
  className,
  linked = true,
  href = '/',
}: {
  className?: string;
  linked?: boolean;
  href?: string;
}) {
  const wordmark = (
    <span className={cn('qard-logo', className)}>
      Qard<sup aria-hidden="true">*</sup>
    </span>
  );
  return linked ? (
    <Link
      href={href}
      scroll={href.startsWith('/dashboard') ? false : undefined}
      aria-label={href === '/dashboard' ? 'Qard, mon espace' : 'Qard, accueil'}
    >
      {wordmark}
    </Link>
  ) : (
    wordmark
  );
}
