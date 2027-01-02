'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

const initial = {
  index: 1,
  reverse: [true, false, false],
  work: [false, false, false],
  seen: false,
};
function useSelection() {
  return useState(initial);
}
const Selection = createContext<ReturnType<typeof useSelection> | null>(null);

// Keep only the public examples in memory across login and back. A fresh
// visit starts on Kilian Varenne. No identity, forms or selected dialog are stored.
export function WelcomeSelection({ children }: { children: ReactNode }) {
  const selection = useSelection();
  return <Selection value={selection}>{children}</Selection>;
}

export function useWelcomeSelection() {
  const selection = useContext(Selection);
  if (!selection) throw new Error('Missing WelcomeSelection');
  return selection;
}
