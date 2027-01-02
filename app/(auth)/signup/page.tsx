import { Suspense } from 'react';
import { SignupForm } from '@/components/auth/SignupForm';
import { getProviders } from '@/lib/auth/providers';
export const revalidate = 60;
export const metadata = { title: 'Créer ma Qard' };
export default async function SignupPage() {
  return (
    <Suspense>
      <SignupForm providers={await getProviders(true)} />
    </Suspense>
  );
}
