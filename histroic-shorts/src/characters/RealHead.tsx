import React, { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";

// A realistic head for the 3D heroes: the ICT-FaceKit face model (MIT licence, USC Institute for Creative
// Technologies), packed by scripts/make_head.py. One mesh with real eyelids, lips, teeth and 43 expression
// shapes; a hero is the neutral head plus a mix of "identity" shapes, and a mood is a mix of expressions.
// Lengths in the file are centimetres. `HeadMesh` draws it in head units: chin at y = 0, crown at 0.5.

type V3 = [number, number, number];
type Meta = {
  count: number;
  verts: number;
  position: number;
  uv: number;
  orig: number;
  index: number;
  indexCount: number;
  scalp: number;
  groups: { part: string; start: number; count: number }[];
  shapes: Record<string, { n?: number; ids?: number; delta?: number; dense?: number; scale?: number }>;
};
type ShapeData = { ids?: Uint32Array; delta?: Float32Array; dense?: Int16Array; scale: number };
export type HeadData = {
  count: number;
  verts: number;
  /** Neutral position of every original vertex. */
  neutral: Float32Array;
  uv: Float32Array;
  /** Original vertex of every drawn vertex (the mesh is split along texture seams). */
  orig: Uint32Array;
  index: Uint32Array;
  groups: { part: string; start: number; count: number }[];
  shapes: Map<string, ShapeData>;
  /** 0..1 per original vertex: how far inside the hair it is. */
  scalp: Float32Array;
  tex: Record<string, THREE.Texture>;
};

export const HEAD_K = 0.5 / 22.07; // centimetres -> head units
export const CHIN_Y = -7.57;
export const HEAD_Z = -1.6; // the model's ear line sits a little forward of our neck
const NECK_CUT = -14.2; // below this the neck is inside the suit
export const HEROES = ["superman", "sentry"] as const;

let DATA: HeadData | null = null;
let LOADING: Promise<HeadData> | null = null;
const load = (): Promise<HeadData> => {
  LOADING ??= (async () => {
    const [meta, buf] = await Promise.all([
      fetch(staticFile("models/head/head.json")).then((r) => r.json() as Promise<Meta>),
      fetch(staticFile("models/head/head.bin")).then((r) => r.arrayBuffer()),
    ]);
    const split = new Float32Array(buf, meta.position, meta.count * 3);
    const orig = new Uint32Array(buf, meta.orig, meta.count);
    const neutral = new Float32Array(meta.verts * 3);
    for (let i = 0; i < meta.count; i++) neutral.set(split.subarray(i * 3, i * 3 + 3), orig[i] * 3);
    // drop the base of the neck: it lives inside the collar
    const all = new Uint32Array(buf, meta.index, meta.indexCount);
    const kept: number[] = [];
    const groups = meta.groups.map((g) => {
      const start = kept.length;
      for (let t = g.start; t < g.start + g.count; t += 3) {
        const [a, b, c] = [all[t], all[t + 1], all[t + 2]];
        const low = (i: number) => neutral[orig[i] * 3 + 1] < NECK_CUT;
        if ((g.part === "face" || g.part === "back") && low(a) && low(b) && low(c)) continue;
        // lashes: the upper ones only (the lower strip reads as eyeliner at this size)
        if (g.part === "lash" && neutral[orig[a] * 3 + 1] + neutral[orig[b] * 3 + 1] + neutral[orig[c] * 3 + 1] < 3 * 3.5) continue;
        kept.push(a, b, c);
      }
      return { part: g.part, start, count: kept.length - start };
    });
    const shapes = new Map<string, ShapeData>();
    for (const [name, s] of Object.entries(meta.shapes)) {
      if (s.dense !== undefined) shapes.set(name, { dense: new Int16Array(buf, s.dense, meta.verts * 3), scale: s.scale ?? 1 });
      else shapes.set(name, { ids: new Uint32Array(buf, s.ids!, s.n!), delta: new Float32Array(buf, s.delta!, s.n! * 3), scale: 1 });
    }
    const loader = new THREE.TextureLoader();
    const tex: Record<string, THREE.Texture> = {};
    await Promise.all(
      HEROES.flatMap((who) =>
        ["face", "back"].map(async (t) => {
          const x = await loader.loadAsync(staticFile(`models/head/${t}-${who}.jpg`));
          x.colorSpace = THREE.SRGBColorSpace;
          x.anisotropy = 8;
          tex[`${t}-${who}`] = x;
        }),
      ),
    );
    DATA = { count: meta.count, verts: meta.verts, neutral, uv: new Float32Array(buf, meta.uv, meta.count * 2), orig, index: new Uint32Array(kept), groups, shapes, scalp: new Float32Array(buf, meta.scalp, meta.verts), tex };
    return DATA;
  })();
  return LOADING;
};

// The model starts loading with the page and holds the first frame until it is there. (A hold taken from
// inside the 3D canvas comes too late: the canvas mounts its children after Remotion has checked.)
if (typeof window !== "undefined") {
  const handle = delayRender("the hero head model");
  load().then(
    () => continueRender(handle),
    (e) => {
      console.error("head model failed to load", e);
      continueRender(handle);
    },
  );
}

/** The head model, or null in the rare case it is still loading. */
export const useHeadData = (): HeadData | null => {
  const [data, setData] = useState<HeadData | null>(DATA);
  useEffect(() => {
    let live = true;
    if (!data) load().then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [data]);
  return data;
};

export type Weights = Record<string, number>;
/** Who they are: a mix of the model's identity shapes on top of the neutral head. */
export const IDENTITY: Record<string, Weights> = {
  // Both are solved from the model's first 20 face-shape modes against measured targets (cm):
  // Superman: a wider jaw and chin, the chin forward and longer, the brow ridge forward, lean cheeks
  superman: { identity000: -0.41, identity001: -1.26, identity002: -0.61, identity003: 2.32, identity004: -0.09, identity005: 0.57, identity006: 0.65, identity007: -1.25, identity008: 0.49, identity010: 1.14, identity011: 1.19, identity012: -0.81, identity013: 0.13, identity014: 0.89, identity015: -0.29, identity017: -0.13, identity018: -0.2, identity019: -1.16 },
  // the Sentry: a longer, leaner face, a touch more jaw and nose
  sentry: { identity000: -0.66, identity001: -1.36, identity002: -1.0, identity003: 2.1, identity004: 0.11, identity005: 1.02, identity006: 1.74, identity007: -1.89, identity008: 0.71, identity010: 2.01, identity011: 2.19, identity012: -1.28, identity013: -0.05, identity014: 1.49, identity015: 0.06, identity016: -0.19, identity017: 1.05, identity018: -0.49, identity019: -0.57 },
};

const add = (out: Float32Array, s: ShapeData, w: number) => {
  if (!w) return;
  if (s.dense) {
    const k = w * s.scale;
    for (let i = 0; i < out.length; i++) out[i] += s.dense[i] * k;
  } else if (s.ids && s.delta) {
    for (let i = 0; i < s.ids.length; i++) {
      const o = s.ids[i] * 3;
      out[o] += s.delta[i * 3] * w;
      out[o + 1] += s.delta[i * 3 + 1] * w;
      out[o + 2] += s.delta[i * 3 + 2] * w;
    }
  }
};

/** Hand sculpting on top of the face shape, cm: what the model's own shapes could not reach. */
type Sculpt = { cheek: number; underChin: number; jowl: number; jawCorner: number; chin: number; brow: number };
const SCULPT: Record<string, Sculpt> = {
  superman: { cheek: -0.22, underChin: 0.4, jowl: -0.28, jawCorner: 0.4, chin: 0.28, brow: 0.2 },
  sentry: { cheek: -0.3, underChin: 0.28, jowl: -0.16, jawCorner: 0.16, chin: 0.15, brow: 0.12 },
};
const sculpt = (pos: Float32Array, k: Sculpt) => {
  const blob = (x: number, y: number, z: number, c: V3, r: V3) => Math.exp(-(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2));
  // only the skin (the first 11248 vertices): teeth, gums and eyeballs stay where they are
  for (let i = 0; i < 11248; i++) {
    const o = i * 3;
    const sx = Math.sign(pos[o]) || 1;
    const x = Math.abs(pos[o]);
    const y = pos[o + 1];
    const z = pos[o + 2];
    const cheek = blob(x, y, z, [5.0, -2.6, 8.0], [2.2, 2.3, 2.6]) * k.cheek;
    const jowl = blob(x, y, z, [4.1, -6.2, 7.2], [1.9, 1.5, 2.6]) * k.jowl;
    const corner = blob(x, y, z, [6.0, -4.5, 5.2], [1.6, 1.8, 2.2]) * k.jawCorner;
    const under = blob(x, y, z, [0, -9.0, 5.4], [4.2, 1.8, 3.6]) * k.underChin;
    const chin = blob(x, y, z, [0, -6.9, 10.6], [2.4, 1.5, 1.8]) * k.chin;
    const brow = blob(x, y, z, [2.6, 5.7, 10.0], [2.6, 0.9, 1.6]) * k.brow;
    pos[o] += sx * (0.75 * cheek + 0.7 * jowl + corner);
    pos[o + 1] += under + 0.5 * -jowl * 0 - 0.5 * chin + 0.4 * -jowl;
    pos[o + 2] += 0.6 * cheek + 0.3 * jowl + chin + brow;
  }
};

const BASES = new Map<string, Float32Array>();
/** A hero's own resting head: one position per original vertex (cm). */
export const heroBase = (d: HeadData, who: string, identity?: Weights): Float32Array => {
  const key = `${who}|${JSON.stringify(identity ?? 0)}`;
  let b = BASES.get(key);
  if (!b) {
    b = new Float32Array(d.neutral);
    for (const [name, w] of Object.entries(identity ?? IDENTITY[who] ?? {})) {
      const s = d.shapes.get(name);
      if (s) add(b, s, w);
    }
    if (!identity && SCULPT[who]) sculpt(b, SCULPT[who]);
    BASES.set(key, b);
  }
  return b;
};

/** Smooth normals per original vertex, so the texture seams do not show as creases. */
export const normalsOf = (d: HeadData, pos: Float32Array): Float32Array => {
  const n = new Float32Array(pos.length);
  const { index, orig } = d;
  for (let t = 0; t < index.length; t += 3) {
    const a = orig[index[t]] * 3;
    const b = orig[index[t + 1]] * 3;
    const c = orig[index[t + 2]] * 3;
    const ux = pos[b] - pos[a];
    const uy = pos[b + 1] - pos[a + 1];
    const uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a];
    const vy = pos[c + 1] - pos[a + 1];
    const vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) {
      n[o] += nx;
      n[o + 1] += ny;
      n[o + 2] += nz;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l;
    n[i + 1] /= l;
    n[i + 2] /= l;
  }
  return n;
};

type Built = { geo: THREE.BufferGeometry; eyes: [V3, V3]; eyeR: number };
const GEOS = new Map<string, Built>();
/** The head with an expression on it. Cached: moods and blinks are a small set. */
export const headGeometry = (d: HeadData, who: string, ex: Weights, identity?: Weights): Built => {
  const key = `${who}|${JSON.stringify(identity ?? 0)}|${Object.entries(ex).filter(([, w]) => Math.abs(w) > 0.005).map(([k, w]) => `${k}:${w.toFixed(2)}`).join(",")}`;
  const hit = GEOS.get(key);
  if (hit) return hit;
  const base = heroBase(d, who, identity);
  const pos = new Float32Array(base);
  for (const [name, w] of Object.entries(ex)) {
    const s = d.shapes.get(name);
    if (s) add(pos, s, w);
  }
  const nor = normalsOf(d, pos);
  const P = new Float32Array(d.count * 3);
  const N = new Float32Array(d.count * 3);
  for (let i = 0; i < d.count; i++) {
    const o = d.orig[i] * 3;
    P[i * 3] = pos[o];
    P[i * 3 + 1] = pos[o + 1];
    P[i * 3 + 2] = pos[o + 2];
    N[i * 3] = nor[o];
    N[i * 3 + 1] = nor[o + 1];
    N[i * 3 + 2] = nor[o + 2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(d.uv, 2));
  geo.setIndex(new THREE.BufferAttribute(d.index, 1));
  d.groups.forEach((g, i) => geo.addGroup(g.start, g.count, i));
  // the eyeballs: from the hero's resting head (a look is a turn of the ball, not a new place)
  const eye = (a: number, b: number): V3 => {
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    for (let i = a; i <= b; i++) {
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], base[i * 3 + k]);
        hi[k] = Math.max(hi[k], base[i * 3 + k]);
      }
    }
    return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  };
  const built: Built = { geo, eyes: [eye(21451, 22220), eye(23021, 23790)], eyeR: 1.6 };
  if (GEOS.size > 400) GEOS.clear();
  GEOS.set(key, built);
  return built;
};

/** A mood as a mix of the model's expression shapes. `blink` 0..1 closes the lids. */
export const moodWeights = (mood: string, blink = 0): Weights => {
  const both = (name: string, w: number): Weights => ({ [`${name}_L`]: w, [`${name}_R`]: w });
  const M: Record<string, Weights> = {
    neutral: { ...both("browDown", 0.42), ...both("mouthPress", 0.15), ...both("eyeSquint", 0.22), ...both("eyeBlink", 0.1) },
    angry: { ...both("browDown", 1), ...both("noseSneer", 0.42), ...both("eyeSquint", 0.5), ...both("mouthFrown", 0.5), ...both("mouthPress", 0.35), jawForward: 0.25, mouthShrugLower: 0.25 },
    smirk: { mouthSmile_L: 0.6, mouthSmile_R: 0.18, browOuterUp_L: 0.4, ...both("eyeSquint", 0.22), browDown_R: 0.2 },
    wide: { ...both("eyeWide", 1), ...both("browInnerUp", 0.7), ...both("browOuterUp", 0.6), jawOpen: 0.32 },
    sad: { ...both("browInnerUp", 0.9), ...both("mouthFrown", 0.6), ...both("eyeSquint", 0.12), mouthShrugLower: 0.3 },
    shout: { ...both("browDown", 1), ...both("noseSneer", 0.6), ...both("eyeSquint", 0.4), jawOpen: 0.55, ...both("mouthUpperUp", 0.5), ...both("mouthLowerDown", 0.5), ...both("mouthStretch", 0.35) },
  };
  const w: Weights = { ...(M[mood] ?? M.neutral) };
  if (blink > 0.01) {
    w.eyeBlink_L = blink;
    w.eyeBlink_R = blink;
    w.eyeWide_L = (w.eyeWide_L ?? 0) * (1 - blink);
    w.eyeWide_R = (w.eyeWide_R ?? 0) * (1 - blink);
  }
  return w;
};

const EYE_TEX = new Map<string, THREE.CanvasTexture>();
/** The eyeball's texture: the model unrolls each ball round its front, so the iris is a disc in the middle. */
const eyeTex = (iris: string): THREE.CanvasTexture => {
  let t = EYE_TEX.get(iris);
  if (t) return t;
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  const cx = 0.5 * S;
  const cy = (1 - 0.5034) * S;
  const R = (deg: number) => (0.00444 * deg + 0.005) * S;
  // the white: warmer and redder toward the corners and the back
  const white = g.createRadialGradient(cx, cy, R(20), cx, cy, R(95));
  white.addColorStop(0, "#F1EBE4");
  white.addColorStop(0.35, "#E9DDD4");
  white.addColorStop(0.7, "#D9B4A8");
  white.addColorStop(1, "#B8776E");
  g.fillStyle = white;
  g.fillRect(0, 0, S, S);
  const I = R(24.5);
  const P = R(9);
  const col = new THREE.Color(iris);
  const hex = (k: number, l = 0) => `#${col.clone().multiplyScalar(k).lerp(new THREE.Color("#FFFFFF"), l).getHexString()}`;
  const ir = g.createRadialGradient(cx, cy, P * 0.9, cx, cy, I);
  ir.addColorStop(0, hex(0.5));
  ir.addColorStop(0.28, hex(1.0, 0.14));
  ir.addColorStop(0.72, hex(0.85));
  ir.addColorStop(1, hex(0.22));
  g.fillStyle = ir;
  g.beginPath();
  g.arc(cx, cy, I, 0, Math.PI * 2);
  g.fill();
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 170; i++) {
    const a = rnd() * Math.PI * 2;
    const r1 = P + (I - P) * (0.45 + 0.5 * rnd());
    g.strokeStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.1 + 0.2 * rnd()})` : `rgba(0,0,20,${0.1 + 0.22 * rnd()})`;
    g.lineWidth = 0.8 + 1.6 * rnd();
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * P, cy + Math.sin(a) * P);
    g.lineTo(cx + Math.cos(a + (rnd() - 0.5) * 0.08) * r1, cy + Math.sin(a + (rnd() - 0.5) * 0.08) * r1);
    g.stroke();
  }
  // the dark ring round the iris, soft into the white
  const ring = g.createRadialGradient(cx, cy, I * 0.84, cx, cy, I * 1.07);
  ring.addColorStop(0, "rgba(10,14,24,0)");
  ring.addColorStop(0.62, "rgba(10,14,24,0.85)");
  ring.addColorStop(1, "rgba(10,14,24,0)");
  g.fillStyle = ring;
  g.beginPath();
  g.arc(cx, cy, I * 1.07, 0, Math.PI * 2);
  g.fill();
  const pu = g.createRadialGradient(cx, cy, P * 0.86, cx, cy, P * 1.08);
  pu.addColorStop(0, "rgba(4,4,6,1)");
  pu.addColorStop(1, "rgba(4,4,6,0)");
  g.fillStyle = pu;
  g.beginPath();
  g.arc(cx, cy, P * 1.08, 0, Math.PI * 2);
  g.fill();
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  EYE_TEX.set(iris, t);
  return t;
};

const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
type Mk = (color: string, finish: "skin" | "eye" | "hair", emissive?: string, power?: number, map?: THREE.Texture) => THREE.Material;

export type HeadMeshProps = {
  data: HeadData;
  who: string;
  mood: string;
  blink: number;
  iris: string;
  /** The heroes' material maker (Hero3D's `mat`), so the head takes the same light as the body. */
  mk: Mk;
  identity?: Weights;
  expression?: Weights;
};

/** The head in head units: chin at the origin, crown at y = 0.5, facing +z. */
export const HeadMesh: React.FC<HeadMeshProps> = ({ data, who, mood, blink, iris, mk, identity, expression }) => {
  const shut = Math.round(blink * 2) / 2;
  const { geo } = headGeometry(data, who, expression ?? moodWeights(mood, shut), identity);
  const lash = React.useMemo(() => new THREE.MeshStandardMaterial({ color: "#1A1210", roughness: 0.8, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }), []);
  const mats = data.groups.map((g) => {
    if (g.part === "face") return mk("#FFFFFF", "skin", undefined, 0, data.tex[`face-${who}`]);
    if (g.part === "back") return mk("#FFFFFF", "skin", undefined, 0, data.tex[`back-${who}`]);
    if (g.part === "socket") return mk("#3A1416", "skin");
    if (g.part === "eyesock") return mk("#DDAE9E", "skin");
    if (g.part === "gums") return mk("#9A4448", "skin");
    if (g.part === "teeth") return mk("#E9E2D6", "eye");
    if (g.part === "lash") return lash;
    if (g.part === "white") return mk("#FFFFFF", "eye", undefined, 0, eyeTex(iris));
    return HIDDEN;
  });
  return (
    <group scale={HEAD_K} position={[0, -CHIN_Y * HEAD_K, HEAD_Z * HEAD_K]}>
      <mesh geometry={geo} material={mats} />
    </group>
  );
};

/** A point of the model (cm) in head units. */
export const headPoint = (p: V3): V3 => [p[0] * HEAD_K, (p[1] - CHIN_Y) * HEAD_K, (p[2] + HEAD_Z) * HEAD_K];
