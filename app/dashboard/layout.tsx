import { cardTheme } from '@/lib/qard/appearance';
import { managedContacts } from '@/lib/qard/contacts';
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
        <WorkspaceStage
          skeleton={{
            linkCount: managedContacts(profile, data.links).length,
            displayName: profile.display_name,
            headline: profile.headline,
            published: profile.published,
            dark: cardTheme(data.appearance) === 'qard-dark',
            socialCount: data.links.length,
            facts: [
              profile.job_title !== profile.headline && profile.job_title,
              profile.company,
              profile.location,
              profile.bio,
            ].filter((line): line is string => Boolean(line)),
          }}
        >
          {children}
        </WorkspaceStage>
      </section>
    </main>
  );
}
