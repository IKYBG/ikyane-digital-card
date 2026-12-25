import { getPublicQard } from '@/lib/qard/data';
import { createVCard } from '@/lib/qard/vcard';
import { slugSchema } from '@/lib/qard/validation';
export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const parsed = slugSchema.safeParse((await params).slug);
  if (!parsed.success) return new Response('Qard introuvable', { status: 404 });
  const slug = parsed.data;
  const data = await getPublicQard(slug);
  if (!data) return new Response('Qard introuvable', { status: 404 });
  return new Response(createVCard(data.profile, data.links), {
    headers: {
      'content-type': 'text/vcard; charset=utf-8',
      'content-disposition': `attachment; filename="${slug}-qard-contact.vcf"`,
      'cache-control': 'no-store',
    },
  });
}
