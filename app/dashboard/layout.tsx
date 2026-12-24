import { BannerPalette } from '@/components/dashboard/BannerPalette';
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
  const data = await getCurrentQard();
  const { profile } = data;
  return (
    <main className="qard-site dashboard-shell">
      <BannerPalette banner={profile.banner_url} />
      <LivingBackground />
      <DashboardNav slug={profile.slug} plan={profile.plan} data={data} />
      <section className="dashboard-main">
        <WorkspaceStage>{children}</WorkspaceStage>
      </section>
    </main>
  );
}
