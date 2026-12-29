'use client';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { AppearanceEditor } from '@/components/dashboard/AppearanceEditor';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
export default function AppearancePage() {
  const { data } = useWorkspaceData();
  return (
    <>
      <WorkspaceReady route="/dashboard/appearance" />
      <DashboardHeader eyebrow="Apparence" title="Votre style" />
      <AppearanceEditor data={data} />
    </>
  );
}
