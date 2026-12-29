import { expect, it } from 'vitest';
import { dismissSheet } from './SheetGrip';
it('returns a shallow pull and dismisses a deliberate pull or a flick', () => {
  expect(dismissSheet(17, 410, 70)).toBe(false);
  expect(dismissSheet(-120, 410, 67)).toBe(false);
  expect(dismissSheet(67, 410, 350)).toBe(false);
  expect(dismissSheet(67, 410, 72)).toBe(true);
  expect(dismissSheet(98, 280, 660)).toBe(true);
  expect(dismissSheet(141, 700, 780)).toBe(true);
});
