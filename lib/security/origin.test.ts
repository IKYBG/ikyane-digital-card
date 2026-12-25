import { describe, expect, it } from 'vitest';
import { hasValidOrigin } from './origin';
describe('public request origin', () => {
  it('accepts the local public host when Next binds to all interfaces', () => {
    expect(
      hasValidOrigin(
        new Request('http://0.0.0.0:3000/api/media', {
          headers: { origin: 'http://localhost:3000', host: 'localhost:3000' },
        }),
      ),
    ).toBe(true);
  });
  it('accepts production same-origin requests', () => {
    expect(
      hasValidOrigin(
        new Request('https://myqard.vercel.app/api/media', {
          headers: { origin: 'https://myqard.vercel.app' },
        }),
      ),
    ).toBe(true);
  });
  it.each([
    'https://evil.example',
    'null',
    'http://myqard.vercel.app',
    'https://myqard.vercel.app.evil.example',
    'https://myqard.vercel.app/path',
  ])('rejects foreign, opaque or malformed origin %s', (origin) => {
    expect(
      hasValidOrigin(
        new Request('https://myqard.vercel.app/api/media', {
          headers: {
            origin,
            host: 'myqard.vercel.app',
            'x-forwarded-host': 'evil.example',
          },
        }),
      ),
    ).toBe(false);
  });
});
