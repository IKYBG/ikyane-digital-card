import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardMenu } from '@/components/dashboard/DashboardMenu';
import { getCurrentQard } from '@/lib/qard/data';
export default async function MenuPage() {
  const data = await getCurrentQard();
  return (
    <>
      <WorkspaceReady route="/dashboard/menu" />
      <DashboardMenu data={data} />
    </>
  );
}
