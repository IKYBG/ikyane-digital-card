import { Suspense } from 'react';
import { AuthForm } from '@/components/auth/AuthForm';
import { getProviders } from '@/lib/auth/providers';
export const revalidate = 60;
export const metadata = { title: 'Connexion' };
export default async function LoginPage() {
  return (
    <Suspense>
      <AuthForm mode="login" providers={await getProviders(false)} />
    </Suspense>
  );
}
