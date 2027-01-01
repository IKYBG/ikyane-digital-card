'use client';
import { prepareQR } from '@/lib/qard/qr-asset';
import { getPublicProfileUrl } from '@/lib/qard/url';
import type { FrontTab } from '@/components/qard/ServicePanel';
import {
  useEffect,
  useState,
  createContext,
  useContext,
  type ReactNode,
} from 'react';
import type { QardData } from '@/types/database';

// One authenticated layout snapshot. A server refresh replaces it for every
// consumer, including previously prefetched pages. Never persist it in storage.
type Snapshot = { data: QardData; email: string };
const WorkspaceContext = createContext<Snapshot | null>(null);

// The dashboard remounts on return. Retain both choices in the account's
// layout, without sharing them with previews, visitors or another account.
type Face = 'front' | 'back';
const HomeCard = createContext<{
  face: Face;
  setFace: (next: Face) => void;
  tab: FrontTab;
  setTab: (next: FrontTab) => void;
} | null>(null);
export function useHomeCard() {
  const value = useContext(HomeCard);
  if (!value) throw new Error('Carte hors du tableau de bord.');
  return value;
}

export function WorkspaceData({
  snapshot,
  children,
}: {
  snapshot: Snapshot;
  children: ReactNode;
}) {
  const [face, setFace] = useState<Face>('front');
  const [tab, setTab] = useState<FrontTab>('profile');
  const slug = snapshot.data.profile.slug;
  useEffect(() => {
    // Leave the initial card animation and the first input frame alone.
    const warm = () => {
      if (!document.hidden)
        void prepareQR(getPublicProfileUrl(slug), slug).catch(() => {});
    };
    let idle: number | undefined;
    const timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function')
        idle = window.requestIdleCallback(warm, { timeout: 1500 });
      else warm();
    }, 720);
    return () => {
      clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, [slug]);
  return (
    <WorkspaceContext.Provider value={snapshot}>
      <HomeCard.Provider value={{ face, setFace, tab, setTab }}>
        {children}
      </HomeCard.Provider>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaceData() {
  const snapshot = useContext(WorkspaceContext);
  if (!snapshot) throw new Error('Données du compte indisponibles.');
  return snapshot;
}
