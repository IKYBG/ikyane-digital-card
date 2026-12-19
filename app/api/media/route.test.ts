import { beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  getUser: vi.fn(),
  allow: vi.fn(),
  origin: vi.fn(),
}));
vi.mock('@/lib/server/observability', () => ({
  hasValidOrigin: mocks.origin,
  reportServerError: () => 'error-id',
}));
vi.mock('@/lib/security/rate-limit', () => ({ allowRequest: mocks.allow }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: mocks.getUser },
    storage: {
      from: () => ({
        upload: mocks.upload,
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://example.supabase.co/${path}` },
        }),
      }),
    },
  }),
}));
import { POST } from './route';
function request(file: Blob, bucket = 'banners') {
  const form = new FormData();
  form.set('bucket', bucket);
  form.set('file', file, 'image.gif');
  return new Request('http://localhost:3000/api/media', {
    method: 'POST',
    body: form,
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.origin.mockReturnValue(true);
  mocks.allow.mockResolvedValue(true);
  mocks.getUser.mockResolvedValue({
    data: { user: { id: 'real-owner' } },
    error: null,
  });
  mocks.upload.mockResolvedValue({ error: null });
});
describe('animated media upload route', () => {
  it('requires an authenticated owner', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect((await POST(request(new Blob(['x'])))).status).toBe(401);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('rejects invalid origins and decoded non-image content', async () => {
    mocks.origin.mockReturnValueOnce(false);
    expect((await POST(request(new Blob(['x'])))).status).toBe(403);
    expect(
      (await POST(request(new Blob(['<svg/>'], { type: 'image/gif' })))).status,
    ).toBe(400);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('enforces throttling before image work', async () => {
    mocks.allow.mockResolvedValue(false);
    expect((await POST(request(new Blob(['x'])))).status).toBe(429);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('uploads decoded animation as WebP inside the authenticated user folder', async () => {
    const gif = await sharp({
      create: {
        width: 2,
        height: 4,
        channels: 3,
        background: 'red',
        pageHeight: 2,
      },
    })
      .gif({ delay: [100, 200] })
      .toBuffer();
    const response = await POST(
      request(new Blob([new Uint8Array(gif)], { type: 'image/gif' })),
    );
    expect(response.status).toBe(200);
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^real-owner\/.+\.webp$/),
      expect.any(Buffer),
      expect.objectContaining({ contentType: 'image/webp' }),
    );
  });
});
