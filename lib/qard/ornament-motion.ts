import type { OrnamentId } from './ornaments';

// Each contour stays vector-based: no texture/displacement filter, no raster
// resampling of the fine reference lines. Adjacent colour layers share the field.
export const ornamentGestures: Record<
  Exclude<OrnamentId, 'none'>,
  { amplitude: number; period: number; phase: number; travel: string }
> = {
  flame: { amplitude: 5, period: 9, phase: 0, travel: '70 150' },
  aster: { amplitude: 2.8, period: 13, phase: 0.4, travel: '100 30' },
  spark: { amplitude: 3.2, period: 11, phase: 0.8, travel: '30 140' },
  stellar: { amplitude: 2.6, period: 14, phase: 0.3, travel: '110 40' },
  silk: { amplitude: 4.5, period: 12, phase: 1.1, travel: '100 100' },
  lace: { amplitude: 3, period: 14, phase: 0.7, travel: '90 45' },
  branch: { amplitude: 3.4, period: 13, phase: 1.4, travel: '25 150' },
  scroll: { amplitude: 4, period: 12, phase: 1.8, travel: '110 70' },
  orbit: { amplitude: 4, period: 14, phase: 2, travel: '120 90' },
  ribbon: { amplitude: 5, period: 11, phase: 0.9, travel: '60 140' },
  roots: { amplitude: 3.2, period: 14, phase: 1.6, travel: '20 150' },
  weave: { amplitude: 3.8, period: 13, phase: 2.2, travel: '100 80' },
};

/** Preserve every M/L/Z command and vertex count for continuous SVG morphs. */
export function bendContour(path: string, amplitude: number, phase: number) {
  return path.replace(
    /([ML])(-?[\d.]+)\s+(-?[\d.]+)/g,
    (_, command, sx, sy) => {
      const x = Number(sx),
        y = Number(sy);
      const side = Math.pow(Math.abs(x - 180) / 180, 4);
      const cap = Math.pow(Math.abs(y - 260) / 260, 4);
      const sum = Math.max(0.01, side + cap);
      const dx =
        ((amplitude * side) / sum) *
        (0.7 * Math.sin(y / 92 + phase) + 0.3 * Math.sin(y / 43 + phase));
      const dy = ((amplitude * cap) / sum) * 0.75 * Math.sin(x / 68 + phase);
      return `${command}${(x + dx).toFixed(2)} ${(y + dy).toFixed(2)}`;
    },
  );
}
