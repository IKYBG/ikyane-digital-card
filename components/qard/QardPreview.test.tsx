import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { QardPreview } from './QardPreview';
import type { QardData } from '@/types/database';

it('renders a QR landing card visibly before hydration, including its contact destinations', () => {
  const data = {
    profile: { display_name: 'Camille', slug: 'camille', show_branding: true },
    appearance: {
      theme: 'frost',
      animation_enabled: true,
      animation_style: 'subtle-scale',
    },
    links: [
      {
        id: 'one',
        platform: 'website',
        enabled: true,
        url: 'https://example.com',
        label: 'Site',
      },
    ],
  } as QardData;
  const html = renderToStaticMarkup(<QardPreview data={data} publicView />);
  const article = html.match(/<article[^>]+>/)?.[0];
  expect(article).toContain('opacity:1');
  expect(article).not.toContain('opacity:0');
  expect(html).toContain('https://example.com');
  expect(html).toContain('Camille');
  const back = renderToStaticMarkup(
    <QardPreview
      data={data}
      publicView
      initialSide="back"
      analyticsAttributes
    />,
  );
  expect(back).not.toContain('Enregistrer le contact');
  expect(back).not.toContain('/api/vcard/');
  expect(back).toContain('Retour au profil');
});
