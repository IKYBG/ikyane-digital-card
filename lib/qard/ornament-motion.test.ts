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
      expect(html).not.toContain('<filter');
      const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      for (const match of html.matchAll(/href="#([^"]+)"/g)) {
        expect(ids).toContain(match[1]);
      }
    }
  });
  it('avoids bevel masks in the twelve small picker thumbnails', () => {
    const html = renderToStaticMarkup(
      createElement(CardOrnament, {
        motif: 'silk',
        still: true,
        thumbnail: true,
      }),
    );
    expect(html.match(/<use /g)).toHaveLength(1);
    expect(html).not.toContain('light-shoulder');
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
