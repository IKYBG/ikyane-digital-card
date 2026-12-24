import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { LinksManager } from '@/components/dashboard/LinksManager';
import { getCurrentQard } from '@/lib/qard/data';
export default async function LinksPage() {
  const { profile, links } = await getCurrentQard();
  return (
    <div className="links-page">
      <WorkspaceReady route="/dashboard/links" />
      <LinksManager profile={profile} initialLinks={links} />
    </div>
  );
}
