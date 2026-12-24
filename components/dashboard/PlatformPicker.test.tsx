import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PlatformPicker } from './PlatformPicker';
import { platformLabels } from '@/lib/qard/social';
it('shows the sixteen primary platforms and an explicit catalog entry', () => {
  const html = renderToStaticMarkup(<PlatformPicker onChoose={() => {}} />);
  for (const [platform, label] of Object.entries(platformLabels)) {
    if (!['facebook', 'custom'].includes(platform))
      expect(html).toContain(label);
  }
  expect(html).not.toContain('<select');
  expect(html).toContain('Voir les 18 plateformes');
  expect(html.match(/<button/g)).toHaveLength(17);
  expect(html).toContain('Rechercher une plateforme');
});
