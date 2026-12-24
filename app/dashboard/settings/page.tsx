import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { SettingsForm } from '@/components/dashboard/SettingsForm';
import { getCurrentQard, requireUser } from '@/lib/qard/data';
export default async function SettingsPage() {
  const { profile } = await getCurrentQard();
  const { email } = await requireUser();
  return (
    <>
      <WorkspaceReady route="/dashboard/settings" />
      <DashboardHeader
        eyebrow="Compte"
        title="Paramètres"
        description="Votre profil, vos accès et vos données."
      />
      <SettingsForm profile={profile} accountEmail={email ?? ''} />
    </>
  );
}
