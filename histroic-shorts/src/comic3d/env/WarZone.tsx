import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Flare, Puff } from "../CineStage";
import { V3 } from "../InkTube";
import { fbm, getGrit, rng, step01 } from "./MoonSet";

// Manhattan at night during World War Hulk: a street canyon of lit towers running back to the round drum of
// Madison Square Garden, the road broken open where the fight is, fires, smoke, wrecked cars.
// Lit like the Moon set (real lights, cast shadows); the fight stands at the origin, the avenue runs along -z.

// ------------------------------------------------------------------ the road
/** Height of the broken road at (x, z): a shallow crater at the origin with a raised, cracked rim. */
export const warHeight = (x: number, z: number) => {
  const r = Math.hypot(x, z * 1.15);
  const bowl = -0.55 * (1 - step01(0, 5.2, r));
  const rim = 0.34 * Math.exp(-(((r - 6.2) / 1.2) ** 2)) * (0.4 + 1.2 * fbm(x * 0.9 + 3, z * 0.9 - 7, 3));
  const heave = 0.2 * (1 - step01(7, 15, r)) * (fbm(x * 0.6 + 20, z * 0.6 + 11, 4) - 0.45);
  return bowl + rim + heave;
};
const H0 = warHeight(0, 0);
export const roadY = (x: number, z: number) => warHeight(x, z) - H0;

let ground: THREE.BufferGeometry | null = null;
const getGround = () => {
  if (ground) return ground;
  const n = 260;
  const S = 120;
  const g = new THREE.PlaneGeometry(2, 2, n, n);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    // denser in the middle, where the camera is
    const wx = p.getX(i);
    const wz = p.getZ(i);
    const x = Math.sign(wx) * Math.abs(wx) ** 1.9 * S;
    const z = Math.sign(wz) * Math.abs(wz) ** 1.9 * S;
    const y = roadY(x, z);
    p.setXYZ(i, x, y, z);
    uv.setXY(i, x / 2.4, z / 2.4);
    // asphalt: dark, patchy; paler dust in the crater; a sidewalk strip each side of the avenue; faded lane paint
    const patch = fbm(x * 0.35 + 9, z * 0.35 + 4, 4);
    const r = Math.hypot(x, z * 1.15);
    const dust = 1 - step01(3, 9, r);
    let v = 0.055 + 0.045 * patch + 0.075 * dust;
    let warm = 0.02 * dust;
    const walk = Math.abs(x) > 7.2 && Math.abs(x) < 9.2 && z < -9;
    if (walk) v = 0.13 + 0.04 * patch;
    const lane = Math.abs(Math.abs(x) - 2.4) < 0.09 && z < -9 && ((-z) % 6) < 3.2 && patch > 0.4;
    const mid = Math.abs(x) < 0.1 && z < -9 && patch > 0.36;
    if (lane) v = 0.3;
    if (mid) {
      v = 0.26;
      warm = 0.14;
    }
    col[i * 3] = v + warm;
    col[i * 3 + 1] = v + warm * 0.6;
    col[i * 3 + 2] = v * 1.02;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  ground = g;
  return g;
};

// ------------------------------------------------------------------ towers
/** One tile of facade: 8 windows across, 16 up. `lit` is how many windows have their lights on. */
const facade = (seed: number, lit: number) => {
  const W = 64;
  const Hh = 128;
  const R = rng(seed);
  const map = new Uint8Array(W * Hh * 4);
  const em = new Uint8Array(W * Hh * 4);
  for (let cy = 0; cy < 16; cy++)
    for (let cx = 0; cx < 8; cx++) {
      const on = R() < lit;
      const tone = R();
      const warm = R();
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const i = ((cy * 8 + y) * W + cx * 8 + x) * 4;
          const win = x >= 2 && x <= 6 && y >= 2 && y <= 6;
          const frame = win && (x === 4 || y === 4) && tone > 0.5;
          const wall = 150 + 40 * ((cx * 7 + cy * 13) % 3 === 0 ? 1 : 0);
          const v = win ? (frame ? 60 : 34) : wall;
          map[i] = v;
          map[i + 1] = v;
          map[i + 2] = win ? v + 14 : v;
          map[i + 3] = 255;
          const e = win && !frame && on ? 0.45 + 0.55 * tone : 0;
          em[i] = 255 * e;
          em[i + 1] = 255 * e * (0.72 + 0.16 * warm);
          em[i + 2] = 255 * e * (0.3 + 0.5 * warm);
          em[i + 3] = 255;
        }
    }
  const tex = (d: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(d, W, Hh, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: tex(map, true), em: tex(em, true) };
};
let facades: ReturnType<typeof facade>[] | null = null;
const getFacades = () => (facades ??= [facade(11, 0.34), facade(23, 0.2), facade(37, 0.5)]);

type Tower = { x: number; z: number; w: number; d: number; h: number; tint: string; f: number; broken: number; fire: boolean };
const TOWERS: Tower[] = (() => {
  const R = rng(1907);
  const out: Tower[] = [];
  const tints = ["#8A8FA8", "#9A8E88", "#7C8496", "#A39A8C", "#6E7890"];
  for (const sd of [-1, 1]) {
    let z = -10;
    let i = 0;
    while (z > -68) {
      const d = 9 + R() * 7;
      const w = 10 + R() * 6;
      const h = 16 + R() * 34 + (i % 3 === 1 ? 14 : 0);
      out.push({ x: sd * (9.4 + w / 2), z: z - d / 2, w, d, h, tint: tints[Math.floor(R() * tints.length)], f: Math.floor(R() * 3), broken: R() < 0.4 ? 0.5 + R() * 0.5 : 0, fire: R() < 0.3 });
      z -= d + (R() < 0.25 ? 5 : 0.6);
      i++;
    }
    // the cross street the fight is on: a tower on each near corner, further out
    out.push({ x: sd * 30, z: -16, w: 16, d: 14, h: 30 + R() * 20, tint: tints[1], f: 0, broken: 0, fire: false });
  }
  // the skyline behind the Garden
  for (let k = 0; k < 16; k++) {
    const w = 12 + R() * 14;
    out.push({ x: -80 + k * 11 + R() * 5, z: -112 - R() * 46, w, d: w, h: 45 + R() * 75, tint: tints[Math.floor(R() * tints.length)], f: Math.floor(R() * 3), broken: 0, fire: false });
  }
  return out;
})();

/** The first tower on the right-hand row: with the third on the left, the two that go when the ground breaks. */
const QR = TOWERS.findIndex((t) => t.x > 0);
const Towers: React.FC<{ quake?: number }> = ({ quake = 0 }) => {
  const built = useMemo(() => {
    const F = getFacades();
    const roof = new THREE.MeshStandardMaterial({ color: "#1C1E28", roughness: 1 });
    return TOWERS.map((t) => {
      const side = (len: number) => {
        const f = F[t.f];
        const map = f.map.clone();
        const em = f.em.clone();
        for (const x of [map, em]) {
          x.repeat.set(Math.max(1, Math.round(len / 12.8)), Math.max(1, Math.round(t.h / 30)));
          x.needsUpdate = true;
        }
        return new THREE.MeshStandardMaterial({ color: t.tint, map, emissive: "#FFFFFF", emissiveMap: em, emissiveIntensity: 1.5, roughness: 0.9, metalness: 0 });
      };
      const a = side(t.d);
      const b = side(t.w);
      return { t, mats: [a, a, roof, roof, b, b] };
    });
  }, []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#14151C", roughness: 1 }), []);
  return (
    <>
      {built.map(({ t, mats }, i) => (
        <group key={i} position={[t.x, i === 2 || i === QR ? -5 * quake * (i === 2 ? 1 : 0.6) : 0, t.z]} rotation={[0, 0, i === 2 ? 0.1 * quake : i === QR ? -0.07 * quake : 0]}>
          <mesh position={[0, t.h / 2 - 1, 0]} material={mats} castShadow receiveShadow>
            <boxGeometry args={[t.w, t.h + 2, t.d]} />
          </mesh>
          {/* a bite out of the top, and the slab that came off it */}
          {t.broken ? (
            <>
              <mesh position={[-Math.sign(t.x) * t.w * 0.28, t.h - 2.2 * t.broken, t.d * 0.2]} rotation={[0.2, 0.5, 0.3]} material={dark}>
                <boxGeometry args={[t.w * 0.62, 7 * t.broken, t.d * 0.8]} />
              </mesh>
              <mesh position={[-Math.sign(t.x) * (t.w * 0.5 + 0.6), t.h * 0.5, t.d * 0.1]} rotation={[0.1, 0.2, -Math.sign(t.x) * 0.5]} material={dark}>
                <boxGeometry args={[1.2, 5 + 4 * t.broken, t.d * 0.5]} />
              </mesh>
            </>
          ) : null}
        </group>
      ))}
    </>
  );
};

// ------------------------------------------------------------------ rubble and wrecks
const chunkGeo: THREE.BufferGeometry[] = [];
const getChunk = (k: number) => {
  if (chunkGeo[k]) return chunkGeo[k];
  const R = rng(700 + k);
  let g: THREE.BufferGeometry = k === 2 ? new THREE.BoxGeometry(1.6, 0.5, 1.2, 2, 1, 2) : new THREE.IcosahedronGeometry(1, 1);
  g = mergeVertices(g);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.75 + 0.5 * R()), p.getY(i) * (0.6 + 0.5 * R()), p.getZ(i) * (0.75 + 0.5 * R()));
  g = g.toNonIndexed();
  g.computeVertexNormals();
  chunkGeo[k] = g;
  return g;
};
type Chunk = { at: V3; s: number; rot: V3; k: number };
const CHUNKS: Chunk[] = (() => {
  const R = rng(4242);
  const out: Chunk[] = [];
  for (let i = 0; i < 190; i++) {
    const a = R() * Math.PI * 2;
    // most of it thrown out of the crater in a ring, the rest along the foot of the towers
    const ring = i < 120;
    const r = ring ? 5.2 + R() ** 1.6 * 11 : 0;
    const x = ring ? Math.cos(a) * r : (R() < 0.5 ? -1 : 1) * (6.6 + R() * 2.4);
    const z = ring ? Math.sin(a) * r * 0.9 : -8 - R() * 60;
    if (z > 5.5 && Math.abs(x) < 4) continue; // keep the lens clear
    const s = ring ? 0.16 + R() ** 2.2 * (r < 8 ? 0.9 : 0.55) : 0.25 + R() ** 2 * 1.2;
    out.push({ at: [x, roadY(x, z) + s * 0.25, z], s, rot: [R() * 3, R() * 6, R() * 3], k: Math.floor(R() * 3) });
  }
  return out;
})();
const Rubble: React.FC = () => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4E4A48", roughness: 1, flatShading: true }), []);
  const sets = useMemo(() => {
    const d = new THREE.Object3D();
    return [0, 1, 2].map((k) => {
      const list = CHUNKS.filter((c) => c.k === k);
      const m = new THREE.InstancedMesh(getChunk(k), mat, list.length);
      list.forEach((c, i) => {
        d.position.set(...c.at);
        d.rotation.set(...c.rot);
        d.scale.setScalar(c.s);
        d.updateMatrix();
        m.setMatrixAt(i, d.matrix);
      });
      m.castShadow = true;
      m.receiveShadow = true;
      m.instanceMatrix.needsUpdate = true;
      return m;
    });
  }, [mat]);
  return (
    <>
      {sets.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
};

/** A wrecked car: body, cabin, wheels. */
export const Car: React.FC<{ at: V3; rot?: V3; color?: string; lamps?: boolean }> = ({ at, rot = [0, 0, 0], color = "#D9A21C", lamps = false }) => {
  const body = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.3 }), [color]);
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: "#10141C", roughness: 0.2, metalness: 0.6 }), []);
  const tyre = useMemo(() => new THREE.MeshStandardMaterial({ color: "#101014", roughness: 1 }), []);
  return (
    <group position={at} rotation={rot}>
      <mesh position={[0, 0.62, 0]} material={body} castShadow receiveShadow>
        <boxGeometry args={[4.3, 0.75, 1.8]} />
      </mesh>
      <mesh position={[-0.15, 1.22, 0]} material={glass} castShadow>
        <boxGeometry args={[2.2, 0.6, 1.62]} />
      </mesh>
      <mesh position={[-0.15, 1.55, 0]} material={body}>
        <boxGeometry args={[2.0, 0.08, 1.66]} />
      </mesh>
      {[-1.35, 1.35].flatMap((x) =>
        [-0.9, 0.9].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.34, z]} rotation={[Math.PI / 2, 0, 0]} material={tyre} castShadow>
            <cylinderGeometry args={[0.36, 0.36, 0.26, 12]} />
          </mesh>
        )),
      )}
      {lamps ? [-0.6, 0.6].map((z) => <Flare key={z} at={[2.2, 0.7, z]} size={0.9} color="#FFE9B0" power={5} k={0.9} />) : null}
    </group>
  );
};

// ------------------------------------------------------------------ Madison Square Garden
const Garden: React.FC<{ at: V3; frame: number; arena?: number }> = ({ at, frame, arena = 0 }) => {
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8E8478", roughness: 0.9 }), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2A2A34", roughness: 0.8 }), []);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFD9A0").multiplyScalar(2.4), toneMapped: false }), []);
  const sign = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#FF5A3A").multiplyScalar(2.6), toneMapped: false }), []);
  const beam = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#BFD4FF").multiplyScalar(0.5), transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }), []);
  const R = 19;
  return (
    <group position={at}>
      <mesh position={[0, 6.5, 0]} material={wall} castShadow receiveShadow>
        <cylinderGeometry args={[R, R, 13, 48]} />
      </mesh>
      {/* the ribs round the drum */}
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * (R + 0.25), 6.5, Math.sin(a) * (R + 0.25)]} rotation={[0, -a, 0]} material={dark}>
            <boxGeometry args={[0.7, 13, 0.7]} />
          </mesh>
        );
      })}
      {/* lit bands: the concourse windows and the roof edge */}
      <mesh position={[0, 4.2, 0]} material={glow}>
        <cylinderGeometry args={[R + 0.08, R + 0.08, 1.5, 48, 1, true]} />
      </mesh>
      <mesh position={[0, 13.2, 0]} material={dark}>
        <cylinderGeometry args={[R + 0.9, R + 0.5, 1.0, 48]} />
      </mesh>
      <mesh position={[0, 12.5, 0]} material={glow}>
        <cylinderGeometry args={[R + 0.52, R + 0.52, 0.25, 48, 1, true]} />
      </mesh>
      <mesh position={[0, 14.6, 0]} material={dark}>
        <cylinderGeometry args={[R * 0.82, R + 0.3, 1.8, 48]} />
      </mesh>
      {/* the marquee over the doors */}
      <mesh position={[0, 8.6, R + 1.2]} material={dark}>
        <boxGeometry args={[15, 3.4, 1.2]} />
      </mesh>
      <mesh position={[0, 8.6, R + 1.85]} material={sign}>
        <boxGeometry args={[13.6, 2.2, 0.1]} />
      </mesh>
      {arena > 0 ? <Flare at={[0, 17, 0]} size={70} color="#8CFF5A" power={1.2} k={0.6 * arena} /> : null}
      {/* searchlights from the roof, sweeping the smoke */}
      {[-1, 1, 0.2].map((s, i) => {
        const sway = 0.34 * Math.sin(frame * 0.021 + i * 1.9) + s * 0.4;
        return (
          <group key={i} position={[s * 11, 15, 4]} rotation={[0.16 * Math.cos(frame * 0.017 + i), 0, sway]}>
            <mesh position={[0, 45, 0]} material={beam}>
              <cylinderGeometry args={[5.5, 0.5, 90, 14, 1, true]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// ------------------------------------------------------------------ fire, smoke, embers
/** A fire: flickering HDR glow with smoke rolling up from it. `light` adds a real light (use on the nearest few). */
export const Fire: React.FC<{ at: V3; size?: number; frame: number; seed?: number; light?: number; smoke?: number }> = ({ at, size = 1, frame, seed = 0, light = 0, smoke = 1 }) => {
  const f = 0.75 + 0.25 * Math.sin(frame * 0.9 + seed * 3.1) * Math.sin(frame * 0.37 + seed);
  return (
    <>
      <Flare at={[at[0], at[1] + 0.5 * size, at[2]]} size={3.4 * size} color="#FF7A1E" power={1.6} k={0.55 * f} />
      <Flare at={[at[0] + 0.15 * size * Math.sin(frame * 0.6 + seed), at[1] + 0.7 * size, at[2]]} size={1.5 * size} color="#FFC060" power={5} k={0.8 * f} />
      <Flare at={[at[0], at[1] + 0.35 * size, at[2]]} size={0.7 * size} color="#FFF0C0" power={12} k={0.8 * f} />
      {light ? <pointLight position={[at[0], at[1] + 1.2 * size, at[2] + 0.6]} color="#FF9440" intensity={light * f} distance={60} decay={1.6} /> : null}
      {Array.from({ length: Math.round(7 * smoke) }, (_, i) => {
        const q = ((frame * 0.006 * (1 + 0.2 * ((i * 7 + seed) % 3)) + i / 7 + seed * 0.13) % 1 + 1) % 1;
        const y = at[1] + size * (1 + q * 16);
        return <Puff key={i} at={[at[0] + size * (2.4 * q * Math.sin(i * 2.4 + seed) + 1.6 * q * q), y, at[2] - q * 2]} size={size * (1.6 + 6 * q)} color="#16141A" k={0.5 * Math.sin(Math.PI * Math.min(1, q * 1.15)) ** 0.8} />;
      })}
    </>
  );
};

const Embers: React.FC<{ frame: number; count?: number }> = ({ frame, count = 54 }) => {
  const seeds = useMemo(() => {
    const R = rng(909);
    return Array.from({ length: count }, () => [R(), R(), R(), R(), R()]);
  }, [count]);
  const t = frame / 30;
  return (
    <>
      {seeds.map(([a, b, c, d, e], i) => {
        const up = (b * 11 + t * (0.35 + 0.8 * e)) % 11;
        return <Flare key={i} at={[(a - 0.5) * 18 + Math.sin(t * (0.5 + d) + i) * 0.5 + up * 0.12, 0.2 + up, 3 - c * 22]} size={0.05 + 0.08 * d} color="#FF9A3C" power={4} k={(0.5 + 0.5 * Math.sin(t * 5 + i * 1.7)) * (1 - up / 11)} />;
      })}
    </>
  );
};

/** Fires that are always burning, far to near. Their seeds keep them out of step. */
const FIRES: { at: V3; size: number; light: number }[] = [
  { at: [-6.6, roadY(-6.6, -5.5), -5.5], size: 1.0, light: 46 },
  { at: [7.4, roadY(7.4, -11), -11], size: 1.3, light: 60 },
  { at: [-8.2, 0, -27], size: 1.7, light: 0 },
  { at: [8.6, 0, -40], size: 2.0, light: 0 },
  { at: [-9, 21, -34], size: 2.2, light: 0 },
  { at: [10.5, 30, -52], size: 2.6, light: 0 },
  { at: [-3, 0, -55], size: 1.6, light: 0 },
];

/** The Hulk's ship from Sakaar: a slab of dark stone hanging over the Garden, green fire under it. */
const StoneShip: React.FC<{ at: V3; frame: number; k?: number }> = ({ at, frame, k = 0 }) => {
  const geo = useMemo(() => {
    const R = rng(77);
    let g: THREE.BufferGeometry = mergeVertices(new THREE.IcosahedronGeometry(1, 2));
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const j = 0.82 + 0.36 * R();
      p.setXYZ(i, p.getX(i) * j, (y > 0 ? y * 0.5 : y * 1.25) * j, p.getZ(i) * j);
    }
    g = g.toNonIndexed();
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3A3640", roughness: 1, flatShading: true }), []);
  const bob = Math.sin(frame * 0.02) * 0.6;
  return (
    <group position={[at[0], at[1] + bob, at[2]]}>
      <mesh geometry={geo} material={mat} scale={[34, 9, 17]} />
      <mesh geometry={geo} material={mat} scale={[13, 6, 9]} position={[-20, 4, 3]} rotation={[0, 0.6, 0.2]} />
      <mesh geometry={geo} material={mat} scale={[11, 5, 8]} position={[22, 3, -2]} rotation={[0, 2.1, -0.15]} />
      {[-16, -5, 6, 17].map((x, i) => (
        <Flare key={i} at={[x, -9, 2]} size={9 + 3 * Math.sin(frame * 0.3 + i)} color="#7CFF5A" power={2.2} k={0.45 + 0.45 * k} />
      ))}
      <Flare at={[0, -12, 4]} size={60} color="#4CD83A" power={0.6} k={0.25 + 0.5 * k} />
      <pointLight position={[0, -14, 8]} color="#7CFF5A" intensity={900 * k} distance={90} decay={1.5} />
    </group>
  );
};

/** Where the ground breaks: fissures running from the fight down the avenue and out to the sides. */
const CRACKS: { pts: [number, number][]; w: number }[] = (() => {
  const R = rng(5150);
  const out: { pts: [number, number][]; w: number }[] = [];
  const run = (x: number, z: number, ang: number, len: number, w: number, depth: number) => {
    const pts: [number, number][] = [[x, z]];
    let a = ang;
    for (let d = 0; d < len; d += 1.5) {
      a += (R() - 0.5) * 0.7;
      x += Math.sin(a) * 1.5;
      z -= Math.cos(a) * 1.5;
      pts.push([x, z]);
      if (depth < 2 && R() < 0.2) run(x, z, a + (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.5), len * 0.3, w * 0.6, depth + 1);
    }
    out.push({ pts, w });
  };
  run(0.6, -0.5, 0.0, 70, 0.55, 0);
  run(0.3, -0.3, -0.5, 26, 0.4, 1);
  run(0.8, -0.4, 0.55, 24, 0.4, 1);
  run(0.5, 0, 2.2, 9, 0.3, 2);
  run(0.5, 0, -2.3, 9, 0.3, 2);
  return out;
})();
const Cracks: React.FC<{ k: number }> = ({ k }) => {
  const dark = useMemo(() => new THREE.MeshBasicMaterial({ color: "#050408", fog: false }), []);
  const hot = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#FF8A3A").multiplyScalar(2.2), toneMapped: false, fog: false }), []);
  const slab = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2A2828", roughness: 0.9, flatShading: true }), []);
  return (
    <>
      {CRACKS.flatMap((c, ci) =>
        c.pts.slice(1).map((b, i) => {
          const a = c.pts[i];
          const along = (i + 1) / (c.pts.length - 1);
          // the long one reaches the Garden last
          const reach = k * (c.pts.length > 30 ? 1.15 : 1.6);
          if (along > reach) return null;
          const open = Math.min(1, (reach - along) * 5);
          const mx = (a[0] + b[0]) / 2;
          const mz = (a[1] + b[1]) / 2;
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.12;
          const ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
          const y = roadY(mx, mz) + 0.03;
          const w = c.w * open * (1 - 0.55 * along);
          const tilt = ((ci * 7 + i * 13) % 5) / 5 - 0.4;
          return (
            <group key={`${ci}-${i}`} position={[mx, y, mz]} rotation={[0, ry, 0]}>
              <mesh material={dark}>
                <boxGeometry args={[w, 0.04, len]} />
              </mesh>
              <mesh material={hot} position={[0, 0.012, 0]}>
                <boxGeometry args={[w * 0.28, 0.04, len * 0.9]} />
              </mesh>
              {/* the road lifting along the edge */}
              {i % 2 === 0 ? (
                <mesh material={slab} position={[(i % 4 ? 1 : -1) * (w * 0.5 + 0.55), 0.12 * open, 0]} rotation={[0.1 * tilt, 0, (i % 4 ? -1 : 1) * 0.34 * open]} castShadow receiveShadow>
                  <boxGeometry args={[1.1, 0.16, len * 0.9]} />
                </mesh>
              ) : null}
            </group>
          );
        }),
      )}
      <pointLight position={[0.6, 1.2, -4]} color="#FF8A3A" intensity={50 * Math.min(1, k * 3)} distance={30} decay={1.6} />
    </>
  );
};

/** A rooftop high over the avenue, behind where the cameras for the street stand: tar, a parapet, a water tank. */
export const ROOF: V3 = [0, 44, 46];
const RoofTop: React.FC = () => {
  const tar = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2A2A30", roughness: 0.95 }), []);
  const brick = useMemo(() => new THREE.MeshStandardMaterial({ color: "#5E4038", roughness: 1 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6A4A30", roughness: 0.9 }), []);
  const iron = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2A2C36", roughness: 0.6, metalness: 0.5 }), []);
  return (
    <group position={ROOF}>
      <mesh position={[0, -11, 0]} material={brick} castShadow receiveShadow>
        <boxGeometry args={[22, 22, 16]} />
      </mesh>
      <mesh position={[0, 0.06, 0]} material={tar} receiveShadow>
        <boxGeometry args={[21.4, 0.12, 15.4]} />
      </mesh>
      {/* the parapet on the far edge and the two sides */}
      <mesh position={[0, 0.45, -7.7]} material={brick} castShadow receiveShadow>
        <boxGeometry args={[22, 0.9, 0.6]} />
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 10.7, 0.45, 0]} material={brick} castShadow receiveShadow>
          <boxGeometry args={[0.6, 0.9, 16]} />
        </mesh>
      ))}
      {/* the water tank on its legs */}
      <group position={[-5.2, 0, -3.4]}>
        {[-1, 1].flatMap((x) =>
          [-1, 1].map((z) => (
            <mesh key={`${x}${z}`} position={[x * 1.1, 1.5, z * 1.1]} material={iron} castShadow>
              <boxGeometry args={[0.16, 3, 0.16]} />
            </mesh>
          )),
        )}
        <mesh position={[0, 4.3, 0]} material={wood} castShadow receiveShadow>
          <cylinderGeometry args={[1.7, 1.85, 2.8, 16]} />
        </mesh>
        <mesh position={[0, 6.3, 0]} material={iron} castShadow>
          <coneGeometry args={[1.95, 1.3, 16]} />
        </mesh>
      </group>
      {/* a vent and a roof door */}
      <mesh position={[5.6, 1.1, -4.6]} material={brick} castShadow receiveShadow>
        <boxGeometry args={[2.6, 2.2, 2.2]} />
      </mesh>
      <mesh position={[2.2, 0.5, -5.6]} material={iron} castShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
    </group>
  );
};

export type WarZoneProps = {
  frame: number;
  /** Direction to the moon (the cool key light). */
  moon?: V3;
  moonPower?: number;
  /** 0..1 overall fill. */
  fill?: number;
  /** false leaves out the drifting sparks. */
  embers?: boolean;
  /** 0..1 how hard the fires burn. */
  fire?: number;
  /** 0..1 the ground giving way: cracks run down the avenue and two towers sink and lean. */
  quake?: number;
  /** The Hulk's stone ship hanging over the Garden. */
  ship?: boolean;
  /** 0..1 the Garden lit up as his arena. */
  arena?: number;
};

export const WarZone: React.FC<WarZoneProps> = ({ frame, moon = [-0.45, 0.8, 0.35], moonPower = 1.7, fill = 1, embers = true, fire = 1, quake = 0, ship = false, arena = 0 }) => {
  const road = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, normalMap: getGrit(), normalScale: new THREE.Vector2(0.22, 0.22) }), []);
  const pole = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2A2C36", roughness: 0.6, metalness: 0.5 }), []);
  const l = Math.hypot(...moon);
  const m: V3 = [moon[0] / l, moon[1] / l, moon[2] / l];
  return (
    <>
      <hemisphereLight args={["#34447A", "#3A2A22", 0.7 * fill]} />
      <directionalLight position={[m[0] * 120, m[1] * 120, m[2] * 120]} intensity={moonPower} color="#A9C2FF" castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0005} shadow-normalBias={0.06}>
        <orthographicCamera attach="shadow-camera" args={[-42, 42, 42, -42, 20, 320]} />
      </directionalLight>
      {/* the burning city behind: a warm light from down the avenue */}
      <directionalLight position={[3, 10, -40]} intensity={1.5 * fill * fire} color="#FF9A50" />
      <mesh geometry={getGround()} material={road} receiveShadow castShadow />
      <Towers quake={quake} />
      <Rubble />
      <Garden at={[0, 0, -92]} frame={frame} arena={arena} />
      {ship ? <StoneShip at={[0, 46, -96]} frame={frame} k={arena} /> : null}
      {quake > 0 ? <Cracks k={quake} /> : null}
      <RoofTop />
      <Car at={[-5.4, roadY(-5.4, -8.2) + 0.2, -8.2]} rot={[0.1, 0.5, 2.6]} color="#D9A21C" />
      <Car at={[6.0, roadY(6, -14) - 0.05, -14]} rot={[0, -0.9, 0.08]} color="#3A4A6A" lamps />
      <Car at={[-4.2, 0, -30]} rot={[0, 1.4, 0]} color="#8A2A24" />
      <Car at={[3.4, 0.9, -44]} rot={[0.3, 0.3, 1.5]} color="#D9A21C" />
      {/* street lamps: one still standing and lit, one bent over */}
      <mesh position={[7.6, 4, -20]} material={pole} castShadow>
        <cylinderGeometry args={[0.09, 0.13, 8, 8]} />
      </mesh>
      <Flare at={[7.2, 8, -20]} size={2.4} color="#FFD9A0" power={4} k={0.8} />
      <mesh position={[-6.9, 2.6, -16]} rotation={[0.2, 0, -0.9]} material={pole} castShadow>
        <cylinderGeometry args={[0.09, 0.13, 8, 8]} />
      </mesh>
      {/* the glow of everything burning beyond the Garden, and the smoke over it */}
      <Flare at={[0, 14, -150]} size={170} color="#FF6A2A" power={0.5} k={0.5 * fire} />
      <Flare at={[-30, 30, -160]} size={120} color="#C0421E" power={0.45} k={0.4 * fire} />
      {[[-34, 48, -120, 46], [26, 60, -130, 60], [-8, 76, -150, 70], [48, 40, -110, 40]].map(([x, y, z, s], i) => (
        <Puff key={i} at={[x + 3 * Math.sin(frame * 0.004 + i), y + frame * 0.006, z]} size={s} color="#0C0A10" k={0.55} />
      ))}
      {FIRES.map((f, i) => (
        <Fire key={i} at={f.at} size={f.size * (0.8 + 0.2 * fire)} frame={frame} seed={i * 1.7 + 1} light={f.light * fire} smoke={i < 2 ? 0.7 : 1} />
      ))}
      {embers ? <Embers frame={frame} /> : null}
    </>
  );
};
