import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { AppearanceEditor } from '@/components/dashboard/AppearanceEditor';
import { getCurrentQard } from '@/lib/qard/data';
export default async function AppearancePage() {
  const data = await getCurrentQard();
  return (
    <>
      <DashboardHeader
        eyebrow="Apparence"
        title="Votre style"
        description="Composez une carte qui vous ressemble."
      />
      <AppearanceEditor data={data} />
    </>
  );
}
