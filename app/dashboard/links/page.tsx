import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { LinksManager } from '@/components/dashboard/LinksManager';
import { getCurrentQard } from '@/lib/qard/data';
export default async function LinksPage() {
  const data = await getCurrentQard();
  return (
    <div className="links-page">
      <WorkspaceReady route="/dashboard/links" />
      <LinksManager
        profile={data.profile}
        initialLinks={data.links}
        appearance={data.appearance}
      />
    </div>
  );
}
