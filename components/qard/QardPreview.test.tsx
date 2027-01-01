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
  expect(html).toContain('data-profile-only="true"');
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

it('opens services on demand and labels the reverse side with the actual return tab', () => {
  const data = {
    profile: { display_name: 'Camille', slug: 'camille' },
    appearance: { theme: 'qard-dark' },
    links: [],
    services: {
      revision: 1,
      visible: true,
      items: [
        {
          id: 'one',
          title: 'Portrait',
          photo: 'portrait',
          kind: 'quote',
          enabled: true,
        },
        {
          id: 'two',
          title: 'Privé',
          photo: 'private',
          kind: 'quote',
          enabled: false,
        },
      ],
    },
  } as unknown as QardData;
  const render = (initialServices: boolean) =>
    renderToStaticMarkup(
      <QardPreview data={data} publicView initialServices={initialServices} />,
    );
  const profile = render(false);
  expect(profile).toContain('data-card-control="tabs"');
  expect(profile).toContain('data-services="false"');
  expect(profile).not.toContain('data-profile-only');
  expect(profile).not.toContain('/api/services/');
  expect(profile).toContain('Retour au profil');
  const services = render(true);
  expect(services).toContain('data-services="true"');
  expect(services).not.toContain('data-switched');
  expect(services).toContain('Retour aux services');
  expect(services).toContain('/api/services/portrait?full=1');
  expect(services).not.toContain('/api/services/private');
  const restored = renderToStaticMarkup(
    <QardPreview
      data={data}
      editable={{ banner: () => {} }}
      initialServices
      initialSide="back"
    />,
  );
  expect(restored).toContain('aria-label="Changer de bannière"');
  expect(restored).not.toContain('/dashboard/editor#banner');
  expect(profile).not.toContain('aria-label="Changer de bannière"');
  expect(restored).toContain('data-side="back"');
  expect(restored).toContain('data-services="true"');
  expect(restored).toContain('Retour aux services');
  expect(restored).not.toContain('data-switched');
  data.services!.visible = false;
  const hidden = render(true);
  expect(hidden).not.toContain('/api/services/');
  expect(hidden).not.toContain('Contenu de la carte');
  expect(hidden).toContain('data-profile-only="true"');
  data.services!.visible = true;
  data.services!.items[0].enabled = false;
  expect(render(false)).toContain('data-profile-only="true"');
  expect(render(false)).not.toContain('data-card-control="tabs"');
  expect(hidden).toContain('Retour au profil');
});
