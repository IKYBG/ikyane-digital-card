'use client';

import { createContext, useContext, useState } from 'react';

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
  const [email, setEmail] = useState('');
  return <AuthHandoff value={{ email, setEmail }}>{children}</AuthHandoff>;
}

export function useAuthHandoff() {
  return useContext(AuthHandoff);
}
