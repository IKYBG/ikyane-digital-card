import { LivingBackground } from '@/components/qard/LivingBackground';
import { DashboardNav } from '@/components/dashboard/DashboardNav';
import { getCurrentQard } from '@/lib/qard/data';
import { RouteStage } from '@/components/qard/MotionProvider';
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
        <RouteStage>{children}</RouteStage>
      </section>
    </main>
  );
}
