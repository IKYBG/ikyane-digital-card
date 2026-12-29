import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
export function DashboardHeader({
  eyebrow,
  title,
  description,
  action,
  back = false,
}: {
  back?: boolean;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <header
      className={`dashboard-header${back ? ' q-secondary-header' : ''}`}
      data-workspace-arrival
    >
      <div>
        {back && (
          <Link
            prefetch={true}
            scroll={false}
            className="q-section-back"
            href="/dashboard/menu"
          >
            <ArrowLeft size={17} /> Menu
          </Link>
        )}
        {!back && eyebrow && <span>{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </header>
  );
}
