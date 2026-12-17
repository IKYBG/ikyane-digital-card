import { LivingBackground } from '@/components/qard/LivingBackground';
import { DashboardNav } from '@/components/dashboard/DashboardNav';
import { getCurrentQard } from '@/lib/qard/data';
import { WorkspaceStage } from '@/components/dashboard/WorkspaceStage';
export const dynamic = 'force-dynamic';
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await getCurrentQard();
  return (
    <main className="qard-site dashboard-shell">
      <LivingBackground />
      <DashboardNav slug={profile.slug} plan={profile.plan} />
      <section className="dashboard-main">
        <WorkspaceStage>{children}</WorkspaceStage>
      </section>
    </main>
  );
}
