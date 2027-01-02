import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { WelcomeFan } from './WelcomeFan';
import { WelcomeSelection } from './WelcomeSelection';
const renderFan = () =>
  renderToStaticMarkup(
    <WelcomeSelection>
      <WelcomeFan />
    </WelcomeSelection>,
  );

it('opens on Kilian Varenne with his profile, contact face and own service tab', () => {
  const html = renderFan();
  expect(html).toContain('data-person="kilian" data-slot="0"');
  expect(html).toContain('data-person="romain" data-slot="1"');
  expect(html).toContain('data-person="ikyane" data-slot="-1"');
  expect(html.match(/data-profile-only="true"/g)).toHaveLength(1);
  expect(html.match(/data-services="false"/g)).toHaveLength(2);
  expect(html.match(/data-card-face="front" inert/g)).toHaveLength(1);
  expect(html.match(/data-card-face="back" inert/g)).toHaveLength(2);
  expect(html).toContain('Treks et traversées alpines');
  expect(html).toContain('@killianvarennne');
  expect(html).toContain('kilian.varenne.alpes');
  expect(html).toContain('Services de Kilian Varenne');
  expect(html).toContain('Entrer en contact');
  expect(html).not.toContain('sam.bpm');
  expect(html).toContain('Architecte');
  expect(html).toContain('@romain-delorme');
  expect(html).toContain('atelier.delorme.paris');
  expect(html).toContain('romain-delorme-archi');
  expect(html).not.toMatch(/Synus CEO|lou\.35mm|bonnetlv/);
  expect(html.match(/Services <small>3<\/small>/g)).toHaveLength(2);
});

it('keeps the samples local and only navigates to registration and login', () => {
  const html = renderFan();
  expect(
    Array.from(html.matchAll(/<a [^>]*href="([^"]+)"/g), (match) => match[1]),
  ).toEqual(['/signup', '/login']);
  expect(html).not.toMatch(/\/api\/|\/u\/|mailto:|tel:/);
});

it('places the front card at native scale and keeps the two banners behind it', () => {
  const html = renderFan();
  expect(html).toContain('data-cascade=""');
  expect(html).toContain('data-intro="true"');
  expect(html).toContain('transform:none;z-index:4');
  expect(html).toContain('Afficher la Qard de Romain Delorme');
});
