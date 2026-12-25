import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { AppearanceEditor } from '@/components/dashboard/AppearanceEditor';
import { getCurrentQard } from '@/lib/qard/data';
export default async function AppearancePage() {
  const data = await getCurrentQard();
  return (
    <>
      <WorkspaceReady route="/dashboard/appearance" />
      <DashboardHeader eyebrow="Apparence" title="Votre style" />
      <AppearanceEditor data={data} />
    </>
  );
}
