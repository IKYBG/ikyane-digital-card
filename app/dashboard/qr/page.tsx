'use client';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { QRManager } from '@/components/dashboard/QRManager';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
import { getPublicProfileUrl } from '@/lib/qard/url';
export default function QRPage() {
  const {
    data: { profile },
  } = useWorkspaceData();
  return (
    <>
      <WorkspaceReady route="/dashboard/qr" />
      <DashboardHeader back eyebrow="Partage" title="Mon QR code" />
      <QRManager profile={profile} url={getPublicProfileUrl(profile.slug)} />
    </>
  );
}
