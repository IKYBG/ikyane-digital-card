/** A soft pressure envelope shared by taps, mouse presses and held touches. */
export function createParticleContact() {
  const values = new Float32Array(16);
  const pulses = Array.from({ length: 4 }, () => ({
    started: -Infinity,
    released: -Infinity,
    baseline: 0,
  }));
  let held: number | null = null;
  const update = (now: number) => {
    pulses.forEach((pulse, index) => {
      const age = Math.max(0, now - pulse.started);
      const attack = 1 - Math.exp(-age / 80);
      const release = Math.exp(-Math.max(0, now - pulse.released) / 500);
      values[index * 4 + 2] = Number.isFinite(pulse.started)
        ? Math.min(
            2.8,
            pulse.baseline * Math.exp(-age / 650) + 1.25 * attack * release,
          )
        : 0;
    });
    return values;
  };

  return {
    begin(x: number, y: number, now: number, radius: number) {
      if (held !== null) pulses[held].released = now;
      update(now);
      let index = pulses.findIndex(
        (_, i) =>
          values[i * 4 + 2] > 0.01 &&
          Math.hypot(values[i * 4] - x, values[i * 4 + 1] - y) < radius * 0.65,
      );
      const sameArea = index >= 0;
      if (index < 0)
        index = pulses.findIndex((_, i) => values[i * 4 + 2] < 0.01);
      if (index < 0)
        index = pulses.reduce(
          (weakest, _, i) =>
            values[i * 4 + 2] < values[weakest * 4 + 2] ? i : weakest,
          0,
        );
      const offset = index * 4;
      const baseline = sameArea ? values[offset + 2] : 0;
      // Repeated taps retain the pressure already present instead of restarting
      // it. Four bounded fields also let separate touched areas settle together.
      values[offset] = x;
      values[offset + 1] = y;
      values[offset + 2] = baseline;
      values[offset + 3] = radius;
      pulses[index] = { started: now, released: Infinity, baseline };
      held = index;
    },
    move(x: number, y: number) {
      if (held === null) return;
      values[held * 4] = x;
      values[held * 4 + 1] = y;
    },
    end(now: number) {
      if (held === null) return;
      // Even a very short tap gets a soft onset, rather than disappearing
      // between two frames or starting with an instantaneous explosion.
      pulses[held].released = Math.max(now, pulses[held].started + 110);
      held = null;
    },
    update,
    reset() {
      pulses.forEach((pulse) => {
        pulse.started = pulse.released = -Infinity;
        pulse.baseline = 0;
      });
      held = null;
      values.fill(0);
    },
  };
}
