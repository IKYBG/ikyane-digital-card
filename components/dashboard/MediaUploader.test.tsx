import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

const h = vi.hoisted(() => ({ click: vi.fn(), loading: false }));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: () => {},
  useRef: () => ({ current: { click: h.click } }),
  useState: (initial: unknown) => [
    initial === false ? h.loading : initial,
    vi.fn(),
  ],
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard/editor' }));
import { MediaUploader } from './MediaUploader';

type Element = ReactElement<{
  children?: unknown;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
  'aria-label'?: string;
}>;
function nodes(value: unknown): Element[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== 'object' || !('props' in value)) return [];
  const node = value as Element;
  return [node, ...nodes(node.props.children)];
}
afterEach(() => {
  h.loading = false;
  h.click.mockClear();
});
describe('identity image edit targets', () => {
  it.each(['avatars', 'banners'] as const)(
    'opens the same picker from the %s image and pencil, without uploading',
    (bucket) => {
      const onChange = vi.fn();
      const tree = nodes(
        MediaUploader({
          bucket,
          variant: 'card',
          value: null,
          userId: 'test',
          label: 'Image',
          onChange,
        }),
      );
      const image = tree.find(
        (n) => n.props.className === 'media-image-action',
      )!;
      const pencil = tree.find(
        (n) => n.props['aria-label'] === 'Modifier Image',
      )!;
      expect(image.type).toBe('button');
      image.props.onClick!();
      pencil.props.onClick!();
      expect(h.click).toHaveBeenCalledTimes(2);
      expect(onChange).not.toHaveBeenCalled();
    },
  );
  it.each([null, '/previous.webp'])(
    'opens banner previews from either target without launching the file chooser (%s)',
    (value) => {
      const onChoose = vi.fn();
      const onChange = vi.fn();
      const tree = nodes(
        MediaUploader({
          bucket: 'banners',
          variant: 'card',
          value,
          userId: 'test',
          label: 'Bannière',
          onChange,
          onChoose,
        }),
      );
      for (const label of ['Changer Bannière', 'Modifier Bannière']) {
        tree.find((n) => n.props['aria-label'] === label)!.props.onClick!();
      }
      expect(onChoose).toHaveBeenCalledTimes(2);
      expect(h.click).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();
      expect(
        tree.some((n) => n.props['aria-label'] === 'Supprimer Bannière'),
      ).toBe(Boolean(value));
    },
  );
  it('disables both entry points while an image is saving', () => {
    h.loading = true;
    const tree = nodes(
      MediaUploader({
        bucket: 'avatars',
        variant: 'card',
        value: null,
        userId: 'test',
        label: 'Image',
        onChange: vi.fn(),
      }),
    );
    for (const label of ['Changer Image', 'Modifier Image']) {
      expect(
        tree.find((n) => n.props['aria-label'] === label)?.props.disabled,
      ).toBe(true);
    }
  });
});
