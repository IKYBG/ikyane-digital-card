'use client';

import { createContext, useContext, useState } from 'react';

import { usePathname } from 'next/navigation';

const AuthHandoff = createContext<{
  email: string;
  setEmail: (email: string) => void;
}>({ email: '', setEmail: () => {} });

// Kept only in this auth layout: no email in URLs, storage or analytics.
export function AuthHandoffProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [state, setState] = useState({ path, email: '' });
  // Reset on an intentional new route, preserving the signup → login handoff.
  if (state.path !== path)
    setState({ path, email: path === '/login' ? state.email : '' });
  const email = state.email;
  const setEmail = (email: string) => setState({ path, email });
  return <AuthHandoff value={{ email, setEmail }}>{children}</AuthHandoff>;
}

export function useAuthHandoff() {
  return useContext(AuthHandoff);
}
