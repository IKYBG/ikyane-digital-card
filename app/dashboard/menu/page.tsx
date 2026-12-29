'use client';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardMenu } from '@/components/dashboard/DashboardMenu';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
export default function MenuPage() {
  const { data } = useWorkspaceData();
  return (
    <>
      <WorkspaceReady route="/dashboard/menu" />
      <DashboardMenu data={data} />
    </>
  );
}
