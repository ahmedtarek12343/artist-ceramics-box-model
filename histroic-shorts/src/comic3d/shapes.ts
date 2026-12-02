import { srand } from "./timing";

export type Pt = [number, number];

export const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 22): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as Pt;
  });

/** Chaikin corner cutting: turns a coarse control polygon into a smooth hand-drawn curve. */
export const smooth = (pts: Pt[], iterations = 2, closed = true): Pt[] => {
  let p = pts;
  for (let it = 0; it < iterations; it++) {
    const out: Pt[] = [];
    const n = p.length;
    const last = closed ? n : n - 1;
    if (!closed) out.push(p[0]);
    for (let i = 0; i < last; i++) {
      const a = p[i];
      const b = p[(i + 1) % n];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) out.push(p[n - 1]);
    p = out;
  }
  return p;
};

export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

export const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as Pt).reverse();

/** Spiky comic starburst (energy flashes, impact stars). Seed it on twos to make it crackle. */
export const starburst = (cx: number, cy: number, rIn: number, rOut: number, spikes: number, seed: string | number): Pt[] =>
  Array.from({ length: spikes * 2 }, (_, i) => {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = (i % 2 === 0 ? rOut : rIn) * (1 + srand(`${seed}-${i}`) * 0.22);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Pt;
  });

/** Jagged lightning polyline from a to b. */
export const bolt = (a: Pt, b: Pt, segments: number, jag: number, seed: string | number): Pt[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  return Array.from({ length: segments + 1 }, (_, i) => {
    const t = i / segments;
    const k = i === 0 || i === segments ? 0 : srand(`${seed}-${i}`) * jag * len;
    return [a[0] + dx * t + nx * k, a[1] + dy * t + ny * k] as Pt;
  });
};

/** Is a point inside a closed shape? */
export const insideShape = (p: Pt, poly: Pt[]): boolean => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

/** Keep only the part of a line that lies inside a shape (its longest inside run), so details drawn on a body never poke past its outline. */
export const clipLine = (pts: Pt[], poly: Pt[], step = 0.008): Pt[] => {
  const dense: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) dense.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  dense.push(pts[pts.length - 1]);
  let best: Pt[] = [];
  let run: Pt[] = [];
  for (const q of dense) {
    if (insideShape(q, poly)) run.push(q);
    else {
      if (run.length > best.length) best = run;
      run = [];
    }
  }
  if (run.length > best.length) best = run;
  return best;
};
