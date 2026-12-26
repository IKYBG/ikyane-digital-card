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
  expect(peak).toBeLessThan(1.25);
  expect(touch.update(1500)[2]).toBeLessThan(peak);
  expect(touch.update(6000)[2]).toBeLessThan(0.001);
});

it('accumulates repeated taps continuously, stays bounded and settles after the last tap', () => {
  const single = createParticleContact();
  const repeated = createParticleContact();
  for (const contact of [single, repeated]) {
    contact.begin(40, 50, 1000, 90);
    contact.end(1010);
  }
  const before = repeated.update(1150)[2];
  repeated.begin(40, 50, 1150, 90);
  expect(repeated.update(1150)[2]).toBeCloseTo(before, 6);
  repeated.end(1160);
  expect(repeated.update(1300)[2]).toBeGreaterThan(single.update(1300)[2]);
  for (let t = 1400; t < 3400; t += 50) {
    repeated.begin(40, 50, t, 90);
    repeated.end(t + 10);
    expect(repeated.update(t + 40)[2]).toBeLessThanOrEqual(2.8);
  }
  expect(repeated.update(10_000)[2]).toBeLessThan(0.001);
});

it('keeps separate recently touched regions active with a fixed memory budget', () => {
  const touch = createParticleContact();
  touch.begin(20, 20, 1000, 64);
  touch.end(1010);
  touch.begin(250, 250, 1150, 64);
  touch.end(1160);
  const fields = touch.update(1300);
  expect(fields.length).toBe(16);
  expect(fields[2]).toBeGreaterThan(0);
  expect(fields[6]).toBeGreaterThan(0);
  for (let i = 0; i < 30; i++) {
    touch.begin(i * 150, 100, 1400 + i * 50, 64);
    touch.end(1410 + i * 50);
  }
  expect([...touch.update(3000)].every(Number.isFinite)).toBe(true);
  touch.reset();
  expect([...touch.update(4000)].filter((_, i) => i % 4 === 2)).toEqual([
    0, 0, 0, 0,
  ]);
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
