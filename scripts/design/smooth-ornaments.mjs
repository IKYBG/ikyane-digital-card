/** Repair the reference silhouette and refit it as smooth cubic curves.
 * Usage: PYTHON=python3 node scripts/design/smooth-ornaments.mjs
 * Python requires Shapely 2.1 (generation only).
 * The original traced assets remain reproducible in Git (137c0e2).
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync, readdirSync } from 'node:fs';
const directory = new URL('../../lib/qard/ornament-data/', import.meta.url);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function simplify(points, tolerance) {
  if (points.length <= 2) return points;
  const a = points[0],
    b = points.at(-1),
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    length = dx * dx + dy * dy;
  let max = 0,
    index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i],
      t = length
        ? Math.max(
            0,
            Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length),
          )
        : 0;
    const d = distance(p, [a[0] + t * dx, a[1] + t * dy]);
    if (d > max) {
      max = d;
      index = i;
    }
  }
  if (max <= tolerance) return [a, b];
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ];
}
const pair = (p) => p.map((n) => Number(n.toFixed(3))).join(' ');
// Regularise the outline by arc length before fitting curves. Simplifying the
// raw trace alone turns tiny threshold notches into visible triangular teeth.
function regularise(points, perimeter) {
  const count = Math.ceil(perimeter / 0.4);
  const step = perimeter / count;
  const samples = [];
  let segment = 0,
    travelled = 0;
  for (let i = 0; i < count; i++) {
    const target = i * step;
    let length = distance(
      points[segment],
      points[(segment + 1) % points.length],
    );
    while (travelled + length < target && segment < points.length - 1) {
      travelled += length;
      segment++;
      length = distance(points[segment], points[(segment + 1) % points.length]);
    }
    const a = points[segment],
      b = points[(segment + 1) % points.length];
    const t = length ? (target - travelled) / length : 0;
    samples.push(a.map((n, k) => n + (b[k] - n) * t));
  }
  const sigma = 2.4;
  const radius = Math.min(Math.floor(count / 2), Math.ceil((sigma * 3) / step));
  return samples.map((_, i) => {
    const point = [0, 0];
    let total = 0;
    for (let j = -radius; j <= radius; j++) {
      const weight = Math.exp(-0.5 * ((j * step) / sigma) ** 2);
      const neighbour = samples[(i + j + count) % count];
      total += weight;
      point[0] += neighbour[0] * weight;
      point[1] += neighbour[1] * weight;
    }
    return point.map((n) => n / total);
  });
}
function smoothContour(points) {
  let area = 0,
    perimeter = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    area += a[0] * b[1] - b[0] * a[1];
    perimeter += distance(a, b);
  }
  // Discard isolated sub-pixel dust, never a long, thin filament.
  if (Math.abs(area) / 2 < 3 && perimeter < 14) return '';
  points = regularise(points, perimeter);
  let split = 1;
  for (let i = 2; i < points.length; i++)
    if (distance(points[0], points[i]) > distance(points[0], points[split]))
      split = i;
  const p = [
    ...simplify(points.slice(0, split + 1), 0.22).slice(0, -1),
    ...simplify([...points.slice(split), points[0]], 0.22).slice(0, -1),
  ];
  if (p.length < 3) return '';
  const tangents = p.map((v, i) => {
    const a = p[(i + p.length - 1) % p.length],
      b = p[(i + 1) % p.length];
    const incoming = [v[0] - a[0], v[1] - a[1]],
      outgoing = [b[0] - v[0], b[1] - v[1]];
    const la = distance(a, v),
      lb = distance(v, b);
    const dot =
      (incoming[0] * outgoing[0] + incoming[1] * outgoing[1]) / (la * lb || 1);
    if (dot < -0.95) return [0, 0]; // retain only the very tips
    const direction = [b[0] - a[0], b[1] - a[1]],
      length = Math.hypot(...direction) || 1;
    const handle = Math.min(la, lb) * 0.3;
    return direction.map((n) => (n / length) * handle);
  });
  let result = 'M' + pair(p[0]);
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    result +=
      'C' +
      pair(p[i].map((n, k) => n + tangents[i][k])) +
      ' ' +
      pair(p[j].map((n, k) => n - tangents[j][k])) +
      ' ' +
      pair(p[j]);
  }
  return result + 'Z';
}
for (const filename of readdirSync(directory).filter((n) =>
  n.endsWith('.json'),
)) {
  const raw = JSON.parse(
    execFileSync(
      'git',
      ['show', `137c0e2:lib/qard/ornament-data/${filename}`],
      { encoding: 'utf8' },
    ),
  );
  const rings = raw.layers[0].match(/M[^Z]+Z/g).map((contour) => {
    const numbers = contour.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const points = [];
    for (let i = 0; i < numbers.length; i += 2)
      points.push(numbers.slice(i, i + 2));
    return points;
  });
  const repaired = JSON.parse(
    execFileSync(
      process.env.PYTHON || 'python3',
      [new URL('./repair-ornament-outline.py', import.meta.url).pathname],
      {
        input: JSON.stringify(rings),
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
      },
    ),
  );
  const outline = repaired.map(smoothContour).join('');
  writeFileSync(
    new URL(filename, directory),
    JSON.stringify({
      source: raw.source,
      cardBounds: raw.cardBounds,
      geometry: 'continuous-silhouette-v3',
      outline,
    }) + '\n',
  );
  console.log(filename, (outline.match(/C/g) || []).length, 'curves');
}
