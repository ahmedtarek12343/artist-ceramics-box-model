import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Flare } from "../CineStage";
import { V3 } from "../InkTube";

// ------------------------------------------------------------------ deterministic noise
const fract = (x: number) => x - Math.floor(x);
const h2 = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const sm = (t: number) => t * t * (3 - 2 * t);
export const step01 = (a: number, b: number, x: number) => sm(Math.max(0, Math.min(1, (x - a) / (b - a))));
/** Value noise; `per` > 0 makes it repeat every `per` cells. */
export const vnoise = (x: number, y: number, per = 0) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = sm(x - ix);
  const fy = sm(y - iy);
  const w = (i: number) => (per ? ((i % per) + per) % per : i);
  const a = h2(w(ix), w(iy));
  const b = h2(w(ix + 1), w(iy));
  const c = h2(w(ix), w(iy + 1));
  const d = h2(w(ix + 1), w(iy + 1));
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
};
export const fbm = (x: number, y: number, oct = 5, per = 0) => {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x, y, per);
    n += a;
    x *= 2;
    y *= 2;
    per *= 2;
    a *= 0.5;
  }
  return s / n;
};
export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ------------------------------------------------------------------ the ground
type Crater = { x: number; z: number; r: number };
const CRATERS: Crater[] = (() => {
  const out: Crater[] = [
    { x: -7, z: -14, r: 5.5 },
    { x: 9.5, z: -27, r: 8 },
    { x: -4, z: -46, r: 12 },
    { x: 13, z: -8, r: 3.4 },
    { x: -12.5, z: -2, r: 3 },
    { x: 3.4, z: -7, r: 2.2 },
    { x: -2.6, z: 3.8, r: 1.5 },
    { x: 2.9, z: 5.6, r: 1.0 },
    { x: 22, z: -58, r: 15 },
    { x: -27, z: -31, r: 9 },
    { x: -20, z: -70, r: 13 },
  ];
  const R = rng(77);
  for (let i = 0; i < 70; i++) {
    const x = (R() - 0.5) * 230;
    const z = (R() - 0.5) * 230;
    const r = 1.6 + 9 * R() ** 3;
    if (Math.hypot(x, z) < r + 5) continue;
    out.push({ x, z, r });
  }
  return out;
})();

/** Height and brightness of the lunar ground at (x, z). The middle is a gentle plain; hills rise toward the horizon. */
const sample = (x: number, z: number): [number, number] => {
  const d0 = Math.hypot(x, z);
  const far = step01(20, 100, d0);
  let h = (fbm(x * 0.045 + 3.1, z * 0.045 - 7.7) - 0.5) * (1.4 + 12 * far) + (fbm(x * 0.21 + 9, z * 0.21 + 2, 3) - 0.5) * 0.3;
  h += 19 * far * far * (0.3 + fbm(x * 0.022 + 11, z * 0.022 + 5, 4));
  let tint = 0.8 + 0.34 * fbm(x * 0.028 + 40, z * 0.028 - 12, 4) + 0.1 * (fbm(x * 0.6, z * 0.6, 3) - 0.5);
  for (const c of CRATERS) {
    const dx = x - c.x;
    const dz = z - c.z;
    const r2 = dx * dx + dz * dz;
    if (r2 > c.r * c.r * 6.3) continue;
    const d = Math.sqrt(r2) / c.r;
    const depth = c.r * (c.r > 7 ? 0.14 : 0.22);
    const rim = c.r * 0.06;
    if (d < 1) {
      h += rim - (depth + rim) * (1 - d * d) ** 1.4;
      tint += 0.1 * d * d - 0.06;
    } else {
      const e = Math.exp(-(d - 1) * 3.4);
      h += rim * e;
      tint += 0.16 * e;
    }
  }
  return [h, tint];
};
const H0 = sample(0, 0)[0];
/** Ground height at (x, z): 0 under the middle of the set. */
export const moonHeight = (x: number, z: number) => sample(x, z)[0] - H0;

const SIZE = 150;
const TILE = 7;
let ground: THREE.BufferGeometry | null = null;
const getGround = () => {
  if (ground) return ground;
  const N = 340;
  const g = new THREE.PlaneGeometry(2, 2, N, N);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const base = new THREE.Color("#9A958E");
  for (let i = 0; i < pos.count; i++) {
    // more vertices in the middle, where the camera is
    const ux = pos.getX(i);
    const uz = pos.getZ(i);
    const x = Math.sign(ux) * Math.abs(ux) ** 1.9 * SIZE;
    const z = Math.sign(uz) * Math.abs(uz) ** 1.9 * SIZE;
    const [h, t] = sample(x, z);
    pos.setXYZ(i, x, h - H0, z);
    uv.setXY(i, x / TILE, z / TILE);
    col.set([base.r * t, base.g * t, base.b * t * 0.98], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  ground = g;
  return g;
};

let grit: THREE.DataTexture | null = null;
/** Tiling normal map for the fine surface: grain, pebbles and small craters. */
export const getGrit = () => {
  if (grit) return grit;
  const n = 512;
  const hgt = new Float32Array(n * n);
  const R = rng(5);
  const dents = Array.from({ length: 150 }, () => ({ x: R(), y: R(), r: 0.006 + 0.05 * R() ** 3 }));
  const lumps = Array.from({ length: 260 }, () => ({ x: R(), y: R(), r: 0.004 + 0.012 * R() }));
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const v = j / n;
      let h = (fbm(u * 8, v * 8, 5, 8) - 0.5) * 0.3 + (fbm(u * 64, v * 64, 3, 64) - 0.5) * 0.05;
      for (const c of dents) {
        let dx = Math.abs(u - c.x);
        let dy = Math.abs(v - c.y);
        if (dx > 0.5) dx = 1 - dx;
        if (dy > 0.5) dy = 1 - dy;
        const d = Math.hypot(dx, dy) / c.r;
        if (d < 1) h += c.r * TILE * (0.07 - 0.32 * (1 - d * d));
        else if (d < 2) h += c.r * TILE * 0.07 * Math.exp(-(d - 1) * 4);
      }
      for (const c of lumps) {
        let dx = Math.abs(u - c.x);
        let dy = Math.abs(v - c.y);
        if (dx > 0.5) dx = 1 - dx;
        if (dy > 0.5) dy = 1 - dy;
        const d = Math.hypot(dx, dy) / c.r;
        if (d < 1) h += c.r * TILE * 0.55 * Math.sqrt(1 - d * d);
      }
      hgt[j * n + i] = h;
    }
  const data = new Uint8Array(n * n * 4);
  const px = TILE / n;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const hx = hgt[j * n + ((i + 1) % n)] - hgt[j * n + ((i + n - 1) % n)];
      const hy = hgt[((j + 1) % n) * n + i] - hgt[((j + n - 1) % n) * n + i];
      const nx = -hx / (2 * px);
      const ny = -hy / (2 * px);
      const l = Math.hypot(nx, ny, 1);
      data.set([Math.round((nx / l) * 127 + 128), Math.round((ny / l) * 127 + 128), Math.round((1 / l) * 127 + 128), 255], (j * n + i) * 4);
    }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  grit = t;
  return t;
};

const rocks: THREE.BufferGeometry[] = [];
const getRock = (k: number) => {
  if (rocks[k]) return rocks[k];
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 2);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = fbm(x * 1.3 + z * 0.9 + k * 17, y * 1.3 - z * 0.7 + k * 5, 3) - 0.5;
    const s = 1 + 0.7 * n;
    pos.setXYZ(i, x * s, y * s * (0.62 + 0.1 * k) + 0.25, z * s * (0.85 + 0.12 * k));
  }
  g = g.toNonIndexed();
  g.computeVertexNormals();
  rocks[k] = g;
  return g;
};

type Rock = { x: number; z: number; s: number; rot: number; k: number };
const ROCKS: Rock[] = (() => {
  const out: Rock[] = [
    { x: -3.4, z: -5.2, s: 1.15, rot: 0.4, k: 0 },
    { x: 4.4, z: -9.5, s: 1.7, rot: 2.1, k: 1 },
    { x: -6.2, z: -17, s: 2.5, rot: 1.2, k: 2 },
    { x: 2.6, z: -23, s: 2.1, rot: 4.0, k: 0 },
    { x: 7.5, z: -15, s: 1.3, rot: 3.3, k: 2 },
    { x: -1.9, z: 5.4, s: 0.3, rot: 0.9, k: 1 },
    { x: 2.3, z: 6.4, s: 0.24, rot: 5.2, k: 0 },
    { x: 0.6, z: 3.2, s: 0.18, rot: 2.6, k: 2 },
    { x: -4.6, z: 1.2, s: 0.55, rot: 1.9, k: 1 },
    { x: 5.2, z: -1.5, s: 0.7, rot: 0.2, k: 0 },
  ];
  const R = rng(1234);
  for (let i = 0; i < 150; i++) {
    const x = (R() - 0.5) * 90;
    const z = 12 - R() * 90;
    const s = 0.1 + 1.5 * R() ** 4;
    // keep the middle and the camera's side clear of anything big
    if (Math.abs(x) < 6 && z > -4 && s > 0.28) continue;
    out.push({ x, z, s, rot: R() * 6.28, k: i % 3 });
  }
  return out;
})();

const Rocks: React.FC = () => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8E8982", roughness: 0.96, flatShading: true }), []);
  const meshes = useMemo(
    () =>
      [0, 1, 2].map((k) => {
        const list = ROCKS.filter((r) => r.k === k);
        const m = new THREE.InstancedMesh(getRock(k), mat, list.length);
        const o = new THREE.Object3D();
        list.forEach((r, i) => {
          o.position.set(r.x, moonHeight(r.x, r.z) - 0.12 * r.s, r.z);
          o.rotation.set(0.15 * Math.sin(r.rot * 3), r.rot, 0.12 * Math.cos(r.rot * 2));
          o.scale.setScalar(r.s);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        return m;
      }),
    [mat],
  );
  return (
    <>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
};

// ------------------------------------------------------------------ the sky
export const Stars: React.FC = () => {
  const [small, big] = useMemo(() => {
    const make = (count: number, seed: number, lo: number, hi: number) => {
      const R = rng(seed);
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const y = R() * 1.15 - 0.15;
        const a = R() * Math.PI * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        pos.set([Math.cos(a) * r * 700, y * 700, Math.sin(a) * r * 700], i * 3);
        const b = lo + (hi - lo) * R() ** 2.5;
        const warm = R();
        col.set([b * (0.85 + 0.3 * warm), b * 0.95, b * (1.15 - 0.3 * warm)], i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      return g;
    };
    return [make(2600, 9, 0.5, 2.6), make(260, 21, 2.5, 9)];
  }, []);
  return (
    <>
      <points geometry={small} frustumCulled={false}>
        <pointsMaterial size={2.2} sizeAttenuation={false} vertexColors toneMapped={false} fog={false} depthWrite={false} />
      </points>
      <points geometry={big} frustumCulled={false}>
        <pointsMaterial size={3.6} sizeAttenuation={false} vertexColors toneMapped={false} fog={false} depthWrite={false} />
      </points>
    </>
  );
};

const NOISE3 = /* glsl */ `
  float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 x){
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p){ float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++){ s += a * noise3(p); p = p * 2.03 + 11.7; a *= 0.5; } return s / 0.96875; }
`;
const EARTH_VERT = /* glsl */ `
  varying vec3 vObj; varying vec3 vN; varying vec3 vView;
  void main(){
    vObj = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const EARTH_FRAG = /* glsl */ `
  uniform vec3 uSun; uniform float uT;
  varying vec3 vObj; varying vec3 vN; varying vec3 vView;
  ${NOISE3}
  void main(){
    vec3 p = vObj;
    float cont = fbm3(p * 1.7 + vec3(4.2, 1.3, 7.7)) + 0.22 * (fbm3(p * 6.0) - 0.5);
    float land = smoothstep(0.535, 0.56, cont);
    float lat = abs(p.y);
    vec3 ocean = mix(vec3(0.012, 0.07, 0.30), vec3(0.03, 0.24, 0.52), smoothstep(0.40, 0.54, cont));
    float dry = smoothstep(0.38, 0.62, fbm3(p * 3.6 + 9.0));
    vec3 ground = mix(vec3(0.06, 0.25, 0.07), vec3(0.50, 0.40, 0.20), dry);
    vec3 alb = mix(ocean, ground, land);
    alb = mix(alb, vec3(0.92), smoothstep(0.80, 0.9, lat + 0.1 * fbm3(p * 7.0)));
    float a = uT;
    vec3 q = vec3(p.x * cos(a) - p.z * sin(a), p.y, p.x * sin(a) + p.z * cos(a));
    float cl = fbm3(q * 3.1 + 0.9 * fbm3(q * 6.3 + 3.0));
    cl = smoothstep(0.50, 0.70, cl);
    alb = mix(alb, vec3(0.97), cl * 0.92);
    float ndl = dot(vN, uSun);
    float day = smoothstep(-0.15, 0.3, ndl);
    // soft, even daylight: no hot spot where the sun is straight on, nothing bright enough to bloom
    vec3 col = alb * day * (0.42 + 0.62 * smoothstep(0.0, 1.0, max(ndl, 0.0)));
    float fres = pow(1.0 - max(dot(vN, vView), 0.0), 2.8);
    col += vec3(0.22, 0.5, 1.0) * fres * (0.05 + 0.55 * day);
    gl_FragColor = vec4(clamp(col * 1.12, 0.0, 0.96), 1.0);
  }`;
const AIR_FRAG = /* glsl */ `
  uniform vec3 uSun;
  varying vec3 vN; varying vec3 vView; varying vec3 vObj;
  void main(){
    float rim = pow(1.0 - abs(dot(vN, vView)), 2.2);
    float day = smoothstep(-0.25, 0.35, dot(vN, uSun));
    gl_FragColor = vec4(vec3(0.25, 0.55, 1.0) * rim * (0.08 + 0.8 * day), 1.0);
  }`;

export const Earth: React.FC<{ at: V3; r: number; sun: V3; t?: number; spin?: number; tilt?: number; cast?: boolean }> = ({ at, r, sun, t = 0, spin = 0, tilt = 0.4, cast = false }) => {
  const geo = useMemo(() => new THREE.SphereGeometry(1, 72, 48), []);
  const [mat, air] = useMemo(() => {
    const u = { uSun: { value: new THREE.Vector3(1, 0, 0) }, uT: { value: 0 } };
    return [
      new THREE.ShaderMaterial({ uniforms: u, vertexShader: EARTH_VERT, fragmentShader: EARTH_FRAG, fog: false }),
      new THREE.ShaderMaterial({ uniforms: u, vertexShader: EARTH_VERT, fragmentShader: AIR_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    ];
  }, []);
  mat.uniforms.uSun.value.set(...sun).normalize();
  mat.uniforms.uT.value = t;
  return (
    <group position={at}>
      <mesh geometry={geo} material={mat} scale={r} rotation={[tilt, 0.8 + t * 0.4 + spin, 0.2]} castShadow={cast} />
      <mesh geometry={geo} material={air} scale={r * 1.045} />
    </group>
  );
};

/** The sun as you would see it from the Moon: a small hard disc in a big soft glare. */
export const SunDisc: React.FC<{ at: V3; size?: number; k?: number }> = ({ at, size = 1, k = 1 }) => (
  <>
    <Flare at={at} size={size * 150} color="#FFB060" power={0.55} k={0.5 * k} />
    <Flare at={at} size={size * 60} color="#FFE0A0" power={2.2} k={0.8 * k} />
    <Flare at={at} size={size * 20} color="#FFFFFF" power={30} k={k} />
  </>
);

const Motes: React.FC<{ frame: number; count?: number }> = ({ frame, count = 46 }) => {
  const seeds = useMemo(() => {
    const R = rng(404);
    return Array.from({ length: count }, () => [R(), R(), R(), R(), R()]);
  }, [count]);
  const t = frame / 30;
  return (
    <>
      {seeds.map(([a, b, c, d, e], i) => (
        <Flare key={i} at={[(a - 0.5) * 14 + Math.sin(t * (0.2 + d) + i) * 0.3, 0.3 + ((b * 9 + t * (0.05 + 0.12 * e)) % 9), 4 - c * 14]} size={0.05 + 0.09 * d} color="#FFE9C8" power={2.2} k={0.5 + 0.4 * Math.sin(t * 1.3 + i * 2.1)} />
      ))}
    </>
  );
};

export type MoonSetProps = {
  frame: number;
  /** Direction the sunlight comes FROM. */
  sun?: V3;
  sunPower?: number;
  earth?: { at: V3; r: number; sun?: V3 } | false;
  /** Put the sun itself in the sky at this spot. */
  sunDisc?: { at: V3; size?: number; k?: number } | false;
  /** Earthshine: the soft blue light that fills the shadows. */
  fill?: number;
  motes?: boolean;
};

/**
 * The surface of the Moon, physically lit: displaced crater ground with a fine normal map, boulders that cast
 * shadows, a hard low sun, blue earthshine in the shadows, stars and the Earth.
 */
export const MoonSet: React.FC<MoonSetProps> = ({ frame, sun = [-0.3, 0.75, -0.68], sunPower = 6.0, earth = { at: [-20, 70, -160], r: 19 }, sunDisc = false, fill = 1, motes = true }) => {
  const groundMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, normalMap: getGrit(), normalScale: new THREE.Vector2(1.1, 1.1) }), []);
  const sl = Math.hypot(...sun);
  const s: V3 = [sun[0] / sl, sun[1] / sl, sun[2] / sl];
  return (
    <>
      <hemisphereLight args={["#31457E", "#4A443C", 0.75 * fill]} />
      <directionalLight position={[s[0] * 140, s[1] * 140, s[2] * 140]} intensity={sunPower} color="#FFF6EA" castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0005} shadow-normalBias={0.06}>
        <orthographicCamera attach="shadow-camera" args={[-36, 36, 36, -36, 20, 320]} />
      </directionalLight>
      <directionalLight position={[6, 9, 16]} intensity={0.75 * fill} color="#8FB2FF" />
      <mesh geometry={getGround()} material={groundMat} receiveShadow castShadow />
      <Rocks />
      <Stars />
      {earth ? <Earth at={earth.at} r={earth.r} sun={earth.sun ?? [-0.55, 0.45, 0.7]} t={frame * 0.0006} /> : null}
      {sunDisc ? <SunDisc at={sunDisc.at} size={sunDisc.size} k={sunDisc.k} /> : null}
      {motes ? <Motes frame={frame} /> : null}
    </>
  );
};
