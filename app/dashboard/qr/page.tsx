import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { QRManager } from '@/components/dashboard/QRManager';
import { getCurrentQard } from '@/lib/qard/data';
import { getPublicProfileUrl } from '@/lib/qard/url';
export default async function QRPage() {
  const { profile } = await getCurrentQard();
  return (
    <>
      <WorkspaceReady route="/dashboard/qr" />
      <DashboardHeader back eyebrow="Partage" title="Mon QR code" />
      <QRManager profile={profile} url={getPublicProfileUrl(profile.slug)} />
    </>
  );
}
