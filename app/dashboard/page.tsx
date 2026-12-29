'use client';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardOverview } from '@/components/dashboard/DashboardOverview';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
import { getPublicProfileUrl } from '@/lib/qard/url';
export default function DashboardPage() {
  const { data } = useWorkspaceData();
  return (
    <>
      <WorkspaceReady route="/dashboard" />
      <DashboardOverview
        data={data}
        url={getPublicProfileUrl(data.profile.slug)}
      />
    </>
  );
}
