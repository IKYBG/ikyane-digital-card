/** A soft pressure envelope shared by taps, mouse presses and held touches. */
export function createParticleContact() {
  const values = new Float32Array([-10_000, -10_000, 0, 88]);
  let started = -Infinity;
  let released = -Infinity;
  let held = false;

  return {
    begin(x: number, y: number, now: number, radius: number) {
      values[0] = x;
      values[1] = y;
      values[2] = 0;
      values[3] = radius;
      started = now;
      released = Infinity;
      held = true;
    },
    move(x: number, y: number) {
      if (!held) return;
      values[0] = x;
      values[1] = y;
    },
    end(now: number) {
      if (!held) return;
      held = false;
      // Even a very short tap gets a soft onset, rather than disappearing
      // between two frames or starting with an instantaneous explosion.
      released = Math.max(now, started + 110);
    },
    update(now: number) {
      if (!Number.isFinite(started)) return values;
      const attack = 1 - Math.exp(-Math.max(0, now - started) / 95);
      const release = Math.exp(-Math.max(0, now - released) / 260);
      values[2] = attack * release;
      return values;
    },
    reset() {
      started = released = -Infinity;
      held = false;
      values[0] = values[1] = -10_000;
      values[2] = 0;
    },
  };
}
