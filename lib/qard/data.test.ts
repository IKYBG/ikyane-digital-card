import { beforeEach, describe, expect, it, vi } from 'vitest';
const { maybeSingle, select, eq, from } = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  from: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ from }),
}));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
import { getPublicQard } from './data';
const appearance = { theme: 'qard-dark' };
const row = {
  id: 'public',
  slug: 'camille',
  display_name: 'Camille',
  qard_appearance: [appearance],
  qard_social_links: [
    {
      id: 'later',
      platform: 'instagram',
      url: 'https://instagram.com/camille',
      enabled: true,
      position: 2,
    },
    { id: 'hidden', enabled: false, position: 0 },
    {
      id: 'first',
      platform: 'github',
      url: 'https://github.com/camille',
      enabled: true,
      position: 1,
    },
  ],
};
beforeEach(() => {
  vi.clearAllMocks();
  const query = { select, eq, maybeSingle };
  from.mockReturnValue(query);
  select.mockReturnValue(query);
  eq.mockReturnValue(query);
});
describe('public card loading', () => {
  it('fetches the card in one query, omits disabled links and sorts contacts', async () => {
    maybeSingle.mockResolvedValueOnce({ data: row, error: null });
    const data = await getPublicQard('camille');
    expect(from).toHaveBeenCalledTimes(1);
    expect(select).toHaveBeenCalledWith(
      expect.stringContaining('qard_social_links(*),qard_appearance(*)'),
    );
    expect(select.mock.calls[0][0]).not.toContain('user_id');
    expect(data?.links.map((link) => link.id)).toEqual(['first', 'later']);
    expect(data?.appearance).toEqual(appearance);
  });
  it('resolves an old slug using the same RLS-protected joined selection', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { profile_id: 'public' }, error: null })
      .mockResolvedValueOnce({ data: row, error: null });
    expect((await getPublicQard('old'))?.profile.slug).toBe('camille');
    expect(eq).toHaveBeenLastCalledWith('id', 'public');
  });
  it('does not expose a card hidden by RLS or with no readable appearance', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await getPublicQard('hidden')).toBeNull();
    maybeSingle.mockResolvedValueOnce({
      data: { ...row, qard_appearance: null },
      error: null,
    });
    expect(await getPublicQard('missing-style')).toBeNull();
  });
  it('propagates database failures rather than returning an incomplete profile', async () => {
    maybeSingle.mockResolvedValueOnce({
      data: null,
      error: new Error('unavailable'),
    });
    await expect(getPublicQard('camille')).rejects.toThrow('unavailable');
  });
});

it('removes masked legacy coordinates and hidden URLs from the entire public response', async () => {
  maybeSingle.mockResolvedValueOnce({
    data: {
      ...row,
      email_public: 'private@example.com',
      qard_social_links: [
        {
          id: 'masked-email',
          platform: 'email',
          enabled: false,
          url: 'mailto:private@example.com',
          position: 0,
        },
      ],
    },
    error: null,
  });
  const data = await getPublicQard('camille');
  expect(data?.links).toEqual([]);
  expect(data?.profile.email_public).toBeNull();
  expect(JSON.stringify(data)).not.toContain('private@example.com');
});
