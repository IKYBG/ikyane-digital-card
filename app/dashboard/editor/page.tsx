'use client';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { ProfileEditor } from '@/components/dashboard/ProfileEditor';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
export default function EditorPage() {
  const { data } = useWorkspaceData();
  return (
    <div className="identity-workspace">
      <WorkspaceReady route="/dashboard/editor" />
      <DashboardHeader eyebrow="Studio Qard" title="Votre carte" />
      <ProfileEditor data={data} />
    </div>
  );
}
