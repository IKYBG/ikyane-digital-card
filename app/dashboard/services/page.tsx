'use client';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
import { ServiceManager } from '@/components/dashboard/ServiceManager';
import { emptyCatalog } from '@/lib/qard/services';

export default function ServicesPage() {
  const { data } = useWorkspaceData();
  return (
    <>
      <WorkspaceReady route="/dashboard/services" />
      <ServiceManager
        initial={data.services ?? emptyCatalog}
        published={data.profile.published}
      />
    </>
  );
}
