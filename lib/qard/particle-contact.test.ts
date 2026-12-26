import { expect, it } from 'vitest';
import { createParticleContact } from './particle-contact';

it('gives a brief tap a gradual onset and a finite soft tail', () => {
  const touch = createParticleContact();
  touch.begin(50, 60, 1000, 80);
  expect(touch.update(1000)[2]).toBe(0);
  touch.end(1008);
  const onset = touch.update(1040)[2];
  const peak = touch.update(1110)[2];
  expect(onset).toBeGreaterThan(0);
  expect(peak).toBeGreaterThan(onset);
  expect(peak).toBeLessThan(1);
  expect(touch.update(1500)[2]).toBeLessThan(peak);
  expect(touch.update(3000)[2]).toBeLessThan(0.001);
});

it('keeps pressure continuous when a held touch moves and is released', () => {
  const touch = createParticleContact();
  touch.begin(50, 60, 1000, 80);
  expect(touch.update(1100)[2]).toBeLessThan(touch.update(1300)[2]);
  touch.move(90, 100);
  const before = [...touch.update(1400)];
  touch.end(1400);
  expect([...touch.update(1400)]).toEqual(before);
  expect(before.slice(0, 2)).toEqual([90, 100]);
  expect(touch.update(1700)[2]).toBeLessThan(before[2]);
  touch.move(0, 0);
  expect([...touch.update(1800)].slice(0, 2)).toEqual([90, 100]);
});

it('starts inactive and clears held pressure when the renderer is suspended', () => {
  const touch = createParticleContact();
  expect(touch.update(1000)[2]).toBe(0);
  touch.begin(50, 60, 1000, 80);
  expect(touch.update(1200)[2]).toBeGreaterThan(0);
  touch.reset();
  expect(touch.update(1201)[2]).toBe(0);
  expect(touch.update(3000)[2]).toBe(0);
});
