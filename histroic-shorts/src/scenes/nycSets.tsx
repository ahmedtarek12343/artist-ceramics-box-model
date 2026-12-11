import { useFrame } from "@react-three/fiber";
import React, { useMemo, useRef } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Flare, SkyEnv } from "../comic3d/CineStage";
import { V3 } from "../comic3d/InkTube";
import { labMats } from "./suitsSets";
import { rbox } from "./surviveSets";

// Manhattan, built for the camera to fly through: a rooftop to stand on (y = 0), the street 30 m below, an avenue
// running away from it (-z) between rows of brick and painted buildings with real windows, sills, cornices, awnings and
// fire escapes, glass towers behind them, and the Baxter Building closing the view with its round 4.
// The whole static city is merged into five meshes, so thousands of windows cost five draw calls.

export type NycTime = "day" | "dawn" | "night";
/** The street, below the roof we stand on. */
export const NYC_GROUND = -30;
const G = NYC_GROUND;
/** The round 4 on the Baxter Building: its centre and radius (the trim round it is 1.137 times as big, as in the lab). */
export const BAX_FOUR: V3 = [0, 62, -174.7];
export const BAX_FOUR_R = 7;
/** The billboard on the roof across the street. */
export const BUGLE_AT: V3 = [21, 8.7, -29.5];

// ------------------------------------------------------------------ a small mesh builder
type Bucket = "matte" | "gloss" | "glass" | "lit" | "glow";
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const CONE = new THREE.ConeGeometry(1, 1, 14);
const BALL = new THREE.SphereGeometry(1, 9, 7);
class Kit {
  private parts: Record<Bucket, THREE.BufferGeometry[]> = { matte: [], gloss: [], glass: [], lit: [], glow: [] };
  private base = new THREE.Matrix4();
  /** Everything added inside `fn` is placed relative to this point, turned by `ry`. */
  at(x: number, y: number, z: number, ry: number, fn: () => void) {
    const keep = this.base.clone();
    this.base.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)));
    fn();
    this.base = keep;
  }
  add(b: Bucket, geo: THREE.BufferGeometry, p: V3, s: V3, color: string, rot: V3 = [0, 0, 0]) {
    const g = geo.clone();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s));
    g.applyMatrix4(m.premultiply(this.base));
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    this.parts[b].push(g);
  }
  box(b: Bucket, x: number, y: number, z: number, w: number, h: number, d: number, color: string, ry = 0) {
    this.add(b, BOX, [x, y, z], [w, h, d], color, [0, ry, 0]);
  }
  cyl(b: Bucket, x: number, y: number, z: number, r: number, h: number, color: string, rot: V3 = [0, 0, 0]) {
    this.add(b, CYL, [x, y, z], [r, h, r], color, rot);
  }
  build() {
    const out = {} as Record<Bucket, THREE.BufferGeometry | null>;
    (Object.keys(this.parts) as Bucket[]).forEach((b) => {
      out[b] = this.parts[b].length ? mergeGeometries(this.parts[b], false) : null;
      this.parts[b].forEach((g) => g.dispose());
    });
    return out;
  }
}

// ------------------------------------------------------------------ facades
const FLOOR = 3.3;
const BAY = 2.5;
const IRON = "#23252E";
const LITS = ["#FFD890", "#FFE8B8", "#FFC870", "#BFE0FF", "#FFD890", "#FFB060"];
const AWN: [string, string][] = [["#C8202A", "#FFFFFF"], ["#1E7F6C", "#FFFFFF"], ["#2A5AB0", "#F4ECD8"], ["#E0A020", "#FFFFFF"], ["#7A3FA0", "#FFFFFF"]];
type Skin = { wall: string; trim: string; seed: string; shop: boolean; escape: boolean; lit: number };

/** A facade with every window modelled: surround, glass, glazing bars, sill, some with a blind half down.
 *  Local frame: x along the wall, y up from the pavement, +z out of the wall. */
const facadeFull = (k: Kit, W: number, h: number, p: Skin) => {
  const g0 = p.shop ? 4.6 : 0.9;
  const floors = Math.max(1, Math.floor((h - g0 - 1.4) / FLOOR));
  const bays = Math.max(1, Math.floor((W - 1.0) / BAY));
  const bw = (W - 1.0) / bays;
  const ww = Math.min(1.4, bw * 0.58);
  const wh = 1.95;
  for (let fl = 0; fl < floors; fl++)
    for (let b = 0; b < bays; b++) {
      const x = -W / 2 + 0.5 + bw * (b + 0.5);
      const y = g0 + FLOOR * fl + 0.8 + wh / 2;
      const r = random(`${p.seed}w${fl}_${b}`);
      k.box("matte", x, y, 0.04, ww + 0.34, wh + 0.34, 0.08, p.trim);
      if (r < p.lit) k.box("lit", x, y, 0.09, ww, wh, 0.03, LITS[Math.floor(r * 977) % LITS.length]);
      else k.box("glass", x, y, 0.09, ww, wh, 0.03, "#FFFFFF");
      k.box("matte", x, y, 0.115, 0.06, wh, 0.02, p.trim);
      k.box("matte", x, y + 0.1, 0.115, ww, 0.06, 0.02, p.trim);
      k.box("matte", x, y - wh / 2 - 0.13, 0.14, ww + 0.5, 0.13, 0.28, p.trim);
      if (r > 0.72) k.box("matte", x, y + wh * (0.2 + 0.1 * random(`${p.seed}b${fl}_${b}`)), 0.105, ww, wh * 0.5, 0.02, r > 0.9 ? "#C8D8C0" : "#EFE6D0");
    }
  if (p.shop) {
    const [a1, a2] = AWN[Math.floor(random(`${p.seed}aw`) * AWN.length)];
    k.box("matte", 0, g0 - 0.1, 0.12, W + 0.1, 0.34, 0.26, p.trim);
    k.box("gloss", 0, g0 - 0.72, 0.1, W - 0.5, 0.72, 0.12, a1);
    k.box("gloss", 0, g0 - 0.72, 0.17, W * 0.5, 0.34, 0.03, "#FFF6DC");
    const n = Math.max(1, Math.round(W / 4.2));
    const sw = W / n;
    for (let i = 0; i <= n; i++) k.box("matte", -W / 2 + sw * i, 2.0, 0.1, 0.5, 4.0, 0.24, p.trim);
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + sw * (i + 0.5);
      const door = i === Math.floor(n / 2);
      k.box("glass", x, door ? 1.55 : 1.9, 0.06, door ? 1.3 : sw - 0.9, door ? 2.7 : 2.5, 0.04, "#FFFFFF");
      if (!door) k.box("matte", x, 0.35, 0.09, sw - 0.6, 0.7, 0.16, p.trim);
      if (i % 2 === 0 || n < 3) {
        const aw = sw - 0.5;
        const ns = 6;
        for (let s = 0; s < ns; s++) k.add("gloss", BOX, [x - aw / 2 + (aw / ns) * (s + 0.5), 3.42, 0.72], [aw / ns, 0.06, 1.55], s % 2 ? a2 : a1, [0.5, 0, 0]);
        k.box("gloss", x, 3.0, 1.38, aw, 0.26, 0.04, a1);
      }
    }
  }
  if (p.escape && floors >= 3) {
    const ex = (random(`${p.seed}ex`) - 0.5) * Math.max(0, W - 7);
    for (let fl = 1; fl < floors; fl++) {
      const y = g0 + FLOOR * fl + 0.55;
      k.box("gloss", ex, y, 0.62, 3.3, 0.07, 1.15, IRON);
      for (const ry of [0.5, 1.0]) k.box("gloss", ex, y + ry, 1.17, 3.3, 0.05, 0.05, IRON);
      for (const sd of [-1, 1]) {
        k.box("gloss", ex + sd * 1.63, y + 1.0, 0.62, 0.05, 0.05, 1.15, IRON);
        k.box("gloss", ex + sd * 1.63, y + 0.5, 1.17, 0.05, 1.0, 0.05, IRON);
      }
      for (let i = -3; i <= 3; i++) k.box("gloss", ex + i * 0.45, y + 0.5, 1.17, 0.03, 1.0, 0.03, IRON);
      if (fl < floors - 1) {
        const sd = fl % 2 ? 1 : -1;
        k.add("gloss", BOX, [ex + sd * 0.3, y + FLOOR / 2, 0.4], [Math.hypot(2.1, FLOOR), 0.08, 0.5], IRON, [0, 0, sd * Math.atan2(FLOOR, 2.1)]);
      }
    }
    k.box("gloss", ex + 1.2, g0 + FLOOR + 0.55 - 1.7, 1.1, 0.42, 3.2, 0.05, IRON);
  }
};

/** A cheaper facade for towers: tall strips of glass between the piers, a solid band at every floor. */
const facadeStrips = (k: Kit, W: number, h: number, p: Skin, y0 = 3) => {
  const bays = Math.max(1, Math.floor((W - 0.8) / 2.6));
  const bw = (W - 0.8) / bays;
  const floors = Math.max(1, Math.floor((h - y0 - 1) / FLOOR));
  for (let b = 0; b < bays; b++) {
    const x = -W / 2 + 0.4 + bw * (b + 0.5);
    let fl = 0;
    while (fl < floors) {
      const r = random(`${p.seed}s${b}_${fl}`);
      const n = Math.min(floors - fl, 1 + Math.floor(r * 5));
      const lit = random(`${p.seed}l${b}_${fl}`) < p.lit;
      k.box(lit ? "lit" : "glass", x, y0 + FLOOR * fl + (FLOOR * n) / 2, 0.03, bw * 0.64, FLOOR * n, 0.04, lit ? LITS[Math.floor(r * 977) % LITS.length] : "#FFFFFF");
      fl += n;
    }
  }
  for (let fl = 0; fl <= floors; fl++) k.box("matte", 0, y0 + FLOOR * fl, 0.05, W + 0.02, 1.2, 0.1, p.wall);
};

type Face = "+z" | "-z" | "+x" | "-x";
type Bld = { x: number; z: number; w: number; d: number; h: number; wall: string; trim: string; seed: string; faces?: Face[]; full?: boolean; shop?: boolean; escape?: Face; lit?: number; tier?: number; props?: boolean; y?: number };
const onFace = (k: Kit, f: Face, w: number, d: number, fn: (W: number) => void) => {
  if (f === "+z") k.at(0, 0, d / 2, 0, () => fn(w));
  else if (f === "-z") k.at(0, 0, -d / 2, Math.PI, () => fn(w));
  else if (f === "+x") k.at(w / 2, 0, 0, Math.PI / 2, () => fn(d));
  else k.at(-w / 2, 0, 0, -Math.PI / 2, () => fn(d));
};
const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

const waterTank = (k: Kit, x: number, y: number, z: number, s = 1) => {
  for (const [lx, lz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) k.cyl("gloss", x + lx * s, y + 1.4 * s, z + lz * s, 0.08 * s, 2.8 * s, IRON);
  k.box("gloss", x, y + 2.85 * s, z, 2.4 * s, 0.14 * s, 2.4 * s, IRON);
  k.cyl("matte", x, y + 4.2 * s, z, 1.3 * s, 2.6 * s, "#A8703F");
  for (const by of [3.3, 4.2, 5.1]) k.cyl("gloss", x, y + by * s, z, 1.33 * s, 0.08 * s, "#3A2A22");
  k.add("matte", CONE, [x, y + 5.95 * s, z], [1.45 * s, 0.9 * s, 1.45 * s], "#7A5230");
};
const roofProps = (k: Kit, w: number, d: number, h: number, seed: string, wall: string) => {
  k.box("matte", 0, h + 0.03, 0, w - 0.5, 0.06, d - 0.5, "#5C5A62");
  const pc = shade(wall, 0.86);
  for (const sd of [-1, 1]) {
    k.box("matte", sd * (w / 2 - 0.16), h + 0.42, 0, 0.32, 0.84, d, pc);
    k.box("matte", 0, h + 0.42, sd * (d / 2 - 0.16), w, 0.84, 0.32, pc);
  }
  const r = (s: string) => random(`${seed}${s}`);
  if (r("t") > 0.35) waterTank(k, (r("tx") - 0.5) * (w - 5), h, (r("tz") - 0.5) * (d - 5), 0.9 + 0.3 * r("ts"));
  const hx = (r("hx") - 0.5) * (w - 4);
  const hz = (r("hz") - 0.5) * (d - 4);
  k.box("matte", hx, h + 1.25, hz, 2.6, 2.5, 2.4, pc);
  k.box("matte", hx, h + 2.56, hz, 2.9, 0.14, 2.7, "#4A4850");
  const n = 1 + Math.floor(r("ac") * 3);
  for (let i = 0; i < n; i++) {
    const ax = (r(`ax${i}`) - 0.5) * (w - 3);
    const az = (r(`az${i}`) - 0.5) * (d - 3);
    k.box("gloss", ax, h + 0.5, az, 1.5, 1.0, 1.1, "#C6CAD2");
    k.cyl("gloss", ax, h + 1.02, az, 0.36, 0.05, "#2E3038");
  }
  if (r("ch") > 0.5) {
    const cx = (r("cx") - 0.5) * (w - 2);
    k.box("matte", cx, h + 1.2, -d / 2 + 1.2, 0.9, 2.4, 0.9, shade(wall, 0.75));
    k.cyl("matte", cx, h + 2.6, -d / 2 + 1.2, 0.2, 0.5, "#B8643C");
  }
};
const building = (k: Kit, b: Bld) => {
  const skin: Skin = { wall: b.wall, trim: b.trim, seed: b.seed, shop: !!b.shop, escape: false, lit: b.lit ?? 0.28 };
  k.at(b.x, b.y ?? G, b.z, 0, () => {
    k.box("matte", 0, b.h / 2, 0, b.w, b.h, b.d, b.wall);
    (b.faces ?? ["+z", "+x", "-x"]).forEach((f) => onFace(k, f, b.w, b.d, (W) => (b.full ? facadeFull(k, W, b.h, { ...skin, seed: b.seed + f, escape: b.escape === f }) : facadeStrips(k, W, b.h, { ...skin, seed: b.seed + f }, b.shop ? 5 : 3))));
    k.box("matte", 0, b.h - 0.25, 0, b.w + 0.8, 0.5, b.d + 0.8, b.trim);
    k.box("matte", 0, b.h - 0.72, 0, b.w + 0.4, 0.44, b.d + 0.4, b.trim);
    if (b.tier) {
      const w2 = b.w * 0.68;
      const d2 = b.d * 0.68;
      k.at(0, b.h, 0, 0, () => {
        k.box("matte", 0, b.tier! / 2, 0, w2, b.tier!, d2, b.wall);
        (b.faces ?? ["+z", "+x", "-x"]).forEach((f) => onFace(k, f, w2, d2, (W) => facadeStrips(k, W, b.tier!, { ...skin, seed: `${b.seed}t${f}` }, 1.5)));
        k.box("matte", 0, b.tier! - 0.2, 0, w2 + 0.6, 0.4, d2 + 0.6, b.trim);
        k.box("matte", 0, b.tier! + 1.6, 0, w2 * 0.45, 3.2, d2 * 0.45, shade(b.wall, 0.8));
        if (random(`${b.seed}an`) > 0.5) k.cyl("gloss", 0, b.tier! + 8, 0, 0.14, 10, IRON);
      });
    } else if (b.props !== false) roofProps(k, b.w, b.d, b.h, b.seed, b.wall);
  });
};
const glassTower = (k: Kit, t: { x: number; z: number; w: number; d: number; h: number; tint: string; frame: string; seed: string }) => {
  k.at(t.x, G, t.z, 0, () => {
    k.box("glass", 0, t.h / 2, 0, t.w, t.h, t.d, t.tint);
    for (let y = 4; y < t.h; y += 3.8) k.box("matte", 0, y, 0, t.w + 0.14, 0.42, t.d + 0.14, t.frame);
    (["+z", "+x", "-x"] as Face[]).forEach((f) =>
      onFace(k, f, t.w, t.d, (W) => {
        const n = Math.max(2, Math.round(W / 3.4));
        for (let i = 0; i <= n; i++) k.box("matte", -W / 2 + (W / n) * i, t.h / 2, 0.08, 0.24, t.h, 0.18, t.frame);
        const lit = Math.floor(t.h / 7);
        for (let i = 0; i < lit; i++) {
          const r = random(`${t.seed}${f}${i}`);
          k.box("lit", -W / 2 + (W / n) * (Math.floor(r * n) + 0.5), 6 + 3.8 * Math.floor(random(`${t.seed}${f}y${i}`) * ((t.h - 10) / 3.8)), 0.03, W / n - 0.3, 3.3, 0.03, LITS[i % LITS.length]);
        }
      }),
    );
    k.box("matte", 0, t.h + 0.3, 0, t.w + 0.3, 0.6, t.d + 0.3, t.frame);
    k.box("matte", 0, t.h + 2, 0, t.w * 0.5, 3.4, t.d * 0.5, t.frame);
    if (random(`${t.seed}an`) > 0.4) k.cyl("gloss", t.w * 0.1, t.h + 9, 0, 0.16, 12, IRON);
  });
};

// ------------------------------------------------------------------ the street
const tree = (k: Kit, x: number, z: number, seed: string) => {
  const s = 0.85 + 0.4 * random(`${seed}s`);
  k.box("matte", x, G + 0.2, z, 1.5, 0.08, 1.5, "#5A4634");
  k.cyl("matte", x, G + 1.6 * s, z, 0.16 * s, 3.2 * s, "#6A4A30");
  const greens = ["#3E9A48", "#4CB050", "#2E8540"];
  [[0, 4.1, 0, 1.6], [0.9, 3.6, 0.3, 1.15], [-0.8, 3.7, -0.4, 1.2], [0.2, 4.9, -0.3, 1.05]].forEach(([dx, dy, dz, r], i) => k.add("matte", BALL, [x + dx * s, G + dy * s, z + dz * s], [r * s, r * s * 0.9, r * s], greens[(i + Math.floor(random(seed) * 3)) % 3]));
};
const lamp = (k: Kit, x: number, z: number, side: number) => {
  k.cyl("gloss", x, G + 0.3, z, 0.22, 0.6, IRON);
  k.cyl("gloss", x, G + 3.6, z, 0.09, 7.2, IRON);
  k.add("gloss", CYL, [x - side * 1.0, G + 7.15, z], [0.06, 2.0, 0.06], IRON, [0, 0, Math.PI / 2]);
  k.box("gloss", x - side * 1.9, G + 7.08, z, 0.9, 0.16, 0.36, IRON);
  k.box("lit", x - side * 1.9, G + 6.98, z, 0.7, 0.06, 0.26, "#FFE2A8");
};
/** The lamps along the avenue (the first of them get a halo at night). */
const LAMPS: V3[] = [];
const street = (k: Kit) => {
  const ASPH = "#454850";
  const WALK = "#BDB8AE";
  const CURB = "#8F8C86";
  k.box("matte", 0, G - 0.5, -150, 900, 1, 900, ASPH);
  // pavements: both sides of the avenue, both sides of the cross streets
  const walk = (x0: number, x1: number, z0: number, z1: number) => {
    k.box("matte", (x0 + x1) / 2, G + 0.09, (z0 + z1) / 2, Math.abs(x1 - x0), 0.18, Math.abs(z1 - z0), WALK);
    k.box("matte", (x0 + x1) / 2, G + 0.07, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.3, 0.14, Math.abs(z1 - z0) + 0.3, CURB);
  };
  for (const sd of [-1, 1]) {
    walk(sd * 7, sd * 11, -89, -27);
    walk(sd * 7, sd * 11, -172, -103);
    walk(sd * 11, sd * 120, -13, -9);
    walk(sd * 11, sd * 120, -27, -23);
    walk(sd * 11, sd * 120, -93, -89);
    walk(sd * 11, sd * 120, -103, -99);
  }
  walk(-11, 11, -13, -9);
  walk(-60, 60, -176, -172);
  // paint on the road
  const YEL = "#E8B820";
  const WHT = "#ECECEC";
  for (const sd of [-1, 1]) k.box("matte", sd * 0.17, G + 0.012, -100, 0.14, 0.02, 140, YEL);
  for (let z = -34; z > -168; z -= 9) if (z > -88 || z < -106) for (const sd of [-1, 1]) k.box("matte", sd * 3.5, G + 0.012, z, 0.13, 0.02, 3.2, WHT);
  for (let x = -110; x < 110; x += 9) if (Math.abs(x) > 12) for (const z of [-18, -96]) k.box("matte", x, G + 0.012, z, 3.2, 0.02, 0.13, YEL);
  // zebra crossings at both junctions
  for (const zc of [-30, -86.5, -105.5]) for (let x = -6.4; x <= 6.4; x += 1.05) k.box("matte", x, G + 0.014, zc, 0.55, 0.02, 3.0, WHT);
  for (const sd of [-1, 1]) for (let z = -22.3; z <= -13.6; z += 1.05) k.box("matte", sd * 9.2, G + 0.014, z, 2.6, 0.02, 0.55, WHT);
  for (const z of [-32.2, -84.2, -107.8]) k.box("matte", 3.5, G + 0.012, z, 6.6, 0.02, 0.4, WHT);
  k.cyl("gloss", -2.2, G + 0.012, -52, 0.5, 0.02, "#2C2E36");
  k.cyl("gloss", 3.1, G + 0.012, -121, 0.5, 0.02, "#2C2E36");
  // lamps, trees, hydrants, bins, mailboxes
  for (const sd of [-1, 1])
    for (let z = -36, i = 0; z > -170; z -= 12, i++) {
      if (z < -88 && z > -104) continue;
      if (i % 2 === 0) {
        lamp(k, sd * 7.7, z, sd);
        LAMPS.push([sd * 5.8, G + 6.9, z]);
      } else tree(k, sd * 8.3, z, `tr${sd}${i}`);
    }
  for (const sd of [-1, 1]) {
    for (let x = 18; x < 100; x += 14) tree(k, sd * x, -11.6, `tc${sd}${x}`);
    k.cyl("gloss", sd * 7.9, G + 0.55, -41, 0.17, 0.75, "#D03028");
    k.add("gloss", BALL, [sd * 7.9, G + 0.98, -41], [0.19, 0.16, 0.19], "#D03028");
    k.box("gloss", sd * 8.4, G + 0.85, -67, 0.6, 1.3, 0.55, "#2A5AB0");
    k.cyl("gloss", sd * 8.2, G + 0.62, -112, 0.3, 0.9, "#3A6A48");
    // traffic lights at the near junction: a post, an arm over the road, the signal
    k.cyl("gloss", sd * 7.5, G + 3.2, -27.6, 0.1, 6.4, IRON);
    k.add("gloss", CYL, [sd * 5.0, G + 6.3, -27.6], [0.07, 5.0, 0.07], IRON, [0, 0, Math.PI / 2]);
    k.box("gloss", sd * 3.0, G + 5.75, -27.6, 0.42, 1.2, 0.36, "#E0B020");
    [["#FF3A2A", 0.36], ["#4A3A10", 0], ["#0E3A1E", -0.36]].forEach(([c, dy]) => k.box("glow", sd * 3.0, G + 5.75 + (dy as number), -27.4, 0.22, 0.22, 0.04, c as string));
  }
};

// ------------------------------------------------------------------ the whole city, built once
type Geos = Record<Bucket, THREE.BufferGeometry | null>;
let CITY: Geos | null = null;
const WALLS = ["#C2553A", "#D8794A", "#E8D5B0", "#2FA69A", "#8E3B2E", "#D9A441", "#7C8FB8", "#CDD2DA", "#B5533C", "#E2B58A", "#D46A6A", "#5E9BC8"];
const TRIMS = ["#F4ECD8", "#FFF4DC", "#B89A78", "#FFFFFF", "#F0DCC0", "#FFF6DC", "#F2F2F2", "#8E96A4", "#F4ECD8", "#FFFFFF", "#FFF0E4", "#FFFFFF"];
const buildCity = (): Geos => {
  const k = new Kit();
  LAMPS.length = 0;
  street(k);
  // the building we stand on, and its neighbours along the cross street
  building(k, { x: 0, z: 0, w: 16, d: 14, h: 30, wall: "#C96A45", trim: "#F4ECD8", seed: "home", faces: ["+z", "-z", "+x", "-x"], full: true, shop: true, escape: "-z", props: false });
  building(k, { x: -19.5, z: -0.5, w: 21, d: 15, h: 26.5, wall: "#E8D5B0", trim: "#B89A78", seed: "nbL", faces: ["+z", "-z", "+x"], full: true, shop: true, escape: "-z" });
  building(k, { x: -42, z: -1, w: 22, d: 16, h: 38, wall: "#7C8FB8", trim: "#F2F2F2", seed: "nbL2", faces: ["+z", "-z", "+x"], full: true, shop: true });
  building(k, { x: 19.5, z: -0.5, w: 21, d: 15, h: 28, wall: "#2FA69A", trim: "#FFFFFF", seed: "nbR", faces: ["+z", "-z", "-x"], full: true, shop: true });
  building(k, { x: 42, z: -1, w: 22, d: 16, h: 24, wall: "#D9A441", trim: "#FFF6DC", seed: "nbR2", faces: ["+z", "-z", "-x"], full: true, shop: true, escape: "-z" });
  // the avenue: two rows of buildings each side of it, in two blocks
  const rows: [number, number, number[], number[]][] = [
    [-27, -89, [29, 41, 27, 46], [32, 26, 44, 31]],
    [-103, -172, [52, 38, 60, 44], [44, 66, 36, 56]],
  ];
  rows.forEach(([z0, z1, hl, hr], bi) => {
    for (const sd of [-1, 1]) {
      const hs = sd < 0 ? hl : hr;
      const len = Math.abs(z1 - z0);
      let z = z0;
      hs.forEach((h, i) => {
        const fr = (len / hs.length) * (0.82 + 0.36 * random(`fr${bi}${sd}${i}`));
        const front = i === hs.length - 1 ? Math.abs(z1 - z) : fr;
        const depth = 22 + 6 * random(`dp${bi}${sd}${i}`);
        const ci = Math.floor(random(`col${bi}${sd}${i}`) * WALLS.length);
        building(k, { x: sd * (11 + depth / 2), z: z - front / 2, w: depth, d: front - 0.3, h, wall: WALLS[(ci + i * 5 + (sd > 0 ? 3 : 0)) % WALLS.length], trim: TRIMS[(ci + i * 5 + (sd > 0 ? 3 : 0)) % TRIMS.length], seed: `av${bi}${sd}${i}`, faces: sd < 0 ? ["+z", "+x", "-z"] : ["+z", "-x", "-z"], full: true, shop: true, escape: random(`es${bi}${sd}${i}`) > 0.45 ? (sd < 0 ? "+x" : "-x") : undefined });
        z -= front;
      });
    }
  });
  // behind them: taller stone towers, then glass
  const TW = ["#D8C8A8", "#C9CED6", "#B8A088", "#E4D8C4", "#A8B4C8", "#C8B4A0"];
  for (let i = 0; i < 22; i++) {
    const sd = i % 2 ? 1 : -1;
    const x = sd * (52 + random(`tx${i}`) * 46);
    const z = -30 - random(`tz${i}`) * 190 + (i < 4 ? 26 : 0);
    const h = 58 + random(`th${i}`) * 70;
    const w = 16 + random(`tw${i}`) * 10;
    if (i % 3 === 0) glassTower(k, { x, z, w, d: w * 0.9, h: h * 1.15, tint: ["#DCEBFF", "#C8F0F0", "#E8E8FF"][i % 3], frame: ["#E8EEF6", "#39475E", "#F4F4F4"][(i / 3) % 3 | 0], seed: `gt${i}` });
    else building(k, { x, z, w, d: w * (0.8 + 0.3 * random(`td${i}`)), h, wall: TW[i % TW.length], trim: shade(TW[i % TW.length], 1.12), seed: `tw${i}`, tier: 14 + random(`tt${i}`) * 22, lit: 0.22 });
  }
  // the far skyline, hazy
  for (let i = 0; i < 46; i++) {
    const az = -78 + (156 * i) / 45 + (random(`fa${i}`) - 0.5) * 3;
    const dd = 250 + random(`fd${i}`) * 170;
    const a = (az * Math.PI) / 180;
    const x = Math.sin(a) * dd;
    const z = -Math.cos(a) * dd - 20;
    if (Math.abs(x) < 34 && z > -260) continue;
    const h = 70 + random(`fh${i}`) * 120;
    const w = 20 + random(`fw${i}`) * 16;
    if (i % 2) glassTower(k, { x, z, w, d: w, h, tint: ["#DCEBFF", "#C8F0F0", "#F0F0FF"][i % 3], frame: ["#E8EEF6", "#39475E", "#F4F4F4"][i % 3], seed: `fg${i}` });
    else building(k, { x, z, w, d: w, h, wall: TW[i % TW.length], trim: shade(TW[i % TW.length], 1.1), seed: `fs${i}`, tier: 20 + random(`ft${i}`) * 30, lit: 0.2, faces: ["+z", x > 0 ? "-x" : "+x"] });
  }
  // the Baxter Building closes the avenue: white stone and blue glass, stepped at the top
  const BW = "#EEF2F8";
  building(k, { x: 0, z: -190, w: 52, d: 30, h: 18, wall: "#D6DCE8", trim: "#FFFFFF", seed: "bxp", faces: ["+z", "+x", "-x"], full: true, shop: true, props: false, lit: 0.5 });
  building(k, { x: 0, z: -191, w: 32, d: 26, h: 112, wall: BW, trim: "#FFFFFF", seed: "bx", faces: ["+z", "+x", "-x"], props: false, lit: 0.4 });
  k.at(0, G + 112, -191, 0, () => {
    k.box("matte", 0, 5, 0, 24, 10, 20, BW);
    onFace(k, "+z", 24, 20, (W) => facadeStrips(k, W, 10, { wall: BW, trim: "#FFFFFF", seed: "bxc", shop: false, escape: false, lit: 0.6 }, 1.5));
    k.box("matte", 0, 10.2, 0, 25, 0.5, 21, "#FFFFFF");
    k.box("matte", 0, 14, 0, 14, 7, 12, BW);
    k.box("matte", 0, 17.7, 0, 15, 0.5, 13, "#FFFFFF");
    k.cyl("gloss", 0, 30, 0, 0.3, 26, "#C8D0DC");
    k.add("glow", BALL, [0, 43.2, 0], [0.5, 0.5, 0.5], "#FF3A2A");
  });
  // a blank panel behind the 4 so no window shows through
  // (a deep box out to just behind the disc, so the 4 sits on it from any angle instead of floating in front of the wall)
  k.box("matte", BAX_FOUR[0], BAX_FOUR[1], -176.55, 19, 19, 3.1, BW);
  return k.build();
};

// ------------------------------------------------------------------ sky, light, materials
const VSKY = `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const cloudSky = (hor: string, mid: string, top: string, lit: string, shadeC: string, cover: number) =>
  new THREE.ShaderMaterial({
    vertexShader: VSKY,
    fragmentShader: `varying vec3 vP;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5; float s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
    void main() {
      vec3 d = normalize(vP);
      float y = d.y;
      vec3 hor = vec3(${hor}); vec3 mid = vec3(${mid}); vec3 top = vec3(${top});
      vec3 c = y < 0.0 ? hor * 0.94 : mix(mix(hor, mid, smoothstep(0.0, 0.24, y)), top, smoothstep(0.18, 0.85, y));
      if (y > 0.0) {
        vec2 uv = d.xz / (y + 0.16) * 1.15;
        float n = fbm(uv * vec2(0.7, 1.25) + vec2(3.1, 1.7));
        float cov = smoothstep(0.55, 0.68, n) * smoothstep(0.015, 0.16, y) * (1.0 - 0.75 * smoothstep(0.45, 0.9, y)) * ${cover.toFixed(2)};
        float body = fbm(uv * 2.6 + 5.0);
        vec3 cc = mix(vec3(${shadeC}), vec3(${lit}), smoothstep(0.25, 0.75, body + 1.6 * (n - 0.56)));
        c = mix(c, cc, cov);
      }
      gl_FragColor = vec4(c, 1.0);
    }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
const SKY_GEO = new THREE.SphereGeometry(420, 48, 24);
type Look = { sky: THREE.ShaderMaterial; hemi: [string, string, number]; sun: V3; sunColor: string; sunK: number; env: number };
let LOOKS: Record<NycTime, Look> | null = null;
const looks = () =>
  (LOOKS ??= {
    day: { sky: cloudSky("0.76, 0.88, 1.0", "0.28, 0.58, 0.98", "0.05, 0.30, 0.86", "1.0, 1.0, 1.0", "0.80, 0.87, 0.98", 1), hemi: ["#BCD8FF", "#9A8470", 0.55], sun: [-0.55, 0.7, 0.46], sunColor: "#FFF0D0", sunK: 4.8, env: 0.6 },
    dawn: { sky: cloudSky("1.0, 0.66, 0.38", "0.86, 0.60, 0.74", "0.30, 0.38, 0.80", "1.0, 0.80, 0.62", "0.74, 0.48, 0.66", 1), hemi: ["#C8B4E8", "#5A5478", 0.62], sun: [-0.5, 0.2, -0.62], sunColor: "#FFB070", sunK: 5.0, env: 0.6 },
    night: { sky: cloudSky("0.12, 0.21, 0.48", "0.05, 0.09, 0.27", "0.015, 0.025, 0.10", "0.20, 0.27, 0.50", "0.07, 0.11, 0.28", 0.55), hemi: ["#5C7CCC", "#0C1428", 0.6], sun: [0.3, 0.8, -0.35], sunColor: "#9AB8FF", sunK: 1.25, env: 0.6 },
  });
const brickTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 256;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#D9C6B0";
    g.fillRect(0, 0, 512, 256);
    for (let j = 0; j < 8; j++)
      for (let i = -1; i < 8; i++) {
        const v = 0.84 + 0.3 * random(`bk${i}_${j}`);
        g.fillStyle = `rgb(${Math.round(196 * v)}, ${Math.round(100 * v)}, ${Math.round(66 * v)})`;
        g.fillRect(i * 64 + (j % 2) * 32 + 3, j * 32 + 3, 58, 26);
      }
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
})();
const tarTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const cv = document.createElement("canvas");
    cv.width = cv.height = 512;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#8E8C92";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const v = random(`tar${i}`);
      g.fillStyle = v > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(30,30,40,0.14)";
      g.fillRect(random(`tx${i}`) * 512, random(`ty${i}`) * 512, 2 + v * 3, 2 + v * 3);
    }
    g.strokeStyle = "rgba(40,40,52,0.5)";
    g.lineWidth = 5;
    for (const y of [0, 256]) {
      g.beginPath();
      g.moveTo(0, y + 2);
      g.lineTo(512, y + 2);
      g.stroke();
    }
    g.fillStyle = "rgba(50,50,64,0.07)";
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(random(`sx${i}`) * 512, random(`sy${i}`) * 512, 30 + random(`sr${i}`) * 60, 18 + random(`sq${i}`) * 30, random(`sa${i}`) * 3, 0, Math.PI * 2);
      g.fill();
    }
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 3.5);
    t.anisotropy = 8;
    return t;
  };
})();
const bugleTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const cv = document.createElement("canvas");
    cv.width = 1024;
    cv.height = 448;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#FBF6E8";
    g.fillRect(0, 0, 1024, 448);
    g.fillStyle = "#14121A";
    g.textAlign = "center";
    g.font = "900 150px Georgia, 'Times New Roman', serif";
    g.fillText("DAILY BUGLE", 512, 170);
    g.fillRect(40, 200, 944, 10);
    g.fillStyle = "#C8202A";
    g.fillRect(40, 232, 944, 170);
    g.fillStyle = "#FFFFFF";
    g.font = "900 84px Arial, Helvetica, sans-serif";
    g.fillText("SPIDER-MAN:", 512, 310);
    g.font = "900 62px Arial, Helvetica, sans-serif";
    g.fillText("THREAT OR MENACE?", 512, 380);
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
})();
const std = (color: string, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
type Mats = ReturnType<typeof makeMats>;
const makeMats = (night: boolean) => {
  const brick = brickTex().clone();
  brick.repeat.set(5, 0.5);
  brick.needsUpdate = true;
  const brickHut = brickTex().clone();
  brickHut.repeat.set(1.3, 1.4);
  brickHut.needsUpdate = true;
  const glass = std(night ? "#243456" : "#7FA9DC", 0.1, 0.92, { vertexColors: true, envMapIntensity: night ? 1.6 : 1.5 });
  return {
    matte: std("#FFFFFF", 0.88, 0, { vertexColors: true }),
    gloss: std("#FFFFFF", 0.32, 0.25, { vertexColors: true }),
    glass,
    lit: night ? new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFFFFF").multiplyScalar(1.7), vertexColors: true, toneMapped: false }) : std("#7FA9DC", 0.1, 0.92, { envMapIntensity: 1.5 }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFFFFF").multiplyScalar(night ? 2.2 : 1.3), vertexColors: true, toneMapped: false }),
    roof: std("#FFFFFF", 0.95, 0, { map: tarTex() }),
    brick: std("#FFFFFF", 0.9, 0, { map: brick }),
    brickHut: std("#FFFFFF", 0.9, 0, { map: brickHut }),
    stone: std("#E6DCC8", 0.8),
    iron: std("#2A2C36", 0.5, 0.6),
    steel: std("#C6CCD6", 0.32, 0.8),
    louvre: std("#6F7786", 0.75, 0.15), // matte mid grey: no sparkle, low contrast against the casing
    wood: std("#A8703F", 0.85),
    woodDk: std("#7A5230", 0.85),
    door: std("#3E6A5C", 0.6, 0.2),
    puddle: std("#3A4250", 0.03, 1.0, { envMapIntensity: 1.5 }),
    pane: std("#CFE6FF", 0.05, 1.0, { envMapIntensity: 1.4 }),
    bird: std("#7E8494", 0.7),
    wing: std("#8A90A0", 0.7, 0, { side: THREE.DoubleSide }),
    birdDk: std("#4A4E5C", 0.7),
    beak: std("#E8A030", 0.6),
    bugle: new THREE.MeshBasicMaterial({ map: bugleTex(), toneMapped: false, color: new THREE.Color("#FFFFFF").multiplyScalar(night ? 0.9 : 1.0) }),
    tyre: std("#1A1A20", 0.8),
    carGlass: std("#1E2A3A", 0.06, 0.9),
    head: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFF4D0").multiplyScalar(night ? 2.6 : 1.2), toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FF2A1A").multiplyScalar(night ? 2.2 : 1.0), toneMapped: false }),
    taxiSign: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFE680").multiplyScalar(night ? 2.0 : 1.1), toneMapped: false }),
  };
};
let MD: Mats | null = null;
let MN: Mats | null = null;
const mats = (night: boolean) => (night ? (MN ??= makeMats(true)) : (MD ??= makeMats(false)));
const paints = new Map<string, THREE.MeshStandardMaterial>();
const paint = (c: string) => {
  let m = paints.get(c);
  if (!m) paints.set(c, (m = std(c, 0.22, 0.35, { envMapIntensity: 1.3 })));
  return m;
};

/** The sun (or the moon): one hard light whose shadow box sits round `focus`. */
const Sun: React.FC<{ dir: V3; focus: V3; color: string; k: number; size: number }> = ({ dir, focus, color, k, size }) => {
  const ref = useRef<THREE.DirectionalLight>(null);
  const fc = useRef(focus);
  fc.current = focus;
  useFrame(() => {
    const l = ref.current;
    if (!l) return;
    l.target.position.set(...fc.current);
    l.target.updateMatrixWorld();
  }, -4);
  const n = Math.hypot(...dir);
  return (
    <directionalLight ref={ref} position={[focus[0] + (dir[0] / n) * 130, focus[1] + (dir[1] / n) * 130, focus[2] + (dir[2] / n) * 130]} intensity={k} color={color} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.06}>
      <orthographicCamera attach="shadow-camera" args={[-size, size, size, -size, 1, 300]} />
    </directionalLight>
  );
};

// ------------------------------------------------------------------ things that move
const WHEELS = (() => {
  const gs = [[-0.92, 1.38], [0.92, 1.38], [-0.92, -1.38], [0.92, -1.38]].map(([x, z]) => {
    const g = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14);
    g.rotateZ(Math.PI / 2);
    g.translate(x, 0.36, z);
    return g;
  });
  return mergeGeometries(gs, false)!;
})();
const Car: React.FC<{ at: V3; ry?: number; color: string; taxi?: boolean; night: boolean }> = ({ at, ry = 0, color, taxi = false, night }) => {
  const M = mats(night);
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <mesh position={[0, 0.66, 0]} geometry={rbox(1.9, 0.72, 4.4, 0.26)} material={paint(color)} castShadow receiveShadow />
      <mesh position={[0, 1.24, -0.2]} geometry={rbox(1.66, 0.62, 2.3, 0.24)} material={M.carGlass} castShadow />
      <mesh position={[0, 1.57, -0.2]} geometry={rbox(1.5, 0.06, 1.9, 0.02)} material={paint(color)} />
      <mesh geometry={WHEELS} material={M.tyre} castShadow />
      {[-0.62, 0.62].map((x) => (
        <React.Fragment key={x}>
          <mesh position={[x, 0.72, 2.2]} geometry={rbox(0.4, 0.18, 0.06, 0.02)} material={M.head} />
          <mesh position={[x, 0.76, -2.2]} geometry={rbox(0.42, 0.14, 0.06, 0.02)} material={M.tail} />
        </React.Fragment>
      ))}
      {taxi ? <mesh position={[0, 1.7, -0.2]} geometry={rbox(0.7, 0.2, 0.28, 0.04)} material={M.taxiSign} /> : null}
      {night ? <Flare at={[0, 0.75, 2.6]} size={3.4} color="#FFF0C8" power={1.6} k={0.55} /> : null}
      {night ? <Flare at={[0, 0.78, -2.5]} size={2.2} color="#FF3A2A" power={1.4} k={0.5} /> : null}
    </group>
  );
};
const CAR_COLORS = ["#F2C21A", "#C8202A", "#2A62C8", "#F2C21A", "#ECECEC", "#1E9A8A", "#F2C21A", "#E8732A", "#2C2E38", "#F2C21A", "#7A3FA0", "#3AA85A"];
const BALL_GEO = new THREE.SphereGeometry(1, 14, 10);
const WING = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.05);
  s.quadraticCurveTo(0.14, 0.09, 0.3, 0.0);
  s.quadraticCurveTo(0.16, -0.06, 0, -0.05);
  const g = new THREE.ShapeGeometry(s, 6);
  g.rotateX(-Math.PI / 2);
  return g;
})();
/** A pigeon. Perched it bobs its head; from `fly` = 0 it beats its wings and goes. */
export const Pigeon: React.FC<{ at: V3; ry?: number; frame: number; fly?: number; dir?: V3; night?: boolean; seed?: number }> = ({ at, ry = 0, frame, fly = -1, dir = [-0.5, 0.5, -0.7], night = false, seed = 0 }) => {
  const M = mats(night);
  const t = Math.max(0, fly);
  const up = fly >= 0;
  const k = up ? 1 - Math.exp(-t / 5) : 0;
  const pos: V3 = [at[0] + dir[0] * t * 0.3 * k, at[1] + dir[1] * t * 0.3 * k + (up ? 0.25 * Math.min(1, t / 3) : 0), at[2] + dir[2] * t * 0.3 * k];
  const step = Math.floor(frame / 3 + seed * 1.7);
  const bob = up ? 0 : (step % 4 === 0 ? 0.035 : 0) + (step % 11 === 5 ? -0.03 : 0);
  const flap = up ? Math.sin(t * 2.2 + seed) : 0;
  return (
    <group position={pos} rotation={[0, up ? Math.atan2(dir[0], dir[2]) : ry, 0]}>
      <mesh geometry={BALL_GEO} material={M.bird} position={[0, 0.12, 0]} scale={[0.085, 0.09, 0.15]} rotation={[up ? 0 : -0.35, 0, 0]} castShadow />
      <mesh geometry={BALL_GEO} material={M.birdDk} position={[0, 0.235 + (up ? -0.05 : 0), 0.105 + bob]} scale={0.05} castShadow />
      <mesh material={M.beak} position={[0, 0.23 + (up ? -0.05 : 0), 0.165 + bob]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.014, 0.045, 6]} />
      </mesh>
      <mesh geometry={BOX} material={M.birdDk} position={[0, 0.1, -0.16]} scale={[0.07, 0.015, 0.1]} rotation={[up ? 0 : 0.3, 0, 0]} />
      {up
        ? [-1, 1].map((sd) => (
            <mesh key={sd} geometry={WING} material={M.wing} position={[sd * 0.05, 0.15, 0]} rotation={[0, 0, sd * (0.2 + 0.9 * flap)]} scale={[sd * 1.25, 1, 1.5]} />
          ))
        : null}
    </group>
  );
};

export type NycProps = {
  frame: number;
  time?: NycTime;
  /** The middle of the sharp shadows (keep it still during a shot). */
  focus?: V3;
  /** Half the width of the shadow box in metres: small = crisp shadows near the cast, big = the whole canyon. */
  shadow?: number;
  /** The frame the traffic starts from. */
  t0?: number;
  /** The frame the pigeons take off (he lands). */
  scare?: number;
  /** No rooftop clutter where the cast walks. */
  birds?: boolean;
};
/** New York round a rooftop. The roof is y = 0, 16 m wide (x) and 14 m deep (z); the camera looks at it from +z, and
 *  past it down an avenue (-z) to the Baxter Building. */
export const NYC: React.FC<NycProps> = ({ frame, time = "day", focus = [0, 0, 0], shadow = 26, t0 = 0, scare = 1e9, birds = true }) => {
  const night = time === "night";
  const L = looks()[time];
  const M = mats(night);
  const geo = (CITY ??= buildCity());
  const FM = labMats();
  const t = frame - t0;
  const cars = useMemo(() => {
    const out: { lane: number; z: number; v: number; c: string; taxi: boolean }[] = [];
    // two lanes toward us (x < 0) queueing at the light, two lanes driving away
    [-5.25, -1.75].forEach((lane, li) => {
      for (let i = 0; i < 6; i++) out.push({ lane, z: -34 - i * (7.5 + 2 * random(`cq${li}${i}`)) - (i > 2 ? 14 + 20 * random(`cg${li}${i}`) : 0), v: i > 2 ? 0.2 : 0, c: CAR_COLORS[(i * 3 + li * 5) % CAR_COLORS.length], taxi: (i * 3 + li * 5) % 3 === 0 });
    });
    [1.75, 5.25].forEach((lane, li) => {
      for (let i = 0; i < 5; i++) out.push({ lane, z: -36 - i * 22 - 14 * random(`ca${li}${i}`), v: -(0.22 + 0.08 * random(`cv${li}${i}`)), c: CAR_COLORS[(i * 5 + li * 7 + 1) % CAR_COLORS.length], taxi: (i * 5 + li * 7 + 1) % 3 === 0 });
    });
    return out;
  }, []);
  const turbine = frame * 0.35;
  const sunAt: V3 = [L.sun[0] * 380, L.sun[1] * 380, L.sun[2] * 380];
  return (
    <>
      <mesh geometry={SKY_GEO} material={L.sky} />
      <SkyEnv material={L.sky} name={`nyc-${time}`} intensity={L.env} />
      <hemisphereLight args={L.hemi} />
      <Sun dir={L.sun} focus={focus} color={L.sunColor} k={L.sunK} size={shadow} />
      {time === "dawn" ? <Flare at={sunAt} size={150} color="#FFC890" power={2.6} k={0.9} /> : null}
      {time === "dawn" ? <Flare at={sunAt} size={46} color="#FFF0D8" power={4} k={1} /> : null}
      {(["matte", "gloss", "glass", "lit", "glow"] as Bucket[]).map((b) => (geo[b] ? <mesh key={b} geometry={geo[b]!} material={M[b]} castShadow={b === "matte" || b === "gloss"} receiveShadow={b !== "glow" && b !== "lit"} /> : null))}
      {/* the 4 on the Baxter Building: the same disc as the one on Reed's wall */}
      <mesh position={[BAX_FOUR[0], BAX_FOUR[1], BAX_FOUR[2] - 0.2]} material={FM.trim}>
        <circleGeometry args={[BAX_FOUR_R * 1.137, 64]} />
      </mesh>
      <mesh position={BAX_FOUR} material={FM.four}>
        <circleGeometry args={[BAX_FOUR_R, 64]} />
      </mesh>
      {night ? <Flare at={[BAX_FOUR[0], BAX_FOUR[1], BAX_FOUR[2] + 2]} size={46} color="#BFD8FF" power={1.2} k={0.5} /> : null}
      {night ? LAMPS.slice(0, 14).map((p, i) => <Flare key={i} at={p} size={9} color="#FFD9A0" power={1.6} k={0.7} />) : null}
      {/* traffic */}
      {cars.map((c, i) => {
        const z = c.v > 0 ? Math.min(c.z + c.v * t, -34 - (i % 6) * 7.5) : c.z + c.v * t;
        return <Car key={i} at={[c.lane, G, z]} ry={c.v >= 0 && c.lane < 0 ? 0 : Math.PI} color={c.c} taxi={c.taxi} night={night} />;
      })}
      {[-40, -58, -30, 34, 52, 76].map((x, i) => (
        <Car key={`x${i}`} at={[x + (i % 2 ? 1 : -1) * 0.16 * t, G, i % 2 ? -15.5 : -20.5]} ry={i % 2 ? Math.PI / 2 : -Math.PI / 2} color={CAR_COLORS[(i * 4 + 2) % CAR_COLORS.length]} taxi={i % 3 === 1} night={night} />
      ))}
      {/* ---- the roof we stand on: tar, a brick parapet with a stone coping, and everything a roof collects */}
      <mesh position={[0, -0.02, 0]} geometry={rbox(15.6, 0.1, 13.6, 0.02)} material={M.roof} receiveShadow />
      {[-1, 1].map((sd) => (
        <React.Fragment key={`pp${sd}`}>
          <mesh position={[sd * 7.78, 0.46, -0.2]} rotation={[0, Math.PI / 2, 0]} geometry={rbox(13.6, 0.92, 0.42, 0.03)} material={M.brick} castShadow receiveShadow />
          <mesh position={[sd * 7.78, 0.96, -0.2]} geometry={rbox(0.6, 0.1, 13.8, 0.03)} material={M.stone} castShadow />
        </React.Fragment>
      ))}
      <mesh position={[0, 0.46, -6.78]} geometry={rbox(16, 0.92, 0.42, 0.03)} material={M.brick} castShadow receiveShadow />
      <mesh position={[0, 0.96, -6.78]} geometry={rbox(16.2, 0.1, 0.6, 0.03)} material={M.stone} castShadow />
      {/* the stair hut: brick, a green door, a lamp over it, an aerial */}
      <group position={[-4.6, 0, -2.4]}>
        <mesh position={[0, 1.3, 0]} geometry={rbox(2.4, 2.6, 2.2, 0.04)} material={M.brickHut} castShadow receiveShadow />
        <mesh position={[0, 2.66, 0.05]} rotation={[0.06, 0, 0]} geometry={rbox(2.7, 0.14, 2.5, 0.03)} material={M.iron} castShadow />
        <mesh position={[0.3, 1.05, 1.11]} geometry={rbox(0.95, 2.05, 0.07, 0.02)} material={M.door} />
        <mesh position={[0.62, 1.05, 1.16]} geometry={BALL_GEO} material={M.steel} scale={0.045} />
        <mesh position={[0.3, 2.3, 1.2]} geometry={rbox(0.26, 0.14, 0.2, 0.04)} material={night ? M.head : M.steel} />
        {night ? <pointLight position={[0.3, 2.1, 1.6]} color="#FFD9A0" intensity={9} distance={7} decay={1.6} /> : null}
        {night ? <Flare at={[0.3, 2.25, 1.35]} size={1.6} color="#FFD9A0" power={1.6} k={0.7} /> : null}
        <mesh position={[-0.7, 4.4, -0.5]} material={M.iron} castShadow>
          <cylinderGeometry args={[0.03, 0.05, 3.6, 6]} />
        </mesh>
        {[3.6, 4.4, 5.2, 5.8].map((y, i) => (
          <mesh key={y} position={[-0.7, y, -0.5]} rotation={[0, 0.4, Math.PI / 2]} material={M.iron} castShadow>
            <cylinderGeometry args={[0.015, 0.015, 1.3 - i * 0.22, 4]} />
          </mesh>
        ))}
      </group>
      {/* the water tank: planks, iron bands, a cone on top, a ladder, on steel legs */}
      <group position={[3.2, 0, -4.4]}>
        {[[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].map(([x, z], i) => (
          <mesh key={i} position={[x, 1.5, z]} material={M.iron} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 3, 8]} />
          </mesh>
        ))}
        {[[0, -0.9, 0], [0, 0.9, 0], [-0.9, 0, Math.PI / 2], [0.9, 0, Math.PI / 2]].map(([x, z, r], i) => (
          <mesh key={`x${i}`} position={[x, 1.5, z]} rotation={[r ? 0.9 : 0, 0, r ? 0 : 0.9]} material={M.iron} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 2.5, 6]} />
          </mesh>
        ))}
        <mesh position={[0, 3.1, 0]} geometry={rbox(2.4, 0.15, 2.4, 0.03)} material={M.iron} castShadow />
        <mesh position={[0, 4.45, 0]} material={M.wood} castShadow receiveShadow>
          <cylinderGeometry args={[1.25, 1.3, 2.6, 28]} />
        </mesh>
        {[3.5, 4.1, 4.8, 5.4].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.iron}>
            <torusGeometry args={[1.29, 0.03, 6, 32]} />
          </mesh>
        ))}
        <mesh position={[0, 6.15, 0]} material={M.woodDk} castShadow>
          <coneGeometry args={[1.42, 0.9, 28]} />
        </mesh>
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 2.6, 1.34]} material={M.iron} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 5.2, 5]} />
          </mesh>
        ))}
        {[0.4, 1.0, 1.6, 2.2, 2.8, 3.4, 4.0, 4.6].map((y) => (
          <mesh key={y} position={[0, y, 1.34]} rotation={[0, 0, Math.PI / 2]} material={M.iron}>
            <cylinderGeometry args={[0.015, 0.015, 0.4, 4]} />
          </mesh>
        ))}
      </group>
      {/* air conditioners, a pipe run along the back wall */}
      {[[-1.6, -5.2], [0.2, -5.4]].map(([x, z], i) => (
        <group key={`ac${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.5, 0]} geometry={rbox(1.4, 1.0, 1.0, 0.05)} material={M.steel} castShadow receiveShadow />
          <mesh position={[0, 1.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.iron}>
            <circleGeometry args={[0.36, 20]} />
          </mesh>
          <mesh position={[0, 1.04, 0]} rotation={[0, turbine + i, 0]} geometry={rbox(0.66, 0.02, 0.09, 0.01)} material={M.steel} />
          {[0.3, 0.5, 0.7].map((y) => (
            <mesh key={y} position={[0, y, 0.54]} geometry={rbox(1.1, 0.11, 0.08, 0.02)} material={M.louvre} />
          ))}
        </group>
      ))}
      <mesh position={[-0.6, 0.18, -6.3]} rotation={[0, 0, Math.PI / 2]} material={M.steel} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 9, 8]} />
      </mesh>
      {/* a skylight, a chimney, two spinning vents, a satellite dish, a puddle that holds the sky */}
      <group position={[6.0, 0, -1.2]}>
        <mesh position={[0, 0.2, 0]} geometry={rbox(1.7, 0.4, 2.5, 0.03)} material={M.stone} castShadow receiveShadow />
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.4, 0.62, 0]} rotation={[0, 0, -sd * 0.6]} geometry={rbox(1.0, 0.04, 2.3, 0.01)} material={M.pane} />
        ))}
        <mesh position={[0, 0.9, 0]} geometry={rbox(0.06, 0.06, 2.4, 0.01)} material={M.iron} />
      </group>
      <group position={[6.5, 0, -5.5]}>
        <mesh position={[0, 1.2, 0]} geometry={rbox(0.95, 2.4, 0.95, 0.03)} material={M.brickHut} castShadow receiveShadow />
        <mesh position={[0, 2.45, 0]} geometry={rbox(1.1, 0.12, 1.1, 0.02)} material={M.stone} castShadow />
        {[-0.2, 0.22].map((x) => (
          <mesh key={x} position={[x, 2.75, 0]} material={M.woodDk} castShadow>
            <cylinderGeometry args={[0.13, 0.16, 0.5, 10]} />
          </mesh>
        ))}
      </group>
      {[[-2.5, -1.0], [1.7, -2.0]].map(([x, z], i) => (
        <group key={`v${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.35, 0]} material={M.steel} castShadow>
            <cylinderGeometry args={[0.14, 0.17, 0.7, 12]} />
          </mesh>
          <group position={[0, 0.84, 0]} rotation={[0, turbine * (i ? 1 : -1.3), 0]}>
            <mesh geometry={BALL_GEO} material={M.steel} scale={[0.3, 0.16, 0.3]} castShadow />
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <mesh key={j} position={[0.3 * Math.cos((j * Math.PI) / 3), -0.04, 0.3 * Math.sin((j * Math.PI) / 3)]} geometry={rbox(0.03, 0.2, 0.03, 0.005)} material={M.iron} />
            ))}
          </group>
        </group>
      ))}
      <group position={[-7.3, 0.98, 3.6]} rotation={[0, 0.7, 0]}>
        <mesh position={[0, 0.25, 0]} material={M.iron}>
          <cylinderGeometry args={[0.025, 0.025, 0.5, 6]} />
        </mesh>
        <mesh position={[0, 0.6, 0.06]} rotation={[-0.9, 0, 0]} geometry={BALL_GEO} material={M.steel} scale={[0.36, 0.36, 0.07]} castShadow />
      </group>
      {[[1.9, 0.75, 0.9, 0.6], [2.5, 0.4, 0.55, 0.42]].map(([x, z, rx, rz], i) => (
        <mesh key={`pd${i}`} position={[x, 0.034, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[rx, rz, 1]} material={M.puddle}>
          <circleGeometry args={[1, 28]} />
        </mesh>
      ))}
      {/* the Daily Bugle's billboard on the roof across the street */}
      <group position={BUGLE_AT} rotation={[0, -0.32, 0]}>
        <mesh geometry={rbox(11.6, 5.2, 0.24, 0.04)} material={M.iron} castShadow />
        <mesh position={[0, 0, 0.14]} material={M.bugle}>
          <planeGeometry args={[11.1, 4.8]} />
        </mesh>
        {[-4.4, 0, 4.4].map((x) => (
          <mesh key={x} position={[x, -4.4, -0.3]} material={M.iron} castShadow>
            <cylinderGeometry args={[0.12, 0.12, 4.2, 8]} />
          </mesh>
        ))}
        {[-4.4, 0, 4.4].map((x) => (
          <mesh key={`b${x}`} position={[x, -3.6, -1.2]} rotation={[0.55, 0, 0]} material={M.iron}>
            <cylinderGeometry args={[0.06, 0.06, 4.6, 6]} />
          </mesh>
        ))}
        {night ? [-3.6, 0, 3.6].map((x) => <Flare key={`f${x}`} at={[x, 2.9, 1.2]} size={5} color="#FFF0D0" power={1.5} k={0.6} />) : null}
      </group>
      {/* pigeons: they go when he lands */}
      {birds
        ? ([
            [[-1.2, 1.01, -6.75], 0.3, [-0.6, 0.55, -0.6]],
            [[-0.75, 1.01, -6.8], -0.5, [-0.2, 0.6, -0.8]],
            [[1.0, 1.01, -6.72], 2.6, [0.5, 0.5, -0.7]],
            [[5.3, 1.01, -6.76], 0.9, [0.7, 0.45, -0.5]],
            [[-4.2, 2.74, -1.6], 0.2, [-0.8, 0.5, -0.3]],
            [[2.6, 3.18, -3.4], -0.4, [0.3, 0.7, -0.6]],
          ] as [V3, number, V3][]).map(([at, ry, dir], i) => <Pigeon key={`pg${i}`} at={at} ry={ry} dir={dir} frame={frame} fly={frame >= scare + i * 2 ? frame - scare - i * 2 : -1} night={night} seed={i} />)
        : null}
    </>
  );
};
