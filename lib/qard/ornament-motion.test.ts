import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CardOrnament } from '@/components/qard/CardOrnament';
import { ornaments } from './ornaments';
import { loadTrace } from './ornament-traces';

describe('cached ornament surfaces', () => {
  it('shares each silhouette across its relief without per-frame SVG repaint animation', async () => {
    for (const { id } of ornaments) {
      if (id === 'none') continue;
      await loadTrace(id);
      const html = renderToStaticMarkup(
        createElement(CardOrnament, { motif: id }),
      );
      expect(html.match(/<path /g)).toHaveLength(1);
      expect(html).not.toContain('<animate');
      expect(html.match(/<filter /g)).toHaveLength(1);
      expect(html).toContain('<feSpecularLighting');
      expect(html).not.toContain('<feTurbulence');
      expect(html).not.toContain('<feDisplacementMap');
      // Full silhouettes are painted only for two contact shadows and the metal.
      expect(html.match(/<use /g)).toHaveLength(3);
      const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      for (const match of html.matchAll(/href="#([^"]+)"/g)) {
        expect(ids).toContain(match[1]);
      }
    }
  });
  it('reserves thumbnail bounds without painting offscreen paths on the server', () => {
    const html = renderToStaticMarkup(
      createElement(CardOrnament, {
        motif: 'silk',
        still: true,
        thumbnail: true,
      }),
    );
    expect(html).toContain('<svg');
    expect(html).not.toContain('<path');
    expect(html).not.toContain('<use');
    expect(html).not.toContain('<filter');
    expect(html).not.toContain('<mask');
    expect(html).not.toContain('<linearGradient');
    expect(html).not.toContain('<feSpecularLighting');
  });
  it('does not animate a still thumbnail or emit a frame for no ornament', () => {
    const html = renderToStaticMarkup(
      createElement(CardOrnament, { motif: 'silk', still: true }),
    );
    expect(html).toContain('data-motion="still"');
    expect(
      renderToStaticMarkup(createElement(CardOrnament, { motif: 'none' })),
    ).toBe('');
  });
});
