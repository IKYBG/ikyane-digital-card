import { expect, it } from 'vitest';
import { buildAnalytics, type Rollup } from './analytics-summary';
const today = new Date('2026-03-01T00:00:00Z');
const links = [{ id: 'a', platform: 'instagram', label: 'A' }] as const;
function row(
  age: number,
  event_type: Rollup['event_type'],
  event_count = 1,
  social_link_id: string | null = null,
): Rollup {
  return {
    event_day: new Date(today.getTime() - age * 86400000)
      .toISOString()
      .slice(0, 10),
    event_type,
    event_count,
    social_link_id,
  };
}
it('uses exactly the inclusive UTC calendar window in totals, charts and link rankings', () => {
  const reports = buildAnalytics(
    [0, 6, 7, 29, 30, 89, 90, -1].flatMap((age) => [
      row(age, 'profile_view', 2),
      row(age, 'link_click', 1, 'a'),
      row(age, 'qr_download', 3),
    ]),
    [...links],
    today,
  );
  for (const [period, count] of [
    [7, 2],
    [30, 4],
    [90, 6],
  ] as const) {
    const result = reports[period];
    expect(result.days).toHaveLength(period);
    expect(result.days.at(-1)?.key).toBe('2026-03-01');
    expect(result.views).toBe(count * 2);
    expect(result.qrDownloads).toBe(count * 3);
    expect(result.clicks).toBe(count);
    expect(result.popular[0].clicks).toBe(count);
    expect(result.hasEvents).toBe(true);
  }
});
it('keeps empty periods distinct from activity on a removed link', () => {
  const reports = buildAnalytics(
    [row(10, 'link_click', 4, 'removed')],
    [],
    today,
  );
  expect(reports[7].hasEvents).toBe(false);
  expect(reports[30].clicks).toBe(4);
  expect(reports[30].popular).toEqual([]);
});
