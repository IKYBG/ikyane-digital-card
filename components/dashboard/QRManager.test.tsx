/* oxlint-disable typescript/no-explicit-any -- test-only React element inspection */
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { Profile } from '@/types/database';
const h = vi.hoisted(() => ({
  states: [] as any[],
  refs: [] as any[],
  i: 0,
  r: 0,
  message: '',
  announce: vi.fn(),
  share: vi.fn(),
  canShare: vi.fn(),
  copy: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  click: vi.fn(),
  objectUrl: vi.fn(),
  revoke: vi.fn(),
  anchor: {} as any,
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: any) => {
    const index = h.i++;
    if (!(index in h.states)) h.states[index] = initial;
    return [
      h.states[index],
      (value: any) => {
        h.states[index] =
          typeof value === 'function' ? value(h.states[index]) : value;
      },
    ];
  },
  useRef: (initial: any) => (h.refs[h.r++] ??= { current: initial }),
  useEffect: () => {},
}));
vi.mock('@/components/qard/useFeedback', () => ({
  useFeedback: () => [h.message, h.announce],
}));
vi.mock('@/components/qard/QardDialog', () => ({ QardDialog: () => null }));
vi.mock('@/components/qard/LivingWave', () => ({ LivingWave: () => null }));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({ insert: h.insert, update: h.update }),
  }),
}));
import { QRManager } from './QRManager';
type N = ReactElement<Record<string, any>>;
const nodes = (v: any): N[] =>
  Array.isArray(v)
    ? v.flatMap(nodes)
    : v?.props
      ? [v, ...nodes(v.props.children)]
      : [];
const words = (v: any): string =>
  Array.isArray(v)
    ? v.map(words).join(' ')
    : v?.props
      ? words(v.props.message || v.props.children)
      : typeof v === 'string'
        ? v
        : '';
const profile = {
  id: 'fixture',
  slug: 'camille',
  display_name: 'Camille',
  published: true,
} as Profile;
const url = 'https://example.test/u/camille';
function render(p = profile) {
  h.i = 0;
  h.r = 0;
  return QRManager({ profile: p, url });
}
function button(name: string, p = profile) {
  return nodes(render(p)).find(
    (n) =>
      n.type === 'button' &&
      (n.props['aria-label'] === name || words(n).trim() === name),
  )!;
}
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
beforeEach(() => {
  vi.clearAllMocks();
  h.states = [];
  h.refs = [];
  h.message = '';
  h.announce.mockImplementation((message: string) => {
    h.message = message;
  });
  h.states[0] = {
    url,
    image: 'data:image/png;base64,fixture',
    file: new File(['fixture'], 'qard-camille-qr.png', { type: 'image/png' }),
  };
  h.canShare.mockReturnValue(true);
  h.share.mockResolvedValue(undefined);
  h.copy.mockResolvedValue(undefined);
  h.insert.mockResolvedValue({});
  h.eq.mockResolvedValue({});
  h.update.mockReturnValue({ eq: h.eq });
  h.anchor = { click: h.click };
  h.objectUrl.mockReturnValue('blob:fixture');
  vi.stubGlobal('navigator', {
    share: h.share,
    canShare: h.canShare,
    clipboard: { writeText: h.copy },
  });
  vi.stubGlobal('document', { createElement: () => h.anchor });
  vi.stubGlobal('window', { setTimeout: vi.fn() });
  vi.stubGlobal('URL', {
    createObjectURL: h.objectUrl,
    revokeObjectURL: h.revoke,
  });
});
afterEach(() => vi.unstubAllGlobals());
it('shares the already prepared file synchronously and blocks repeated taps', async () => {
  let finish!: () => void;
  h.share.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  button('Partager').props.onClick();
  button('Ouverture…').props.onClick();
  expect(h.share).toHaveBeenCalledOnce();
  expect(h.share).toHaveBeenCalledWith({
    files: [h.states[0].file],
    title: 'QR Qard de Camille',
  });
  expect(button('Télécharger').props.disabled).toBe(true);
  finish();
  await settle();
  expect(h.insert).toHaveBeenCalledOnce();
});
it('does not count a cancelled share as a QR export', async () => {
  h.share.mockRejectedValue(new DOMException('cancelled', 'AbortError'));
  button('Partager').props.onClick();
  await settle();
  expect(h.insert).not.toHaveBeenCalled();
  expect(h.announce).not.toHaveBeenCalled();
  expect(button('Partager').props.disabled).toBe(false);
});
it('offers the download route when file sharing is unsupported', async () => {
  h.canShare.mockReturnValue(false);
  button('Partager').props.onClick();
  await settle();
  expect(h.share).not.toHaveBeenCalled();
  expect(h.message).toContain('Utilisez Télécharger');
  expect(h.insert).not.toHaveBeenCalled();
});
it('downloads a PNG with the expected name', async () => {
  button('Télécharger').props.onClick();
  await settle();
  expect(h.anchor.download).toBe('qard-camille-qr.png');
  expect(h.anchor.href).toBe('blob:fixture');
  expect(h.click).toHaveBeenCalledOnce();
});
it('blocks exporting a hidden card and provides a visibility route', () => {
  const hidden = { ...profile, published: false };
  expect(button('Partager', hidden).props.disabled).toBe(true);
  expect(button('Télécharger', hidden).props.disabled).toBe(true);
  expect(
    nodes(render(hidden)).some(
      (n) => n.props.href === '/dashboard/editor#visibility',
    ),
  ).toBe(true);
});
it('never allows exporting a QR for a previous address', () => {
  h.states[0].url = 'https://example.test/u/old';
  expect(button('Partager').props.disabled).toBe(true);
  button('Partager').props.onClick();
  expect(h.share).not.toHaveBeenCalled();
});
it('selects the URL after clipboard refusal without claiming success', async () => {
  render();
  const focus = vi.fn(),
    select = vi.fn();
  h.refs[1].current = { focus, select };
  h.copy.mockRejectedValue(new Error('denied'));
  button('Copier mon lien').props.onClick();
  await settle();
  expect(focus).toHaveBeenCalled();
  expect(select).toHaveBeenCalled();
  expect(words(render())).toContain('Copie automatique indisponible');
  expect(h.message).not.toBe('Lien copié');
});

it('offers a local copy instead of counting an unsupported file share', async () => {
  h.states[6] = true;
  expect(button('Partager')).toBeUndefined();
  expect(
    button('Copier le lien', { ...profile, published: false }).props.disabled,
  ).toBe(true);
  await button('Copier le lien').props.onClick();
  await settle();
  expect(h.copy).toHaveBeenCalledWith(url);
  expect(h.announce).toHaveBeenCalledWith('Lien copié');
  expect(h.share).not.toHaveBeenCalled();
  expect(h.insert).not.toHaveBeenCalled();
});

it('shows compact QR feedback on the visible account line only', async () => {
  button('Télécharger').props.onClick();
  await settle();
  h.i = 0;
  h.r = 0;
  const tree = nodes(QRManager({ profile, url, compact: true }));
  expect(
    tree.find((n) => n.props.profile === profile)?.props.confirmation,
  ).toBe('Téléchargement lancé');
  expect(tree.some((n) => n.props.message === h.message)).toBe(false);
});
