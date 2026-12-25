import { it, expect } from 'vitest';
import { readSmallJson } from './request';
it('rejects oversized streamed bodies regardless of claimed Content-Length', async () => {
  const request = new Request('https://qard.test', { method: 'POST', body: '{"value":"' + 'x'.repeat(5000) + '"}', headers: { 'Content-Length': '1' } });
  expect(await readSmallJson(request)).toBeNull();
});
it('accepts valid small JSON and rejects malformed JSON', async () => {
  expect(await readSmallJson(new Request('https://qard.test', { method: 'POST', body: '{"ok":true}' }))).toEqual({ ok: true });
  expect(await readSmallJson(new Request('https://qard.test', { method: 'POST', body: '{' }))).toBeNull();
});
