import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  refreshSession: vi.fn(),
}));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth }) }));
import { uploadProfileImage } from './upload';
const fetchMock = vi.fn();
const image = new Blob(['fixture'], { type: 'image/gif' });
const success = () =>
  Response.json({
    url: 'https://storage.example/test.webp',
    path: 'owner/test.webp',
  });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  auth.getSession.mockResolvedValue({ data: { session: {} }, error: null });
  auth.refreshSession.mockResolvedValue({ data: { session: {} }, error: null });
  fetchMock.mockResolvedValue(success());
});
afterEach(() => vi.unstubAllGlobals());
describe('profile image upload session recovery', () => {
  it('lets the SDK refresh the session before uploading with cookies', async () => {
    await expect(uploadProfileImage('banners', image)).resolves.toHaveProperty(
      'path',
      'owner/test.webp',
    );
    expect(auth.getSession.mock.invocationCallOrder[0]).toBeLessThan(
      fetchMock.mock.invocationCallOrder[0],
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/media',
      expect.objectContaining({
        credentials: 'same-origin',
        body: expect.any(FormData),
      }),
    );
  });
  it('stops before uploading when the session is missing', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    await expect(uploadProfileImage('banners', image)).rejects.toMatchObject({
      code: 'session',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('refreshes and retries exactly once on a server 401', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({}, { status: 401 }))
      .mockResolvedValueOnce(success());
    await expect(uploadProfileImage('avatars', image)).resolves.toHaveProperty(
      'url',
    );
    expect(auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('requires a new sign-in if the refresh token has been revoked', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 401 }));
    auth.refreshSession.mockResolvedValue({
      data: { session: null },
      error: { code: 'refresh_token_not_found' },
    });
    await expect(uploadProfileImage('banners', image)).rejects.toMatchObject({
      code: 'session',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('does not loop when the retried session is still unauthorized', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(Response.json({}, { status: 401 })),
    );
    await expect(uploadProfileImage('banners', image)).rejects.toMatchObject({
      code: 'session',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('reports the server rejection rather than a JSON parser failure', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('upstream unavailable', { status: 502 }),
    );
    await expect(uploadProfileImage('banners', image)).rejects.toThrow(
      'Envoi impossible',
    );
  });
});
