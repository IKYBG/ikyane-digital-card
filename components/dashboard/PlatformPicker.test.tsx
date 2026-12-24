import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PlatformPicker } from './PlatformPicker';
import { platformLabels } from '@/lib/qard/social';
it('makes all eighteen platforms available without a hidden secondary select', () => {
  const html = renderToStaticMarkup(
    <PlatformPicker onChoose={() => {}} onQueryChange={() => {}} />,
  );
  for (const label of Object.values(platformLabels))
    expect(html).toContain(label);
  expect(html).not.toContain('<select');
  expect(html).toContain('plateformes disponibles');
  expect(html.match(/<button/g)).toHaveLength(21);
});
it('marks existing accounts without disabling a second account on that platform', () => {
  const html = renderToStaticMarkup(
    <PlatformPicker
      onChoose={() => {}}
      onQueryChange={() => {}}
      addedPlatforms={['snapchat']}
      query="snap"
    />,
  );
  expect(html).toContain('Déjà ajouté');
  expect(html).not.toContain('disabled');
  expect(html).not.toContain('Instagram');
});
