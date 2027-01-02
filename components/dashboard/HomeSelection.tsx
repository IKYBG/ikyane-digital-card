'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { FrontTab } from '@/components/qard/ServicePanel';

type Choice = { face: 'front' | 'back'; tab: FrontTab };
type Selection = Choice & { owner: string };
const initial: Choice = { face: 'front', tab: 'profile' };
const SelectionContext = createContext<ReturnType<typeof useSelection> | null>(
  null,
);

function useSelection() {
  return useState<Selection | null>(null);
}

// Keep only the last choice in the shared layout. Pricing and public routes
// unmount the workspace, so the first frame back needs this state synchronously.
export function HomeSelection({ children }: { children: ReactNode }) {
  const selection = useSelection();
  return <SelectionContext value={selection}>{children}</SelectionContext>;
}

export function homeChoice(selection: Selection | null, owner: string): Choice {
  return selection?.owner === owner ? selection : initial;
}

export function useHomeSelection(owner: string) {
  const state = useContext(SelectionContext);
  if (!state) throw new Error('Choix de la carte indisponible.');
  const [selection, setSelection] = state;
  const { face, tab } = homeChoice(selection, owner);
  function remember(change: Partial<Choice>) {
    setSelection((previous) => ({
      ...homeChoice(previous, owner),
      owner,
      ...change,
    }));
  }
  return {
    face,
    tab,
    setFace: (face: Choice['face']) => remember({ face }),
    setTab: (tab: FrontTab) => remember({ tab }),
  };
}
