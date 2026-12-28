/* oxlint-disable typescript/no-explicit-any -- test-only element traversal */
import { beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({
  value: undefined as string | undefined,
  initialized: false,
}));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: string) => {
    if (!state.initialized) {
      state.value = initial;
      state.initialized = true;
    }
    return [
      state.value,
      (next: string) => {
        state.value = next;
      },
    ];
  },
}));
import { ActivityChart } from './ActivityChart';
const nodes = (n: any): any[] =>
  Array.isArray(n)
    ? n.flatMap(nodes)
    : n?.props
      ? [n, ...nodes(n.props.children)]
      : [];
const days = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    key: String(90 - count + i),
    label: `Jour ${90 - count + i}`,
    views: i + 1,
    clicks: 2,
  }));
const render = (count: number) => nodes(ActivityChart({ days: days(count) }));
beforeEach(() => {
  state.initialized = false;
});
it('preserves the selected date when changing periods', () => {
  render(30)
    .find((n) => n.props['aria-label'] === 'Jour précédent')
    .props.onClick();
  const tree = render(7);
  expect(
    tree.find((n) => n.type === 'output').props.children.join(''),
  ).toContain('Jour 88 · 6 vues');
  expect(tree.filter((n) => n.props['aria-pressed'] === true)).toHaveLength(1);
});
it('falls back to a real day when the selected date is outside the new range', () => {
  const old = render(90).filter(
    (n) => n.props['aria-pressed'] !== undefined,
  )[0];
  old.props.onClick();
  expect(
    render(7)
      .find((n) => n.type === 'output')
      .props.children.join(''),
  ).toContain('Jour 89 · 7 vues');
});
it('shows a real empty state rather than invented zero statistics', () => {
  expect(ActivityChart({ days: [] }).props.children).toBe(
    'Aucune activité pour cette période.',
  );
});
