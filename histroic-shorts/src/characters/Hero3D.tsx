import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Flare } from "../comic3d/CineStage";
import { mixHex } from "../comic3d/palette";
import { life } from "./face";
import { Pose, solve } from "./Figure";
import type { HeroProps, HeroWho } from "./Hero";
import { HairMesh } from "./RealHair";
import { HeadData, HeadMesh, headPoint, useHeadData } from "./RealHead";
import { raise } from "./Witch";

// The same heroes as Hero.tsx, sculpted for a comic-book look: heroic proportions (a small head on a real
// neck, wide shoulders, cut muscle), a face with planes, an ink line around every form and a hard-edged
// shadow side. Everything hangs on the SAME skeleton as the drawn card, so a pose, a contact point
// (heroJoints) and a piece of choreography written for the card works unchanged.
// A pose is still planar: view 0 = facing the camera (+z), view 1 = in profile facing +x, with the near
// (R) limbs toward the camera and the far (L) limbs behind.

type V3 = [number, number, number];
type Pt = [number, number];
const D = Math.PI / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const G = (a: number, b = 0) => Math.exp(-(a * a + b * b));
const SPINE = 0.84;
const UP = new THREE.Vector3(0, 1, 0);
/** The look: `ink` draws a comic line around every form, `hard` (0..1) cuts the shadow side with a hard edge. */
const STYLE = { ink: false, hard: 0.15 };
/** The sculpted head against the drawn one (which is 1.3), and how far it sits above the neck joint. */
export const HEAD3D = 0.9;
export const NECK3D = 0.07;
/** Where the eyes are, in the terms `heroJoints(...).head(x, y)` takes: [profile x, y]. */
export const EYE3D: Pt = [(HEAD3D * 0.168) / 1.3, (NECK3D + HEAD3D * 0.257) / 1.3];

type Kit = {
  h: number;
  build: number;
  suit: string;
  fore: string;
  hand: string;
  shin: string;
  cuff: string;
  skin: string;
  hair: string;
  brow: string;
  iris: string;
  cape: string;
  capeIn: string;
  glow: string;
  jaw: number;
  long: boolean;
  /** How far down the forearm the glove starts, and how far down the shin the boot starts (0..1). */
  glove: number;
  boot: number;
};

const KITS: Partial<Record<HeroWho, Kit>> = {
  superman: { h: 1.08, build: 1.17, suit: "#1A4FD2", fore: "#1A4FD2", hand: "#E9B088", shin: "#D01C28", cuff: "#A31220", skin: "#E9B088", hair: "#14121E", brow: "#14121E", iris: "#2F6FD0", cape: "#D01C28", capeIn: "#96121E", glow: "#FF3A2A", jaw: 1, long: false, glove: 1, boot: 0.26 },
  sentry: { h: 1.07, build: 1.15, suit: "#F0BC1E", fore: "#2142A8", hand: "#2142A8", shin: "#2142A8", cuff: "#19327E", skin: "#EDBB94", hair: "#E9B44A", brow: "#8E6A1C", iris: "#3F8FE0", cape: "#2142A8", capeIn: "#172E7A", glow: "#FFD23C", jaw: 0.92, long: true, glove: 0.34, boot: 0.2 },
};
/** Whether this character has a sculpted version. */
export const has3D = (who: HeroWho) => !!KITS[who];

// ------------------------------------------------------------------ materials
type Finish = "suit" | "skin" | "cloth" | "hair" | "eye" | "trim";
const MATS = new Map<string, THREE.MeshPhysicalMaterial>();
/**
 * One material per colour and finish. On top of the set's own light every surface takes a hard-edged key
 * that travels with the camera (a lit side and an inked shadow side, as a comic colourist would cut it)
 * and a thin rim, so a figure reads against a dark sky from any angle.
 */
export const mat = (color: string, finish: Finish = "suit", emissive?: string, power = 0, map?: THREE.Texture): THREE.MeshPhysicalMaterial => {
  const key = `${color}|${finish}|${emissive ?? ""}|${power.toFixed(2)}|${map?.uuid ?? ""}`;
  let m = MATS.get(key);
  if (m) return m;
  const F = {
    suit: { roughness: 0.62, clearcoat: 0.08, sheen: 0.3, rim: 0.3, key: 0.4 },
    trim: { roughness: 0.52, clearcoat: 0.16, sheen: 0, rim: 0.26, key: 0.42 },
    skin: { roughness: 0.68, clearcoat: 0.03, sheen: 0.4, rim: 0.24, key: 0.46 },
    cloth: { roughness: 0.72, clearcoat: 0, sheen: 0.9, rim: 0.2, key: 0.36 },
    hair: { roughness: 0.74, clearcoat: 0, sheen: 0.2, rim: 0.3, key: 0.42 },
    eye: { roughness: 0.3, clearcoat: 0.3, sheen: 0, rim: 0, key: 0.5 },
  }[finish];
  m = new THREE.MeshPhysicalMaterial({ color, roughness: F.roughness, metalness: 0, clearcoat: F.clearcoat, clearcoatRoughness: 0.5, sheen: F.sheen, sheenRoughness: 0.5, sheenColor: new THREE.Color(mixHex(color, "#FFFFFF", 0.45)), side: finish === "cloth" ? THREE.DoubleSide : THREE.FrontSide });
  if (map) m.map = map;
  if (finish === "suit" || finish === "trim" || finish === "cloth") {
    m.bumpMap = weave();
    m.bumpScale = finish === "cloth" ? 0.5 : 1.1;
  }
  const glowing = !!emissive && power > 0;
  if (glowing) {
    m.emissive = new THREE.Color(emissive);
    m.emissiveIntensity = power;
  }
  const rim = new THREE.Color(mixHex(color, "#DCE8FF", 0.55));
  const hard = finish === "eye" ? 0 : STYLE.hard;
  const kk = glowing ? 0 : F.key;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = { value: rim };
    sh.uniforms.rimK = { value: F.rim };
    sh.uniforms.keyK = { value: kk };
    sh.uniforms.keyHard = { value: hard };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 rimColor;\nuniform float rimK;\nuniform float keyK;\nuniform float keyHard;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 nn = normalize(normal);
          float rimF = pow(1.0 - clamp(dot(nn, normalize(vViewPosition)), 0.0, 1.0), 3.4);
          totalEmissiveRadiance += rimColor * rimF * rimK;
          float nl = dot(nn, normalize(vec3(-0.55, 0.6, 0.58)));
          float soft = clamp(nl * 0.5 + 0.5, 0.0, 1.0);
          float cut = smoothstep(-0.04, 0.05, nl);
          float lit = mix(soft * soft * (3.0 - 2.0 * soft), mix(0.14, 1.0, cut), keyHard);
          // the shadow side keeps a little of its colour, pulled toward ink blue
          vec3 shade = mix(diffuseColor.rgb * vec3(0.5, 0.56, 0.95), diffuseColor.rgb, lit);
          totalEmissiveRadiance += shade * keyK * (0.22 + 0.9 * lit);
        }`,
      );
  };
  m.customProgramCacheKey = () => `comic-${finish}-${glowing ? 1 : 0}-${map ? 1 : 0}`;
  MATS.set(key, m);
  return m;
};

let WEAVE: THREE.CanvasTexture | null = null;
/** The fine weave of a suit, as a bump: rows of small raised cells. */
const weave = () => {
  if (WEAVE) return WEAVE;
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#6A6A6A";
  c.fillRect(0, 0, S, S);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * 16 + 4;
      const y = j * 16 + 8;
      const g = c.createRadialGradient(x, y, 0, x, y, 8);
      g.addColorStop(0, "#C8C8C8");
      g.addColorStop(1, "#6A6A6A");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, 8, 0, Math.PI * 2);
      c.fill();
    }
  WEAVE = new THREE.CanvasTexture(cv);
  WEAVE.wrapS = WEAVE.wrapT = THREE.RepeatWrapping;
  WEAVE.repeat.set(9, 12);
  return WEAVE;
};

/** The ink line: the back faces of a form pushed out sideways on the screen, so the line keeps its weight at any size. */
const INK = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { inkW: { value: 0.016 } },
  vertexShader: `
    uniform float inkW;
    void main() {
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vec2 dir = (normalMatrix * normal).xy;
      float l = length(dir);
      dir = l > 1e-5 ? dir / l : vec2(0.0);
      float px = clamp(inkW * projectionMatrix[1][1] * 960.0 / clip.w, 1.5, 5.5);
      clip.xy += dir * px * vec2(2.0 / 1080.0, 2.0 / 1920.0) * clip.w;
      gl_Position = clip;
    }`,
  fragmentShader: `void main() { gl_FragColor = vec4(0.012, 0.01, 0.022, 1.0); }`,
});

// ------------------------------------------------------------------ geometry
const SPH = new THREE.SphereGeometry(1, 30, 22);
const GEOS = new Map<string, THREE.BufferGeometry>();
/** A limb segment of length 1 along +y: tapered from r0 to r1 with a muscle belly. */
const limbGeo = (r0: number, r1: number, belly = 0): THREE.BufferGeometry => {
  const key = `l${r0.toFixed(4)}|${r1.toFixed(4)}|${belly.toFixed(4)}`;
  let g = GEOS.get(key);
  if (g) return g;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pts.push(new THREE.Vector2(lerp(r0, r1, t) + belly * Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 1.5, t));
  }
  g = new THREE.LatheGeometry(pts, 22);
  GEOS.set(key, g);
  return g;
};
/** A smooth read of a [position, value] table. */
const cr = (arr: Pt[], t: number, val: (j: number) => number = (j) => arr[Math.min(arr.length - 1, Math.max(0, j))][1]): number => {
  let i = 0;
  while (i < arr.length - 2 && arr[i + 1][0] < t) i++;
  const k = clamp01((t - arr[i][0]) / (arr[i + 1][0] - arr[i][0]));
  const p0 = val(i - 1);
  const p1 = val(i);
  const p2 = val(i + 1);
  const p3 = val(i + 2);
  return 0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (-p0 + 3 * p1 - 3 * p2 + p3) * k * k * k);
};
const fixWinding = (g: THREE.BufferGeometry, out: (p: THREE.Vector3) => THREE.Vector3) => {
  // make the first triangle face outward, then flip everything if it does not
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const idx = g.getIndex()!;
  const a = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(0));
  const b = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(1));
  const c = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(2));
  const n = b.clone().sub(a).cross(c.clone().sub(a));
  const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
  if (n.dot(out(mid)) < 0) {
    const arr = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    idx.needsUpdate = true;
  }
  g.computeVertexNormals();
  return g;
};
/** A sheet of quads over rows of `cols + 1` points. */
const grid = (pos: number[], cols: number, rows: number, extra: number[] = [], uv?: number[]) => {
  const idx: number[] = [];
  const R = cols + 1;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * R + i;
      idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([...idx, ...extra]);
  return g;
};

// ---- the trunk. Profiles from the drawn figure: [height along the spine, half-size]
const FRONT: Pt[] = [[0, 0.172], [0.12, 0.165], [0.3, 0.148], [0.52, 0.2], [0.76, 0.29], [0.9, 0.305], [0.985, 0.2], [1.06, 0.085]];
const SIDE_F: Pt[] = [[0, 0.12], [0.12, 0.118], [0.3, 0.105], [0.52, 0.15], [0.76, 0.2], [0.9, 0.18], [0.985, 0.11], [1.06, 0.075]];
const SIDE_B: Pt[] = [[0, 0.15], [0.12, 0.15], [0.3, 0.1], [0.52, 0.14], [0.76, 0.18], [0.9, 0.175], [0.985, 0.12], [1.06, 0.08]];
const BOTTOM = -0.15;
/** A profile at height t, for a build. Below the hips it rounds off to a point. */
const prof = (arr: Pt[], t: number, b: number): number => {
  const val = (j: number) => arr[Math.min(arr.length - 1, Math.max(0, j))][1] * (j < 3 ? lerp(1, b, 0.5) : b);
  if (t < 0) return val(0) * Math.sqrt(Math.max(0, 1 - (t / BOTTOM) ** 2));
  return cr(arr, t, val);
};
const NP = 2.3; // how square the trunk's cross-section is (2 = an ellipse)
const spow = (v: number, n = NP) => Math.sign(v) * Math.abs(v) ** (2 / n);
/** The front of the trunk as an artist cuts it: pectorals, the groove between them, three rows of abdominals. */
const chestForm = (x: number, t: number, b: number) => {
  const ax = Math.abs(x);
  const pec = 0.15 * G((ax - 0.15 * b) / (0.115 * b)) * G((t - 0.745) / (t > 0.745 ? 0.13 : 0.062));
  const cleft = -0.07 * G(x / 0.028) * G((t - 0.72) / 0.14);
  let abs = 0;
  for (const r of [0.505, 0.395, 0.285]) abs += 0.062 * G((ax - 0.06 * b) / (0.04 * b)) * G((t - r) / 0.038);
  const line = -0.035 * G(x / 0.018) * sm((t - 0.16) / 0.06) * sm((0.6 - t) / 0.06);
  const flank = -0.04 * G((ax - 0.135 * b) / (0.03 * b)) * sm((t - 0.2) / 0.08) * sm((0.56 - t) / 0.08);
  return 1 + pec + cleft + abs + line + flank;
};
/** How far forward the front of the trunk is at (x across, t up the spine). */
const surf = (x: number, t: number, b: number) => {
  const w = prof(FRONT, t, b);
  return prof(SIDE_F, t, b) * Math.max(0, 1 - Math.abs(x / w) ** NP) ** (1 / NP) * chestForm(x, t, b);
};
/** A length of the trunk from t0 to t1, `grow` proud of the body (belts, trunks, collars). */
const loftGeo = (b: number, t0: number, t1: number, grow = 0): THREE.BufferGeometry => {
  const key = `t${b}|${t0}|${t1}|${grow}`;
  let g = GEOS.get(key);
  if (g) return g;
  const NS = 84;
  const NR = Math.max(4, Math.round((t1 - t0) * 70));
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= NR; j++) {
    const t = lerp(t0, t1, j / NR);
    const w = prof(FRONT, t, b) + grow;
    const f = prof(SIDE_F, t, b) + grow;
    const k = prof(SIDE_B, t, b) + grow;
    for (let i = 0; i <= NS; i++) {
      const th = (i / NS) * Math.PI * 2;
      const x = w * spow(Math.cos(th));
      const s = Math.sin(th);
      pos.push(x, t * SPINE, s >= 0 ? f * spow(s) * chestForm(x, t, b) : k * spow(s));
      uv.push((i / NS) * 3.4, t * 1.7);
    }
  }
  // caps: one point at each end, fanned to the first and last ring
  const c0 = pos.length / 3;
  pos.push(0, t0 * SPINE, 0, 0, t1 * SPINE, 0);
  uv.push(0, 0, 0, 0);
  const caps: number[] = [];
  for (let i = 0; i < NS; i++) {
    caps.push(c0, i + 1, i);
    caps.push(c0 + 1, NR * (NS + 1) + i, NR * (NS + 1) + i + 1);
  }
  g = fixWinding(grid(pos, NS, NR, caps, uv), (q) => new THREE.Vector3(q.x, 0, q.z));
  GEOS.set(key, g);
  return g;
};
/** A flat emblem laid onto the chest: an outline in (x, t), filled as a fan from its centre and pressed to the surface. */
const fanGeo = (key: string, outline: Pt[], centre: Pt, lift: number, b: number): THREE.BufferGeometry => {
  let g = GEOS.get(key);
  if (g) return g;
  const ring: Pt[] = [];
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    for (let s = 0; s < 10; s++) ring.push([lerp(p[0], q[0], s / 10), lerp(p[1], q[1], s / 10)]);
  });
  const K = 8;
  const pos: number[] = [];
  const idx: number[] = [];
  const put = (x: number, t: number) => pos.push(x, t * SPINE, surf(x, t, b) + lift);
  put(centre[0], centre[1]);
  for (let k = 1; k <= K; k++) ring.forEach((p) => put(lerp(centre[0], p[0], k / K), lerp(centre[1], p[1], k / K)));
  const N = ring.length;
  for (let i = 0; i < N; i++) idx.push(0, 1 + i, 1 + ((i + 1) % N));
  for (let k = 0; k < K - 1; k++)
    for (let i = 0; i < N; i++) {
      const a = 1 + k * N + i;
      const c = 1 + k * N + ((i + 1) % N);
      idx.push(a, a + N, c, c, a + N, c + N);
    }
  g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  fixWinding(g, () => new THREE.Vector3(0, 0, 1));
  GEOS.set(key, g);
  return g;
};
/** A painted line laid onto the chest: a path in (x, t), `width` wide, thin at both ends. */
const ribbonGeo = (key: string, path: Pt[], width: number, lift: number, b: number): THREE.BufferGeometry => {
  let g = GEOS.get(key);
  if (g) return g;
  const fine: Pt[] = [];
  const at = (i: number) => path[Math.min(path.length - 1, Math.max(0, i))];
  for (let i = 0; i < path.length - 1; i++)
    for (let s = 0; s < 6; s++) {
      const k = s / 6;
      const c = (d: 0 | 1) => 0.5 * (2 * at(i)[d] + (-at(i - 1)[d] + at(i + 1)[d]) * k + (2 * at(i - 1)[d] - 5 * at(i)[d] + 4 * at(i + 1)[d] - at(i + 2)[d]) * k * k + (-at(i - 1)[d] + 3 * at(i)[d] - 3 * at(i + 1)[d] + at(i + 2)[d]) * k * k * k);
      fine.push([c(0), c(1)]);
    }
  fine.push(path[path.length - 1]);
  const pos: number[] = [];
  const idx: number[] = [];
  fine.forEach((p, i) => {
    const a = fine[Math.max(0, i - 1)];
    const c = fine[Math.min(fine.length - 1, i + 1)];
    const dx = c[0] - a[0];
    const dy = (c[1] - a[1]) * SPINE;
    const L = Math.hypot(dx, dy) || 1;
    const hw = (width / 2) * (0.45 + 0.55 * Math.sin(Math.PI * (i / (fine.length - 1))));
    for (const sgn of [-1, 1]) {
      const x = p[0] + (-dy / L) * hw * sgn;
      const t = p[1] + ((dx / L) * hw * sgn) / SPINE;
      pos.push(x, t * SPINE, surf(x, t, b) + lift);
    }
  });
  for (let i = 0; i < fine.length - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  fixWinding(g, () => new THREE.Vector3(0, 0, 1));
  GEOS.set(key, g);
  return g;
};
/** The S, as the drawn card has it: points around (cx, t), `s` tall. */
const sPath = (cx: number, t: number, s: number): Pt[] => ([[0.55, 0.62], [0.2, 0.95], [-0.3, 0.9], [-0.58, 0.5], [-0.3, 0.12], [0.3, -0.12], [0.58, -0.5], [0.3, -0.9], [-0.2, -0.95], [-0.55, -0.62]] as Pt[]).map(([x, y]) => [cx + x * s, t + (y * s) / SPINE] as Pt);

// ---- the head, in head units: chin at y 0, crown at 0.49, facing +z. [height, half-size]
const HW: Pt[] = [[-0.02, 0.028], [0.0, 0.058], [0.035, 0.09], [0.09, 0.118], [0.15, 0.132], [0.21, 0.146], [0.27, 0.153], [0.33, 0.158], [0.39, 0.153], [0.44, 0.128], [0.475, 0.08], [0.492, 0.015]];
const HF: Pt[] = [[-0.02, 0.085], [0.0, 0.148], [0.03, 0.17], [0.07, 0.168], [0.115, 0.18], [0.15, 0.182], [0.2, 0.175], [0.255, 0.172], [0.295, 0.184], [0.34, 0.18], [0.4, 0.162], [0.45, 0.122], [0.478, 0.07], [0.492, 0.015]];
const HB: Pt[] = [[-0.02, 0.05], [0.0, 0.085], [0.05, 0.105], [0.12, 0.14], [0.2, 0.18], [0.3, 0.2], [0.38, 0.19], [0.44, 0.155], [0.475, 0.1], [0.492, 0.02]];
const NH = 2.25;
// the painted face covers this window of the head, seen from the front
const FX0 = -0.2;
const FX1 = 0.2;
const FY0 = -0.03;
const FY1 = 0.5;
/** The face as one sculpted surface: sockets and the eyes in them, brow, nose, cheekbones, lips, chin. In head units, added to the depth. */
const faceForm = (x: number, y: number, J: number) => {
  const ax = Math.abs(x);
  let d = 0;
  // eye sockets, and the lids over the eyeball inside them
  d += -0.026 * G((ax - 0.066) / 0.034, (y - 0.258) / 0.023) + 0.014 * G((ax - 0.066) / 0.021, (y - 0.257) / 0.0115);
  // brow ridge, cheekbones, the hollow under them, temples
  d += 0.011 * G((ax - 0.058) / 0.05, (y - 0.298) / 0.014) + 0.011 * G((ax - 0.098) / 0.034, (y - 0.208) / 0.028) - 0.012 * G((ax - 0.088) / 0.034, (y - 0.118) / 0.045) - 0.006 * G((ax - 0.11) / 0.03, (y - 0.31) / 0.03);
  // nose: the ridge from between the eyes to the tip, the tip, the wings, and the dip at the top
  if (y > 0.192) {
    const t = clamp01((0.288 - y) / (0.288 - 0.192));
    d += (0.004 + 0.045 * t ** 1.45) * G(x / lerp(0.0115, 0.018, t)) * sm((0.295 - y) / 0.02);
  } else d += 0.049 * sm((y - 0.166) / 0.026) * G(x / lerp(0.014, 0.018, sm((y - 0.166) / 0.026)));
  d += 0.016 * G((ax - 0.0205) / 0.0105, (y - 0.183) / 0.0125) - 0.005 * G(x / 0.02, (y - 0.279) / 0.011);
  // the muzzle, both lips, the line between them, the groove above and the dip below
  d += 0.007 * G(x / 0.06, (y - 0.125) / 0.04) + 0.011 * G(x / 0.034, (y - 0.1325) / 0.0105) + 0.013 * G(x / 0.03, (y - 0.1055) / 0.011) - 0.008 * G(x / 0.042, (y - 0.119) / 0.0042) - 0.003 * G(x / 0.0055, (y - 0.152) / 0.012) - 0.008 * G(x / 0.034, (y - 0.082) / 0.012);
  // chin
  d += 0.011 * J * G(x / 0.04, (y - 0.035) / 0.03);
  return d;
};
const headW = (y: number, J: number) => 1.06 * cr(HW, y) * lerp(1, 0.84 + 0.16 * J, sm((0.17 - y) / 0.1));
/** How far forward the face is at (x, y). */
const headZ = (x: number, y: number, J: number) => {
  const w = headW(y, J);
  const c = Math.min(1, Math.abs(x) / w) ** (NH / 2);
  return (cr(HF, y) + faceForm(x, y, J)) * Math.sqrt(Math.max(0, 1 - c * c)) ** (2 / NH);
};
const headGeo = (J: number): THREE.BufferGeometry => {
  const key = `head${J}`;
  let g = GEOS.get(key);
  if (g) return g;
  const NS = 220;
  const NR = 170;
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= NR; j++) {
    const y = lerp(-0.02, 0.492, j / NR);
    const w = headW(y, J);
    const f = cr(HF, y);
    const k = cr(HB, y);
    for (let i = 0; i <= NS; i++) {
      const th = (i / NS) * Math.PI * 2;
      const x = w * spow(Math.cos(th), NH);
      const s = Math.sin(th);
      pos.push(x, y, s >= 0 ? (f + faceForm(x, y, J)) * spow(s, NH) : k * spow(s, NH));
      uv.push((x - FX0) / (FX1 - FX0), (y - FY0) / (FY1 - FY0));
    }
  }
  g = fixWinding(grid(pos, NS, NR, [], uv), (q) => new THREE.Vector3(q.x, 0, q.z));
  GEOS.set(key, g);
  return g;
};
/** Hair fitted to the skull: every strand line runs from the hairline to the crown, so the hairline is a clean drawn edge. */
const hairGeo = (long: boolean, J: number): THREE.BufferGeometry => {
  const key = `hair${long}${J}`;
  let g = GEOS.get(key);
  if (g) return g;
  const NS = 96;
  const K = 30;
  const pos: number[] = [];
  const uv: number[] = [];
  for (let k = 0; k <= K; k++)
    for (let i = 0; i <= NS; i++) {
      const th = (i / NS) * Math.PI * 2;
      const c = Math.cos(th);
      const s = Math.sin(th);
      // where the hair starts on this line
      let hl: number;
      if (long) hl = s > 0.34 ? 0.392 - 0.03 * G(c / 0.16) - 0.05 * sm((0.75 - s) / 0.4) : lerp(0.34, -0.19, sm((0.34 - s) / 0.2));
      else hl = s > 0 ? lerp(0.395 - 0.016 * G((c - 0.05) / 0.2) + 0.014 * G((Math.abs(c) - 0.55) / 0.22), 0.262, Math.abs(c) ** 2.4) : lerp(0.262, 0.085, sm(-s / 0.75));
      const y = lerp(hl, 0.492, (k / K) ** 0.9);
      const yy = Math.max(y, long ? 0.24 : -1);
      // thickness: a little at the hairline, a full head of it on top, in locks
      const lock = 1 + 0.16 * Math.sin(th * (long ? 9 : 11) + 0.7) * sm((y - hl) / 0.08);
      const part = long ? 1 - 0.4 * G(c / 0.1) * sm((y - 0.4) / 0.05) : 1 - 0.3 * G((c + 0.42) / 0.08) * sm((y - 0.38) / 0.06) * (s > 0 ? 1 : 0.4);
      const grow = (0.012 + 0.042 * sm((y - 0.27) / 0.2) + (long ? 0.02 * sm((0.25 - y) / 0.3) : 0) + (!long && s > 0 ? 0.018 * G((c - 0.25) / 0.5) * G((y - 0.44) / 0.06) : 0)) * lock * part;
      const w = headW(yy, J) + grow + (long && y < 0.24 ? 0.012 : 0);
      const f = cr(HF, yy) + grow;
      const b = cr(HB, yy) + grow + (long && y < 0.2 ? -0.05 * sm((0.2 - y) / 0.35) : 0);
      pos.push(w * spow(c, NH), y + (y > 0.47 ? grow * 0.6 : 0), s >= 0 ? f * spow(s, NH) : b * spow(s, NH));
      uv.push(i / NS, k / K);
    }
  g = fixWinding(grid(pos, NS, K, [], uv), (q) => new THREE.Vector3(q.x, 0, q.z));
  GEOS.set(key, g);
  return g;
};

// ------------------------------------------------------------------ parts
type PartProps = { m: THREE.Material; ink?: boolean };
const Shape: React.FC<PartProps & { geo: THREE.BufferGeometry; position?: V3; quaternion?: THREE.Quaternion; rotation?: V3; scale?: V3 | number }> = ({ geo, m, ink = true, position, quaternion, rotation, scale }) => {
  const t = { position, scale, ...(quaternion ? { quaternion } : { rotation: rotation ?? ([0, 0, 0] as V3) }) };
  return (
    <>
      <mesh geometry={geo} material={m} {...t} castShadow receiveShadow />
      {ink && STYLE.ink ? <mesh geometry={geo} material={INK} {...t} /> : null}
    </>
  );
};
const Bone: React.FC<PartProps & { a: V3; b: V3; geo: THREE.BufferGeometry }> = ({ a, b, geo, m, ink }) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = d.length() || 1e-4;
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.multiplyScalar(1 / L));
  return <Shape geo={geo} m={m} ink={ink} position={a} quaternion={q} scale={[1, L, 1]} />;
};
const Ball: React.FC<PartProps & { at: V3; r: number | V3; rot?: V3; toward?: V3 }> = ({ at, r, m, rot, toward, ink }) => {
  const q = toward ? new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...toward).normalize()) : undefined;
  return <Shape geo={SPH} m={m} ink={ink} position={at} quaternion={q} rotation={rot} scale={typeof r === "number" ? [r, r, r] : r} />;
};
const along = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** The cape: pinned across the shoulders, hanging down the back, lifted and rippled by `wind`. Built in the trunk's own space. */
const Cape: React.FC<{ kit: Kit; wind: number; frame: number; seed: number }> = ({ kit, wind, frame, seed }) => {
  const b = kit.build;
  const geo = useMemo(() => {
    const NU = 18;
    const NV = 26;
    const LEN = 1.66;
    const pos: number[] = [];
    const back = prof(SIDE_B, 0.96, b);
    for (let j = 0; j <= NV; j++) {
      const v = j / NV;
      // the centre line: down the back, swinging away from it with the wind
      let y = 1.0 * SPINE;
      let z = -back - 0.025;
      const steps = 12;
      for (let s = 0; s < steps; s++) {
        const vv = (v * (s + 0.5)) / steps;
        const ang = (8 + 15 * vv + wind * 46 * vv ** 0.7 + (3 + 7 * wind) * Math.sin(vv * 5.2 - frame * 0.33 + seed)) * D;
        y -= (Math.cos(ang) * LEN * v) / steps;
        z -= (Math.sin(ang) * LEN * v) / steps;
      }
      const half = (0.31 * b + 0.36 * v ** 0.85) * (1 + 0.12 * wind * v);
      for (let i = 0; i <= NU; i++) {
        const u = (i / NU) * 2 - 1;
        // over the shoulders at the top, then deep folds toward the hem
        const wrap = 0.2 * b * Math.abs(u) ** 2.2 * (1 - v) ** 3;
        const fold = 0.075 * v * Math.cos(u * Math.PI * 3 + seed) + (0.02 + 0.05 * wind) * v * Math.sin(v * 8 - frame * 0.42 + u * 2.2 + seed);
        pos.push(u * half, y + 0.035 * (1 - Math.abs(u)) * (1 - v) ** 4 - 0.05 * v * (1 - u * u), z + wrap + fold - 0.06 * v * u * u);
      }
    }
    return fixWinding(grid(pos, NU, NV), () => new THREE.Vector3(0, 0, -1));
  }, [b, wind, frame, seed]);
  useEffect(() => () => geo.dispose(), [geo]);
  const outer = useMemo(() => {
    const src = mat(kit.cape, "cloth");
    const m = src.clone();
    m.onBeforeCompile = src.onBeforeCompile;
    m.customProgramCacheKey = src.customProgramCacheKey;
    m.side = THREE.FrontSide;
    return m;
  }, [kit.cape]);
  const inner = useMemo(() => {
    const src = mat(kit.capeIn, "cloth");
    const m = src.clone();
    m.onBeforeCompile = src.onBeforeCompile;
    m.customProgramCacheKey = src.customProgramCacheKey;
    m.side = THREE.BackSide;
    return m;
  }, [kit.capeIn]);
  return (
    <>
      <mesh geometry={geo} material={outer} castShadow receiveShadow />
      <mesh geometry={geo} material={inner} receiveShadow />
    </>
  );
};

const TEX = new Map<string, THREE.CanvasTexture>();
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/**
 * The face, painted: skin tones, the shading an artist would lay in, eyes, brows and lips.
 * Drawn in head units (x across, y up from the chin) and projected onto the head from the front.
 * One painting per expression, so a mood is a different drawing on the same sculpt.
 */
const faceTex = (kit: Kit, who: string, mood: string, shut: boolean, burn: number): THREE.CanvasTexture => {
  const key = `${who}|${mood}|${shut ? 1 : 0}|${burn.toFixed(1)}`;
  const had = TEX.get(key);
  if (had) return had;
  const S = 1024;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d")!;
  c.fillStyle = kit.skin;
  c.fillRect(0, 0, S, S);
  const SX = S / (FX1 - FX0);
  const SY = S / (FY1 - FY0);
  c.setTransform(SX, 0, 0, -SY, -FX0 * SX, S + FY0 * SY);
  const blob = (x: number, y: number, rx: number, ry: number, color: string, alpha: number, blur: number) => {
    c.save();
    c.filter = `blur(${blur}px)`;
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  };
  const line = (pts: Pt[], color: string, width: number, alpha = 1, blur = 0) => {
    c.save();
    if (blur) c.filter = `blur(${blur}px)`;
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 3) c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    else if (pts.length === 4) c.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    else for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
    c.restore();
  };
  const warm = mixHex(kit.skin, "#C8503C", 0.5);
  const deep = mixHex(kit.skin, "#3A1C18", 0.62);
  const pale = mixHex(kit.skin, "#FFF2E2", 0.6);

  // ---- skin: warm and cool zones, then the shading of the forms
  blob(0, 0.37, 0.1, 0.04, pale, 0.3, 34);
  blob(0, 0.04, 0.035, 0.02, pale, 0.22, 18);
  blob(0, 0.215, 0.012, 0.045, pale, 0.3, 9);
  blob(0, -0.012, 0.13, 0.03, deep, 0.5, 30);
  blob(0, 0.445, 0.17, 0.04, mixHex(kit.hair, deep, 0.5), 0.5, 28);
  for (const sd of [-1, 1]) {
    blob(sd * 0.09, 0.185, 0.04, 0.034, warm, 0.2, 36);
    blob(sd * 0.105, 0.21, 0.03, 0.016, pale, 0.2, 16);
    blob(sd * 0.066, 0.262, 0.042, 0.025, deep, 0.42, 20);
    blob(sd * 0.064, 0.2345, 0.03, 0.008, mixHex(deep, "#6A5A7A", 0.35), 0.22, 12);
    blob(sd * 0.17, 0.25, 0.034, 0.22, deep, 0.34, 40);
    blob(sd * 0.105, 0.105, 0.03, 0.05, deep, 0.2, 30);
    blob(sd * 0.0235, 0.228, 0.0055, 0.036, deep, 0.3, 9);
    blob(sd * 0.03, 0.184, 0.006, 0.01, deep, 0.3, 6);
    line([[sd * 0.031, 0.178], [sd * 0.04, 0.155], [sd * 0.046, 0.128]], deep, 0.004, 0.2, 5);
    blob(sd * 0.012, 0.1725, 0.0062, 0.0036, "#1E0C0A", 0.9, 2.2);
  }
  blob(0, 0.2, 0.019, 0.02, warm, 0.2, 16);
  blob(0, 0.166, 0.024, 0.0055, deep, 0.55, 7);
  blob(0, 0.152, 0.0038, 0.012, deep, 0.26, 4);
  blob(0, 0.083, 0.03, 0.006, deep, 0.42, 8);
  if (!kit.long) {
    // a clean-shaven jaw still carries its shadow
    blob(0, 0.075, 0.1, 0.06, "#4E5670", 0.2, 30);
    blob(0, 0.148, 0.04, 0.012, "#4E5670", 0.16, 12);
  }

  // ---- lips
  const ym = 0.119;
  const mw = mood === "angry" ? 0.031 : 0.0345;
  const cornerL = ym + (mood === "angry" ? -0.0035 : mood === "sad" ? -0.005 : 0);
  const cornerR = ym + (mood === "angry" ? -0.0035 : mood === "sad" ? -0.005 : mood === "smirk" ? 0.007 : 0);
  const lipTop = mixHex(kit.skin, "#8A3A3A", 0.5);
  const lipLow = mixHex(kit.skin, "#B0504A", 0.42);
  c.save();
  c.filter = "blur(1.6px)";
  c.fillStyle = lipTop;
  c.beginPath();
  c.moveTo(-mw, cornerL);
  c.bezierCurveTo(-mw * 0.6, ym + 0.006, -0.014, ym + 0.0125, -0.008, ym + 0.0118);
  c.quadraticCurveTo(0, ym + 0.0078, 0.008, ym + 0.0118);
  c.bezierCurveTo(0.014, ym + 0.0125, mw * 0.6, ym + 0.006, mw, cornerR);
  c.quadraticCurveTo(0, ym - 0.002, -mw, cornerL);
  c.fill();
  c.fillStyle = lipLow;
  c.beginPath();
  c.moveTo(-mw * 0.92, cornerL);
  c.quadraticCurveTo(0, ym - 0.001, mw * 0.92, cornerR);
  c.bezierCurveTo(mw * 0.6, ym - 0.016, -mw * 0.6, ym - 0.016, -mw * 0.92, cornerL);
  c.fill();
  c.restore();
  blob(0, ym - 0.0085, 0.012, 0.0035, pale, 0.4, 4);
  if (mood === "wide") {
    blob(0, ym - 0.004, 0.02, 0.011, "#2A0C0E", 0.95, 2);
    blob(0, ym + 0.002, 0.014, 0.003, "#E8E2DA", 0.8, 1.5);
  } else line([[-mw, cornerL], [0, ym - 0.0015], [mw, cornerR]], "#34100E", 0.003, 0.95, 0.6);
  blob(-mw, cornerL, 0.004, 0.004, deep, 0.5, 4);
  blob(mw, cornerR, 0.004, 0.004, deep, 0.5, 4);

  // ---- eyes
  const open = shut ? 0 : mood === "wide" ? 1.3 : mood === "angry" ? 0.74 : mood === "sad" ? 0.86 : mood === "smirk" ? 0.9 : 1;
  const stern = mood === "angry" ? 1 : mood === "sad" ? -0.6 : 0;
  for (const sd of [-1, 1]) {
    const I: Pt = [sd * 0.0375, 0.2535];
    const O: Pt = [sd * 0.0975, 0.2605 + 0.002 * stern];
    const yT = 0.257 + 0.0138 * open;
    const yB = 0.257 - 0.0088 * open - 0.0008;
    const top: Pt[] = [I, [sd * 0.05, yT + 0.004 - 0.005 * stern * open], [sd * 0.083, yT + 0.003], O];
    const low: Pt[] = [O, [sd * 0.086, yB - 0.002], [sd * 0.052, yB - 0.0015], I];
    const ix = sd * 0.0665;
    if (open > 0.05) {
      c.save();
      c.beginPath();
      c.moveTo(I[0], I[1]);
      c.bezierCurveTo(top[1][0], top[1][1], top[2][0], top[2][1], O[0], O[1]);
      c.bezierCurveTo(low[1][0], low[1][1], low[2][0], low[2][1], I[0], I[1]);
      c.clip();
      c.fillStyle = burn > 0 ? mixHex("#E2DDD8", kit.glow, burn) : "#E2DDD8";
      c.fillRect(-0.2, 0.2, 0.4, 0.12);
      blob(sd * 0.04, 0.257, 0.01, 0.02, "#8A6A66", 0.5, 6);
      blob(sd * 0.096, 0.258, 0.008, 0.02, "#8A6A66", 0.45, 6);
      // the iris: a dark ring, the colour, fibres, the pupil
      const g = c.createRadialGradient(ix, 0.2575, 0.002, ix, 0.2575, 0.0128);
      const col = burn > 0 ? mixHex(kit.iris, "#FFFFFF", burn) : kit.iris;
      g.addColorStop(0, mixHex(col, "#FFFFFF", 0.25));
      g.addColorStop(0.62, col);
      g.addColorStop(0.86, mixHex(col, "#0A1020", burn > 0 ? 0.1 : 0.55));
      g.addColorStop(1, burn > 0 ? col : "#0C1220");
      c.fillStyle = g;
      c.beginPath();
      c.arc(ix, 0.2575, 0.0128, 0, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 44; i++) {
        const an = (i / 44) * Math.PI * 2 + hash(i) * 0.1;
        line([[ix + Math.cos(an) * 0.0052, 0.2575 + Math.sin(an) * 0.0052], [ix + Math.cos(an) * 0.0112, 0.2575 + Math.sin(an) * 0.0112]], hash(i + 9) > 0.5 ? "#FFFFFF" : "#0A1830", 0.0005, 0.22);
      }
      if (burn < 0.5) blob(ix, 0.2575, 0.0049, 0.0049, "#050508", 1, 0.6);
      // the lid's shadow across the top of the eye
      const sh = c.createLinearGradient(0, yT + 0.002, 0, yT - 0.012);
      sh.addColorStop(0, "rgba(24,10,10,0.7)");
      sh.addColorStop(1, "rgba(24,10,10,0)");
      c.fillStyle = sh;
      c.fillRect(-0.2, 0.2, 0.4, 0.12);
      if (burn < 0.5) blob(ix - 0.0042, 0.2575 + 0.0044, 0.0021, 0.0021, "#FFFFFF", 0.95, 0.5);
      c.restore();
      line(low, mixHex(deep, "#2A1410", 0.4), 0.0017, 0.6, 0.6);
      blob(I[0] - sd * 0.0005, I[1], 0.003, 0.0024, "#C06A66", 0.7, 1.5);
    }
    // the upper lid: a firm dark line, heavier toward the outer corner, and the fold above it
    const lid: Pt[] = open > 0.05 ? top : [I, [sd * 0.052, 0.2505], [sd * 0.083, 0.2515], [O[0], O[1] - 0.003]];
    line(lid, "#160C0A", 0.0036, 0.95, 0.5);
    line([[sd * 0.07, lerp(lid[1][1], lid[2][1], 0.6) - 0.0006], [sd * 0.088, lid[2][1] - 0.0006], O], "#160C0A", 0.0046, 0.9, 0.6);
    line([[sd * 0.04, yT + 0.007 - 0.004 * stern], [sd * 0.064, yT + 0.0125 - 0.003 * stern], [sd * 0.092, yT + 0.007]], deep, 0.0022, 0.55, 1.6);

    // ---- brow: a soft dark base, then the hairs
    const yb = 0.2935 + (mood === "wide" ? 0.012 : mood === "angry" ? -0.006 : mood === "sad" ? 0.003 : 0);
    const tilt = (mood === "angry" ? 13 : mood === "sad" ? -12 : mood === "smirk" && sd > 0 ? 6 : 2) * D * sd;
    const turn = (q: Pt): Pt => {
      const dx = q[0] - sd * 0.068;
      const dy = q[1] - yb;
      return [sd * 0.068 + dx * Math.cos(tilt) - dy * Math.sin(tilt), yb + dx * Math.sin(tilt) + dy * Math.cos(tilt)];
    };
    const arc = (t: number): Pt => turn([sd * lerp(0.03, 0.109, t), yb - 0.004 + 0.011 * Math.sin(Math.PI * Math.min(1, t * 0.82)) - 0.004 * t]);
    for (let k = 0; k < 7; k++) blob(arc(k / 6.4)[0], arc(k / 6.4)[1], 0.008, 0.0048 * (1 - k / 9), kit.brow, 0.5, 4);
    for (let i = 0; i < 190; i++) {
      const t = hash(i * 3.1 + (sd > 0 ? 0 : 50));
      const th = lerp(0.0098, 0.0034, t);
      const off = (hash(i * 7.7 + 2) - 0.5) * th;
      const q = arc(t);
      const up = lerp(1.15, 0.15, Math.min(1, t * 1.6));
      const dx = sd * Math.cos(up) * 0.0075;
      const dy = Math.sin(up) * 0.0075;
      line([[q[0], q[1] + off], [q[0] + dx, q[1] + off + dy]], hash(i) > 0.7 ? mixHex(kit.brow, "#FFFFFF", 0.14) : kit.brow, 0.0011, 0.85);
    }
  }
  if (mood === "angry") for (const sd of [-1, 1]) line([[sd * 0.009, 0.287], [sd * 0.012, 0.298], [sd * 0.008, 0.31]], deep, 0.002, 0.45, 1.4);

  c.setTransform(1, 0, 0, 1, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  TEX.set(key, tex);
  return tex;
};
/** Hair as strands: light and dark streaks running from the hairline to the crown. */
const hairTex = (color: string): THREE.CanvasTexture => {
  const key = `hair|${color}`;
  const had = TEX.get(key);
  if (had) return had;
  const W = 1024;
  const H = 256;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  c.fillStyle = color;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    const x = hash(i * 1.37) * W;
    const lite = hash(i * 5.1 + 3) > 0.55;
    c.globalAlpha = 0.1 + 0.25 * hash(i * 2.3 + 1);
    c.strokeStyle = lite ? mixHex(color, "#FFFFFF", 0.45) : mixHex(color, "#000000", 0.55);
    c.lineWidth = 0.6 + 2.2 * hash(i * 9.1);
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x + (hash(i) - 0.5) * 14, H * 0.33, x + (hash(i + 4) - 0.5) * 14, H * 0.66, x + (hash(i + 8) - 0.5) * 10, H);
    c.stroke();
  }
  c.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  TEX.set(key, tex);
  return tex;
};

/** The head, facing +z, in head units (the chin at the origin). */
const Head: React.FC<{ kit: Kit; who: HeroWho; mood: string; glow: number; blink: number; data: HeadData | null }> = ({ kit, who, mood, glow, blink, data }) => {
  const J = kit.jaw;
  const skin = mat(kit.skin, "skin");
  const burn = Math.round(clamp01((glow - 0.8) / 0.2) * 5) / 5;
  if (data) {
    return (
      <>
        <HeadMesh data={data} who={who} mood={mood} blink={blink} iris={kit.iris} mk={mat} />
        <HairMesh data={data} who={who} color={kit.hair} mk={mat} />
        {burn > 0.05 ? [-1, 1].map((s) => <Flare key={s} at={headPoint([s * 3.15, 3.62, 11.2])} size={0.13 + 0.09 * burn} color={kit.glow} power={3} k={0.75 * burn} />) : null}
      </>
    );
  }
  const face = mat("#FFFFFF", "skin", undefined, 0, faceTex(kit, who, mood, blink > 0.5, burn));
  const hair = mat("#FFFFFF", "hair", undefined, 0, hairTex(kit.hair));
  const z0 = headZ(0.066, 0.257, J);
  return (
    <>
      <Bone a={[0, 0.09, -0.025]} b={[0, -NECK3D / HEAD3D - 0.07, -0.035]} geo={limbGeo(0.078 + 0.014 * J, 0.092 + 0.016 * J)} m={skin} />
      <Shape geo={headGeo(J)} m={face} />
      {[-1, 1].map((s) => (
        <group key={`e${s}`}>
          <Ball at={[s * (headW(0.225, J) - 0.003), 0.225, -0.018]} r={[0.014, 0.04, 0.024]} m={skin} rot={[0, s * -0.3, 0]} />
          {burn > 0.05 ? <Flare at={[s * 0.066, 0.257, z0 + 0.04]} size={0.13 + 0.09 * burn} color={kit.glow} power={3} k={0.75 * burn} /> : null}
        </group>
      ))}
      <Shape geo={hairGeo(kit.long, J)} m={hair} />
      {who === "superman" ? (
        <>
          <Bone a={[0.004, 0.4, headZ(0.004, 0.4, J) + 0.012]} b={[-0.022, 0.362, headZ(-0.022, 0.362, J) + 0.01]} geo={limbGeo(0.012, 0.007)} m={hair} ink={false} />
          <Bone a={[-0.022, 0.362, headZ(-0.022, 0.362, J) + 0.01]} b={[-0.01, 0.342, headZ(-0.01, 0.342, J) + 0.008]} geo={limbGeo(0.007, 0.003)} m={hair} ink={false} />
        </>
      ) : null}
    </>
  );
};

/** A sculpted hero: the same props as `Hero`. */
export const Hero3D: React.FC<HeroProps> = ({ who, position = [0, 0, 0], scale = 1, facing = 1, armL: aL, armR: aR, lean = 0, head = 0, pose, mood, glow = 0.5, wind = 0, frame, fps = 30, name = who }) => {
  const kit = KITS[who]!;
  const headData = useHeadData();
  const b = kit.build;
  const L = frame === undefined ? { blink: 0, tilt: 0, breath: 1 } : life(name, frame, fps);
  const breathe = (L.breath - 1) * 90;
  const p: Pose = { view: 0, lean, head: head + L.tilt * 0.7, armR: raise((aR ?? 12) + breathe, 1), armL: raise((aL ?? 12) + breathe, -1), legR: [9, 1], legL: [-9, -1], ...pose };
  const shf = lerp(0.78, 1, (b - 0.7) / 0.3);
  const S = solve({ ...p, shoulders: shf });
  const side = S.view > 0.5;
  const yaw = side ? Math.PI / 2 : 0;
  const hd = -S.lean - (p.head ?? 0);
  const sc = scale * kit.h;

  const suit = mat(kit.suit, "suit");
  const fore = mat(kit.fore, "suit");
  const hand = mat(kit.hand, kit.hand === kit.skin ? "skin" : "suit");
  const shin = mat(kit.shin, "trim");
  const cuff = mat(kit.cuff, "trim");

  const zArm = 0.27 * shf;
  const zLeg = 0.115;
  /** The side a muscle sits on: forward of a bone, in the plane the pose is drawn in. */
  const fwd = (a: V3, c: V3): V3 => {
    if (!side) return [0, 0, 1];
    const dx = c[0] - a[0];
    const dy = c[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l, 0];
  };
  const arm = (A: typeof S.armR, key: "R" | "L") => {
    const s = key === "R" ? 1 : -1;
    let sh: V3, el: V3, ha: V3, tip: V3;
    if (side) {
      sh = [A.sh[0], A.sh[1], s * zArm];
      el = [A.el[0], A.el[1], s * zArm * 1.05];
      ha = [A.ha[0], A.ha[1], s * zArm * 0.95];
      tip = [A.tip[0], A.tip[1], s * zArm * 0.93];
    } else {
      // an arm that crosses the body comes forward of it
      const cross = (key === "R" ? p.armRFront : p.armLFront) ?? (Math.abs(A.ha[0]) < 0.24 * b && A.ha[1] > S.hip[1] - 0.1 && A.ha[1] < S.neck[1] + 0.1);
      sh = [A.sh[0], A.sh[1], 0];
      el = [A.el[0], A.el[1], cross ? 0.2 : 0.01];
      ha = [A.ha[0], A.ha[1], cross ? 0.36 : 0.06];
      tip = [A.tip[0], A.tip[1], cross ? 0.4 : 0.08];
    }
    const dir: V3 = [tip[0] - ha[0], tip[1] - ha[1], tip[2] - ha[2]];
    const up: V3 = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]];
    const lo: V3 = [ha[0] - el[0], ha[1] - el[1], ha[2] - el[2]];
    const f = fwd(sh, el);
    const ff = fwd(el, ha);
    return (
      <group key={`arm${key}`}>
        {/* deltoid, then biceps in front and triceps behind */}
        <Ball at={plus(sh, up, 0.1)} r={[0.118 * b, 0.158 * b, 0.118 * b]} m={who === "sentry" ? fore : suit} toward={up} />
        <Bone a={sh} b={el} geo={limbGeo(0.09 * b, 0.066 * b, 0.02 * b)} m={suit} />
        <Ball at={plus(along(sh, el, 0.52), f, 0.03 * b)} r={[0.068 * b, 0.135, 0.07 * b]} m={suit} toward={up} />
        <Ball at={plus(along(sh, el, 0.5), f, -0.032 * b)} r={[0.064 * b, 0.15, 0.062 * b]} m={suit} toward={up} />
        <Ball at={el} r={0.066 * b} m={suit} />
        <Bone a={el} b={ha} geo={limbGeo(0.068 * b, 0.048, 0.022 * b)} m={fore} />
        <Ball at={plus(along(el, ha, 0.26), ff, 0.016 * b)} r={[0.056 * b, 0.12, 0.058 * b]} m={kit.glove < 1 ? suit : fore} toward={lo} />
        {kit.glove < 1 ? (
          <>
            <Bone a={el} b={along(el, ha, kit.glove)} geo={limbGeo(0.07 * b, 0.07 * b * lerp(1, 0.8, kit.glove), 0.014 * b)} m={suit} />
            <Bone a={along(el, ha, kit.glove - 0.05)} b={along(el, ha, kit.glove + 0.08)} geo={limbGeo(0.074 * b, 0.07 * b)} m={cuff} />
          </>
        ) : null}
        <Ball at={ha} r={0.047} m={hand} />
        <Ball at={plus(ha, dir, 0.6)} r={[0.064, 0.082, 0.058]} m={hand} toward={dir} />
        <Ball at={plus(plus(ha, dir, 0.45), ff, 0.045)} r={[0.026, 0.045, 0.028]} m={hand} toward={dir} ink={false} />
      </group>
    );
  };
  const leg = (Gm: typeof S.legR, key: "R" | "L") => {
    const s = key === "R" ? 1 : -1;
    let hip: V3, knee: V3, ankle: V3, toe: V3, heel: V3;
    if (side) {
      hip = [Gm.hip[0], Gm.hip[1], s * zLeg];
      knee = [Gm.knee[0], Gm.knee[1], s * zLeg];
      ankle = [Gm.ankle[0], Gm.ankle[1], s * zLeg];
      toe = [Gm.toe[0], Gm.toe[1], s * zLeg];
      const fd: Pt = [Gm.toe[0] - Gm.ankle[0], Gm.toe[1] - Gm.ankle[1]];
      heel = [Gm.ankle[0] - fd[0] * 0.3, Gm.ankle[1] - fd[1] * 0.3 - 0.02, s * zLeg];
    } else {
      hip = [Gm.hip[0], Gm.hip[1], 0];
      knee = [Gm.knee[0], Gm.knee[1], 0.03];
      ankle = [Gm.ankle[0], Gm.ankle[1], 0];
      // seen from the front the foot comes toward the camera, toes dropped
      toe = [Gm.ankle[0] + s * 0.03, Gm.ankle[1] - 0.11, 0.17];
      heel = [Gm.ankle[0], Gm.ankle[1] - 0.03, -0.05];
    }
    const th: V3 = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]];
    const sn: V3 = [ankle[0] - knee[0], ankle[1] - knee[1], ankle[2] - knee[2]];
    const f = fwd(hip, knee);
    const fs = fwd(knee, ankle);
    return (
      <group key={`leg${key}`}>
        <Ball at={hip} r={0.132 * b} m={suit} />
        <Bone a={hip} b={knee} geo={limbGeo(0.128 * b, 0.084 * b, 0.018 * b)} m={suit} />
        {/* the quadriceps in front, the hamstring behind */}
        <Ball at={plus(along(hip, knee, 0.42), f, 0.034 * b)} r={[0.098 * b, 0.215, 0.098 * b]} m={suit} toward={th} />
        <Ball at={plus(along(hip, knee, 0.45), f, -0.03 * b)} r={[0.09 * b, 0.2, 0.086 * b]} m={suit} toward={th} />
        <Ball at={plus(knee, f, 0.012)} r={[0.08 * b, 0.086 * b, 0.08 * b]} m={suit} />
        <Bone a={knee} b={ankle} geo={limbGeo(0.082 * b, 0.052, 0.02 * b)} m={shin} />
        {/* the calf, then the top of the boot */}
        <Ball at={plus(along(knee, ankle, 0.3), fs, -0.03 * b)} r={[0.07 * b, 0.165, 0.072 * b]} m={shin} toward={sn} />
        <Bone a={knee} b={along(knee, ankle, kit.boot)} geo={limbGeo(0.086 * b, 0.088 * b, 0.006)} m={suit} />
        <Ball at={plus(along(knee, ankle, kit.boot * 0.55), fs, -0.026 * b)} r={[0.068 * b, 0.07, 0.07 * b]} m={suit} toward={sn} ink={false} />
        <Bone a={along(knee, ankle, kit.boot - 0.03)} b={along(knee, ankle, kit.boot + 0.07)} geo={limbGeo(0.095 * b, 0.086 * b)} m={cuff} />
        <Ball at={ankle} r={0.056} m={shin} />
        <Bone a={heel} b={toe} geo={limbGeo(0.066, 0.048, 0.008)} m={shin} />
        <Ball at={heel} r={0.064} m={shin} />
        <Ball at={toe} r={0.048} m={shin} />
      </group>
    );
  };

  const disc = (r: number): Pt[] => Array.from({ length: 14 }, (_, i) => [r * Math.cos((i / 14) * Math.PI * 2), 0.135 + (r * Math.sin((i / 14) * Math.PI * 2)) / SPINE] as Pt);
  const emblem =
    who === "superman" ? (
      <>
        <Shape geo={loftGeo(b, BOTTOM, 0.135, 0.008)} m={mat("#D01C28", "trim")} />
        <Shape geo={loftGeo(b, 0.1, 0.185, 0.017)} m={mat("#F5C518", "trim")} />
        <Ball at={[0, 0.142 * SPINE, surf(0, 0.142, b) + 0.02]} r={[0.058, 0.04, 0.014]} m={mat("#F5C518", "trim")} />
        {/* the shield: an ink edge, the red border, the yellow field, the red S */}
        <mesh geometry={fanGeo(`sh0${b}`, [[-0.232, 0.922], [0.232, 0.922], [0.288, 0.8], [0, 0.488], [-0.288, 0.8]], [0, 0.77], 0.004, b)} material={mat("#0E0C14", "eye")} />
        <mesh geometry={fanGeo(`shA${b}`, [[-0.218, 0.91], [0.218, 0.91], [0.268, 0.8], [0, 0.508], [-0.268, 0.8]], [0, 0.77], 0.009, b)} material={mat("#D01C28", "trim")} receiveShadow />
        <mesh geometry={fanGeo(`shB${b}`, [[-0.176, 0.877], [0.176, 0.877], [0.214, 0.8], [0, 0.572], [-0.214, 0.8]], [0, 0.77], 0.014, b)} material={mat("#F5C518", "trim")} receiveShadow />
        <mesh geometry={ribbonGeo(`shS${b}`, sPath(0, 0.762, 0.108), 0.052, 0.019, b)} material={mat("#D01C28", "trim")} />
        {/* the neckline */}
        <Shape geo={loftGeo(b, 1.0, 1.075, 0.008)} m={mat("#D01C28", "trim")} />
      </>
    ) : (
      <>
        <Shape geo={loftGeo(b, 0.07, 0.2, 0.015)} m={mat(kit.fore, "trim")} />
        <mesh geometry={fanGeo(`bk0${b}`, disc(0.1), [0, 0.135], 0.022, b)} material={mat("#0E0C14", "eye")} />
        <mesh geometry={fanGeo(`bk${b}`, disc(0.088), [0, 0.135], 0.028, b)} material={mat("#F7DE7C", "trim")} />
        <mesh geometry={ribbonGeo(`bkS${b}`, sPath(0, 0.135, 0.052), 0.026, 0.034, b)} material={mat(kit.fore, "trim")} />
        {/* blue over the shoulders, running into the cape */}
        <Shape geo={loftGeo(b, 0.93, 1.075, 0.01)} m={mat(kit.fore, "suit")} />
      </>
    );

  return (
    <group position={position} scale={[facing * sc, sc, sc]}>
      {leg(S.legL, "L")}
      {leg(S.legR, "R")}
      <group position={[S.hip[0], S.hip[1], 0]} rotation={[0, 0, -S.lean * D]}>
        <group rotation={[0, yaw, 0]}>
          <Shape geo={loftGeo(b, BOTTOM, 1.06)} m={suit} />
          {emblem}
          {/* the slope from the neck to the shoulders, and the shoulder blades */}
          {[-1, 1].map((s) => (
            <group key={`tr${s}`}>
              <Ball at={[s * 0.15 * b, 0.95 * SPINE, -0.03]} r={[0.15 * b, 0.075, 0.12 * b]} m={who === "sentry" ? fore : suit} rot={[0, 0, s * -0.36]} />
              <Ball at={[s * 0.15 * b, 0.7 * SPINE, -prof(SIDE_B, 0.7, b) + 0.05]} r={[0.14 * b, 0.2, 0.08]} m={suit} ink={false} />
            </group>
          ))}
          <Cape kit={kit} wind={wind} frame={frame ?? 0} seed={who === "superman" ? 0.4 : 2.1} />
        </group>
      </group>
      {arm(S.armL, "L")}
      {arm(S.armR, "R")}
      <group position={[S.neck[0], S.neck[1], 0]} rotation={[0, 0, hd * D]}>
        <group rotation={[0, yaw, 0]} position={[0, NECK3D, 0]} scale={HEAD3D}>
          <Head kit={kit} who={who} mood={mood ?? "neutral"} glow={glow} blink={L.blink} data={headData} />
        </group>
      </group>
    </group>
  );
};
