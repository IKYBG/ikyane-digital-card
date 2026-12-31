'use client';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { LinksManager } from '@/components/dashboard/LinksManager';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
export default function LinksPage() {
  const { data } = useWorkspaceData();
  return (
    <div className="links-page">
      <WorkspaceReady route="/dashboard/links" />
      <LinksManager
        profile={data.profile}
        initialLinks={data.links}
        services={data.services}
        appearance={data.appearance}
      />
    </div>
  );
}
