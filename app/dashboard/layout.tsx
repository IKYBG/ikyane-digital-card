import { FriendInbox } from '@/components/dashboard/FriendInbox';
import { pushConfigured } from '@/lib/server/friend-push';
import { BannerPalette } from '@/components/dashboard/BannerPalette';
import { LivingBackground } from '@/components/qard/LivingBackground';
import { DashboardNav } from '@/components/dashboard/DashboardNav';
import { WorkspaceData } from '@/components/dashboard/WorkspaceData';
import { getCurrentQard, requireUser } from '@/lib/qard/data';
import { WorkspaceStage } from '@/components/dashboard/WorkspaceStage';
export const dynamic = 'force-dynamic';
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const data = await getCurrentQard();
  const { profile } = data;
  const { email } = await requireUser();
  return (
    <main className="qard-site dashboard-shell">
      <BannerPalette banner={profile.banner_url} />
      <LivingBackground />
      <DashboardNav slug={profile.slug} plan={profile.plan} data={data} />
      <section className="dashboard-main">
        <WorkspaceData key={profile.id} snapshot={{ data, email: email ?? '' }}>
          <FriendInbox
            key={profile.user_id}
            user={profile.user_id}
            pushAvailable={pushConfigured()}
          >
            <WorkspaceStage skeleton={{ socialCount: data.links.length }}>
              {children}
            </WorkspaceStage>
          </FriendInbox>
        </WorkspaceData>
      </section>
    </main>
  );
}
