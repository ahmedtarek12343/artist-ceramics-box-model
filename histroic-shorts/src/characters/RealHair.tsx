import React from "react";
import * as THREE from "three";
import { CHIN_Y, HEAD_K, HEAD_Z, HeadData, heroBase, normalsOf } from "./RealHead";

// Hair for the realistic head: a few thousand flat locks grown out of the scalp. Each lock starts at a
// point inside the hairline, runs along a combing direction over the skull, lifts off it for volume and,
// when it is long, drops under its own weight round the neck. All of it is built once per hero (seeded),
// so it is the same hair on every frame.

type V = [number, number, number];
export type HairStyle = {
  locks: number;
  /** Width of a lock, cm. */
  width: number;
  segs: number;
  seed: number;
  /** Length (cm) of a lock from where it grows: `top` 0..1 (crown vs sides), `front` 0..1, `w` 0..1 depth inside the hairline. */
  length: (top: number, front: number, w: number, rnd: number) => number;
  /** How far a lock stands off the scalp at s = 0..1 along it. */
  lift: (s: number, top: number, front: number, rnd: number) => number;
  /** The way the comb went, as a direction in the head's space (it is laid onto the scalp). */
  comb: (p: V, top: number, front: number, rnd: number) => V;
  /** True for hair long enough to hang. */
  hangs: boolean;
  /** A curl hanging onto the forehead. */
  curl?: boolean;
};

export const STYLES: Record<string, HairStyle> = {
  // short back and sides, longer on top, swept back and across with a lifted front
  superman: {
    locks: 4400,
    width: 0.7,
    segs: 6,
    seed: 5,
    hangs: false,
    curl: true,
    length: (top, front, w, r) => (2.0 + 2.5 * top + 1.5 * front) * (0.6 + 0.4 * w) * (0.85 + 0.3 * r),
    lift: (s, top, front, r) => 0.12 + (0.22 + 0.75 * top + 1.25 * front) * Math.sin(Math.PI * Math.min(1, s * 0.92) ** 0.7) * (0.75 + 0.5 * r),
    comb: (p, top, front, r) => {
      const side: V = [0, -1, -0.75];
      const over: V = [0.5 + 0.3 * (r - 0.5), 0.35 * front, -1];
      return [side[0] + (over[0] - side[0]) * top, side[1] + (over[1] - side[1]) * top, side[2] + (over[2] - side[2]) * top];
    },
  },
  // long, swept straight back off the forehead, hanging to the shoulders
  sentry: {
    locks: 2600,
    width: 0.95,
    segs: 18,
    seed: 9,
    hangs: true,
    length: (top, front, w, r) => (15.5 + 11 * top + 3 * front) * (0.9 + 0.2 * r),
    lift: (s, top, front, r) => 0.15 + (0.45 + 0.7 * top + 0.5 * front) * Math.min(1, s * 5) * (0.7 + 0.6 * r),
    comb: (p, top, front, r) => {
      const side: V = [0.15 * Math.sign(p[0]), -1, -0.8];
      const over: V = [0.28 * Math.sign(p[0]) * (0.4 + r) + 0.03 * p[0], 0.1, -1];
      return [side[0] + (over[0] - side[0]) * top, side[1] + (over[1] - side[1]) * top, side[2] + (over[2] - side[2]) * top];
    },
  },
};

const rng = (seed: number) => {
  let s = (seed * 2654435761) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const sm = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

// the skull, as an ellipsoid, for laying hair over it
const C: V = [0, 5.0, 0.4];
const RAD: V = [7.7, 9.5, 9.6];
const skullR = (u: V) => 1 / Math.sqrt((u[0] / RAD[0]) ** 2 + (u[1] / RAD[1]) ** 2 + (u[2] / RAD[2]) ** 2);
const norm = (v: V): V => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const HAIR = new Map<string, THREE.BufferGeometry>();
/** The hero's hair, in the head model's centimetres. */
export const hairGeometry = (d: HeadData, who: string, style: HairStyle = STYLES[who]): THREE.BufferGeometry => {
  const hit = HAIR.get(who);
  if (hit) return hit;
  const base = heroBase(d, who);
  const nor = normalsOf(d, base);
  const rnd = rng(style.seed);
  // where hair can grow: triangles of the skin inside the hairline, by area
  const tris: number[] = [];
  const cum: number[] = [];
  let total = 0;
  for (const g of d.groups) {
    if (g.part !== "face" && g.part !== "back") continue;
    for (let t = g.start; t < g.start + g.count; t += 3) {
      const [a, b, c] = [d.orig[d.index[t]], d.orig[d.index[t + 1]], d.orig[d.index[t + 2]]];
      const w = (d.scalp[a] + d.scalp[b] + d.scalp[c]) / 3;
      if (w < 0.08) continue;
      const P = (i: number): V => [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]];
      const [pa, pb, pc] = [P(a), P(b), P(c)];
      const n = cross([pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]]);
      total += 0.5 * Math.hypot(n[0], n[1], n[2]) * (0.6 + 0.4 * w);
      tris.push(a, b, c);
      cum.push(total);
    }
  }
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const ACROSS = 3;
  /** One lock as a ribbon along `pts`, a little folded along its middle. `outs` = which way is off the head at each point. */
  const ribbon = (pts: V[], outs: V[], width: number, tint: number, L: number, u0: number) => {
    const n = pts.length - 1;
    const start = pos.length / 3;
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      const q = pts[s];
      const along = norm(s < n ? [pts[s + 1][0] - q[0], pts[s + 1][1] - q[1], pts[s + 1][2] - q[2]] : [q[0] - pts[s - 1][0], q[1] - pts[s - 1][1], q[2] - pts[s - 1][2]]);
      const out = outs[s];
      const sideV = norm(cross(along, out));
      const wd = width * (0.35 + 0.65 * sm(t / 0.16)) * (1 - 0.8 * t ** 3);
      for (let i = 0; i < ACROSS; i++) {
        const o = i / (ACROSS - 1) - 0.5;
        const ridge = (0.25 - o * o) * wd * 0.5;
        pos.push(q[0] + sideV[0] * o * wd + out[0] * ridge, q[1] + sideV[1] * o * wd + out[1] * ridge, q[2] + sideV[2] * o * wd + out[2] * ridge);
        // light it mostly as part of the whole head of hair, a little as its own strand
        const nn = norm([out[0] + sideV[0] * o * 0.7, out[1] + sideV[1] * o * 0.7, out[2] + sideV[2] * o * 0.7]);
        nrm.push(nn[0], nn[1], nn[2]);
        uv.push(u0 + (i / (ACROSS - 1)) * 0.12, t * (L / 6));
        const shade = tint * (0.55 + 0.45 * sm(t / 0.3));
        col.push(shade, shade, shade);
      }
      if (s < n) {
        for (let i = 0; i < ACROSS - 1; i++) {
          const A = start + s * ACROSS + i;
          idx.push(A, A + 1, A + ACROSS, A + 1, A + ACROSS + 1, A + ACROSS);
        }
      }
    }
  };
  for (let k = 0; k < style.locks; k++) {
    // a root
    const x = rnd() * total;
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    const [a, b, c] = [tris[lo * 3], tris[lo * 3 + 1], tris[lo * 3 + 2]];
    let u = rnd();
    let v = rnd();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const mix3 = (arr: Float32Array | number[], s: number): V => [0, 1, 2].map((q) => arr[a * s + q] * (1 - u - v) + arr[b * s + q] * u + arr[c * s + q] * v) as V;
    const root = mix3(base, 3);
    const n0 = norm(mix3(nor, 3));
    const w = d.scalp[a] * (1 - u - v) + d.scalp[b] * u + d.scalp[c] * v;
    const [r1, r2, r3, r4] = [rnd(), rnd(), rnd(), rnd()];
    if (w < 0.1 + 0.14 * r4) continue;
    const top = sm((n0[1] - 0.2) / 0.55);
    const front = sm((root[2] - 3.5) / 5.5) * top;
    const L = style.length(top, front, w, r1);
    const step = L / style.segs;
    // walk the lock: a direction from the skull's centre, plus a height above the skull
    let dir = norm([root[0] - C[0], root[1] - C[1], root[2] - C[2]]);
    const e0 = Math.hypot(root[0] - C[0], root[1] - C[1], root[2] - C[2]) - skullR(dir);
    let p: V = root;
    let free = false;
    const pts: V[] = [root];
    const outs: V[] = [n0];
    for (let s = 1; s <= style.segs; s++) {
      const t = s / style.segs;
      if (!free) {
        const g = style.comb(p, top, front, r2);
        const tan = norm([g[0] - dot(g, dir) * dir[0], g[1] - dot(g, dir) * dir[1], g[2] - dot(g, dir) * dir[2]]);
        const R = skullR(dir) + e0;
        dir = norm([dir[0] + (tan[0] * step) / R, dir[1] + (tan[1] * step) / R, dir[2] + (tan[2] * step) / R]);
        const rr = skullR(dir) + e0 * Math.max(0, 1 - t * 2.5) + style.lift(t, top, front, r3);
        p = [C[0] + dir[0] * rr, C[1] + dir[1] * rr, C[2] + dir[2] * rr];
        outs.push(dir);
        // long hair lets go of the skull once it is past its widest and heading down
        if (style.hangs && p[1] < 3.2 + 2.5 * r2) free = true;
      } else {
        // hanging: straight down, kept clear of the neck and resting out over the shoulders
        const y = p[1] - step * 0.97;
        const ax = Math.atan2(p[0], p[2] + 0.5);
        const rNow = Math.hypot(p[0], p[2] + 0.5);
        const rMin = y > -8 ? 7.5 + 0.6 * r3 : 7.5 + 0.6 * r3 + (-8 - y) * 0.32;
        const r = Math.max(rNow * 0.985, rMin);
        p = [Math.sin(ax) * r, y, Math.cos(ax) * r - 0.5];
        outs.push(norm([Math.sin(ax), 0.15, Math.cos(ax)]));
      }
      pts.push(p);
    }
    ribbon(pts, outs, style.width * (0.75 + 0.5 * r4), 0.72 + 0.5 * r1, L, rnd());
  }
  if (style.curl) {
    // the curl on the forehead: a few locks side by side down an S, riding just off the skin
    const skinZ = (x: number, y: number) => {
      let best = 1e9;
      let z = 9;
      for (let i = 0; i < 9409; i++) {
        if (base[i * 3 + 2] < 5) continue;
        const dd = (base[i * 3] - x) ** 2 + (base[i * 3 + 1] - y) ** 2;
        if (dd < best) {
          best = dd;
          z = base[i * 3 + 2];
        }
      }
      return z;
    };
    const S: [number, number][] = [[1.1, 11.2], [0.7, 10.5], [0.0, 9.8], [-0.6, 9.2], [-0.55, 8.55], [0.05, 8.3], [0.5, 8.65], [0.3, 9.05]];
    for (let j = 0; j < 6; j++) {
      const o = (j - 2.5) * 0.11;
      const pts: V[] = [];
      const outs: V[] = [];
      const N = 22;
      for (let s = 0; s <= N; s++) {
        const f = (s / N) * (S.length - 1);
        const i = Math.min(S.length - 2, Math.floor(f));
        const q = f - i;
        const g = (m: number) => S[Math.min(S.length - 1, Math.max(0, m))];
        const cr = (k: 0 | 1) => 0.5 * (2 * g(i)[k] + (g(i + 1)[k] - g(i - 1)[k]) * q + (2 * g(i - 1)[k] - 5 * g(i)[k] + 4 * g(i + 1)[k] - g(i + 2)[k]) * q * q + (3 * g(i)[k] - g(i - 1)[k] - 3 * g(i + 1)[k] + g(i + 2)[k]) * q * q * q);
        const x = cr(0) + o * (1 - 0.5 * (s / N));
        const y = cr(1) + Math.abs(o) * 0.4;
        pts.push([x, y, skinZ(x, y) + 0.28 + 0.5 * Math.sin((Math.PI * s) / N) + 0.06 * j]);
        outs.push([0, 0.15, 1]);
      }
      ribbon(pts, outs.map(norm), 0.4, 0.85 + 0.08 * j, 6, rnd());
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nrm), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  HAIR.set(who, geo);
  return geo;
};

let STRANDS: THREE.CanvasTexture | null = null;
/** Fine strands along a lock: light and dark lines on white, tinted by the hair colour. */
const strandTex = (): THREE.CanvasTexture => {
  if (STRANDS) return STRANDS;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#C8C8C8";
  g.fillRect(0, 0, 512, 64);
  const r = rng(3);
  for (let i = 0; i < 420; i++) {
    const v = r();
    g.fillStyle = v > 0.6 ? `rgba(255,255,255,${0.12 + 0.3 * r()})` : `rgba(40,40,40,${0.2 + 0.5 * r()})`;
    g.fillRect(r() * 512, 0, 0.6 + 1.6 * r(), 64);
  }
  STRANDS = new THREE.CanvasTexture(c);
  STRANDS.wrapS = STRANDS.wrapT = THREE.RepeatWrapping;
  STRANDS.colorSpace = THREE.SRGBColorSpace;
  STRANDS.anisotropy = 8;
  return STRANDS;
};

const HAIR_MATS = new Map<string, THREE.Material>();
type Mk = (color: string, finish: "hair", emissive?: string, power?: number, map?: THREE.Texture) => THREE.Material;
const hairMat = (color: string, mk: Mk): THREE.Material => {
  let m = HAIR_MATS.get(color);
  if (m) return m;
  const src = mk(color, "hair", undefined, 0, strandTex()) as THREE.MeshPhysicalMaterial;
  const h = src.clone();
  h.onBeforeCompile = src.onBeforeCompile;
  h.vertexColors = true;
  h.side = THREE.DoubleSide;
  h.roughness = 0.6;
  h.sheen = 0;
  h.specularIntensity = 0.4;
  h.customProgramCacheKey = () => `${src.customProgramCacheKey()}-locks`;
  HAIR_MATS.set(color, h);
  m = h;
  return m;
};

/** The hero's hair, placed on the head (head units, like `HeadMesh`). */
export const HairMesh: React.FC<{ data: HeadData; who: string; color: string; mk: Mk }> = ({ data, who, color, mk }) => {
  if (!STYLES[who]) return null;
  return (
    <group scale={HEAD_K} position={[0, -CHIN_Y * HEAD_K, HEAD_Z * HEAD_K]}>
      <mesh geometry={hairGeometry(data, who)} material={hairMat(color, mk)} />
    </group>
  );
};
