import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
export const metadata = { title: 'Nouveau mot de passe' };
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
export default async function ResetPasswordPage() {
  const { data } = await (await createClient()).auth.getUser();
  const recovery = (await cookies()).get('qard-recovery')?.value;
  return (
    <ResetPasswordForm
      authorized={Boolean(data.user && recovery === data.user.id)}
    />
  );
}
