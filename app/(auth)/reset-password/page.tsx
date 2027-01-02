import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

export const metadata = {
  title: 'Nouveau mot de passe',
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const recovery = (await cookies()).get('qard-recovery')?.value;
  if (!recovery) return <ResetPasswordForm />;
  const { data } = await (await createClient()).auth.getUser();
  return (
    <ResetPasswordForm
      authorized={Boolean(data.user && recovery === data.user.id)}
    />
  );
}
