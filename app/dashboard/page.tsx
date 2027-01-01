'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardOverview } from '@/components/dashboard/DashboardOverview';
import { FirstSteps } from '@/components/dashboard/FirstSteps';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
import { getPublicProfileUrl } from '@/lib/qard/url';
import type { QardData } from '@/types/database';

export default function DashboardPage() {
  const { data: snapshot } = useWorkspaceData();
  const guide = useSearchParams().get('bienvenue') === '1';
  // Bridge only the time between a confirmed write and the next server snapshot.
  const [confirmed, setConfirmed] = useState<{
    source: QardData;
    data: QardData;
  } | null>(null);
  const data = confirmed?.source === snapshot ? confirmed.data : snapshot;
  const previous = useRef<DOMRect | undefined>(undefined);

  function switchView(show: boolean) {
    previous.current = document
      .querySelector('.card-home [data-public-card] > div')
      ?.getBoundingClientRect();
    const url = new URL(location.href);
    if (show) url.searchParams.set('bienvenue', '1');
    else url.searchParams.delete('bienvenue');
    window.history.replaceState(null, '', url);
  }
  useLayoutEffect(() => {
    const start = previous.current;
    previous.current = undefined;
    if (!start) return;
    const home = document.querySelector<HTMLElement>('.card-home');
    const card = home?.querySelector<HTMLElement>('[data-public-card]');
    const end = card?.firstElementChild?.getBoundingClientRect();
    home
      ?.querySelector<HTMLElement>('h1, header a')
      ?.focus({ preventScroll: true });
    if (
      !home ||
      !card ||
      !end?.width ||
      !start.width ||
      !card.animate ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const x = start.left - end.left + (start.width - end.width) / 2;
    const y = start.top - end.top + (start.height - end.height) / 2;
    const motion = card.animate(
      [
        {
          transform: `translate3d(${x}px,${y}px,0) scale(${start.width / end.width})`,
        },
        { transform: 'none' },
      ],
      { duration: 415, easing: 'cubic-bezier(.18,.79,.19,1)' },
    );
    // The logo stays fixed while controls settle around the resizing card.
    // Avoid animating the wrapper that supplies the card's measured position.
    const controls = Array.from(
      home.querySelectorAll<HTMLElement>(
        ':scope > header .card-round, :scope > [data-workspace-arrival]:not(header)',
      ),
    )
      .filter((el) => !el.contains(card))
      .map((el) => {
        const above =
          el.closest('header') || el.classList.contains('card-status');
        return el.animate(
          [
            {
              transform: above
                ? 'translate3d(0,-8px,0)'
                : 'translate3d(0,14px,0)',
              opacity: 0,
            },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 330, easing: 'cubic-bezier(.18,.79,.19,1)' },
        );
      });
    return () => {
      motion.cancel();
      for (const animation of controls) animation.cancel();
    };
  }, [guide]);
  function saved(next: QardData) {
    setConfirmed({ source: snapshot, data: next });
  }
  return (
    <>
      <WorkspaceReady route="/dashboard" />
      {guide ? (
        <FirstSteps
          data={data}
          onSaved={saved}
          onExit={() => switchView(false)}
        />
      ) : (
        <DashboardOverview
          data={data}
          url={getPublicProfileUrl(data.profile.slug)}
          onGuide={() => switchView(true)}
          onSaved={saved}
        />
      )}
    </>
  );
}
