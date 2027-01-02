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

it('opens on Kyllian with his profile, contact face and own service tab', () => {
  const html = renderFan();
  expect(html).toContain('data-person="kyllian" data-slot="0"');
  expect(html).toContain('data-person="lou" data-slot="1"');
  expect(html).toContain('data-person="ikyane" data-slot="-1"');
  expect(html.match(/data-profile-only="true"/g)).toHaveLength(1);
  expect(html.match(/data-services="false"/g)).toHaveLength(2);
  expect(html.match(/data-card-face="front" inert/g)).toHaveLength(1);
  expect(html.match(/data-card-face="back" inert/g)).toHaveLength(2);
  expect(html).toContain('Synus CEO');
  expect(html).toContain('@bonnetlv');
  expect(html).toContain('synuscompagnyoff');
  expect(html).toContain('Services de Kyllian');
  expect(html).toContain('Voir mes contacts');
  expect(html).not.toContain('sam.bpm');
  expect(html).toContain('Photographe');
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
  expect(html).toContain('Afficher la Qard de Lou');
});
