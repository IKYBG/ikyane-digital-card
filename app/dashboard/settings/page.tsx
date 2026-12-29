'use client';
import { WorkspacePaper } from '@/components/dashboard/WorkspacePaper';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { SettingsForm } from '@/components/dashboard/SettingsForm';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
export default function SettingsPage() {
  const {
    data: { profile },
    email,
  } = useWorkspaceData();
  return (
    <>
      <WorkspaceReady route="/dashboard/settings" />
      <DashboardHeader
        back
        eyebrow="Compte"
        title="Paramètres"
        description="Votre adresse, vos accès et vos données."
      />
      <WorkspacePaper>
        <SettingsForm profile={profile} accountEmail={email} />
      </WorkspacePaper>
    </>
  );
}
