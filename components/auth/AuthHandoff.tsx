'use client';

import { createContext, useContext, useState } from 'react';

import { usePathname } from 'next/navigation';

const AuthHandoff = createContext<{
  email: string;
  draft: string;
  remember: (draft: string) => void;
  setEmail: (email: string) => void;
}>({ email: '', draft: '', remember: () => {}, setEmail: () => {} });

// Kept only in this auth layout: no email in URLs, storage or analytics.
export function AuthHandoffProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [state, setState] = useState({ path, email: '', draft: '' });
  // Reset on an intentional new route, preserving the signup → login handoff.
  if (state.path !== path)
    setState({
      path,
      draft: ['/login', '/forgot-password'].includes(path)
        ? state.draft || state.email
        : '',
      email: path === '/login' ? state.email : '',
    });
  const email = state.email;
  const setEmail = (email: string) => setState({ path, email, draft: '' });
  const remember = (draft: string) =>
    setState({
      ...state,
      email: state.email === draft ? state.email : '',
      draft,
    });
  return (
    <AuthHandoff value={{ email, setEmail, draft: state.draft, remember }}>
      {children}
    </AuthHandoff>
  );
}

export function useAuthHandoff() {
  return useContext(AuthHandoff);
}
