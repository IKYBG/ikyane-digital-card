'use client';
import { useSearchParams } from 'next/navigation';
import { WorkspaceReady } from '@/components/dashboard/WorkspaceStage';
import { useWorkspaceData } from '@/components/dashboard/WorkspaceData';
import { FriendsView } from '@/components/dashboard/FriendsView';

export default function FriendsPage() {
  const { data } = useWorkspaceData();
  const add = useSearchParams().get('add');
  return (
    <>
      <WorkspaceReady route="/dashboard/friends" />
      <FriendsView
        key={data.profile.id + ':' + (add ?? '')}
        profile={data.profile}
        initialSlug={add}
      />
    </>
  );
}
