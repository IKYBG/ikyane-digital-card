import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { ProfileEditor } from '@/components/dashboard/ProfileEditor';
import { getCurrentQard } from '@/lib/qard/data';
export default async function EditorPage() {
  const data = await getCurrentQard();
  return (
    <div className="identity-workspace">
      <WorkspaceReady route="/dashboard/editor" />
      <DashboardHeader eyebrow="Studio Qard" title="Votre carte" />
      <ProfileEditor data={data} />
    </div>
  );
}
