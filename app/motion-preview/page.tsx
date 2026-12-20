import { notFound } from 'next/navigation';
import { getPublicQardCached } from '@/lib/qard/data';
import { MotionPreview } from './preview';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Aperçu des animations',
  robots: { index: false, follow: false },
};

export default async function Page() {
  if (process.env.NODE_ENV !== 'development') notFound();
  const data = await getPublicQardCached('ikyane');
  if (!data) notFound();
  return <MotionPreview data={data} />;
}
