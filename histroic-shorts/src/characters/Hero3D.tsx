import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Flare } from "../comic3d/CineStage";
import { mixHex } from "../comic3d/palette";
import { life } from "./face";
import { Pose, solve } from "./Figure";
import type { HeroProps, HeroWho } from "./Hero";
import { raise } from "./Witch";

// The same heroes as Hero.tsx, sculpted: every part is a real lit 3D form on the SAME skeleton, so a pose,
// a contact point (heroJoints) and a piece of choreography written for the drawn card works unchanged.
// A pose is still planar: view 0 = facing the camera (+z), view 1 = in profile facing +x, with the near
// (R) limbs toward the camera and the far (L) limbs behind.

type V3 = [number, number, number];
type Pt = [number, number];
const D = Math.PI / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const SPINE = 0.84;
const UP = new THREE.Vector3(0, 1, 0);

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
};

const KITS: Partial<Record<HeroWho, Kit>> = {
  superman: { h: 1.08, build: 1.17, suit: "#1F4FC0", fore: "#1F4FC0", hand: "#EDB48A", shin: "#C81E28", cuff: "#A01624", skin: "#EDB48A", hair: "#15121E", brow: "#15121E", iris: "#2F6FD0", cape: "#C81E28", capeIn: "#7E1022", glow: "#FF3A2A", jaw: 1, long: false },
  sentry: { h: 1.07, build: 1.15, suit: "#EDB822", fore: "#2142A8", hand: "#2142A8", shin: "#2142A8", cuff: "#19327E", skin: "#EFBE98", hair: "#F4C83A", brow: "#9A7420", iris: "#3F8FE0", cape: "#2142A8", capeIn: "#142460", glow: "#FFD23C", jaw: 0.88, long: true },
};
/** Whether this character has a sculpted version. */
export const has3D = (who: HeroWho) => !!KITS[who];

// ------------------------------------------------------------------ materials
type Finish = "suit" | "skin" | "cloth" | "hair" | "eye" | "trim";
const MATS = new Map<string, THREE.MeshPhysicalMaterial>();
/** One material per colour and finish. Every surface carries a soft rim so a figure separates from a dark sky. */
const mat = (color: string, finish: Finish = "suit", emissive?: string, power = 0): THREE.MeshPhysicalMaterial => {
  const key = `${color}|${finish}|${emissive ?? ""}|${power.toFixed(2)}`;
  let m = MATS.get(key);
  if (m) return m;
  const F = {
    suit: { roughness: 0.6, clearcoat: 0.1, clearcoatRoughness: 0.6, sheen: 0.4, rim: 0.3, floor: 0.3 },
    trim: { roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5, sheen: 0, rim: 0.26, floor: 0.32 },
    skin: { roughness: 0.66, clearcoat: 0.04, clearcoatRoughness: 0.7, sheen: 0.5, rim: 0.26, floor: 0.4 },
    cloth: { roughness: 0.7, clearcoat: 0, clearcoatRoughness: 1, sheen: 1, rim: 0.22, floor: 0.26 },
    hair: { roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.5, sheen: 0.3, rim: 0.3, floor: 0.3 },
    eye: { roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.3, sheen: 0, rim: 0, floor: 0.42 },
  }[finish];
  m = new THREE.MeshPhysicalMaterial({ color, roughness: F.roughness, metalness: 0, clearcoat: F.clearcoat, clearcoatRoughness: F.clearcoatRoughness, sheen: F.sheen, sheenRoughness: 0.5, sheenColor: new THREE.Color(mixHex(color, "#FFFFFF", 0.45)), side: finish === "cloth" ? THREE.DoubleSide : THREE.FrontSide });
  if (emissive && power > 0) {
    m.emissive = new THREE.Color(emissive);
    m.emissiveIntensity = power;
  }
  {
    const rim = new THREE.Color(mixHex(color, "#DCE8FF", 0.55));
    const k = F.rim;
    const floor = emissive && power > 0 ? 0 : F.floor;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.rimColor = { value: rim };
      sh.uniforms.rimK = { value: k };
      sh.uniforms.keyK = { value: floor };
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 rimColor;\nuniform float rimK;\nuniform float keyK;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float rimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.2); totalEmissiveRadiance += rimColor * rimF * rimK; float keyW = pow(clamp(dot(normalize(normal), normalize(vec3(-0.5, 0.62, 0.6))) * 0.5 + 0.5, 0.0, 1.0), 1.6); totalEmissiveRadiance += diffuseColor.rgb * keyK * (0.3 + 1.0 * keyW); }");
    };
    m.customProgramCacheKey = () => `rim-${finish}-${floor > 0 ? 1 : 0}`;
  }
  MATS.set(key, m);
  return m;
};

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

// torso profiles from the drawn figure: [height along the spine, half-size]
const FRONT: Pt[] = [[0, 0.175], [0.12, 0.17], [0.3, 0.15], [0.52, 0.2], [0.76, 0.285], [0.9, 0.3], [0.985, 0.2], [1.06, 0.075]];
const SIDE_F: Pt[] = [[0, 0.12], [0.12, 0.12], [0.3, 0.105], [0.52, 0.16], [0.76, 0.225], [0.9, 0.19], [0.985, 0.11], [1.06, 0.07]];
const SIDE_B: Pt[] = [[0, 0.15], [0.12, 0.15], [0.3, 0.1], [0.52, 0.14], [0.76, 0.175], [0.9, 0.17], [0.985, 0.12], [1.06, 0.075]];
const BOTTOM = -0.15;
/** A smooth read of a profile at height t, for a build. Below the hips it rounds off to a point. */
const prof = (arr: Pt[], t: number, b: number): number => {
  const val = (j: number) => arr[Math.min(arr.length - 1, Math.max(0, j))][1] * (j < 3 ? lerp(1, b, 0.5) : b);
  if (t < 0) return val(0) * Math.sqrt(Math.max(0, 1 - (t / BOTTOM) ** 2));
  let i = 0;
  while (i < arr.length - 2 && arr[i + 1][0] < t) i++;
  const k = clamp01((t - arr[i][0]) / (arr[i + 1][0] - arr[i][0]));
  const p0 = val(i - 1);
  const p1 = val(i);
  const p2 = val(i + 1);
  const p3 = val(i + 2);
  return 0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (-p0 + 3 * p1 - 3 * p2 + p3) * k * k * k);
};
const NP = 2.3; // how square the trunk's cross-section is (2 = an ellipse)
const spow = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / NP);
/** The chest: two pectorals and the groove between them. */
const chestForm = (x: number, t: number, b: number) => 1 + 0.1 * Math.exp(-(((Math.abs(x) - 0.15 * b) / (0.1 * b)) ** 2)) * Math.exp(-(((t - 0.73) / 0.11) ** 2)) - 0.07 * Math.exp(-((x / 0.035) ** 2)) * Math.exp(-(((t - 0.7) / 0.15) ** 2));
/** How far forward the front of the trunk is at (x across, t up the spine). */
const surf = (x: number, t: number, b: number) => {
  const w = prof(FRONT, t, b);
  return prof(SIDE_F, t, b) * Math.max(0, 1 - Math.abs(x / w) ** NP) ** (1 / NP) * chestForm(x, t, b);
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
/** A length of the trunk from t0 to t1, `grow` proud of the body (belts, trunks, collars). */
const loftGeo = (b: number, t0: number, t1: number, grow = 0): THREE.BufferGeometry => {
  const key = `t${b}|${t0}|${t1}|${grow}`;
  let g = GEOS.get(key);
  if (g) return g;
  const NS = 40;
  const NR = Math.max(3, Math.round((t1 - t0) * 34));
  const pos: number[] = [];
  const idx: number[] = [];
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
    }
  }
  const R = NS + 1;
  for (let j = 0; j < NR; j++)
    for (let i = 0; i < NS; i++) {
      const a = j * R + i;
      idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1);
    }
  // caps
  const c0 = pos.length / 3;
  pos.push(0, t0 * SPINE, 0);
  const c1 = c0 + 1;
  pos.push(0, t1 * SPINE, 0);
  for (let i = 0; i < NS; i++) {
    idx.push(c0, i, i + 1);
    idx.push(c1, NR * R + i + 1, NR * R + i);
  }
  g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  fixWinding(g, (p) => new THREE.Vector3(p.x, 0, p.z));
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
    for (let s = 0; s < 8; s++) ring.push([lerp(p[0], q[0], s / 8), lerp(p[1], q[1], s / 8)]);
  });
  const K = 6;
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
  // a smooth pass through the points
  const fine: Pt[] = [];
  const at = (i: number) => path[Math.min(path.length - 1, Math.max(0, i))];
  for (let i = 0; i < path.length - 1; i++)
    for (let s = 0; s < 6; s++) {
      const k = s / 6;
      const cr = (d: 0 | 1) => 0.5 * (2 * at(i)[d] + (-at(i - 1)[d] + at(i + 1)[d]) * k + (2 * at(i - 1)[d] - 5 * at(i)[d] + 4 * at(i + 1)[d] - at(i + 2)[d]) * k * k + (-at(i - 1)[d] + 3 * at(i)[d] - 3 * at(i + 1)[d] + at(i + 2)[d]) * k * k * k);
      fine.push([cr(0), cr(1)]);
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
    const hw = (width / 2) * (0.4 + 0.6 * Math.sin(Math.PI * (i / (fine.length - 1))));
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

// ------------------------------------------------------------------ parts
const Bone: React.FC<{ a: V3; b: V3; geo: THREE.BufferGeometry; m: THREE.Material }> = ({ a, b, geo, m }) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = d.length() || 1e-4;
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.multiplyScalar(1 / L));
  return <mesh geometry={geo} material={m} position={a} quaternion={q} scale={[1, L, 1]} castShadow receiveShadow />;
};
const Ball: React.FC<{ at: V3; r: number | V3; m: THREE.Material; rot?: V3; toward?: V3 }> = ({ at, r, m, rot, toward }) => {
  const q = toward ? new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...toward).normalize()) : undefined;
  return <mesh geometry={SPH} material={m} position={at} scale={typeof r === "number" ? [r, r, r] : r} {...(q ? { quaternion: q } : { rotation: rot ?? [0, 0, 0] })} castShadow receiveShadow />;
};

/** The cape: pinned across the shoulders, hanging down the back, lifted and rippled by `wind`. Built in the trunk's own space. */
const Cape: React.FC<{ kit: Kit; wind: number; frame: number; seed: number }> = ({ kit, wind, frame, seed }) => {
  const b = kit.build;
  const geo = useMemo(() => {
    const NU = 14;
    const NV = 22;
    const LEN = 1.62;
    const pos: number[] = [];
    const idx: number[] = [];
    const back = prof(SIDE_B, 0.96, b);
    for (let j = 0; j <= NV; j++) {
      const v = j / NV;
      // the centre line: down the back, swinging away from it with the wind
      let y = 0.99 * SPINE;
      let z = -back - 0.02;
      const steps = 12;
      for (let s = 0; s < steps; s++) {
        const vv = (v * (s + 0.5)) / steps;
        const ang = (7 + 16 * vv + wind * 46 * vv ** 0.7 + (3 + 7 * wind) * Math.sin(vv * 5.2 - frame * 0.33 + seed)) * D;
        y -= (Math.cos(ang) * LEN * v) / steps;
        z -= (Math.sin(ang) * LEN * v) / steps;
      }
      const half = (0.3 * b + 0.26 * v ** 0.8) * (1 + 0.12 * wind * v);
      for (let i = 0; i <= NU; i++) {
        const u = (i / NU) * 2 - 1;
        // over the shoulders at the top, then folds that deepen toward the hem
        const wrap = 0.17 * b * Math.abs(u) ** 2.2 * (1 - v) ** 3;
        const fold = 0.05 * v * Math.cos(u * Math.PI * 2.5 + seed) + (0.02 + 0.05 * wind) * v * Math.sin(v * 8 - frame * 0.42 + u * 2.2 + seed);
        pos.push(u * half, y + 0.03 * (1 - Math.abs(u)) * (1 - v) ** 4, z + wrap + fold - 0.05 * v * u * u);
      }
    }
    const R = NU + 1;
    for (let j = 0; j < NV; j++)
      for (let i = 0; i < NU; i++) {
        const a = j * R + i;
        idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return fixWinding(g, () => new THREE.Vector3(0, 0, -1));
  }, [b, wind, frame, seed]);
  useEffect(() => () => geo.dispose(), [geo]);
  const outer = useMemo(() => {
    const m = mat(kit.cape, "cloth").clone();
    m.side = THREE.FrontSide;
    return m;
  }, [kit.cape]);
  const inner = useMemo(() => {
    const m = mat(kit.capeIn, "cloth").clone();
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

/** The head, facing +z, in head units (the neck joint at the origin). */
const Head: React.FC<{ kit: Kit; who: HeroWho; mood: string; glow: number; blink: number; gaze: [number, number] }> = ({ kit, who, mood, glow, blink, gaze }) => {
  const skin = mat(kit.skin, "skin");
  const hair = mat(kit.hair, "hair");
  const burn = clamp01((glow - 0.8) / 0.2);
  const white = mat(burn > 0 ? mixHex("#E4E4EA", kit.glow, burn) : "#E4E4EA", "eye", kit.glow, burn * 5);
  const iris = mat(burn > 0 ? mixHex(kit.iris, "#FFFFFF", burn) : kit.iris, "eye", kit.glow, burn * 7);
  const pupil = mat("#0E0C14", "eye");
  const brow = mat(kit.brow, "hair");
  const lip = mat("#6A2228", "skin");
  const J = kit.jaw;
  const hi = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFFFFF").multiplyScalar(1.6), toneMapped: false }), []);
  const open = (mood === "wide" ? 1.12 : mood === "angry" ? 0.74 : mood === "sad" ? 0.82 : mood === "smirk" ? 0.86 : 0.94) * (1 - 0.9 * blink);
  const tilt = mood === "angry" ? 22 : mood === "sad" ? -16 : mood === "wide" ? 2 : mood === "smirk" ? 7 : 4;
  const browY = 0.304 + (mood === "wide" ? 0.03 : mood === "angry" ? -0.012 : mood === "sad" ? 0.008 : 0);
  const ER = 0.047;
  return (
    <>
      <Bone a={[0, -0.09, -0.005]} b={[0, 0.14, 0.0]} geo={limbGeo(0.092 * J + 0.012, 0.082)} m={skin} />
      <Ball at={[0, 0.27, 0]} r={[0.172, 0.21, 0.185]} m={skin} />
      {/* jaw and chin */}
      <Ball at={[0, 0.145, 0.03]} r={[0.128 + 0.016 * J, 0.13, 0.152]} m={skin} />
      <Ball at={[0, 0.068, 0.1]} r={[0.068 + 0.016 * J, 0.05, 0.06]} m={skin} />
      {/* nose */}
      <Ball at={[0, 0.2, 0.176]} r={[0.021, 0.044, 0.036]} m={skin} rot={[-0.3, 0, 0]} />
      {[-1, 1].map((s) => {
        const ex = s * 0.072;
        const ix = ex - s * 0.003 + gaze[0] * 0.007;
        const iy = 0.258 + gaze[1] * 0.004;
        const ez = 0.142;
        return (
          <group key={`e${s}`}>
            <Ball at={[s * 0.169, 0.235, -0.012]} r={[0.022, 0.05, 0.032]} m={skin} />
            {/* the eyeball sits in the head and shows through the skin; the brow is its upper lid */}
            <Ball at={[ex, 0.258, ez]} r={[ER, ER * open, ER]} m={white} />
            <Ball at={[ix, iy, ez + ER - 0.004]} r={[0.021, 0.021 * Math.min(1, open * 1.05), 0.006]} m={iris} />
            {burn < 0.5 ? <Ball at={[ix, iy, ez + ER]} r={[0.0105, 0.0105 * Math.min(1, open * 1.05), 0.004]} m={pupil} /> : null}
            {burn < 0.5 && blink < 0.5 ? <mesh geometry={SPH} material={hi} position={[ix + 0.008, iy + 0.008 * open, ez + ER + 0.003]} scale={0.0048} /> : null}
            <Ball at={[s * 0.074, browY, 0.178]} r={[0.052, 0.0155, 0.018]} m={brow} rot={[0, s * 0.32, s * tilt * D]} />
            {burn > 0.05 ? <Flare at={[ex, 0.258, 0.21]} size={0.16 + 0.1 * burn} color={kit.glow} power={3} k={0.75 * burn} /> : null}
          </group>
        );
      })}
      {/* the mouth */}
      {mood === "smirk" ? (
        <Ball at={[0.012, 0.126, 0.181]} r={[0.045, 0.007, 0.01]} m={lip} rot={[0, 0, 0.2]} />
      ) : mood === "wide" ? (
        <Ball at={[0, 0.118, 0.178]} r={[0.03, 0.021, 0.012]} m={mat("#3A1016", "skin")} />
      ) : (
        <>
          <Ball at={[0, mood === "neutral" ? 0.124 : 0.128, 0.183]} r={[mood === "angry" ? 0.032 : 0.042, 0.0065, 0.01]} m={lip} />
          {mood !== "neutral"
            ? [-1, 1].map((s) => <Ball key={`m${s}`} at={[s * 0.042, 0.121, 0.174]} r={[0.018, 0.006, 0.009]} m={lip} rot={[0, s * 0.35, s * -0.5]} />)
            : null}
        </>
      )}
      {/* hair */}
      {kit.long ? (
        <>
          <Ball at={[0, 0.312, -0.03]} r={[0.194, 0.206, 0.207]} m={hair} />
          <Ball at={[0, 0.1, -0.105]} r={[0.19, 0.29, 0.115]} m={hair} />
          {[-1, 1].map((s) => (
            <group key={`lk${s}`}>
              <Bone a={[s * 0.168, 0.36, 0.035]} b={[s * 0.2, -0.04, -0.01]} geo={limbGeo(0.056, 0.03, 0.012)} m={hair} />
              <Ball at={[s * 0.07, 0.445, 0.09]} r={[0.085, 0.05, 0.085]} m={hair} rot={[0.3, 0, s * -0.35]} />
            </group>
          ))}
        </>
      ) : (
        <>
          <Ball at={[0, 0.315, -0.03]} r={[0.187, 0.202, 0.202]} m={hair} />
          <Ball at={[0.015, 0.45, 0.075]} r={[0.125, 0.055, 0.085]} m={hair} rot={[0.25, 0, -0.12]} />
          {who === "superman" ? <Ball at={[-0.012, 0.392, 0.168]} r={[0.02, 0.034, 0.014]} m={hair} rot={[0, 0, 0.5]} /> : null}
        </>
      )}
    </>
  );
};

/** A sculpted hero: the same props as `Hero`. */
export const Hero3D: React.FC<HeroProps> = ({ who, position = [0, 0, 0], scale = 1, facing = 1, armL: aL, armR: aR, lean = 0, head = 0, pose, mood, glow = 0.5, wind = 0, frame, fps = 30, name = who }) => {
  const kit = KITS[who]!;
  const b = kit.build;
  const L = frame === undefined ? { blink: 0, gaze: [0, 0] as [number, number], tilt: 0, breath: 1 } : life(name, frame, fps);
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
  const arm = (A: typeof S.armR, key: "R" | "L") => {
    const s = key === "R" ? 1 : -1;
    let sh: V3, el: V3, ha: V3, tip: V3;
    if (side) {
      sh = [A.sh[0], A.sh[1], s * zArm];
      el = [A.el[0], A.el[1], s * zArm * 1.04];
      ha = [A.ha[0], A.ha[1], s * zArm * 0.94];
      tip = [A.tip[0], A.tip[1], s * zArm * 0.92];
    } else {
      // an arm that crosses the body comes forward of it
      const cross = (key === "R" ? p.armRFront : p.armLFront) ?? (Math.abs(A.ha[0]) < 0.24 * b && A.ha[1] > S.hip[1] - 0.1 && A.ha[1] < S.neck[1] + 0.1);
      sh = [A.sh[0], A.sh[1], 0];
      el = [A.el[0], A.el[1], cross ? 0.2 : 0.01];
      ha = [A.ha[0], A.ha[1], cross ? 0.36 : 0.06];
      tip = [A.tip[0], A.tip[1], cross ? 0.4 : 0.08];
    }
    const dir: V3 = [tip[0] - ha[0], tip[1] - ha[1], tip[2] - ha[2]];
    const fist: V3 = [ha[0] + dir[0] * 0.55, ha[1] + dir[1] * 0.55, ha[2] + dir[2] * 0.55];
    return (
      <group key={`arm${key}`}>
        <Ball at={sh} r={0.108 * b} m={suit} />
        <Bone a={sh} b={el} geo={limbGeo(0.098 * b, 0.068 * b, 0.026 * b)} m={suit} />
        <Ball at={el} r={0.068 * b} m={suit} />
        <Bone a={el} b={ha} geo={limbGeo(0.07 * b, 0.05, 0.02 * b)} m={fore} />
        {kit.fore !== kit.suit ? <Bone a={el} b={[lerp(el[0], ha[0], 0.2), lerp(el[1], ha[1], 0.2), lerp(el[2], ha[2], 0.2)]} geo={limbGeo(0.078 * b, 0.076 * b)} m={cuff} /> : null}
        <Ball at={fist} r={[0.07, 0.088, 0.064]} m={hand} toward={dir} />
      </group>
    );
  };
  const leg = (G: typeof S.legR, key: "R" | "L") => {
    const s = key === "R" ? 1 : -1;
    let hip: V3, knee: V3, ankle: V3, toe: V3, heel: V3;
    if (side) {
      hip = [G.hip[0], G.hip[1], s * zLeg];
      knee = [G.knee[0], G.knee[1], s * zLeg];
      ankle = [G.ankle[0], G.ankle[1], s * zLeg];
      toe = [G.toe[0], G.toe[1], s * zLeg];
      const fd: Pt = [G.toe[0] - G.ankle[0], G.toe[1] - G.ankle[1]];
      heel = [G.ankle[0] - fd[0] * 0.3, G.ankle[1] - fd[1] * 0.3 - 0.02, s * zLeg];
    } else {
      hip = [G.hip[0], G.hip[1], 0];
      knee = [G.knee[0], G.knee[1], 0.03];
      ankle = [G.ankle[0], G.ankle[1], 0];
      // seen from the front the foot comes toward the camera, toes dropped
      toe = [G.ankle[0] + s * 0.03, G.ankle[1] - 0.11, 0.17];
      heel = [G.ankle[0], G.ankle[1] - 0.03, -0.05];
    }
    return (
      <group key={`leg${key}`}>
        <Ball at={hip} r={0.136 * b} m={suit} />
        <Bone a={hip} b={knee} geo={limbGeo(0.135 * b, 0.088 * b, 0.026 * b)} m={suit} />
        <Ball at={knee} r={0.088 * b} m={kit.shin === kit.suit ? suit : shin} />
        <Bone a={knee} b={ankle} geo={limbGeo(0.088 * b, 0.054, 0.032 * b)} m={shin} />
        {kit.shin !== kit.suit ? <Bone a={knee} b={[lerp(knee[0], ankle[0], 0.14), lerp(knee[1], ankle[1], 0.14), lerp(knee[2], ankle[2], 0.14)]} geo={limbGeo(0.096 * b, 0.093 * b)} m={cuff} /> : null}
        <Ball at={ankle} r={0.058} m={shin} />
        <Bone a={heel} b={toe} geo={limbGeo(0.068, 0.05, 0.008)} m={shin} />
        <Ball at={heel} r={0.066} m={shin} />
        <Ball at={toe} r={0.05} m={shin} />
      </group>
    );
  };

  const emblem =
    who === "superman" ? (
      <>
        <mesh geometry={loftGeo(b, BOTTOM, 0.14, 0.008)} material={mat("#C81E28", "trim")} castShadow receiveShadow />
        <mesh geometry={loftGeo(b, 0.09, 0.19, 0.016)} material={mat("#F2C21A", "trim")} castShadow receiveShadow />
        <Ball at={[0, 0.14 * SPINE, surf(0, 0.14, b) + 0.016]} r={[0.055, 0.045, 0.016]} m={mat("#F2C21A", "trim")} />
        <mesh geometry={fanGeo(`shA${b}`, [[-0.2, 0.9], [0.2, 0.9], [0.245, 0.79], [0, 0.5], [-0.245, 0.79]], [0, 0.76], 0.006, b)} material={mat("#C81E28", "trim")} receiveShadow />
        <mesh geometry={fanGeo(`shB${b}`, [[-0.16, 0.868], [0.16, 0.868], [0.195, 0.79], [0, 0.566], [-0.195, 0.79]], [0, 0.76], 0.011, b)} material={mat("#F2C21A", "trim")} receiveShadow />
        <mesh geometry={ribbonGeo(`shS${b}`, sPath(0, 0.75, 0.1), 0.046, 0.016, b)} material={mat("#C81E28", "trim")} />
      </>
    ) : (
      <>
        <mesh geometry={loftGeo(b, 0.07, 0.2, 0.014)} material={mat(kit.fore, "trim")} castShadow receiveShadow />
        <mesh geometry={fanGeo(`bk${b}`, Array.from({ length: 12 }, (_, i) => [0.09 * Math.cos((i / 12) * Math.PI * 2), 0.135 + (0.09 * Math.sin((i / 12) * Math.PI * 2)) / SPINE] as Pt), [0, 0.135], 0.03, b)} material={mat("#F4DC7A", "trim")} />
        <mesh geometry={ribbonGeo(`bkS${b}`, sPath(0, 0.135, 0.052), 0.026, 0.036, b)} material={mat(kit.fore, "trim")} />
        {/* blue over the shoulders, running into the cape */}
        <mesh geometry={loftGeo(b, 0.9, 1.06, 0.01)} material={mat(kit.fore, "suit")} castShadow receiveShadow />
      </>
    );

  return (
    <group position={position} scale={[facing * sc, sc, sc]}>
      {leg(S.legL, "L")}
      {leg(S.legR, "R")}
      <group position={[S.hip[0], S.hip[1], 0]} rotation={[0, 0, -S.lean * D]}>
        <group rotation={[0, yaw, 0]}>
          <mesh geometry={loftGeo(b, BOTTOM, 1.06)} material={suit} castShadow receiveShadow />
          {emblem}
          {[-1, 1].map((s) => (
            <Ball key={`tr${s}`} at={[s * 0.15 * b, 0.945 * SPINE, -0.02]} r={[0.135 * b, 0.08, 0.115 * b]} m={who === "sentry" ? fore : suit} rot={[0, 0, s * -0.32]} />
          ))}
          <Cape kit={kit} wind={wind} frame={frame ?? 0} seed={who === "superman" ? 0.4 : 2.1} />
        </group>
      </group>
      {arm(S.armL, "L")}
      {arm(S.armR, "R")}
      <group position={[S.neck[0], S.neck[1], 0]} rotation={[0, 0, hd * D]}>
        <group rotation={[0, yaw, 0]} scale={1.3}>
          <Head kit={kit} who={who} mood={mood ?? "neutral"} glow={glow} blink={L.blink} gaze={L.gaze as [number, number]} />
        </group>
      </group>
    </group>
  );
};
