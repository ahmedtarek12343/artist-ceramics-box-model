import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho, Mjolnir } from "../characters/Hero";
import { raise } from "../characters/Witch";
import { Casts, CineStage, Flare, Puff, SkyEnv } from "../comic3d/CineStage";
import { dirtTex, grassTex, plankTex, shingleTex, sidingTex, stoneTex } from "../comic3d/textures";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CameraShot } from "../comic3d/ComicStage";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { addShake, boilStep, lerp, onTwos, punchIn, shake, smooth01 } from "../comic3d/timing";
import timeline from "../data/survive.timeline.json";
import { keyed, track } from "./armyPoses";
import { EndOfTime, GAME, Piece, Planet, SkyCity, square, Study, Timelines } from "./surviveSets";
import { Impact } from "./fightFx";

// "Who might not survive Avengers: Doomsday?": the formula of the witches Short (one hook, three names, a recap,
// a question), in the cinematic 3D look. Steve, Loki and Magneto wear their trailer looks.
const C = timeline.cues;
export const SURVIVE_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const GREEN = "#7DFF5A";
/** Captions sit a little below the middle of the frame. */
const CAP_Y = 0.6;
const hot = (col: string, k: number) => new THREE.Color(col).multiplyScalar(k);
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const camOf = (pos: V3, la: V3, roll = 0, fov = 50): CameraShot => ({ position: pos, lookAt: la, fov, roll });
/** Smootherstep (quintic): starts and stops with no jolt. */
const e5 = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
};
/** A camera key in orbit terms: what it looks at, from which side (yaw, degrees), how far, how high above the target. */
type Orb = { f: number; at: V3; yaw: number; dist: number; h: number; roll?: number; fov?: number };
/**
 * The camera between orbit keys: every move eases in and out, and because it travels in orbit terms (angle, distance,
 * height) a pull-back arcs like a crane instead of sliding in a straight line. `drift` keeps it creeping between keys.
 */
const orbCam = (F: number, keys: Orb[]): CameraShot & { dist: number } => {
  let i = 0;
  while (i < keys.length - 2 && F >= keys[i + 1].f) i++;
  const A = keys[i];
  const B = keys[Math.min(i + 1, keys.length - 1)];
  const t = B.f === A.f ? 1 : e5((F - A.f) / (B.f - A.f));
  const at = mix3(A.at, B.at, t);
  const yaw = (lerp(A.yaw, B.yaw, t) * Math.PI) / 180;
  const dist = lerp(A.dist, B.dist, t);
  const h = lerp(A.h, B.h, t);
  return { position: [at[0] + Math.sin(yaw) * dist, at[1] + h, at[2] + Math.cos(yaw) * dist], lookAt: at, roll: lerp(A.roll ?? 0, B.roll ?? 0, t), fov: lerp(A.fov ?? 50, B.fov ?? 50, t), dist };
};
/** A punch-in that eases up, holds and eases back (no spring pop). */
const easePunch = (F: number, t0: number, amt: number, rise = 7, hold = 10, fall = 16) => {
  if (F < t0) return 1;
  const up = e5((F - t0) / rise);
  const down = e5((F - t0 - rise - hold) / fall);
  return 1 + amt * up * (1 - down);
};

// ================================================================== Doom's hall in Latveria
const STONE = new THREE.MeshStandardMaterial({ color: "#3A3A44", roughness: 0.82 });
const STONE_D = new THREE.MeshStandardMaterial({ color: "#26262E", roughness: 0.9 });
const FLOOR = new THREE.MeshStandardMaterial({ color: "#2A2A32", roughness: 0.32, metalness: 0.25 });
const BANNER = new THREE.MeshStandardMaterial({ color: "#1E5A2A", roughness: 0.9, side: THREE.DoubleSide });
const IRON = new THREE.MeshStandardMaterial({ color: "#6A6E7A", roughness: 0.45, metalness: 0.8 });
const PILLAR_GEO = new THREE.CylinderGeometry(0.55, 0.62, 14, 16);
const BOWL_GEO = new THREE.CylinderGeometry(0.42, 0.22, 0.32, 16);
const DAIS_Z = -2.6;
const DAIS_H = 2.5;

/** A brazier of green fire: an iron bowl on a stand, a flickering flame, and the light it throws. */
const Brazier: React.FC<{ at: V3; frame: number; k?: number; seed: string }> = ({ at, frame, k = 1, seed }) => {
  const fl = 0.8 + 0.2 * Math.sin(frame * 0.9 + random(seed) * 9) + 0.08 * Math.sin(frame * 2.3);
  return (
    <group position={at}>
      <mesh position={[0, 0.55, 0]} material={IRON}>
        <cylinderGeometry args={[0.06, 0.1, 1.1, 8]} />
      </mesh>
      <mesh position={[0, 1.2, 0]} geometry={BOWL_GEO} material={IRON} castShadow />
      <Flare at={[0, 1.55, 0]} size={1.1 * fl * k} color={GREEN} power={2.2} k={0.85} />
      <Flare at={[0, 1.42, 0]} size={0.5 * fl * k} color="#E8FFD8" power={2.5} k={0.9} />
      <pointLight position={[0, 1.8, 0]} color={GREEN} intensity={9 * fl * k} distance={9} decay={1.6} />
    </group>
  );
};

// a dark sky for the hall's world light: cold moonlight above, green firelight low down
const hallSky = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec3 vP; void main() { float y = vP.y; vec3 c = mix(vec3(0.05, 0.16, 0.06), vec3(0.16, 0.2, 0.34), smoothstep(-0.3, 0.6, y)); c += vec3(0.5, 0.6, 0.9) * pow(max(0.0, dot(vP, normalize(vec3(0.1, 0.5, -1.0)))), 12.0); gl_FragColor = vec4(c, 1.0); }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});
let hallDressed = false;
/** Stone blocks on the walls, pillars and dais, polished flags on the floor (made on first use: they need a canvas). */
const dressHall = () => {
  if (hallDressed) return;
  hallDressed = true;
  const st = stoneTex();
  STONE.map = st;
  STONE.bumpMap = st;
  STONE.bumpScale = 2;
  STONE.color.set("#FFFFFF");
  const sd = st.clone();
  sd.repeat.set(10, 5);
  sd.needsUpdate = true;
  STONE_D.map = sd;
  STONE_D.bumpMap = sd;
  STONE_D.bumpScale = 2;
  STONE_D.color.set("#9A9AA8");
  const fl = st.clone();
  fl.repeat.set(10, 14);
  fl.needsUpdate = true;
  FLOOR.map = fl;
  FLOOR.color.set("#B8B8C4");
  FLOOR.roughness = 0.28;
  FLOOR.metalness = 0.2;
  const pt = st.clone();
  pt.repeat.set(1.5, 6);
  pt.needsUpdate = true;
  PILLAR.map = pt;
  PILLAR.bumpMap = pt;
  PILLAR.bumpScale = 2;
  [STONE, STONE_D, FLOOR, PILLAR].forEach((m) => (m.needsUpdate = true));
};
const PILLAR = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.82 });

const Hall: React.FC<{ frame: number; flash?: number; fire?: number }> = ({ frame, flash = 0, fire = 1 }) => {
  dressHall();
  const dust = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: (random(`hd-x${i}`) - 0.5) * 9, y: random(`hd-y${i}`) * 7, z: 3 - random(`hd-z${i}`) * 12, s: 0.03 + random(`hd-s${i}`) * 0.05 })), []);
  return (
    <>
      <SkyEnv material={hallSky} name="hall" intensity={0.7} />
      <hemisphereLight args={["#5A6A9A", "#1A1016", 0.3 + 1.6 * flash]} />
      {/* moonlight through the window behind Doom, and a cold key from the front */}
      <directionalLight position={[2, 9, -14]} intensity={2.4} color="#9AB4FF" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-12, 12, 12, -12, 1, 50]} />
      </directionalLight>
      <directionalLight position={[-5, 6, 10]} intensity={0.9 + 2.2 * flash} color="#C8D0FF" />
      {/* floor, dais, back wall with the tall window and Doom's banners */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={FLOOR}>
        <planeGeometry args={[30, 40]} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={`st${i}`} position={[0, DAIS_H * (0.5 - i * 0.25), DAIS_Z + 0.3 * i]} receiveShadow castShadow material={i ? STONE_D : STONE}>
          <boxGeometry args={[5.4 - i * 0.0, DAIS_H * (1 - i * 0.5), 3.2 + i * 0.6]} />
        </mesh>
      ))}
      <mesh position={[0, 7, -9]} receiveShadow material={STONE_D}>
        <boxGeometry args={[30, 14, 0.6]} />
      </mesh>
      {/* the window: a pointed arch of stormy night with the moon */}
      <mesh position={[0, 6.4, -8.66]}>
        <planeGeometry args={[3.2, 7.6]} />
        <meshBasicMaterial color={hot("#3A4E8A", 0.9 + 2.5 * flash)} toneMapped={false} />
      </mesh>
      <mesh position={[0, 10.2, -8.65]} rotation={[0, 0, Math.PI / 4]}>
        <planeGeometry args={[2.26, 2.26]} />
        <meshBasicMaterial color={hot("#3A4E8A", 0.9 + 2.5 * flash)} toneMapped={false} />
      </mesh>
      <Flare at={[0.7, 8.3, -8.5]} size={1.6} color="#DDE6FF" power={1.6} k={0.8} />
      {[-1, 1].map((sd) => (
        <group key={`bn${sd}`} position={[sd * 3.4, 7.2, -8.6]}>
          <mesh material={BANNER} position={[0, 0, 0]}>
            <planeGeometry args={[1.8, 8.4]} />
          </mesh>
          <mesh position={[0, 1.8, 0.02]}>
            <circleGeometry args={[0.45, 24]} />
            <meshStandardMaterial color="#9AA0AE" roughness={0.4} metalness={0.7} />
          </mesh>
        </group>
      ))}
      {/* two rows of pillars */}
      {[-1, 1].flatMap((sd) =>
        [-6.5, -2.5, 1.5, 5.5].map((z, i) => (
          <mesh key={`p${sd}${i}`} position={[sd * 4.6, 7, z]} geometry={PILLAR_GEO} material={PILLAR} castShadow receiveShadow />
        )),
      )}
      {[-1, 1].flatMap((sd) => [-4.5, -0.5].map((z, i) => <Brazier key={`br${sd}${i}`} at={[sd * 3.3, 0, z]} frame={frame} k={fire} seed={`br${sd}${i}`} />))}
      {dust.map((d, i) => (
        <Flare key={`d${i}`} at={[d.x + Math.sin(frame * 0.02 + i) * 0.2, (d.y + frame * 0.004 * (1 + (i % 3))) % 7, d.z]} size={d.s} color="#B8FFB0" power={1.4} k={0.6} />
      ))}
    </>
  );
};

/** Green fire round the three on the floor: a ring of flame. */
const FireRing: React.FC<{ c: V3; r: number; k: number; frame: number }> = ({ c, r, k, frame }) => {
  if (k <= 0.01) return null;
  const n = 26;
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const fl = 0.75 + 0.25 * Math.sin(frame * 1.3 + i * 2.1);
        return <Flare key={i} at={[c[0] + Math.cos(a) * r, 0.2 + 0.1 * fl, c[2] + Math.sin(a) * r * 0.75]} size={0.42 * Math.min(1.4, k) * fl} color={GREEN} power={1.7} k={0.75} />;
      })}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[c[0], 0.02, c[2]]} scale={[1, 0.75, 1]}>
        <ringGeometry args={[r - 0.08, r + 0.08, 64]} />
        <meshBasicMaterial color={hot(GREEN, 1.3 * Math.min(1.3, k))} toneMapped={false} transparent opacity={Math.min(1, k)} />
      </mesh>
      <pointLight position={[c[0], 0.6, c[2] + 0.8]} color={GREEN} intensity={11 * k} distance={6} decay={1.5} />
    </group>
  );
};

/** Doom's force bubble: clear in the middle, glowing at the rim. Additive, so it only adds light. */
const BUBBLE = new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(GREEN) }, uK: { value: 1 } },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uColor; uniform float uK; varying vec3 vN; varying vec3 vV;
    void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = (pow(f, 2.4) + 0.05) * uK; gl_FragColor = vec4(uColor * a, a); }`,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  toneMapped: false,
});
const BUBBLE_WIRE = BUBBLE.clone();
BUBBLE_WIRE.wireframe = true;
const BUBBLE_GEO = new THREE.IcosahedronGeometry(1, 3);
// the iron Magneto pulls out of the hall: a girder, a torn plate, a bar
const IRON_GIRDER = new RoundedBoxGeometry(0.9, 0.12, 0.16, 2, 0.03);
const IRON_PLATE = new RoundedBoxGeometry(0.45, 0.35, 0.05, 2, 0.02);
const IRON_BAR = new RoundedBoxGeometry(0.6, 0.07, 0.07, 2, 0.02);

// ================================================================== the farm: golden hour, a farmhouse, a blue pickup
const SUNSET_GEO = new THREE.SphereGeometry(300, 32, 16);
const goldenSky = new THREE.ShaderMaterial({
  uniforms: { uWarm: { value: 1 } },
  vertexShader: `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uWarm; varying vec3 vP;
    void main() {
      float y = vP.y;
      vec3 hor = vec3(1.0, 0.66, 0.36); vec3 mid = vec3(0.95, 0.48, 0.42); vec3 top = vec3(0.24, 0.22, 0.46);
      vec3 c = y < 0.0 ? hor * 0.8 : mix(mix(hor, mid, smoothstep(0.0, 0.12, y)), top, smoothstep(0.1, 0.55, y));
      float sun = max(0.0, dot(vP, normalize(vec3(-0.83, 0.1, -0.55))));
      c += vec3(1.0, 0.78, 0.5) * (pow(sun, 60.0) * 1.6 + pow(sun, 8.0) * 0.35) * (0.7 + 0.3 * uWarm);
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});
// the same farm under Doom's storm: slate clouds rolling, a sick green glow on the horizon, lightning
const stormSky = new THREE.ShaderMaterial({
  uniforms: { uFlash: { value: 0 }, uT: { value: 0 } },
  vertexShader: `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uFlash; uniform float uT; varying vec3 vP;
    float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main() {
      float y = vP.y;
      vec3 hor = vec3(0.36, 0.4, 0.44); vec3 top = vec3(0.07, 0.08, 0.12);
      vec3 c = mix(hor, top, smoothstep(-0.02, 0.5, y));
      vec2 uv = vec2(atan(vP.x, -vP.z) * 2.6 + uT * 0.012, y * 6.0 - uT * 0.004);
      float cl = vn(uv * 1.3) * 0.55 + vn(uv * 3.1) * 0.3 + vn(uv * 7.0) * 0.15;
      float band = smoothstep(0.45, 0.72, cl) * smoothstep(0.03, 0.22, y);
      c = mix(c, c * 0.45, band);
      c += vec3(0.5, 0.55, 0.7) * smoothstep(0.62, 0.8, cl) * smoothstep(0.05, 0.3, y) * 0.12;
      c += vec3(0.1, 0.32, 0.08) * pow(max(0.0, dot(vP, normalize(vec3(0.5, 0.04, -1.0)))), 5.0) * 0.7;
      c += vec3(0.75, 0.82, 1.0) * uFlash * (0.35 + 0.65 * smoothstep(0.0, 0.5, y)) * (0.6 + 0.4 * band);
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});

// materials for the farm, made on first use (their painted textures need the browser canvas)
let FM: ReturnType<typeof makeFarmMats> | null = null;
const makeFarmMats = () => {
  const grass = grassTex(60);
  const plank = plankTex();
  const siding = sidingTex();
  const shingle = shingleTex();
  return {
    ground: new THREE.MeshStandardMaterial({ map: grass, bumpMap: grass, bumpScale: 1.2, roughness: 0.96 }),
    dirt: new THREE.MeshStandardMaterial({ map: dirtTex(), roughness: 0.98 }),
    wall: new THREE.MeshStandardMaterial({ map: siding, bumpMap: siding, bumpScale: 2, roughness: 0.82 }),
    roof: new THREE.MeshStandardMaterial({ map: shingle, bumpMap: shingle, bumpScale: 2, roughness: 0.85 }),
    wood: new THREE.MeshStandardMaterial({ map: plank, bumpMap: plank, bumpScale: 1.5, roughness: 0.8 }),
    trim: new THREE.MeshStandardMaterial({ color: "#F4EEE4", roughness: 0.55 }),
    shutter: new THREE.MeshStandardMaterial({ color: "#3E5A46", roughness: 0.6 }),
    door: new THREE.MeshStandardMaterial({ map: plankTex("#5A3A24"), roughness: 0.7 }),
    brick: new THREE.MeshStandardMaterial({ color: "#8A4A3A", roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ color: "#8E8A84", roughness: 0.95 }),
    paint: new THREE.MeshPhysicalMaterial({ color: "#2E64A8", roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#1C2634", roughness: 0.05, metalness: 0.4, clearcoat: 1 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#D8DCE4", roughness: 0.18, metalness: 1 }),
    tyre: new THREE.MeshStandardMaterial({ color: "#1A1A1E", roughness: 0.92 }),
    grille: new THREE.MeshStandardMaterial({ color: "#16181E", roughness: 0.5, metalness: 0.6 }),
    leaf: [new THREE.MeshStandardMaterial({ color: "#4E6A2E", roughness: 0.92 }), new THREE.MeshStandardMaterial({ color: "#5E7A34", roughness: 0.92 }), new THREE.MeshStandardMaterial({ color: "#3E5A28", roughness: 0.92 })],
    blade: [new THREE.MeshStandardMaterial({ color: "#7E9440", roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: "#6A8236", roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: "#94A64C", roughness: 0.9 })],
    hay: new THREE.MeshStandardMaterial({ color: "#D8B062", roughness: 0.95 }),
  };
};
const farmMats = () => (FM ??= makeFarmMats());
const RB = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);
const geoCache = new Map<string, THREE.BufferGeometry>();
/** A bevelled box, cached by size: soft edges that catch the light. */
const rbox = (w: number, h: number, d: number, r = 0.05) => {
  const k = `${w}|${h}|${d}|${r}`;
  let g = geoCache.get(k);
  if (!g) {
    g = RB(w, h, d, r);
    geoCache.set(k, g);
  }
  return g;
};
const ROOF_GEO = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
  g.rotateZ(Math.PI / 2);
  return g;
})();
const BLADE_GEO = new THREE.ConeGeometry(0.035, 1, 4);
BLADE_GEO.translate(0, 0.5, 0);

/** A clump of grass blades: used along the set and close to the lens as a soft foreground. */
const Tuft: React.FC<{ at: V3; s?: number; frame: number; seed: string; gust?: number }> = ({ at, s = 1, frame, seed, gust = 0.15 }) => {
  const M = farmMats();
  return (
    <group position={at} scale={s}>
      {Array.from({ length: 11 }, (_, i) => {
        const a = (i / 11) * Math.PI * 2 + random(`${seed}a${i}`);
        const tilt = 0.15 + random(`${seed}t${i}`) * 0.35;
        const sway = gust * Math.sin(frame * 0.12 + i * 0.7 + random(`${seed}p`) * 6);
        return <mesh key={i} geometry={BLADE_GEO} material={M.blade[i % 3]} position={[Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05]} rotation={[Math.sin(a) * tilt, 0, -Math.cos(a) * tilt + sway]} scale={[1, 0.35 + random(`${seed}h${i}`) * 0.45, 1]} castShadow />;
      })}
    </group>
  );
};

/** A blue 1970s pickup: bevelled body, cab with glass, chrome bumpers, headlights, tyres with hubcaps, an open bed. */
const Pickup: React.FC<{ at: V3; ry: number; jolt: number; lamps?: number }> = ({ at, ry, jolt, lamps = 0.3 }) => {
  const M = farmMats();
  return (
    <group position={[at[0] - 0.14 * jolt, at[1], at[2]]} rotation={[0, ry, 0.035 * jolt]}>
      <mesh position={[0, 0.86, 0]} geometry={rbox(1.9, 0.74, 4.6, 0.12)} material={M.paint} castShadow receiveShadow />
      <mesh position={[0, 1.62, 0.5]} geometry={rbox(1.82, 0.84, 1.65, 0.16)} material={M.paint} castShadow />
      {/* glass: windscreen, back and side windows */}
      <mesh position={[0, 1.66, 1.33]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[1.58, 0.58]} />
        <primitive object={M.glass} attach="material" />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={`sw${sx}`} position={[sx * 0.915, 1.68, 0.5]} rotation={[0, (sx * Math.PI) / 2, 0]}>
          <planeGeometry args={[1.3, 0.52]} />
          <primitive object={M.glass} attach="material" />
        </mesh>
      ))}
      {/* the open bed */}
      <mesh position={[0, 1.235, -1.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.62, 2.1]} />
        <meshStandardMaterial color="#1E2A3A" roughness={0.7} />
      </mesh>
      {/* grille, bumpers, lamps */}
      <mesh position={[0, 0.88, 2.31]} geometry={rbox(1.5, 0.42, 0.04, 0.015)} material={M.grille} />
      {[2.36, -2.36].map((z) => (
        <mesh key={`bp${z}`} position={[0, 0.56, z]} geometry={rbox(1.98, 0.2, 0.16, 0.06)} material={M.chrome} castShadow />
      ))}
      {[-1, 1].map((sx) => (
        <group key={`hl${sx}`}>
          <mesh position={[sx * 0.72, 0.92, 2.32]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.04, 20]} />
            <meshStandardMaterial color="#FFF4D8" emissive="#FFE8B0" emissiveIntensity={0.6 + 2 * lamps} roughness={0.2} />
          </mesh>
          <mesh position={[sx * 0.78, 0.92, -2.32]} geometry={rbox(0.18, 0.24, 0.04, 0.02)}>
            <meshStandardMaterial color="#8A1A1A" emissive="#FF2A1A" emissiveIntensity={0.4} roughness={0.3} />
          </mesh>
          <mesh position={[sx * 0.98, 1.55, 1.28]} geometry={rbox(0.08, 0.16, 0.22, 0.03)} material={M.chrome} />
        </group>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1.5, 1.5].map((z) => (
          <group key={`t${sx}${z}`} position={[sx * 0.9, 0.42, z]} rotation={[0, 0, Math.PI / 2]}>
            <mesh material={M.tyre} castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.32, 24]} />
            </mesh>
            <mesh position={[0, sx * 0.165, 0]} material={M.chrome}>
              <cylinderGeometry args={[0.2, 0.22, 0.02, 20]} />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
};

/** The farmhouse: lap siding, shingled roof, a porch with rail and steps, framed windows with shutters, a chimney. */
const Farmhouse: React.FC<{ warm: number }> = ({ warm }) => {
  const M = farmMats();
  const win = (x: number, y: number, key: string) => (
    <group key={key} position={[x, y, 2.52]}>
      <mesh position={[0, 0, 0.03]} geometry={rbox(1.3, 1.6, 0.08, 0.03)} material={M.trim} castShadow />
      <mesh position={[0, 0, 0.075]}>
        <planeGeometry args={[1.08, 1.38]} />
        <meshBasicMaterial color={hot("#FFC870", 0.8 + 0.6 * warm)} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.09]} geometry={rbox(0.06, 1.38, 0.03, 0.01)} material={M.trim} />
      <mesh position={[0, 0.1, 0.09]} geometry={rbox(1.08, 0.06, 0.03, 0.01)} material={M.trim} />
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.92, 0, 0.05]} geometry={rbox(0.42, 1.58, 0.05, 0.02)} material={M.shutter} castShadow />
      ))}
    </group>
  );
  return (
    <group position={[0.3, 0, -10.5]}>
      <mesh position={[0, 0.26, 0]} geometry={rbox(8.2, 0.48, 5.2, 0.04)} material={M.stone} receiveShadow />
      <mesh position={[0, 2.45, 0]} geometry={rbox(8, 4.0, 5, 0.06)} material={M.wall} castShadow receiveShadow />
      <mesh position={[0, 5.1, 0]} scale={[8.7, 1.7, 3.25]} geometry={ROOF_GEO} material={M.roof} castShadow />
      {/* eaves trim */}
      <mesh position={[0, 4.48, 2.62]} geometry={rbox(8.8, 0.16, 0.1, 0.03)} material={M.trim} />
      <mesh position={[2.4, 5.6, -0.6]} geometry={rbox(0.7, 2.2, 0.7, 0.04)} material={M.brick} castShadow />
      {/* porch: deck, roof, posts, rail, steps */}
      {/* lifted off the ground plane: a face lying exactly on it rendered as a broken row of pixels on one frame */}
      <mesh position={[0, 0.26, 3.3]} geometry={rbox(8.2, 0.48, 1.8, 0.04)} material={M.wood} receiveShadow castShadow />
      <mesh position={[0, 2.98, 3.35]} rotation={[0.18, 0, 0]} geometry={rbox(8.5, 0.12, 2.0, 0.03)} material={M.roof} castShadow />
      {[-3.8, -1.3, 1.3, 3.8].map((x) => (
        <mesh key={x} position={[x, 1.68, 4.05]} geometry={rbox(0.18, 2.4, 0.18, 0.03)} material={M.trim} castShadow />
      ))}
      {[-1, 1].map((sd) => (
        <group key={`rl${sd}`}>
          <mesh position={[sd * 2.55, 1.35, 4.05]} geometry={rbox(2.5, 0.08, 0.08, 0.02)} material={M.trim} castShadow />
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[sd * (1.45 + i * 0.27), 0.92, 4.05]} geometry={rbox(0.05, 0.84, 0.05, 0.01)} material={M.trim} castShadow />
          ))}
        </group>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={`stp${i}`} position={[0, 0.095 + i * 0.12, 4.45 + (2 - i) * 0.0 + (0.6 - i * 0.25)]} geometry={rbox(2.2, 0.16 + i * 0.12, 0.3, 0.02)} material={M.wood} receiveShadow castShadow />
      ))}
      {win(-2.6, 2.3, "wl")}
      {win(2.6, 2.3, "wr")}
      <group position={[0, 1.55, 2.52]}>
        <mesh position={[0, 0, 0.03]} geometry={rbox(1.3, 2.4, 0.08, 0.03)} material={M.trim} />
        <mesh position={[0, -0.05, 0.08]} geometry={rbox(1.05, 2.2, 0.06, 0.02)} material={M.door} />
        <mesh position={[0.38, -0.05, 0.13]} material={M.chrome}>
          <sphereGeometry args={[0.045, 12, 8]} />
        </mesh>
      </group>
    </group>
  );
};

type FarmProps = { frame: number; warm?: number; storm?: boolean; flash?: number; truck?: { at: V3; ry: number; jolt?: number }; fg?: V3[] };
const SUN_DIR: V3 = [-14, 4.2, -9];
const Farm: React.FC<FarmProps> = ({ frame, warm = 1, storm = false, flash = 0, truck = { at: [-3.3, 0, -5.2], ry: 0.7, jolt: 0 }, fg = [] }) => {
  goldenSky.uniforms.uWarm.value = warm;
  stormSky.uniforms.uFlash.value = flash;
  stormSky.uniforms.uT.value = frame;
  const M = farmMats();
  const tufts = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: (random(`gx${i}`) - 0.5) * 16, z: 3.5 - random(`gz${i}`) * 12, s: 0.6 + random(`gs${i}`) * 0.7 })), []);
  const gust = storm ? 0.3 : 0.1;
  const fence = Array.from({ length: 9 }, (_, i): V3 => [5.2 + i * 0.9, 0, -2 - i * 0.6]);
  return (
    <>
      <mesh geometry={SUNSET_GEO} material={storm ? stormSky : goldenSky} />
      <SkyEnv material={storm ? stormSky : goldenSky} name={storm ? "storm" : "golden"} intensity={storm ? 0.5 + 1.5 * flash : 0.55} />
      {storm ? (
        <>
          <hemisphereLight args={["#8090B0", "#2A2A30", 0.35 + 2.2 * flash]} />
          <directionalLight position={[-7, 9, 8]} intensity={1.5 + 3 * flash} color="#B8C8E8" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
            <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 60]} />
          </directionalLight>
          <directionalLight position={[8, 3, -10]} intensity={1.0} color="#7AE06A" />
        </>
      ) : (
        <>
          <hemisphereLight args={["#FFD6B4", "#4A3A34", 0.3]} />
          {/* the low sun, from the same place as the glow in the sky: long raking shadows */}
          <directionalLight position={SUN_DIR} intensity={3.4 + 0.6 * warm} color="#FFB070" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.04}>
            <orthographicCamera attach="shadow-camera" args={[-16, 16, 16, -16, 1, 70]} />
          </directionalLight>
          {/* a cool fill from the open sky on the camera side */}
          <directionalLight position={[6, 6, 10]} intensity={0.65} color="#B4A8DC" />
        </>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={M.ground}>
        <planeGeometry args={[200, 200]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.012, -1.5]} receiveShadow material={M.dirt}>
        <planeGeometry args={[2.2, 9]} />
      </mesh>
      <Farmhouse warm={warm} />
      <Pickup at={truck.at} ry={truck.ry} jolt={truck.jolt ?? 0} lamps={storm ? 0.2 : 0.1} />
      {/* a fence with two rails, a couple of round hay bales */}
      {fence.map((p, i) => (
        <mesh key={`f${i}`} position={[p[0], 0.6, p[2]]} geometry={rbox(0.12, 1.2, 0.12, 0.02)} material={M.wood} castShadow />
      ))}
      {fence.slice(1).flatMap((p, i) => {
        const q = fence[i];
        const len = Math.hypot(p[0] - q[0], p[2] - q[2]);
        const ang = Math.atan2(p[2] - q[2], p[0] - q[0]);
        return [0.45, 0.9].map((y) => <mesh key={`r${i}${y}`} position={[(p[0] + q[0]) / 2, y, (p[2] + q[2]) / 2]} rotation={[0, -ang, 0]} geometry={rbox(len, 0.08, 0.05, 0.015)} material={M.wood} castShadow />);
      })}
      {[[5.6, -6.2, 0.4], [7.0, -7.4, -0.3]].map(([x, z, r], i) => (
        <mesh key={`hb${i}`} position={[x, 0.62, z]} rotation={[0, r, Math.PI / 2]} material={M.hay} castShadow receiveShadow>
          <cylinderGeometry args={[0.62, 0.62, 1.2, 28]} />
        </mesh>
      ))}
      {[[-12, -18, 3.2], [-8, -24, 4], [9, -20, 3.6], [14, -14, 3], [-16, -10, 2.6]].map(([x, z, r], i) => (
        <group key={`tr${i}`} position={[x, 0, z]}>
          <mesh position={[0, r * 0.8, 0]} material={M.wood} castShadow>
            <cylinderGeometry args={[0.18, 0.32, r * 1.6, 10]} />
          </mesh>
          {[[0, 1.9, 0, 1], [0.55, 1.6, 0.3, 0.72], [-0.6, 1.7, -0.2, 0.7], [0.1, 2.35, -0.2, 0.62]].map(([dx, dy, dz, k], j) => (
            <mesh key={j} position={[dx * r, dy * r, dz * r]} material={M.leaf[(i + j) % 3]} castShadow>
              <icosahedronGeometry args={[r * k, 2]} />
            </mesh>
          ))}
        </group>
      ))}
      {tufts.map((g, i) => (
        <Tuft key={`g${i}`} at={[g.x, 0, g.z]} s={g.s} frame={frame} seed={`tf${i}`} gust={gust} />
      ))}
      {fg.map((p, i) => (
        <Tuft key={`fg${i}`} at={p} s={1.6} frame={frame} seed={`fg${i}`} gust={gust} />
      ))}
      {/* sun dust drifting in the light */}
      {Array.from({ length: storm ? 0 : 16 }, (_, i) => (
        <Flare key={`sd${i}`} at={[(random(`sdx${i}`) - 0.5) * 6 + Math.sin(frame * 0.02 + i) * 0.3, 0.5 + ((random(`sdy${i}`) * 4 + frame * 0.006) % 4), 1.5 - random(`sdz${i}`) * 4]} size={0.05} color="#FFE0A8" power={1.6} k={0.7} />
      ))}
    </>
  );
};

export const SurviveDoomsday: React.FC<{ audio?: boolean; thumb?: string }> = ({ audio = true, thumb }) => {
  /** `thumb` makes a still for the thumbnail with that text ("LINE|LINE"): Doom with both arms up over the three, on the word "Doomsday". */
  const liveFrame = useCurrentFrame();
  const F = thumb ? C.doomsday + 8 : liveFrame;
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const stage = { sky: "#05060C", exposure: 1.05, bloom: 0.7, bloomRadius: 0.7 };
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} {...p} />;
  /** A hero card standing in the set (casts a real shadow). `sq` squashes it from the feet (+ squash, - stretch). */
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number; sq?: number } = {}) => {
    const { sc = 1, sq = 0, ...rest } = p;
    return (
      <Casts key={`${who}-${rest.name ?? ""}`}>
        <group position={at} scale={[sc * (1 + 0.6 * sq), sc * (1 - sq), sc]}>
          {HR(who, rest)}
        </group>
      </Casts>
    );
  };
  // ---- acting helpers: where the eyes look, blinks, and the rise-and-settle of a flinch or a micro-expression
  /** The gaze for a card facing the camera (+z) that looks from `eye` at `to` (world points). */
  const lookAt = (eye: V3, to: V3, kx = 2.4, ky = 2.6): [number, number] => {
    const d = Math.hypot(to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]) || 1;
    return [(kx * (to[0] - eye[0])) / d, (ky * (to[1] - eye[1])) / d];
  };
  /** Gaze keys [frame, target]: the eyes get to each new target in a few frames (eyes lead, heads follow later). */
  const gz = (keys: [number, [number, number]][], dur = 4): [number, number] => {
    let g = keys[0][1];
    for (let i = 1; i < keys.length && F >= keys[i][0]; i++) {
      const k = 1 - (1 - Math.min(1, (F - keys[i][0]) / dur)) ** 3;
      g = [g[0] + (keys[i][1][0] - g[0]) * k, g[1] + (keys[i][1][1] - g[1]) * k];
    }
    return g;
  };
  /** A quick blink starting at each frame given (4 frames: half, shut, shut, half). */
  const blinkAt = (...ts: number[]) => Math.max(0, ...ts.map((t) => (F >= t && F < t + 4 ? [0.5, 1, 1, 0.5][F - t] : 0)));
  /** Eyes squeezed shut for `n` frames from t (an impact), opening over 3. */
  const squeeze = (t: number, n = 5) => (F < t ? 0 : F < t + n ? 1 : Math.max(0, 1 - (F - t - n) / 3));
  /** 0 → 1 → 0: rises fast, settles slowly (a flinch, a brow flick, a recoil). */
  const bump = (t: number, up = 3, down = 10) => (F < t ? 0 : F < t + up ? e5((F - t) / up) : 1 - e5((F - t - up) / down));

  // the witches' Doom (the drawn Doom card), lit by the set
  const DS = 1.6;
  const DM = (p: Partial<DoomProps> = {}, at: V3 = [0, 0, 0], s = DS) => {
    const eg = p.eyeGlow ?? 0.85;
    const fl = 0.85 + 0.15 * Math.sin(F * 0.8);
    return (
      <React.Fragment key="doom">
        <Casts>
          <Doom frame={f2} fps={fps} name="doom" scale={s} eyeGlow={eg} wind={Math.sin(f2 * 0.07) * 0.5} shadow={false} {...p} position={at} />
        </Casts>
        {[-1, 1].map((sd) => {
          // the eye glows turn with the head (it pivots at the neck)
          const th = ((p.head ?? 0) * Math.PI) / 180;
          const ex = sd * 0.09;
          const ey = 0.25;
          return <Flare key={`de${sd}`} at={[at[0] + s * (ex * Math.cos(th) - ey * Math.sin(th)), at[1] + s * (1.86 + ex * Math.sin(th) + ey * Math.cos(th)), at[2] + 0.2]} size={0.28 * s * fl} color={GREEN} power={4} k={0.85 * Math.min(1.3, eg)} />;
        })}
      </React.Fragment>
    );
  };
  /** Where Doom's hand is (side -1 = his left, on screen left). */
  const dHand = (at: V3, sd: 1 | -1, arm: number, fore: number, along = 0.5, s = DS): V3 => {
    const a = (arm * Math.PI) / 180;
    const b = ((arm + fore) * Math.PI) / 180;
    return [at[0] + s * sd * (0.48 + 0.35 * Math.sin(a) + along * Math.sin(b)), at[1] + s * (1.72 - 0.35 * Math.cos(a) - along * Math.cos(b)), at[2] + 0.06];
  };

  // ============================================================ THE HOOK: Doom, then the three who might not make it
  const tSv = C.survive;
  const tAv = C.avengers;
  const tDd = C.doomsday;
  const D0: V3 = [0, DAIS_H, DAIS_Z];
  const ROW_Z = 1.6;
  const THREE_AT: [HeroWho, V3][] = [
    ["steveciv", [-1.25, 0, ROW_Z]],
    ["lokigod", [0, 0, ROW_Z + 0.35]],
    ["magneto2", [1.25, 0, ROW_Z]],
  ];
  const hook = () => {
    // the end comes back to this hall: the same three in the fire, and the camera climbs back up to Doom's face so the
    // last frame meets the first (the Short loops)
    const ending = F >= C.endL - PUSH;
    const tE = C.endL;
    // Doom: one hand up full of green fire, then both arms up on "Doomsday"; at the end he lowers them back to the first pose
    // (a small dip before the arms go up: anticipation, then an overshoot that settles)
    const armR = ending ? track(F, [[tE, 162], [C.make - 6, 162], [C.make - 2, 166, "io"], [C.out + 4, 118, "io"]]) : track(F, [[0, 118], [tDd - 6, 118], [tDd - 2, 106, "io"], [tDd + 2, 168, "out"], [tDd + 9, 162, "io"]]);
    const foreR = ending ? track(F, [[tE, 8], [C.make - 6, 8], [C.out + 4, 26, "io"]]) : track(F, [[0, 26], [tDd - 6, 26], [tDd - 2, 36, "io"], [tDd + 2, 4, "out"], [tDd + 9, 8, "io"]]);
    const armL = ending ? track(F, [[tE, 158], [C.make - 6, 158], [C.make - 2, 162, "io"], [C.out + 4, 18, "io"]]) : track(F, [[0, 18], [tDd - 6, 22], [tDd - 2, 12, "io"], [tDd + 2, 164, "out"], [tDd + 9, 158, "io"]]);
    const foreL = ending ? track(F, [[tE, 8], [C.make - 6, 8], [C.out + 4, 12, "io"]]) : track(F, [[0, 12], [tDd - 6, 12], [tDd - 2, 22, "io"], [tDd + 2, 4, "out"], [tDd + 9, 8, "io"]]);
    // Doom's head: a slow tilt down at the camera on "survive", thrown back on "Doomsday", level again for the loop
    const dHead = ending ? track(F, [[tE, -4], [C.make, -4], [C.end, 0, "io"]]) : track(F, [[0, 0], [tSv - 4, 0], [tSv + 6, -5, "io"], [tDd - 2, -3], [tDd + 2, 4, "out"], [tDd + 12, -4, "io"]]);
    const handR = dHand(D0, 1, armR, foreR, 0.62);
    const handL = dHand(D0, -1, armL, foreL, 0.62);
    // the camera: close on Doom and creeping in, then one long eased crane back over the three, then a slow orbit
    const FACE: V3 = [0.4, DAIS_H + 2.11 * DS - 1.0, DAIS_Z];
    const ROW: V3 = [0, 4.45, -0.6];
    const cam = ending
      ? orbCam(F, [
          { f: tE, at: add3(ROW, [0, -0.1, 0]), yaw: -8, dist: 12.4, h: -1.0, roll: 1.5 },
          { f: C.make - 4, at: ROW, yaw: -2, dist: 11.6, h: -1.0, roll: 0.5 },
          { f: C.end, at: FACE, yaw: 10, dist: 5.3, h: 0.8, roll: -4 },
        ])
      : orbCam(F, [
          { f: 0, at: FACE, yaw: 10, dist: 5.3, h: 0.8, roll: -4 },
          { f: tSv - 6, at: add3(FACE, [-0.05, 0, 0]), yaw: 4, dist: 4.0, h: 0.6, roll: -1 },
          { f: tSv + 10, at: ROW, yaw: -4, dist: 11.8, h: -1.0, roll: 1 },
          { f: tDd, at: ROW, yaw: 1, dist: 11.2, h: -1.0, roll: 0 },
          { f: C.steve + 12, at: add3(ROW, [0, -0.1, 0]), yaw: 6, dist: 10.4, h: -0.95, roll: -1 },
        ]);
    const pull = ending ? 1 - e5((F - (C.make - 4)) / (C.end - C.make + 4)) : e5((F - (tSv - 6)) / 16);
    const pos = cam.position;
    const la = cam.lookAt;
    const ring = u(tAv - 1, tAv + 5) * (1 + 0.6 * hit(tAv, 5));
    const flash = 0.3 * hit(0, 6) + 0.25 * hit(tAv, 5) + 0.45 * hit(tDd, 6);
    // the three react to what Doom does: eyes first (down at the fire as it lights, up at the lightning), then the head,
    // then a flinch through the shoulders that settles; at the end they glance at each other, then up at Doom
    const fA = ending ? 0 : bump(tAv, 2, 10);
    const fD = ending ? 0 : bump(tDd, 2, 14);
    const tW = C.who;
    const up: [number, number] = [0, 2.3];
    const sG = ending ? gz([[tE, [0.3, 0.4]], [tW, [1.8, 0]], [tW + 9, [1.6, -0.3]], [C.make - 6, [0.5, 2.2]]]) : gz([[0, [0.3, 0.3]], [tAv - 1, [0.2, -1.8]], [tAv + 9, [0.6, 0.4]], [tDd - 3, [-0.3, 2.3]], [tDd + 14, [0.4, 0.8]]]);
    const lG = ending ? gz([[tE, [0, 0.3]], [tW + 1, [-1.8, 0]], [tW + 8, [1.8, 0]], [C.make - 5, up]], 3) : gz([[0, [0, 0]], [tAv - 1, [0, -1.8]], [tAv + 7, [-1.5, 0.2]], [tAv + 11, [1.5, 0.2]], [tDd - 3, up], [tDd + 14, [0, 0.9]]], 3);
    const mG = ending ? gz([[tE, [-0.3, 0.4]], [tW + 2, [-1.8, 0]], [tW + 9, [-1.6, -0.3]], [C.make - 6, [-0.5, 2.2]]]) : gz([[0, [-0.3, 0.3]], [tAv - 1, [-0.2, -1.8]], [tAv + 9, [-0.6, 0.4]], [tDd - 3, [0.3, 2.3]], [tDd + 14, [-0.4, 0.8]]]);
    // heads tilt toward what they look at, a few frames after the eyes (Steve's card is mirrored: facing -1)
    const sHead = ending ? -track(F, [[tE, 0], [tW + 3, 0], [tW + 9, 5, "out"], [C.make - 3, 5], [C.make + 4, -2, "io"]]) : -(-3 * fA + 6 * fD);
    const mHead = ending ? track(F, [[tE, 0], [tW + 5, 0], [tW + 11, -5, "out"], [C.make - 3, -5], [C.make + 4, 2, "io"]]) : 3 * fA - 6 * fD;
    const lHead = ending ? track(F, [[tE, 0], [tW + 2, -4, "out"], [tW + 9, 4, "out"], [tW + 16, 0, "io"]]) : 5 * fD;
    const moods: Record<string, Partial<HeroProps> & { sq?: number }> = ending
      ? {
          steveciv: { mood: "angry", facing: -1, armR: 34, armL: 12, gaze: sG, head: sHead, brow: 0.6 * bump(tW + 1, 3, 12) },
          lokigod: { mood: F >= tW ? "wide" : "neutral", armR: 12, armL: 12, gaze: lG, head: lHead, brow: 0.5 * bump(tW, 3, 16), blink: blinkAt(tW + 15) },
          magneto2: { mood: "angry", armR: 30, armL: 30, wind: 0.3, gaze: mG, head: mHead, brow: -0.5 * bump(tW + 2, 3, 12) },
        }
      : {
          steveciv: { mood: "angry", facing: -1, armR: track(F, [[0, 34], [tDd, 34], [tDd + 3, 52, "out"], [tDd + 12, 44, "io"]]), armL: track(F, [[0, 12], [tDd, 12], [tDd + 4, 34, "out"], [tDd + 12, 28, "io"]]), expr: F >= tDd && F < tDd + 14 ? "grit" : undefined, gaze: sG, head: sHead, sq: 0.03 * fD, blink: blinkAt(tAv + 1, tDd + 1), brow: 0.5 * fA },
          lokigod: { mood: F >= tAv ? "wide" : "neutral", armR: 12 + 10 * fD, armL: 12 + 10 * fD, gaze: lG, head: lHead, sq: 0.04 * fD, blink: blinkAt(tDd + 2), brow: 0.6 * fA },
          magneto2: { mood: "angry", armR: track(F, [[0, 22], [tDd - 5, 22], [tDd - 1, 14, "io"], [tDd + 4, 56, "out"], [tDd + 11, 50, "io"]]), armL: track(F, [[0, 22], [tDd - 5, 22], [tDd - 1, 14, "io"], [tDd + 4, 56, "out"], [tDd + 11, 50, "io"]]), wind: 0.3 + 0.5 * hit(tDd, 8), gaze: mG, head: mHead, sq: 0.02 * fD, blink: blinkAt(tDd + 1), brow: 0.4 * fA },
        };
    return (
      <>
        <CineStage {...stage} look="lit" cardLight={{ tint: "#C8CEE8", key: [-5, 6, 10], keyK: 0.4, rim: "#A8C0FF", rimDir: [2, 9, -14], rimK: 0.65 }} camera={cam} overscan={1.03} fog={[14, 40]} fogColor="#0A0E14" lens={{ focus: lerp(cam.dist, Math.hypot(pos[0], pos[1] - 2.4, pos[2] - ROW_Z), pull), blur: 4, k: 1.1, far: 0.12 }} flash={0.06 * hit(0, 3) + 0.1 * hit(tDd, 4)} flashColor="#E8FFE0" punch={easePunch(F, tDd - 1, 0.045)} shake={addShake(addShake(shake(F, 0, { amp: 7, dur: 10, seed: "h0" }), shake(F, tAv, { amp: 4, dur: 8, seed: "h1" })), shake(F, tDd, { amp: 11, dur: 12, seed: "h2" }))}>
          <Hall frame={F} flash={flash} fire={1 + 0.8 * hit(tDd, 8)} />
          {DM({ armR, foreR, armL, foreL, head: dHead, eyeGlow: 0.85 + 0.15 * hit(0, 8) + 0.15 * hit(tDd, 8), magic: 0.85 + 0.15 * Math.sin(F * 0.6), wind: 0.3 + 0.7 * hit(tDd, 10) }, D0)}
          <Flare at={handR} size={1.0 + 0.25 * Math.sin(F * 1.1) + 1.2 * hit(tDd, 8) + 1.4 * hit(0, 7)} color={GREEN} power={2.4} k={0.8} />
          <pointLight position={add3(handR, [0, 0, 0.8])} color={GREEN} intensity={14 + 30 * hit(tDd, 8)} distance={8} decay={1.5} />
          {F >= tDd ? <Flare at={handL} size={1.0 + 1.2 * hit(tDd, 8)} color={GREEN} power={2.4} k={0.8 * (ending ? 1 - e5((F - C.make) / 10) : 1)} /> : null}
          {THREE_AT.map(([who, at]) => man(who, at, { ...moods[who], glow: 0.4, frame: f2 }))}
          <FireRing c={[0, 0, ROW_Z + 0.1]} r={2.3} k={ring} frame={F} />
          {/* on "Doomsday": green lightning from both hands up into the dark */}
          {F >= tDd && F < tDd + 9 ? <Bolt3D from={handR} to={add3(handR, [1.6, 6, -2])} seed={`ddR-${f2}`} color={GREEN} radius={0.08} jag={0.1} /> : null}
          {F >= tDd && F < tDd + 9 ? <Bolt3D from={handL} to={add3(handL, [-1.6, 6, -2])} seed={`ddL-${f2}`} color={GREEN} radius={0.08} jag={0.1} /> : null}
          <Impact frame={f2} start={tDd} at={add3(handR, [0, 0.1, 0.2])} size={0.6} color="#D8FFC8" hot={GREEN} life={10} rays={12} sparks={10} />
          <Impact frame={f2} start={tDd} at={add3(handL, [0, 0.1, 0.2])} size={0.6} color="#D8FFC8" hot={GREEN} life={10} rays={12} sparks={10} />
          {[0, 1, 2].map((i) => (
            <Puff key={`sm${i}`} at={[-2.2 + i * 2.2 + Math.sin(F * 0.03 + i) * 0.3, 0.4, ROW_Z - 1.4]} size={2.4} color="#1A2A1E" k={0.35 * ring} />
          ))}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.38} seed={f2} color="#E8FFE0" inner={440} count={20} thickness={1.3} opacity={0.6 * hit(tDd, 7)} />
        {thumb ? null : <Caption lines={["WHO MIGHT NOT", "*SURVIVE DOOMSDAY?*"]} start={-12} end={C.steve + 8} y={CAP_Y} size={96} highlight={GREEN} />}
        {thumb ? null : <Caption lines={["SO WHO DOESN'T", "MAKE IT *OUT?*"]} start={C.who - 2} end={C.end - 3} y={CAP_Y} size={100} highlight={GREEN} />}
      </>
    );
  };

  // ============================================================ STEVE: home at the farm with his son, golden hour
  const ST: V3 = [0.55, 0, 0];
  // the son stands just behind Steve's line, so Steve's arm reaches over his shoulder in front of him
  const SON: V3 = [-0.7, 0, -0.1];
  /** Two-bone reach: the angles (degrees from straight down, + toward +x) that put the wrist of `side` on `to` (card space), with the elbow up or down. */
  const reachArm = (who: HeroWho, pose: Partial<Pose>, side: "armL" | "armR", to: [number, number], elbow: "up" | "down" = "up"): [number, number] => {
    const A = heroJoints(who, pose)[side];
    const a = Math.hypot(A.el[0] - A.sh[0], A.el[1] - A.sh[1]);
    const b = Math.hypot(A.ha[0] - A.el[0], A.ha[1] - A.el[1]);
    const dx = to[0] - A.sh[0];
    const dy = to[1] - A.sh[1];
    const dl = Math.hypot(dx, dy) || 1;
    const d = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-3, dl));
    const tx = A.sh[0] + (dx / dl) * d;
    const ty = A.sh[1] + (dy / dl) * d;
    const phi = Math.atan2(dx, -dy);
    const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
    let best: [number, number] = [0, 0];
    let by = -Infinity;
    for (const up of [phi + al, phi - al]) {
      const el = [A.sh[0] + a * Math.sin(up), A.sh[1] - a * Math.cos(up)];
      const score = elbow === "up" ? el[1] : -el[1];
      if (score > by) {
        by = score;
        best = [(up * 180) / Math.PI, (Math.atan2(tx - el[0], -(ty - el[1])) * 180) / Math.PI];
      }
    }
    return best;
  };
  const S_REST = raise(12, -1);
  const eyeOf = (who: HeroWho, at: V3, pose: Partial<Pose> = {}): V3 => {
    const J = heroJoints(who, pose);
    const e = J.head(0, 0.26);
    return add3(at, [e[0], e[1], 0]);
  };
  /**
   * Steve and his son: Steve looks down at him (eyes first, the head follows), reaches over and rests his hand on the
   * boy's shoulder; the boy looks up at his dad, smiles on the touch and leans into him. `tLook`, `tReach`, `tTouch` time it.
   */
  const farmPair = (tLook: number, tReach: number, tTouch: number, smile: boolean) => {
    // the boy only leans in a touch, and his head barely tips toward his dad
    const sonLean = 1.5 * e5((F - tTouch - 2) / 10);
    const sonPose: Partial<Pose> = { view: 0, lean: sonLean, head: 2.5 * e5((F - tTouch) / 8) };
    const sJ = heroJoints("son", sonPose);
    const shW = add3(SON, [sJ.armR.sh[0], sJ.armR.sh[1], 0]);
    // the arm goes out with a soft bend (elbow just below the line), the wrist on top of the boy's shoulder, and the
    // hand bends over it, fingers down the front of the shoulder
    const target: [number, number] = [shW[0] - ST[0] + 0.04, shW[1] - ST[1] + 0.08];
    const onIt = reachArm("steveciv", { view: 0 }, "armL", target, "down");
    // it lifts a little above the shoulder first, then is set down on it
    const above = reachArm("steveciv", { view: 0 }, "armL", [target[0] + 0.07, target[1] + 0.07], "down");
    const DRAPE = -28;
    // prepare (the arm lifts out a little), reach over (eased), set down, a small press on the touch, settle
    const ready: [number, number] = [S_REST[0] - 8, S_REST[1] - 20];
    const kR = e5((F - tReach) / 4);
    const tOver = tTouch - 4;
    const kO = 1 - (1 - Math.max(0, Math.min(1, (F - tReach - 3) / (tOver - tReach - 3)))) ** 3;
    const kD = e5((F - tOver) / 4);
    const press = 2 * bump(tTouch, 2, 8);
    const step = (i: 0 | 1) => lerp(lerp(lerp(S_REST[i], ready[i], kR), above[i], kO), onIt[i], kD);
    const armL: [number, number] = [step(0), step(1) - press];
    // the wrist starts to turn the hand down while it is still on its way, so the fingers never point at his face
    const handL = lerp(armL[1], DRAPE, Math.max(0.6 * kO, kD));
    const sEye = eyeOf("steveciv", ST);
    const kEye = eyeOf("son", SON, sonPose);
    const steve: Partial<HeroProps> = {
      item: false,
      mood: smile ? "smirk" : "neutral",
      pose: { view: 0, armR: raise(10, 1), armL, handL, head: -3 * e5((F - tLook - 3) / 8) },
      gaze: gz([[tLook - 30, [0.3, 0.2]], [tLook - 18, [0, 0.1]], [tLook, lookAt(sEye, kEye, 2.6, 2.6)]]),
      brow: 0.4 * bump(tTouch, 3, 14),
      frame: f2,
    };
    const son: Partial<HeroProps> = {
      mood: smile ? "smirk" : "neutral",
      pose: sonPose,
      armR: 8,
      armL: 10,
      gaze: gz([[tLook - 30, [0.2, 0.1]], [tLook + 5, lookAt(kEye, sEye, 2.6, 3)]]),
      blink: blinkAt(tTouch + 1),
      brow: 0.6 * bump(tTouch, 3, 12),
      frame: f2 + 5,
    };
    return { steve, son };
  };
  const steveHome = () => {
    const t0 = C.steve;
    const tCame = C.came;
    const tFam = C.family;
    const cam = orbCam(F, [
      { f: t0 - 2, at: add3(ST, [0.05, 2.05, 0]), yaw: 16, dist: 3.6, h: 0.15, roll: 2 },
      { f: tCame - 8, at: add3(ST, [0.02, 2.1, 0]), yaw: 7, dist: 3.25, h: 0.12, roll: 1 },
      { f: tCame + 20, at: [-0.15, 1.35, -0.8], yaw: -10, dist: 7.4, h: 0.85, roll: -1 },
      { f: C.brutal + 12, at: [-0.15, 1.35, -0.9], yaw: -16, dist: 6.8, h: 0.85, roll: -1.5 },
    ]);
    const pos = cam.position;
    const warm = 0.5 + 0.5 * e5((F - tFam + 4) / 14);
    const smile = F >= tFam - 2;
    const pair = farmPair(tCame - 2, tCame + 5, tFam + 1, smile);
    return (
      <>
        <CineStage sky="#2A1A30" look="lit" cardLight={{ tint: "#FFE6D0", key: [-0.4, 0.6, 1], keyK: 0.35, rim: "#FFB060", rimDir: [-14, 4.2, -9], rimK: 0.75 }} exposure={1.05} bloom={0.6} bloomRadius={0.75} camera={cam} overscan={1.03} fog={[18, 90]} fogColor="#D89070" lens={{ focus: Math.hypot(pos[0] - ST[0], pos[2] - ST[2]), blur: 4, k: 1.0, far: 0.2 }} flash={0.05 * hit(tFam, 6)} flashColor="#FFE8C8" punch={easePunch(F, tFam - 2, 0.03)}>
          <Farm frame={F} warm={warm} fg={[[-2.1, 0, 4.3], [1.0, 0, 4.8], [2.2, 0, 3.9]]} />
          {man("steveciv", ST, pair.steve)}
          {man("son", SON, pair.son)}
        </CineStage>
        <Caption lines={["*STEVE ROGERS*"]} start={C.steveW - 2} end={tCame - 2} y={CAP_Y} size={118} highlight="#FFC83A" />
        <Caption lines={["CAME BACK", "WITH A *FAMILY*"]} start={tCame - 2} end={C.brutal + 10} y={CAP_Y} size={106} highlight="#FFC83A" />
      </>
    );
  };

  // ============================================================ "...what they do to Steve this time is brutal": Doom comes to the farm
  const S0: V3 = [0.2, 0, 0];
  const TRUCK: V3 = [-4.3, 0, -0.45];
  const HX = TRUCK[0] + 2.3 + 0.42; // where Steve's back meets the pickup's grille
  const DSF = 1.25; // Doom at the farm: a head taller than Steve
  const DD: V3 = [2.8, 1.6, -1.6]; // hovering over the field, right of Steve, low enough that his blast comes in level
  const DL: V3 = [-0.15, 1.0, -1.7]; // where he stops, low over Steve
  const fp = (p: Pose): Pose => ({ view: 0, ...p });
  const SP = {
    stand: fp({ lean: 0, head: 0, armR: raise(10, 1), armL: raise(12, -1), legR: [8, 1], legL: [-8, -1] }),
    call: fp({ lean: 3, head: -6, armR: raise(160, 1), armL: raise(18, -1), legR: [11, 2], legL: [-10, -2] }),
    caught: fp({ lean: 1, head: -3, armR: raise(140, 1), armL: raise(26, -1), legR: [13, 3], legL: [-12, -3] }),
    aim: fp({ lean: 6, head: -4, armR: raise(128, 1), armL: raise(34, -1), legR: [17, 4], legL: [-15, -6] }),
    blasted: fp({ lean: -40, head: 18, armR: raise(126, 1), armL: raise(146, -1), legR: [46, 30], legL: [28, 14] }),
    crash: fp({ lean: -10, head: 14, armR: raise(56, 1), armL: raise(62, -1), legR: [26, 8], legL: [-22, -6] }),
    sit: fp({ lean: -8, head: 20, armR: raise(24, 1), armL: raise(30, -1), legR: [56, 70], legL: [-56, -70] }),
    // the throw: the arm goes back and up (anticipation), whips out toward Doom with the weight going forward, comes
    // down past it (follow-through), and he settles with his fists up
    windup: fp({ lean: -14, head: -8, armR: raise(172, 1), armL: [-34, -20], legR: [10, 2], legL: [-16, -6] }),
    throw: fp({ lean: 18, head: -6, armR: raise(124, 1), armL: [-22, -6], legR: [24, 8], legL: [-14, -6] }),
    over: fp({ lean: 20, head: -2, armR: raise(58, 1), armL: [-18, -4], legR: [24, 8], legL: [-14, -6] }),
    // fists up, a fighter's stance (the hands stay outside the body)
    ready: fp({ lean: 5, head: -4, armR: [40, 140], armL: [-42, -142], legR: [16, 4], legL: [-14, -5] }),
    // he sees the blast coming: a guard, forearms up at his sides, weight back
    brace: fp({ lean: -6, head: 6, armR: [62, 152], armL: [-64, -156], legR: [18, 5], legL: [-16, -6] }),
    // he holds the beam back: leaning into it, guard up, feet braced wide and sliding
    strain: fp({ lean: 10, head: -4, armR: [70, 160], armL: [-56, -146], legR: [24, 8], legL: [-22, -10] }),
    // on the ground: slumped, then a flinch as Doom lands in front of him, then he looks up at him
    slump: fp({ lean: -6, head: 24, armR: raise(20, 1), armL: raise(26, -1), legR: [56, 70], legL: [-56, -70] }),
    flinch: fp({ lean: -12, head: 8, armR: raise(48, 1), armL: raise(54, -1), legR: [60, 76], legL: [-60, -76] }),
    glare: fp({ lean: -9, head: -6, armR: raise(30, 1), armL: raise(36, -1), legR: [56, 70], legL: [-56, -70] }),
  };
  const brutal = () => {
    // Three clear beats, each with room to read (a simple action done well beats a busy one):
    // 1. THE THROW. Doom comes down out of the storm. Steve, Mjolnir crackling in his hand, winds up and throws it on
    //    "says". Cut to Doom: a force bubble, the hammer slams into it on "what" (a long hit-stop) and glances away.
    //    Doom barely moves. He looks down at Steve and draws his hand back; it fills with green.
    // 2. THE BLAST. Cut to Steve as he sees it coming. The beam hits him on "Steve" (hit-stop), and he is thrown off
    //    his feet, hanging in the air, into the pickup on "time".
    // 3. "BRUTAL". Doom drops out of the sky in front of him. Steve flinches, then glares up at him; Doom slowly draws
    //    his burning hand back for the last blow, the fire growing, and we cut away before it lands.
    const t0 = C.brutal;
    const tLook = C.chris; // he looks up at Doom coming down
    const tThrow = C.says + 3;
    const tCut1 = tThrow + 2; // cut to Doom
    const tHit = C.what + 1;
    const HSH = 4; // hit-stop: the hammer hangs against the bubble
    const tRest = tHit + HSH + 10; // gone up out of the shot
    const tH = C.steve2; // the beam hits him
    const tCut2 = tH - 3; // cut to Steve as Doom's hand comes down
    const HS = 3; // hit-stop on the blast
    const tT = C.time + 1; // into the pickup
    const tB = C.brutalW + 4; // Doom lands
    const SH = {
      // Mjolnir hanging in his right hand
      hold: fp({ lean: 0, head: 0, armR: raise(18, 1), armL: raise(12, -1), legR: [9, 1], legL: [-9, -1] }),
      // he looks up at Doom: the hammer comes up to his side, the feet set
      set: fp({ lean: 3, head: -9, armR: raise(48, 1), armL: raise(22, -1), legR: [15, 3], legL: [-14, -4] }),
      // the blast hits: the chest is knocked back, the head and arms are thrown forward and out
      jolt: fp({ lean: -18, head: 16, armR: raise(116, 1), armL: raise(124, -1), legR: [20, 8], legL: [-6, -2] }),
      // on the ground, defiant: the chest comes forward, the chin up at Doom
      defy: fp({ lean: -2, head: -10, armR: raise(22, 1), armL: raise(28, -1), legR: [54, 66], legL: [-54, -66] }),
    };
    const stevePose = (f: number) =>
      keyed(f, [
        [t0, SH.hold],
        [tLook + 2, SH.hold],
        [tLook + 9, SH.set, "out"],
        [tThrow - 10, SH.set],
        [tThrow - 3, SP.windup, "io"],
        [tThrow - 1, SP.windup],
        [tThrow + 1, SP.throw, "snap"],
        [tThrow + 6, SP.over, "out"],
        [tThrow + 9, SP.over],
        [tCut2 - 6, SP.ready, "io"],
        [tCut2, SP.ready],
        [tH - 1, SP.brace, "out"],
        [tH, SP.brace],
        [tH + 1, SH.jolt, "snap"],
        [tH + HS, SH.jolt],
        [tH + HS + 4, SP.blasted, "out"],
        [tT - 1, SP.blasted],
        [tT + 1, SP.crash, "snap"],
        [tT + 8, SP.sit, "in"],
        [tB - 3, SP.slump, "io"],
        [tB, SP.flinch, "snap"],
        [tB + 4, SP.flinch],
        [tB + 11, SP.glare, "io"],
        [tB + 22, SH.defy, "io"],
      ]);
    const sPose = stevePose(F);
    // thrown off his feet after the hit-stop: fast off the ground, slow at the top of the arc, fast into the truck
    const t1 = tH + HS;
    const u = Math.max(0, Math.min(1, (F - t1) / (tT - t1)));
    const qf = u + 0.11 * Math.sin(2 * Math.PI * u);
    const slide = e5((F - tT - 2) / 7);
    const sPos: V3 = F < t1 ? S0 : F < tT ? [lerp(S0[0], HX, qf), 1.1 * Math.sin(Math.PI * 0.85 * qf), lerp(S0[2], -0.25, qf)] : [HX, 0.5 * (1 - slide), -0.25];
    /** Where the hammer is in his hand for a pose: the grip, the head end, the angle. */
    const grip = (pose: Pose, at: V3) => {
      const Jp = heroJoints("steveciv", pose);
      const a = Jp.armR.ha;
      const ux = Jp.armR.tip[0] - a[0];
      const uy = Jp.armR.tip[1] - a[1];
      const ul = Math.hypot(ux, uy) || 1;
      const hd: V3 = add3(at, [a[0], a[1], 0.08]);
      return { J: Jp, hand: hd, head: add3(hd, [(ux / ul) * 0.43, (uy / ul) * 0.43, 0]), rot: Math.atan2(-ux / ul, uy / ul) };
    };
    const G = grip(sPose, sPos);
    const J = G.J;
    const head = G.head;
    const chest: V3 = add3(sPos, [J.chest[0], J.chest[1], 0.1]);
    const holding = F < tThrow;
    // ---- Doom: down out of the clouds, hovering over the field by the time Steve throws
    const desc = e5((F - t0 + 2) / 20);
    // he waits high in the storm (whole, small, over Steve's shoulder), and swoops in as the hammer leaves his hand
    const swoop = e5((F - (tThrow - 6)) / 8);
    // he rises off his hover, arcs over toward Steve and drops onto the spot in front of him (fastest at the end)
    const kL = Math.max(0, Math.min(1, (F - (tB - 16)) / 16));
    const land = e5(kL);
    const bob = 0.07 * Math.sin(F * 0.11) * (1 - land);
    // the hammer barely rocks him (after the hit-stop)
    const rock = 0.18 * bump(tHit + HSH, 1, 10);
    const HOV2: V3 = [2.1, 4.4, -8.5];
    const dAt0: V3 = F < tB - 16 ? mix3(mix3([1.0, 9.8, -9.5], HOV2, desc), DD, swoop) : add3(mix3(DD, DL, land), [0, 2.0 * Math.sin(Math.PI * kL), 0]);
    const dAt: V3 = [dAt0[0] + 0.7 * rock, dAt0[1] + bob + 0.15 * rock, dAt0[2] - 0.5 * rock];
    // his left hand (toward Steve): palm out for the bubble, a small jolt, then it draws up and back, filling with
    // green, and thrusts down at Steve; the other arm swings out for balance
    // after the landing the burning hand draws slowly back for the last blow, trembling with the fire
    const armL = track(F, [[t0, 30], [tThrow - 3, 30], [tThrow, 74, "out"], [tHit + HSH, 74], [tHit + HSH + 1, 62, "snap"], [tH - 4, 104, "io"], [tH - 1, 104], [tH, 40, "snap"], [tH + 4, 36, "out"], [tH + 14, 44, "io"], [tB - 1, 30], [tB + 5, 72, "out"], [tB + 22, 106, "io"]]) + 1.6 * Math.sin(F * 2.6) * e5((F - tB - 14) / 8);
    const foreL = track(F, [[t0, 12], [tThrow - 3, 12], [tThrow, 22, "out"], [tHit + HSH + 1, 22], [tH - 4, 52, "io"], [tH, -2, "snap"], [tH + 14, 10, "io"], [tB + 5, 18], [tB + 22, 50, "io"]]);
    const armR = track(F, [[t0, 30], [tHit + HSH, 30], [tHit + HSH + 1, 46, "snap"], [tHit + HSH + 9, 32, "io"], [tH, 32], [tH + 2, 44, "out"], [tH + 12, 30, "io"], [tB - 1, 26], [tB + 5, 36, "out"]]);
    const foreR = track(F, [[t0, 12], [tHit + HSH, 12], [tHit + HSH + 1, 28, "snap"], [tHit + HSH + 9, 14, "io"], [tB + 5, 20]]);
    const dHead = track(F, [[t0, 0], [tLook + 4, -4, "io"], [tHit + HSH, -4], [tHit + HSH + 1, 4, "snap"], [tH - 5, -8, "io"], [tB - 2, -6], [tB + 2, 3, "out"], [tB + 10, -6, "io"], [tB + 22, -11, "io"]]);
    const dLean = track(F, [[t0, 0], [tHit + HSH, 0], [tHit + HSH + 1, -6, "snap"], [tHit + HSH + 8, 0, "io"], [tH - 1, 0], [tH, 4, "snap"], [tH + 10, 0, "io"]]);
    const dHandL = dHand(dAt, -1, armL, foreL, 0.62, DSF);
    const squash: [number, number] = F >= tB ? [1 + 0.07 * hit(tB, 4), 1 - 0.1 * hit(tB, 4)] : [1, 1];
    // ---- the force bubble: up as his palm comes out, rippling when the hammer hits, gone before he strikes back
    const bubK = e5((F - (tThrow - 1)) / 3) * (1 - e5((F - (tHit + HSH + 3)) / 4));
    const bubC: V3 = add3(dAt, [-0.35 * DSF, 1.5 * DSF, 0]);
    const bubR = 1.15 * DSF;
    BUBBLE.uniforms.uK.value = bubK * (0.9 + 1.4 * hit(tHit, 6));
    BUBBLE_WIRE.uniforms.uK.value = bubK * (0.35 + 1.0 * hit(tHit, 6));
    // ---- Mjolnir: thrown at Doom, held against the bubble through the hit-stop, glances off up into the storm
    const rel = grip(stevePose(tThrow), S0);
    const toR = [rel.head[0] - bubC[0], rel.head[1] - bubC[1], rel.head[2] - bubC[2]];
    const trl = Math.hypot(toR[0], toR[1], toR[2]) || 1;
    const bubHit: V3 = add3(bubC, [(toR[0] / trl) * bubR, (toR[1] / trl) * bubR, (toR[2] / trl) * bubR]);
    const flyAt = (q: number): V3 => add3(mix3(rel.hand, bubHit, q), [0, 0.25 * Math.sin(Math.PI * q), 0]);
    let mj: { at: V3; rot: number } | null = null;
    if (F >= tThrow && F < tHit) {
      const q = (F - tThrow) / (tHit - tThrow);
      mj = { at: flyAt(q), rot: rel.rot - q * 3 * Math.PI };
    } else if (F >= tHit && F < tHit + HSH) {
      mj = { at: add3(bubHit, [0.02 * Math.sin(F * 3.1), 0.02 * Math.cos(F * 2.3), 0]), rot: rel.rot - 3 * Math.PI };
    } else if (F >= tHit + HSH && F < tRest) {
      const q = (F - tHit - HSH) / (tRest - tHit - HSH);
      mj = { at: mix3(bubHit, [-2.5, 10, -7], 1 - (1 - q) ** 2), rot: rel.rot - 3 * Math.PI - q * 6 * Math.PI };
    }
    // ---- light, flashes, shakes
    const skyFlash = 0.8 * hit(tThrow, 5) + 0.3 * hit(tHit, 6) + 0.5 * hit(tH, 5) + 0.5 * hit(tB, 6);
    const shk = addShake(addShake(shake(F, tHit, { amp: 9, dur: 9, seed: "bh" }), shake(F, tH, { amp: 11, dur: 9, seed: "b2" })), addShake(shake(F, tT, { amp: 12, dur: 11, seed: "b3" }), shake(F, tB, { amp: 10, dur: 11, seed: "b4" })));
    // ---- the camera, four set-ups with straight cuts inside the moment:
    // on Steve (low, Doom coming down behind him) for the throw; CUT to Doom for the hit on the bubble; CUT to Steve as
    // the blast comes, after him to the truck; and on, low, for Doom landing over him
    const cam = orbCam(F, [
      { f: t0, at: add3(S0, [0.45, 1.85, 0]), yaw: 12, dist: 4.9, h: -0.5, roll: 2 },
      { f: tCut1 - 1, at: add3(S0, [0.5, 2.0, 0]), yaw: 6, dist: 4.3, h: -0.55, roll: 0.5 },
      { f: tCut1, at: add3(DD, [-0.25, 1.05, 0]), yaw: 20, dist: 7.0, h: -1.0, roll: -2 },
      { f: tCut2 - 1, at: add3(DD, [-0.2, 1.1, 0]), yaw: 16, dist: 6.5, h: -0.95, roll: -1 },
      { f: tCut2, at: add3(S0, [-0.15, 1.75, 0]), yaw: 0, dist: 4.7, h: -0.2, roll: 1 },
      { f: t1, at: add3(S0, [-0.2, 1.75, 0]), yaw: -1, dist: 4.6, h: -0.2, roll: 1 },
      { f: tT, at: [HX - 0.6, 1.6, -0.3], yaw: -24, dist: 6.2, h: -0.3, roll: 2 },
      { f: tB - 2, at: [-1.4, 3.25, -0.6], yaw: -16, dist: 7.4, h: -1.3, roll: 1 },
      // and keeps pushing in on the two of them until the cut (it is still moving when the next scene slides in)
      { f: C.loki + 24, at: [-1.25, 3.1, -0.7], yaw: -21, dist: 6.0, h: -1.25, roll: 2.5 },
    ]);
    const pos = cam.position;
    const focusAt = F < tCut1 ? S0 : F < tCut2 ? dAt : F < tT ? sPos : mix3([HX, 0, -0.25], dAt, 0.5);
    const focus = Math.hypot(pos[0] - focusAt[0], pos[1] - 1.6, pos[2] - focusAt[2]);
    const sMood: Partial<HeroProps> = F < tLook ? { mood: "angry" } : F < tH ? { mood: "angry", expr: "grit" } : F < tB + 8 ? { mood: "sad", expr: "pain" } : { mood: "angry", expr: "grit" };
    // where Steve looks: up at Doom coming down, after the hammer, at Doom's hand as it fills with green; shut on the
    // blast and the crash; up at Doom when he lands
    const sEye = add3(sPos, [J.head(0, 0.26)[0], J.head(0, 0.26)[1], 0]);
    const dFace: V3 = add3(dAt, [0, 1.95 * DSF, 0]);
    const sGaze = gz([
      [t0, [0.4, 0.4]],
      [tLook - 2, lookAt(sEye, dFace)],
      [tThrow + 6, lookAt(sEye, bubC)],
      [tCut2 - 4, lookAt(sEye, dHandL)],
      [tB - 6, lookAt(sEye, dFace)],
      [tB + 9, lookAt(sEye, dHandL)],
      [tB + 20, lookAt(sEye, dFace)],
    ]);
    const sBlink = Math.max(blinkAt(tLook + 12), squeeze(tH, 5), squeeze(tT, 7), squeeze(tB, 3));
    const sBrow = 0.6 * bump(tLook, 3, 12) - 0.6 * bump(tThrow - 8, 3, 14) + 0.9 * bump(tCut2, 2, 10) - 0.7 * e5((F - tB - 8) / 8);
    const charge = F >= tLook + 6 && F < tThrow + 1 ? e5((F - tLook - 6) / 8) : 0;
    const crack = F >= tLook + 6 && F < tThrow;
    const beamOn = F >= tH - 1 && F < t1 + 3;
    const charge2 = e5((F - tB - 4) / 16); // the fire in his hand building for the last blow
    return (
      <>
        <CineStage sky="#0A0C12" look="lit" cardLight={{ tint: "#BCC6DE", tintK: 1 + 0.6 * skyFlash, key: [-7, 9, 8], keyK: 0.45, rim: "#8CFF7A", rimDir: [8, 3, -10], rimK: 0.55 }} exposure={1.05} bloom={0.75} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[16, 70]} fogColor="#3A4250" lens={{ focus, blur: 3.5, k: 1.0, far: 0.15 }} flash={0.03 * hit(tHit, 4) + 0.04 * hit(tH, 4) + 0.05 * hit(tB, 4)} flashColor="#DDEBFF" punch={easePunch(F, tT - 1, 0.035) * easePunch(F, tB - 1, 0.03)} shake={shk}>
          <Farm frame={F} warm={0.4} storm flash={skyFlash} truck={{ at: TRUCK, ry: Math.PI / 2, jolt: hit(tT, 5) }} fg={[[1.5, 0, 3.0], [-0.9, 0, 3.3], [-2.6, 0, 3.6]]} />
          {/* storm clouds low over the field */}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Puff key={`cl${i}`} at={[-7 + i * 3.2 + Math.sin(F * 0.01 + i) * 0.6, 9 + (i % 2) * 1.6, -9 - (i % 3) * 3]} size={7} color="#1C2028" k={0.7} />
          ))}
          {man("steveciv", sPos, { pose: sPose, item: holding, ...sMood, gaze: sGaze, blink: sBlink, brow: sBrow, glow: 0.2 + 0.8 * charge, wind: 0.3 + 0.6 * hit(tH, 10), sq: 0.07 * bump(tH, 1, 6), frame: f2 })}
          {DM({ armL, foreL, armR, foreR, head: dHead, lean: dLean, eyeGlow: 0.55 + 0.4 * hit(tH - 4, 8) + 0.6 * hit(tB, 8) + 0.45 * e5((F - tB - 12) / 8), magic: F >= tB ? e5((F - tB) / 6) : 0, wind: 0.4 + 0.6 * (1 - desc) + 2.4 * swoop * (1 - swoop) + 0.5 * hit(tB, 8), squash }, dAt, DSF)}
          {/* Mjolnir in Steve's hand crackles with the storm's lightning as he gets ready */}
          {crack ? <Flare at={head} size={0.5 + 0.35 * charge + 0.12 * Math.sin(F * 1.9)} color="#A8DCFF" power={2.4} k={0.8} /> : null}
          {crack && F % 2 === 0 ? <Bolt3D from={head} to={add3(head, [0.45 * Math.sin(F * 1.3), 0.5 + 0.25 * Math.cos(F * 0.9), 0.2])} seed={`hc-${f2}`} color="#CFEAFF" radius={0.03} jag={0.12} /> : null}
          {crack ? <pointLight position={add3(head, [0, 0, 0.6])} color="#A8DCFF" intensity={6 + 10 * charge} distance={6} decay={1.5} /> : null}
          {mj ? <Mjolnir position={mj.at} rotation={mj.rot} boil={boil} /> : null}
          {/* the hammer in flight: a lightning trail behind it */}
          {F >= tThrow && F < tHit
            ? [1, 2, 3, 4].map((i) => {
                const q = Math.max(0, (F - tThrow) / (tHit - tThrow) - i * 0.09);
                return <Flare key={`ht${i}`} at={add3(flyAt(q), [0, 0.3, 0])} size={0.55 - i * 0.1} color="#BFE4FF" power={2} k={0.85} />;
              })
            : null}
          {F >= tThrow && F < tHit + HSH ? <pointLight position={mj ? mj.at : head} color="#A8DCFF" intensity={14} distance={6} decay={1.5} /> : null}
          {/* "what": it breaks on a green force bubble and hangs there */}
          {bubK > 0.01 ? (
            <group position={bubC} scale={bubR * (0.92 + 0.08 * bubK) * (1 - 0.08 * hit(tHit, 4))}>
              <mesh geometry={BUBBLE_GEO} material={BUBBLE} />
              <mesh geometry={BUBBLE_GEO} material={BUBBLE_WIRE} scale={1.01} />
            </group>
          ) : null}
          <Impact frame={f2} start={tHit} at={bubHit} size={0.55} color="#F0FFF0" hot={GREEN} life={9} rays={14} sparks={16} />
          {F >= tHit && F < tHit + HSH + 3 ? <Flare at={bubHit} size={0.9 - 0.1 * (F - tHit)} color="#E8FFE0" power={2.2} k={0.8} /> : null}
          {F >= tHit && F < tHit + 10 ? <pointLight position={bubHit} color={GREEN} intensity={18 * (1 - (F - tHit) / 10)} distance={8} decay={1.5} /> : null}
          {/* Doom's hand fills with green as it draws back */}
          {F >= tH - 7 && F < tH + 1 ? <Flare at={dHandL} size={0.5 + 0.12 * (F - tH + 7)} color={GREEN} power={2.6} k={0.9} /> : null}
          {F >= tH - 7 && F < tH + 1 ? <pointLight position={add3(dHandL, [0, 0, 0.6])} color={GREEN} intensity={4 + 2.5 * (F - tH + 7)} distance={6} decay={1.5} /> : null}
          {/* "Steve": the blast, down into his chest; it stays on him through the hit-stop and lets go as he flies */}
          {beamOn ? <Flare at={dHandL} size={1.4 + 0.15 * Math.sin(F * 1.9)} color={GREEN} power={2.6} k={0.9 * (F < t1 ? 1 : 1 - (F - t1) / 3)} /> : null}
          {beamOn ? <Bolt3D from={dHandL} to={add3(chest, [0, -0.05, 0.1])} seed={`bl-${f2}`} color={GREEN} radius={(0.17 + 0.012 * Math.sin(F * 2.3)) * (F < t1 ? 1 : 1 - (F - t1) / 3)} jag={0.04} /> : null}
          {F >= tH - 1 && F < t1 + 1 ? <Bolt3D from={dHandL} to={add3(chest, [0, -0.05, 0.1])} seed={`blc-${f2}`} color="#F0FFE8" radius={0.06} jag={0.02} /> : null}
          {beamOn ? <pointLight position={add3(chest, [0, 0, 0.8])} color={GREEN} intensity={16 + 4 * Math.sin(F * 1.7)} distance={5} decay={1.5} /> : null}
          <Impact frame={f2} start={tH} at={add3(chest, [0, -0.05, 0.25])} size={0.38} color="#D8FFC8" hot={GREEN} life={7} rays={12} sparks={12} />
          {/* "time": into the pickup, dust and glass */}
          <Impact frame={f2} start={tT} at={[HX - 0.3, 1.0, 0.0]} size={0.8} color="#FFE6B0" hot="#FF9A3A" life={10} rays={12} sparks={10} />
          {F >= tT
            ? [0, 1, 2, 3].map((i) => {
                const g = (F - tT) / 22;
                return <Puff key={`du${i}`} at={[HX - 0.2 + (i - 1.5) * 0.45 * (1 + g), 0.3 + 0.25 * i * (1 + g) * 0.5, 0.15]} size={1.0 + 1.6 * g} color="#8A8478" k={0.6 * Math.max(0, 1 - g)} />;
              })
            : null}
          {F >= tT && F < tT + 14
            ? Array.from({ length: 8 }, (_, i) => (
                <Flare key={`gl${i}`} at={[HX - 0.6 + random(`glx${i}`) * 0.6, 1.4 + random(`gly${i}`) * 0.7 - 0.06 * (F - tT), -0.1 + random(`glz${i}`) * 0.5]} size={0.07} color="#E8F4FF" power={2} k={0.9 * (1 - (F - tT) / 14)} />
              ))
            : null}
          {/* "brutal": Doom drops in front of him; the ground cracks green, and his hand fills with fire */}
          <Impact frame={f2} start={tB} at={[DL[0], 0.2, DL[2] + 0.3]} size={0.9} color="#D8FFC8" hot={GREEN} life={12} rays={16} sparks={14} squashY={0.45} />
          <FireRing c={[DL[0], 0, DL[2]]} r={0.6 + 2.4 * e5((F - tB) / 12)} k={F >= tB ? 1.2 * (1 - e5((F - tB - 4) / 14)) : 0} frame={F} />
          {F >= tB ? <Flare at={dHandL} size={0.9 + 0.75 * charge2 + 0.2 * Math.sin(F * 1.1)} color={GREEN} power={2.4} k={0.8 * e5((F - tB) / 6)} /> : null}
          {F >= tB ? <pointLight position={add3(dHandL, [0, 0, 0.8])} color={GREEN} intensity={9 * e5((F - tB) / 6) + 10 * charge2} distance={6} decay={1.5} /> : null}
          {/* sparks lifting off the fire as it builds (each fades in and out, so none pops) */}
          {charge2 > 0.01
            ? Array.from({ length: 7 }, (_, i) => {
                const t = ((F - tB) * 0.04 + i / 7) % 1;
                return <Flare key={`em${i}`} at={add3(dHandL, [0.22 * Math.sin(i * 2.1 + F * 0.07), 0.15 + 0.85 * t, 0.12 * Math.cos(i * 1.3)])} size={0.09} color="#B8FF9A" power={2} k={0.85 * charge2 * Math.sin(Math.PI * t)} />;
              })
            : null}
          {/* lightning far off in the clouds on the throw and the landing */}
          {F >= tThrow && F < tThrow + 5 ? <Bolt3D from={[-6, 14, -20]} to={[-4.5, 2, -22]} seed={`f1-${f2}`} color="#DDEBFF" radius={0.12} jag={0.09} /> : null}
          {F >= tB && F < tB + 6 ? <Bolt3D from={[5, 15, -18]} to={[3.5, 1, -20]} seed={`f2-${f2}`} color="#DDEBFF" radius={0.14} jag={0.09} /> : null}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#E8F6FF" inner={420} count={18} thickness={1.2} opacity={0.4 * hit(tHit, 6) + 0.55 * hit(tH, 7) + 0.5 * hit(tB, 7)} />
        <ActionWord text="WHAM!" x={w * 0.3} y={h * 0.2} start={tT} duration={18} size={180} rotate={-7} color="#FFD84A" />
        <Caption lines={["CHRIS EVANS", "SAYS..."]} start={C.chris - 2} end={C.what - 2} y={CAP_Y} size={104} highlight="#A8DCFF" />
        <Caption lines={["WHAT THEY DO", "TO *STEVE*"]} start={C.what - 2} end={C.brutalW - 6} y={CAP_Y} size={104} highlight="#A8DCFF" />
        <Caption lines={["IS *BRUTAL*"]} start={C.brutalW - 6} end={C.loki + 10} y={CAP_Y} size={132} highlight="#FF3A3A" />
      </>
    );
  };

  // ============================================================ LOKI: at the end of time, holding every timeline together
  // Loki sits on the throne (the last shot of Loki season 2): thighs toward us, shins down to the platform
  const LK: V3 = [0, 0.6, -1.22];
  const lp = (p: Pose): Pose => ({ view: 0, thighK: 0.3, legR: [7, 1], legL: [-7, -1], ...p });
  const LP = {
    hold: lp({ lean: 0, head: -3, armR: raise(98, 1), armL: raise(98, -1) }),
    strain: lp({ lean: 0, head: -9, armR: raise(118, 1), armL: raise(118, -1), legR: [10, 2], legL: [-10, -2] }),
    pull: lp({ lean: 2, head: 5, armR: raise(104, 1), armL: raise(104, -1), legR: [11, 2], legL: [-11, -2] }),
    // before the pull the arms draw in and the head drops (anticipation); after it they fly a little past (follow-through)
    gather: lp({ lean: 0, head: -12, armR: raise(88, 1), armL: raise(88, -1), legR: [9, 2], legL: [-9, -2] }),
    over: lp({ lean: 1, head: 7, armR: raise(110, 1), armL: raise(110, -1), legR: [12, 2], legL: [-12, -2] }),
  };
  const LSEAT = heroJoints("lokigod", LP.hold).hip[1] - 0.01;
  const loki = () => {
    const t0 = C.loki;
    const tH = C.holding;
    const tL = C.timeline;
    const tG = C.together;
    const pose0 = keyed(F, [
      [t0, LP.hold],
      [tH - 3, LP.hold],
      [tH + 4, LP.strain, "out"],
      [tG - 6, LP.strain],
      [tG - 2, LP.gather, "io"],
      [tG + 3, LP.pull, "snap"],
      [tG + 6, LP.over, "out"],
      [tG + 14, mixPose(LP.pull, LP.strain, 0.4), "io"],
    ]);
    // the strain shows in the arms: a fine tremor while he holds everything together, gone once it holds
    const trem = F >= tH + 2 ? (1 - e5((F - tG) / 6)) * (0.6 + 0.4 * e5((F - tH) / 20)) : 0;
    const tr = (a: [number, number] | undefined, k: number): [number, number] | undefined => (a ? [a[0] + 1.6 * k * trem * Math.sin(F * 1.9 + k), a[1] + 2.2 * k * trem * Math.sin(F * 2.7 + 2 * k)] : a);
    const pose: Pose = { ...pose0, armR: tr(pose0.armR, 1), armL: tr(pose0.armL, -1) };
    const J = heroJoints("lokigod", pose);
    const handR: V3 = add3(LK, [J.armR.ha[0], J.armR.ha[1], 0.1]);
    const handL: V3 = add3(LK, [J.armL.ha[0], J.armL.ha[1], 0.1]);
    // the strands run back from his hands into one trunk; on "timeline" they branch out across the void
    // already joined into one trunk behind the throne from the first frame; the crown of branches grows on "timeline"
    const grow = 0.52 + 0.48 * e5((F - tL + 2) / 22);
    const wave = F >= tG - 1 ? -0.15 + 1.5 * ((F - tG + 1) / 18) : -1;
    const strain = F >= tH ? 0.15 * Math.sin(F * 1.7) * (1 - e5((F - tG) / 10)) : 0;
    const k = 0.85 + 0.25 * hit(tH, 6) + 0.35 * hit(tL, 10) + 0.6 * hit(tG, 8) + strain;
    const cam = orbCam(F, [
      { f: t0, at: [0.05, 2.3, -1.5], yaw: 10, dist: 3.6, h: -0.5, roll: -2 },
      { f: tH - 6, at: [0, 2.35, -1.5], yaw: 5, dist: 3.3, h: -0.55, roll: -1 },
      { f: tH + 6, at: [0, 4.9, -2.4], yaw: -6, dist: 9.5, h: -2.6, roll: 1 },
      { f: tL + 14, at: [0, 5.6, -3.0], yaw: -8, dist: 13, h: -3.6, roll: 1.5 },
      { f: C.sky + 16, at: [0, 5.7, -3.0], yaw: -12, dist: 12.4, h: -3.6, roll: 2 },
    ]);
    const pos = cam.position;
    const focus = Math.hypot(pos[0] - LK[0], pos[1] - 2.4, pos[2] - LK[2]);
    const lMood: Partial<HeroProps> = F < tH ? { mood: "neutral" } : F < tG ? { mood: "angry", expr: "grit" } : F < tG + 16 ? { mood: "angry", expr: "shout" } : { mood: "angry" };
    // straight at us on his name, up at the strands as they pull, following the branches out as they grow
    const lGaze = gz([
      [t0, [0.3, 0.1]],
      [C.lokiW - 2, [0, 0]],
      [tH - 1, [0, 2.3]],
      [tL - 2, [-1.4, 2.2]],
      [tL + 10, [1.4, 2.2]],
      [tG - 3, [0, 0.4]],
      [tG + 16, [0, 1.6]],
    ], 5);
    const lActing: Partial<HeroProps> = { gaze: lGaze, brow: 0.6 * bump(C.lokiW - 2, 3, 14) - 0.4 * bump(tH, 4, 20), blink: Math.max(blinkAt(tH - 2), squeeze(tG - 1, 4)) };
    return (
      <>
        <CineStage sky="#04050A" look="lit" cardLight={{ tint: "#D8E4F0", tintK: 1 + 0.4 * hit(tG, 8), key: [-0.5, 0.5, 1], keyK: 0.35, rim: "#8CFFB0", rimDir: [0, 6, -5], rimK: 0.9 }} exposure={1.05} bloom={0.6} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[18, 60]} fogColor="#0A0C18" lens={{ focus, blur: 3.5, k: 1.0, far: 0.1 }} flash={0.05 * hit(tL, 5) + 0.1 * hit(tG, 5)} flashColor="#E0FFE8" punch={easePunch(F, tG - 1, 0.035)} shake={addShake(shake(F, tH, { amp: 3, dur: 8, seed: "l0" }), shake(F, tG, { amp: 9, dur: 11, seed: "l1" }))}>
          <EndOfTime frame={F} glow={0.75 + 0.25 * k} fg={[[-2.7, 1.5, 4.4], [3.1, 3.6, 5.2]]} seat={LSEAT} />
          <Timelines handL={handL} handR={handR} grow={grow} wave={wave} k={k} t={F} />
          {man("lokigod", LK, { pose, ...lMood, ...lActing, glow: 0.4 + 0.4 * k, wind: 0.25 + 0.5 * hit(tG, 10), frame: f2 })}
          {[handR, handL].map((hp, i) => (
            <Flare key={`lh${i}`} at={add3(hp, [0, 0, 0.12])} size={0.55 + 0.15 * Math.sin(F * 1.3 + i) + 0.5 * hit(tG, 8)} color="#B8FFD0" power={2.2} k={0.85} />
          ))}
          {F >= tG && F < tG + 16 ? <Flare at={[0, 6.5, -3.8]} size={6 + 10 * ((F - tG) / 16)} color="#9AFFC8" power={1.6} k={0.6 * (1 - (F - tG) / 16)} /> : null}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#E0FFE8" inner={420} count={18} thickness={1.2} opacity={0.5 * hit(tG, 7)} />
        <Caption lines={["*LOKI*"]} start={C.lokiW - 2} end={tH - 4} y={CAP_Y} size={140} highlight="#8CFFB0" />
        <Caption lines={["HOLDING EVERY", "*TIMELINE*"]} start={tH + 4} end={tG - 2} y={CAP_Y} size={104} highlight="#8CFFB0" />
        <Caption lines={["*TOGETHER*"]} start={tG - 2} end={C.sky + 10} y={CAP_Y} size={124} highlight="#8CFFB0" />
      </>
    );
  };

  // ============================================================ "...other worlds are filling the sky": a rooftop at dusk
  const ROOF_EYE: V3 = [-0.6, 1.5, 4.4];
  /** A point far out along a direction from the rooftop: `az` degrees right of straight ahead, `el` degrees up. */
  const skyAt = (az: number, el: number, d: number): V3 => {
    const a = (az * Math.PI) / 180;
    const e = (el * Math.PI) / 180;
    return [ROOF_EYE[0] + Math.sin(a) * Math.cos(e) * d, ROOF_EYE[1] + Math.sin(e) * d, ROOF_EYE[2] - Math.cos(a) * Math.cos(e) * d];
  };
  const panCam = (keys: { f: number; pos: V3; az: number; el: number; roll?: number }[]): CameraShot => {
    let i = 0;
    while (i < keys.length - 2 && F >= keys[i + 1].f) i++;
    const A = keys[i];
    const B = keys[Math.min(i + 1, keys.length - 1)];
    const t = B.f === A.f ? 1 : e5((F - A.f) / (B.f - A.f));
    const pos = mix3(A.pos, B.pos, t);
    const az = lerp(A.az, B.az, t);
    const el = lerp(A.el, B.el, t);
    const a = (az * Math.PI) / 180;
    const e = (el * Math.PI) / 180;
    return { position: pos, lookAt: [pos[0] + Math.sin(a) * Math.cos(e) * 20, pos[1] + Math.sin(e) * 20, pos[2] - Math.cos(a) * Math.cos(e) * 20], roll: lerp(A.roll ?? 0, B.roll ?? 0, t), fov: 50 };
  };
  const sky = () => {
    const t0 = C.sky;
    const tTr = C.trailer;
    const tW = C.worlds;
    const tF = C.filling;
    const tS = C.skyW;
    const cam = panCam([
      { f: t0, pos: [-1.3, 1.6, 5.2], az: 12, el: 6, roll: -1.5 },
      { f: tTr - 4, pos: [-1.2, 1.6, 4.9], az: 10, el: 7, roll: -1 },
      { f: tW - 2, pos: ROOF_EYE, az: 3, el: 15, roll: 0.5 },
      { f: tF + 2, pos: add3(ROOF_EYE, [0, -0.05, -0.2]), az: -1, el: 22, roll: 1 },
      { f: tS + 4, pos: add3(ROOF_EYE, [0, -0.1, -0.4]), az: 0.5, el: 25.5, roll: 1.5 },
      { f: C.magneto + 16, pos: add3(ROOF_EYE, [0, -0.1, -0.55]), az: 1, el: 27, roll: 2 },
    ]);
    const kE = e5((F - (tTr - 2)) / 16);
    const kR = e5((F - (tW - 1)) / 12);
    const kP = e5((F - (tF - 1)) / 12);
    const surge = hit(tS, 10);
    const eerie = Math.min(1, 0.55 * kE + 0.25 * kR + 0.2 * kP + 0.2 * surge);
    return (
      <>
        <CineStage sky="#1A1426" look="lit" cardLight={{ tint: "#F0D8E0" }} exposure={1.05} bloom={0.75} bloomRadius={0.75} camera={cam} overscan={1.03} fog={[40, 200]} fogColor="#B87890" flash={0.06 * hit(tW, 4) + 0.06 * hit(tF, 4) + 0.12 * surge} flashColor="#F0E0FF" punch={easePunch(F, tW - 1, 0.025) * easePunch(F, tS - 1, 0.03)} shake={addShake(shake(F, tW, { amp: 3, dur: 8, seed: "s0" }), shake(F, tS, { amp: 6, dur: 10, seed: "s1" }))}>
          <SkyCity frame={F} eerie={eerie} />
          <Planet kind="earth" at={skyAt(4, 18, 300)} r={57} k={kE * (1 + 0.3 * surge)} frame={F} spin={0.4} />
          {/* other Earths: the same world from other universes, each turned a different way */}
          <Planet kind="earth" id="b" at={skyAt(-8, 37, 300)} r={27} k={kR} frame={F} spin={2.6} />
          <Planet kind="earth" id="c" at={skyAt(7, 45, 300)} r={19} k={kP} frame={F} spin={4.4} />
          {/* each world arrives with a ripple of light where it pushes through */}
          {[
            [tTr - 2, skyAt(4, 18, 290), 140],
            [tW - 1, skyAt(-8, 37, 290), 70],
            [tF - 1, skyAt(7, 45, 290), 55],
          ].map(([t, at, sz], i) =>
            F >= (t as number) && F < (t as number) + 18 ? <Flare key={`ar${i}`} at={at as V3} size={(sz as number) * (0.6 + 0.8 * ((F - (t as number)) / 18))} color="#E8D8FF" power={1.6} k={0.7 * (1 - (F - (t as number)) / 18)} /> : null,
          )}
        </CineStage>
        <Caption lines={["IN THE TRAILER,"]} start={t0 - 2} end={tW - 2} y={CAP_Y} size={104} highlight="#C8A8FF" />
        <Caption lines={["OTHER *WORLDS*", "FILL THE *SKY*"]} start={tW - 2} end={C.magneto + 10} y={CAP_Y} size={110} highlight="#C8A8FF" />
      </>
    );
  };


  // ============================================================ MAGNETO: the teaser brings him back to Xavier, over a chess game
  const SEAT = 0.55;
  const seated = (who: HeroWho, pose: Pose) => {
    const J = heroJoints(who, pose);
    const y = SEAT - J.hip[1];
    return { y, face: y + J.head(0, 0.25)[1] };
  };
  const MP = {
    sit: fp({ lean: 0, head: -4, armR: raise(20, 1), armL: raise(24, -1) }),
    lift: fp({ lean: -3, head: 6, armR: raise(70, 1), armL: raise(24, -1) }),
  };
  const XP = {
    sit: fp({ lean: 0, head: 3, armR: raise(18, 1), armL: raise(20, -1) }),
  };
  const QUEEN = GAME.findIndex(([k, , , w]) => k === "queen" && !w);
  /** The study, with Magneto sitting across the board (facing +z) and Xavier opposite (facing -z). */
  const studyCast = (mPose: Pose, mProps: Partial<HeroProps> | null, xProps: Partial<HeroProps> | null, skip = -1) => {
    const m = seated("magneto2", mPose);
    const x = seated("xavier", XP.sit);
    return (
      <>
        <Study frame={F} skip={skip} />
        {mProps ? man("magneto2", [0, m.y, -1.22], { pose: mPose, glow: 0.3, wind: 0.15, frame: f2, ...mProps }) : null}
        {xProps ? <group rotation={[0, Math.PI, 0]}>{man("xavier", [0, x.y, -1.22], { pose: XP.sit, glow: 0.3, frame: f2 + 3, ...xProps })}</group> : null}
      </>
    );
  };
  const studyLight = { tint: "#FFE2C8", key: [-1, 0.35, 0.4] as V3, keyK: 0.4, rim: "#FFB070", rimDir: [-9, 4, 2.5] as V3, rimK: 0.7 };
  const magneto = () => {
    const t0 = C.magneto;
    const tT = C.teaser;
    const m = seated("magneto2", MP.sit);
    const cam = orbCam(F, [
      { f: t0, at: [0.05, m.face - 0.5, -1.0], yaw: 22, dist: 3.4, h: -0.1, roll: -1.5 },
      { f: tT - 4, at: [0.03, m.face - 0.48, -1.05], yaw: 19, dist: 3.05, h: -0.05, roll: -0.5 },
      // after the smirk the lens keeps pushing in and turning round him, so the hold never stops
      { f: C.xavier + 10, at: [0.02, m.face - 0.42, -1.1], yaw: 11, dist: 2.45, h: 0.02, roll: 1 },
    ]);
    const pos = cam.position;
    return (
      <>
        <CineStage sky="#1A1210" look="lit" cardLight={studyLight} exposure={1.05} bloom={0.55} bloomRadius={0.7} camera={cam} overscan={1.03} fog={false} lens={{ focus: Math.hypot(pos[0], pos[1] - m.face, pos[2] + 1.22), blur: 4.5, k: 1.1, far: 0.3 }} punch={easePunch(F, C.magnetoW - 1, 0.03)}>
          {/* eyes on the board, then up into the lens on "teaser" (a brow flick first, the smirk a beat after, the head last) */}
          {studyCast({ ...MP.sit, head: (MP.sit.head ?? 0) + track(F, [[t0, -1], [tT + 1, -1], [tT + 9, 4, "io"]]) }, { mood: F >= tT + 2 ? "smirk" : "neutral", gaze: gz([[t0, [0.3, -1.9]], [C.magnetoW + 8, [0.7, -1.7]], [tT - 2, [0, 0.1]]], 4), brow: 0.7 * bump(tT - 1, 3, 14), blink: blinkAt(C.magnetoW + 6) }, null)}
        </CineStage>
        <Caption lines={["*MAGNETO*"]} start={C.magnetoW - 2} end={tT - 4} y={CAP_Y} size={132} highlight="#C8A8FF" />
        <Caption lines={["THE TEASER BRINGS", "HIM *BACK*"]} start={tT - 4} end={C.xavier + 6} y={CAP_Y} size={100} highlight="#C8A8FF" />
      </>
    );
  };
  const xavierShot = () => {
    const tX = C.xavier;
    const tG = C.game;
    const tC = C.chess;
    const x = seated("xavier", XP.sit);
    const cam = orbCam(F, [
      { f: tX - 2, at: [-0.02, x.face - 0.5, 1.0], yaw: 153, dist: 3.2, h: -0.08, roll: 1.5 },
      { f: tC - 4, at: [-0.02, x.face - 0.5, 1.05], yaw: 156, dist: 2.95, h: -0.04, roll: 0.5 },
      { f: C.rumor + 14, at: [0, x.face - 0.48, 1.1], yaw: 158, dist: 2.75, h: 0, roll: -0.5 },
    ]);
    const pos = cam.position;
    // on "chess": Magneto's queen lifts off the board on its own, glides across and sets down
    const q0 = square(3, 6);
    const q1 = square(6, 3);
    const qt = e5((F - (tC - 6)) / 16);
    const qAt: V3 = add3(mix3(q0, q1, qt), [0, 0.22 * Math.sin(Math.PI * qt), 0]);
    const qGlow = F >= tC - 8 ? Math.sin(Math.PI * Math.min(1, (F - tC + 8) / 24)) : 0;
    // Xavier: at Magneto (the lens), down at the board on "game", then his eyes follow the queen across, then back up
    // at Magneto with a raised brow. He faces -z, so the board's x is mirrored for his eyes.
    const xEye: V3 = [0, x.face + 0.01, 1.22];
    const qLook = lookAt(xEye, [-qAt[0], qAt[1], qAt[2]], 4.5, 2.6);
    const kTrack = e5((F - (tC - 8)) / 3) * (1 - e5((F - (tC + 11)) / 4));
    const xKeys = gz([[tX - 2, [0.2, 0.2]], [tG - 1, [0.3, -1.9]], [tC + 11, [0, 0.1]]], 4);
    const xGaze: [number, number] = [lerp(xKeys[0], qLook[0], kTrack), lerp(xKeys[1], qLook[1], kTrack)];
    return (
      <>
        <CineStage sky="#1A1210" look="lit" cardLight={studyLight} exposure={1.05} bloom={0.6} bloomRadius={0.7} camera={cam} overscan={1.03} fog={false} lens={{ focus: Math.hypot(pos[0], pos[1] - x.face, pos[2] - 1.22), blur: 4.5, k: 1.1, far: 0.3 }} punch={easePunch(F, tC + 9, 0.02)}>
          {studyCast(MP.sit, null, { mood: F >= tG ? "smirk" : "neutral", gaze: xGaze, brow: 0.7 * bump(tC + 12, 3, 14), blink: blinkAt(tG + 6), pose: { ...XP.sit, head: (XP.sit.head ?? 0) + track(F, [[tX, 0], [tG, 0], [tG + 6, -3, "io"], [tC + 12, -3], [tC + 18, 4, "io"]]) } }, QUEEN)}
          <Piece kind="queen" at={qAt} white={false} s={1.2} ry={QUEEN} tilt={0.25 * Math.sin(Math.PI * qt)} />
          {qGlow > 0.01 ? <Flare at={add3(qAt, [0, 0.08, 0])} size={0.35 + 0.1 * Math.sin(F * 1.3)} color="#C8A8FF" power={2.2} k={0.85 * qGlow} /> : null}
          {qGlow > 0.01 ? <pointLight position={add3(qAt, [0, 0.15, 0])} color="#B890FF" intensity={3 * qGlow} distance={2} decay={1.5} /> : null}
        </CineStage>
        <Caption lines={["TO *XAVIER*"]} start={tX + 6} end={tG - 2} y={CAP_Y} size={124} highlight="#8AD8FF" />
        <Caption lines={["FOR A GAME", "OF *CHESS*"]} start={tG - 2} end={C.rumor + 10} y={CAP_Y} size={110} highlight="#8AD8FF" />
      </>
    );
  };

  // ============================================================ THE RUMOR: Magneto dies fighting Doom (no gore: he is beaten and falls)
  // Doom stands on the front of his dais, right of frame; Magneto rises into the hall front-left, higher than Doom
  const DR: V3 = [1.35, DAIS_H, -2.0];
  const DSR = 1.3;
  const MF: V3 = [-0.95, 3.4, 1.0]; // in the air, higher than Doom and well clear of him
  const M_LAND: V3 = [-1.6, 0, 1.5];
  const rumorScene = () => {
    // Three clear beats over "And one rumor says he dies fighting Doom" and the beat after it:
    // 1. THE GRIP. Magneto rises on his iron, draws his hands in and seizes Doom's armour: Doom is yanked up off the
    //    dais, arms pinned wide, held in the air. Cut to Doom: he struggles, his eyes flare, and he forces his left arm
    //    round toward Magneto; the hand fills with green.
    // 2. "DIES". Cut to Magneto, straining. The beam hits him (hit-stop) and throws him back; the iron falls with him.
    // 3. "DOOM". Cut as he hits the floor: he lands below Doom, who stands over him on the dais. He pushes himself up,
    //    looks at Doom and reaches for him: the fallen iron lifts off the floor, trembling. Doom's hand fills with green
    //    again. We cut away on the stand-off.
    const t0 = C.rumor;
    const tGrip = C.rumorW + 2; // he seizes Doom's armour
    const tCut1 = tGrip + 8; // cut to Doom, held in the air
    const tFlare = tCut1 + 3; // Doom's eyes flare
    const tD = C.dies; // the beam hits Magneto
    const tCut2 = tD - 4; // cut to Magneto
    const HS = 3; // hit-stop
    const tLand = C.doom + 2; // he hits the floor (and the cut)
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    // ---- Magneto: up out of the floor on his iron; a lunge into the grip; frozen in the blast, thrown back and down
    // (gravity), lands, the knees go; he pushes up once and sinks back
    const rise = e5((F - (t0 - 4)) / 14);
    const fz = Math.min(F, tD);
    const bob = 0.07 * Math.sin(fz * 0.12);
    const lunge = 0.16 * bump(tGrip, 2, 12);
    const P0: V3 = [MF[0], MF[1] + 0.07 * Math.sin(tD * 0.12), MF[2]];
    const t1 = tD + HS;
    const q = clamp01((F - t1) / (tLand - t1));
    const qx = 1 - (1 - q) ** 2;
    const sink = -0.62 * e5((F - tLand - 1) / 5) + 0.14 * e5((F - tLand - 4) / 8);
    // his power coming back as he reaches for Doom from the floor (all of it before the next scene slides in)
    const reachK = e5((F - tLand - 8) / 12);
    const mAt: V3 =
      F < t1
        ? [MF[0] + lunge, lerp(0.5, MF[1], rise) + bob, MF[2]]
        : F < tLand
          ? [lerp(P0[0], M_LAND[0], qx), lerp(P0[1], 0, q * q) + 0.5 * Math.sin(Math.PI * q) * (1 - q), lerp(P0[2], M_LAND[2], qx)]
          : [M_LAND[0], sink, M_LAND[2]];
    const M = {
      rise: fp({ lean: 0, head: -8, armR: raise(40, 1), armL: raise(44, -1), legR: [6, 2], legL: [-6, -2] }),
      // the hands drawn in low and the head down before he reaches for the armour
      gather: fp({ lean: -6, head: -6, armR: raise(22, 1), armL: raise(26, -1), legR: [8, 4], legL: [-10, -4] }),
      seize: fp({ lean: 10, head: 2, armR: raise(100, 1), armL: raise(86, -1), legR: [4, 8], legL: [-12, -2] }),
      // both hands up, lifting Doom
      lift: fp({ lean: -2, head: -8, armR: raise(136, 1), armL: raise(128, -1), legR: [6, 6], legL: [-8, -2] }),
      strain: fp({ lean: -6, head: -2, armR: raise(130, 1), armL: raise(122, -1), legR: [10, 8], legL: [-6, 2] }),
      jolt: fp({ lean: -22, head: 14, armR: raise(150, 1), armL: raise(156, -1), legR: [24, 12], legL: [8, 6] }),
      blasted: fp({ lean: -26, head: 10, armR: raise(140, 1), armL: raise(150, -1), legR: [34, 14], legL: [14, -2] }),
      fall: fp({ lean: -14, head: -6, armR: raise(150, 1), armL: raise(156, -1), legR: [16, -4], legL: [-10, 6] }),
      land: fp({ lean: 2, head: 14, armR: raise(54, 1), armL: raise(60, -1), legR: [30, -12], legL: [-30, 12] }),
      kneel: fp({ lean: 4, head: 22, armR: raise(16, 1), armL: raise(20, -1), legR: [4, 0], legL: [-4, 0] }),
      // he pushes his chest up and looks at Doom
      push: fp({ lean: -4, head: -6, armR: raise(30, 1), armL: raise(34, -1), legR: [6, 0], legL: [-6, 0] }),
      // one hand up and out at Doom, the other braced low
      reach: fp({ lean: -7, head: -11, armR: raise(112, 1), armL: raise(30, -1), legR: [6, 0], legL: [-6, 0] }),
    };
    const mPose = keyed(F, [
      [t0 - 4, M.rise],
      [t0 + 6, M.rise],
      [tGrip - 7, M.gather, "io"],
      [tGrip - 1, M.gather],
      [tGrip + 1, M.seize, "snap"],
      [tGrip + 4, M.seize],
      [tGrip + 12, M.lift, "io"],
      [tD - 6, M.lift],
      [tD - 2, M.strain, "io"],
      [tD, M.strain],
      [tD + 1, M.jolt, "snap"],
      [t1, M.jolt],
      [t1 + 4, M.blasted, "out"],
      [t1 + 10, M.blasted],
      [tLand - 4, M.fall, "io"],
      [tLand, M.fall],
      [tLand + 1, M.land, "snap"],
      [tLand + 4, M.land],
      [tLand + 10, M.push, "io"],
      [tLand + 22, M.reach, "io"],
    ]);
    // the reaching arm trembles with the effort
    const trem = 2.2 * Math.sin(F * 2.7) * e5((F - tLand - 18) / 6);
    if (trem && mPose.armR) mPose.armR = [mPose.armR[0] + trem, mPose.armR[1] + 0.6 * trem];
    const chest: V3 = add3(mAt, [0, 1.55, 0.1]);
    const mJ = heroJoints("magneto2", mPose);
    const mHandR: V3 = add3(mAt, [mJ.armR.ha[0], mJ.armR.ha[1], 0.1]);
    const mHandL: V3 = add3(mAt, [mJ.armL.ha[0], mJ.armL.ha[1], 0.1]);
    // ---- Doom: yanked up off the dais by his armour (jerking, trembling), arms pinned wide; he forces his left arm
    // round at Magneto, the hand fills with green, and he fires; let go, he drops back onto the dais
    const gripK = F >= tGrip && F < tD + 1 ? 1 : 0;
    const shiver = gripK * 0.025 * Math.sin(F * 2.9);
    const up = 0.85 * e5((F - tGrip - 1) / 10) * (1 - clamp01((F - tD - 1) / 5) ** 2);
    const dAt: V3 = [DR[0] + shiver, DR[1] + up, DR[2]];
    const fight = gripK * 3 * Math.sin(F * 2.3);
    const armL = track(F, [[t0, 30], [tGrip, 30], [tGrip + 2, 80, "snap"], [tCut1 + 4, 76], [tD - 4, 98, "io"], [tD - 1, 98], [tD, 84, "snap"], [tD + 8, 80, "out"], [tLand + 6, 78], [tLand + 22, 94, "io"]]) + fight;
    const foreL = track(F, [[t0, 14], [tGrip, 14], [tGrip + 2, 6, "snap"], [tCut1 + 4, 8], [tD - 4, 46, "io"], [tD - 1, 46], [tD, 0, "snap"], [tLand + 6, 2], [tLand + 22, 30, "io"]]);
    const armR = track(F, [[t0, 30], [tGrip, 30], [tGrip + 2, 80, "snap"], [tD, 80], [tD + 3, 46, "out"], [tD + 12, 32, "io"]]) - fight;
    const foreR = track(F, [[t0, 12], [tGrip, 12], [tGrip + 2, 6, "snap"], [tD, 6], [tD + 8, 14, "io"]]);
    const dHead = track(F, [[t0, 0], [t0 + 12, -5, "io"], [tGrip, -5], [tGrip + 2, 6, "snap"], [tFlare - 1, 4], [tFlare + 3, -8, "out"], [tD + 6, -6], [tLand + 10, -10, "io"], [tLand + 24, -13, "io"]]);
    const dLean = track(F, [[t0, 0], [tGrip, 0], [tGrip + 2, -8, "snap"], [tFlare, -6], [tD - 1, -2, "io"], [tD, 4, "snap"], [tD + 10, 1, "io"]]);
    const hL = dHand(dAt, -1, armL, foreL, 0.62, DSR);
    const hR = dHand(dAt, 1, armR, foreR, 0.62, DSR);
    const dFace: V3 = add3(dAt, [0, 2.0 * DSR, 0]);
    const dChest: V3 = add3(dAt, [0, 1.5 * DSR, 0]);
    const dropT = tD + 6; // his feet back on the dais
    // ---- the iron: torn up out of the floor and turning round him, faster once he takes hold of Doom; when the blast
    // hits him it falls out of the air onto the floor and the dais
    const NI = 10;
    const G = 0.016;
    const ballistic = (p0: V3, v: V3, t0f: number): V3 => {
      const tLandFor = (y: number) => (v[1] + Math.sqrt(v[1] * v[1] + 2 * G * Math.max(0, p0[1] - y))) / G;
      const tDa = tLandFor(DAIS_H + 0.06);
      const xa = p0[0] + v[0] * tDa;
      const za = p0[2] + v[2] * tDa;
      const onDais = Math.abs(xa) < 2.6 && za > -4.1 && za < -1.05;
      const tL = onDais ? tDa : tLandFor(0.06);
      const t = Math.min(F - t0f, tL);
      return [p0[0] + v[0] * t, p0[1] + v[1] * t - 0.5 * G * t * t, p0[2] + v[2] * t];
    };
    const spin = (f: number) => f * 0.05 + 0.04 * Math.max(0, f - tGrip);
    const ironAt = (i: number, f: number, at: V3): V3 => {
      const r1 = random(`ir${i}`);
      const r2 = random(`iv${i}`);
      const r3 = random(`iz${i}`);
      const floor0: V3 = [MF[0] + (r1 - 0.5) * 3.2, 0.06, MF[2] + (r3 - 0.5) * 2.0 - 0.3];
      const a = (i / NI) * Math.PI * 2 + spin(f) * (1 + 0.15 * (i % 3));
      const rr = (1.05 + 0.35 * r2) * (1 - 0.15 * e5((f - tGrip) / 6));
      const orbit: V3 = add3(add3(at, [0, 1.55, 0.1]), [Math.cos(a) * rr, 0.35 * Math.sin(a * 2 + i) - 0.1, Math.sin(a) * rr * 0.6]);
      return mix3(floor0, orbit, e5((f - (t0 - 4 + i * 0.9)) / 10));
    };
    const mAtHit: V3 = [MF[0], P0[1], MF[2]];
    const iron = Array.from({ length: NI }, (_, i) => {
      if (F < t1) return { p: ironAt(i, F, mAt), rot: F * (0.04 + 0.02 * (i % 4)) + i, kind: i % 3 };
      const p0 = ironAt(i, t1, mAtHit);
      const p1 = ironAt(i, t1 - 1, mAtHit);
      const v: V3 = [(p0[0] - p1[0]) * 0.6, (p0[1] - p1[1]) * 0.6 + 0.04, (p0[2] - p1[2]) * 0.6];
      const b = ballistic(p0, v, t1);
      const lift = reachK * (0.22 + 0.3 * random(`il${i}`)) + reachK * 0.035 * Math.sin(F * 3.3 + i * 1.9);
      return { p: [b[0], b[1] + lift, b[2]] as V3, rot: t1 * (0.04 + 0.02 * (i % 4)) + i + 0.25 * Math.min(F - t1, 20) + 0.3 * reachK * Math.sin(F * 0.35 + i), kind: i % 3 };
    });
    const aura = rise * (1 - e5((F - tD) / 4));
    // ---- where Magneto looks: at Doom; at Doom's hand as it fills with green; down once he is on the floor; up at
    // Doom as he pushes himself up; down again
    const mEye: V3 = add3(mAt, [0, mJ.head(0, 0.26)[1], 0]);
    const mGaze = gz(
      [
        [t0, lookAt(mEye, dFace)],
        [tD - 8, lookAt(mEye, hL)],
        [tLand + 2, [0.2, -1.6]],
        [tLand + 8, lookAt(mEye, dFace)],
      ],
      4,
    );
    const holdOn = F >= tGrip + 11 && F < tD;
    const mActing: Partial<HeroProps> & { sq?: number } = {
      gaze: mGaze,
      blink: Math.max(squeeze(tGrip, 3), holdOn ? 0.35 : 0, squeeze(tD, 6), squeeze(tLand, 5)),
      brow: -0.7 * bump(tGrip - 7, 3, 10) - (holdOn ? 0.5 : 0) + 0.9 * bump(tD - 7, 2, 8) - 0.7 * e5((F - tLand - 7) / 8),
      sq: 0.14 * bump(tLand, 1, 7),
    };
    const mExpr = F < tGrip - 7 ? undefined : F < tGrip + 9 ? "shout" : F < tD ? "grit" : F < tLand + 7 ? "pain" : "grit";
    // ---- the camera: the two-shot as he rises and takes hold of Doom; CUT to Doom in the air; CUT to Magneto for the
    // blast, down with him as he falls; CUT as he hits the floor to a low angle of the two of them, Doom over him
    const camKeys = orbCam(F, [
      { f: t0, at: [-0.2, 4.2, -0.3], yaw: 16, dist: 10.4, h: -0.8, roll: -1.5 },
      { f: tCut1 - 1, at: [0.05, 4.6, -0.4], yaw: 12, dist: 9.6, h: -0.7, roll: 0 },
      { f: tCut1, at: [1.25, 4.75, -2.0], yaw: 12, dist: 6.8, h: -1.0, roll: 1.5 },
      { f: tCut2 - 1, at: [1.2, 4.8, -2.0], yaw: 10, dist: 6.2, h: -1.0, roll: 1 },
      { f: tCut2, at: [-0.85, 5.0, 1.0], yaw: 30, dist: 5.4, h: -0.3, roll: -1 },
      { f: t1, at: [-0.9, 4.95, 1.0], yaw: 31, dist: 5.2, h: -0.3, roll: -1 },
      { f: tLand - 1, at: [-1.5, 1.9, 1.4], yaw: 26, dist: 6.2, h: 0.3, roll: -2 },
      { f: tLand, at: [-0.3, 3.3, -0.3], yaw: -25, dist: 8.8, h: -0.6, roll: 1.5 },
      { f: C.three + 22, at: [-0.6, 3.0, 0.0], yaw: -30, dist: 7.1, h: -0.5, roll: 2.5 },
    ]);
    // while he falls the camera rides down with him, so he stays in the frame
    const fallCam = () => {
      const k = e5(q);
      const at: V3 = [mAt[0] + 0.05, mAt[1] + 1.4 + 0.8 * k, mAt[2]]; // lagging a little, so he drops through the frame
      const yaw = (lerp(31, 26, k) * Math.PI) / 180;
      const dist = lerp(5.2, 6.2, k);
      return { position: [at[0] + Math.sin(yaw) * dist, at[1] + lerp(-0.3, 0.3, k), at[2] + Math.cos(yaw) * dist] as V3, lookAt: at, roll: lerp(-1, -2, k), fov: 50, dist };
    };
    const cam = F >= t1 && F < tLand ? fallCam() : camKeys;
    const pos = cam.position;
    const focusAt = F >= tCut1 && F < tCut2 ? dAt : mAt;
    const flash = 0.25 * hit(tGrip, 5) + 0.3 * hit(tD, 6) + 0.3 * hit(tLand, 6);
    const glowL = F >= tD - 9 && F < tD ? e5((F - tD + 9) / 9) : 0;
    const beamOn = F >= tD - 1 && F < t1 + 3;
    const beamFade = F < t1 ? 1 : 1 - (F - t1) / 3;
    const refill = e5((F - tLand - 8) / 12); // Doom's hand filling with green again
    return (
      <>
        <CineStage {...stage} look="lit" cardLight={{ tint: "#C8CEE8", tintK: 1 + 0.5 * hit(tD, 6), key: [-5, 6, 10], keyK: 0.4, rim: "#A8C0FF", rimDir: [2, 9, -14], rimK: 0.65 }} camera={cam} overscan={1.03} fog={[14, 40]} fogColor="#0A0E14" lens={{ focus: Math.hypot(pos[0] - focusAt[0], pos[1] - focusAt[1] - 1.8, pos[2] - focusAt[2]), blur: 3, k: 1.0, far: 0.12 }} flash={0.04 * hit(tGrip, 3) + 0.05 * hit(tD, 4) + 0.04 * hit(tLand, 3)} flashColor="#E8FFE0" punch={easePunch(F, tGrip - 1, 0.025) * easePunch(F, tD - 1, 0.035)} shake={addShake(addShake(shake(F, tGrip, { amp: 6, dur: 8, seed: "r1" }), shake(F, tD, { amp: 11, dur: 10, seed: "r2" })), addShake(shake(F, tLand, { amp: 9, dur: 9, seed: "r3" }), shake(F, dropT, { amp: 4, dur: 6, seed: "r4" })))}>
          <Hall frame={F} flash={flash} fire={1 + 0.6 * hit(tD, 8)} />
          {DM({ armR, foreR, armL, foreL, head: dHead, lean: dLean, eyeGlow: 0.85 + 0.9 * hit(tFlare, 12) + 0.5 * hit(tD, 10) + 0.6 * e5((F - tLand - 10) / 8), magic: 0.6 + 0.4 * glowL + 0.4 * hit(tD, 8) + 0.4 * refill, wind: 0.4 + 0.5 * gripK + 0.6 * hit(tD, 10), squash: [1 + 0.05 * hit(dropT, 4), 1 - 0.07 * hit(dropT, 4)] }, dAt, DSR)}
          {man("magneto2", mAt, { pose: mPose, mood: F < tD ? "angry" : F < tLand + 7 ? "sad" : "angry", expr: mExpr, ...mActing, glow: 0.3 + 0.7 * aura + 0.5 * reachK, glowColor: "#C8A8FF", wind: 0.5 + 0.4 * gripK + 0.8 * hit(tD, 10), frame: holdOn ? F : f2 })}
          {aura > 0.01 ? <Flare at={chest} size={1.9 + 0.25 * Math.sin(F * 0.7)} color="#B890FF" power={1.4} k={0.3 * aura} /> : null}
          {aura > 0.01 ? <pointLight position={add3(chest, [0, 0, 1])} color="#B890FF" intensity={9 * aura} distance={6} decay={1.5} /> : null}
          {iron.map((it, i) => (
            <mesh key={`ir${i}`} position={it.p} rotation={[it.rot, it.rot * 1.3, it.rot * 0.7]} geometry={it.kind === 0 ? IRON_GIRDER : it.kind === 1 ? IRON_PLATE : IRON_BAR} material={IRON} castShadow />
          ))}
          {/* the iron tearing out of the floor as he rises */}
          {F >= t0 - 4 && F < t0 + 18
            ? [0, 1, 2].map((i) => {
                const g = (F - t0 + 4) / 22;
                return <Puff key={`rp${i}`} at={[MF[0] + (i - 1) * 1.1, 0.25 + 0.3 * g, MF[2] - 0.2]} size={1.0 + 1.4 * g} color="#3A3E48" k={0.5 * (1 - g)} />;
              })
            : null}
          {/* the grip: violet light round Doom's armour and lines of force from Magneto's hands to it */}
          {gripK ? <Flare at={dChest} size={2.6 + 0.3 * Math.sin(F * 1.3) + 0.8 * hit(tGrip, 6)} color="#B890FF" power={1.6} k={0.4} /> : null}
          {gripK ? <pointLight position={add3(dChest, [0, 0, 1.2])} color="#B890FF" intensity={10 + 8 * hit(tGrip, 6)} distance={6} decay={1.5} /> : null}
          {gripK
            ? [hL, hR, add3(dChest, [0, 0.4, 0])].map((p, i) => (
                <Flare key={`ag${i}`} at={p} size={0.35 + 0.15 * Math.sin(F * 2.1 + i * 2)} color="#D8C0FF" power={2} k={0.75} />
              ))
            : null}
          {gripK && F % 2 === 0
            ? [
                [mHandR, dChest],
                [mHandL, hL],
              ].map(([a, b], i) => <Bolt3D key={`mf${i}`} from={a as V3} to={b as V3} seed={`mf${i}-${f2}`} color="#C8A8FF" radius={0.025} jag={0.1} />)
            : null}
          {/* Doom's hand fills with green as he forces it round */}
          {glowL > 0 ? <Flare at={hL} size={0.4 + 0.9 * glowL} color={GREEN} power={2.6} k={0.9} /> : null}
          {glowL > 0 ? <pointLight position={add3(hL, [0, 0, 0.6])} color={GREEN} intensity={4 + 14 * glowL} distance={6} decay={1.5} /> : null}
          {/* "dies": the blast; it stays on him through the hit-stop and lets go as he is thrown */}
          {beamOn ? <Flare at={hL} size={1.5} color={GREEN} power={2.6} k={0.9 * beamFade} /> : null}
          {beamOn ? <Bolt3D from={hL} to={add3(chest, [0, -0.05, 0.1])} seed={`rm-${f2}`} color={GREEN} radius={0.19 * beamFade} jag={0.04} /> : null}
          {F >= tD - 1 && F < t1 + 1 ? <Bolt3D from={hL} to={add3(chest, [0, -0.05, 0.1])} seed={`rmc-${f2}`} color="#F0FFE8" radius={0.07} jag={0.02} /> : null}
          {beamOn ? <pointLight position={add3(chest, [0, 0, 1])} color={GREEN} intensity={20 * beamFade} distance={7} decay={1.5} /> : null}
          <Impact frame={f2} start={tD} at={add3(chest, [0, -0.05, 0.25])} size={0.4} color="#D8FFC8" hot={GREEN} life={7} rays={12} sparks={12} />
          {/* Doom's feet back on the dais */}
          {F >= dropT && F < dropT + 12 ? <Puff at={[DR[0], DAIS_H + 0.2, DR[2] + 0.3]} size={0.8 + 0.08 * (F - dropT)} color="#4A4E58" k={0.45 * (1 - (F - dropT) / 12)} /> : null}
          {/* he hits the floor: dust */}
          {F >= tLand
            ? [0, 1, 2].map((i) => {
                const g = (F - tLand) / 20;
                return <Puff key={`kd${i}`} at={[M_LAND[0] + (i - 1) * 0.5 * (1 + g), 0.25, M_LAND[2] + 0.2]} size={0.9 + 1.2 * g} color="#5A5E68" k={0.5 * Math.max(0, 1 - g)} />;
              })
            : null}
          {/* his hand still smoking green as he stands over him; it fills again when the iron rises */}
          {F >= tLand ? <Flare at={hL} size={0.6 + 0.7 * refill + 0.1 * Math.sin(F * 1.1)} color={GREEN} power={2.2} k={0.6 * (1 - e5((F - tLand - 4) / 8)) + 0.85 * refill} /> : null}
          {refill > 0.01 ? <pointLight position={add3(hL, [0, 0, 0.6])} color={GREEN} intensity={12 * refill} distance={6} decay={1.5} /> : null}
          {/* Magneto reaching from the floor: violet at his hand and under each piece of iron that lifts */}
          {reachK > 0.01 ? <Flare at={mHandR} size={0.5 + 0.12 * Math.sin(F * 1.7)} color="#C8A8FF" power={2} k={0.75 * reachK} /> : null}
          {reachK > 0.01 ? <pointLight position={add3(mHandR, [0, 0, 0.6])} color="#B890FF" intensity={7 * reachK} distance={5} decay={1.5} /> : null}
          {reachK > 0.01 ? iron.map((it, i) => <Flare key={`ig${i}`} at={it.p} size={0.55} color="#B890FF" power={1.4} k={0.3 * reachK} />) : null}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#E8FFE0" inner={420} count={20} thickness={1.3} opacity={0.55 * hit(tD, 7) + 0.35 * hit(tGrip, 6)} />
        {/* the rumor is labelled as one for the whole scene */}
        {F >= C.rumorW - 2 ? (
          <div style={{ position: "absolute", left: w * 0.5, top: h * 0.12, transform: `translate(-50%, -50%) rotate(-8deg) scale(${1 + 0.6 * hit(C.rumorW - 2, 3)})`, border: "10px solid #E8202A", borderRadius: 18, padding: "6px 34px", color: "#E8202A", fontFamily: COMIC_FONT, fontSize: 92, letterSpacing: 6, background: "rgba(20,8,10,0.55)", textShadow: "0 0 2px #000" }}>RUMOR</div>
        ) : null}
        <Caption lines={["AND ONE", "*RUMOR* SAYS"]} start={t0 + 4} end={tD - 2} y={CAP_Y} size={104} highlight="#FF3A3A" />
        <Caption lines={["HE *DIES*"]} start={tD - 2} end={C.fighting - 2} y={CAP_Y} size={128} highlight="#FF3A3A" />
        <Caption lines={["FIGHTING *DOOM*"]} start={C.fighting - 2} end={C.three + 10} y={CAP_Y} size={112} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ THE RECAP: a father, a guardian, an old villain
  const father = () => {
    // the same moment held: his hand already on the boy's shoulder; on "father" they share a look and a smile
    const recap = farmPair(C.three - 60, C.three - 60, C.father - 1, true);
    const cam = orbCam(F, [
      { f: C.three, at: [-0.1, 1.6, 0.05], yaw: 8, dist: 4.6, h: 0.15, roll: 1.5 },
      { f: C.guardian + 14, at: [-0.1, 1.62, 0.05], yaw: 2, dist: 4.2, h: 0.15, roll: 0 },
    ]);
    const pos = cam.position;
    return (
      <>
        <CineStage sky="#2A1A30" look="lit" cardLight={{ tint: "#FFE6D0", key: [-0.4, 0.6, 1], keyK: 0.35, rim: "#FFB060", rimDir: [-14, 4.2, -9], rimK: 0.75 }} exposure={1.05} bloom={0.6} bloomRadius={0.75} camera={cam} overscan={1.03} fog={[18, 90]} fogColor="#D89070" lens={{ focus: Math.hypot(pos[0] - ST[0], pos[2] - ST[2]), blur: 4, k: 1.0, far: 0.2 }} punch={easePunch(F, C.father - 1, 0.025)}>
          <Farm frame={F} warm={1} fg={[[-2.1, 0, 4.3], [1.0, 0, 4.8], [2.2, 0, 3.9]]} />
          {man("steveciv", ST, recap.steve)}
          {man("son", SON, recap.son)}
        </CineStage>
        <Caption lines={["A *FATHER*."]} start={C.father - 2} end={C.guardian + 4} y={CAP_Y} size={124} highlight="#FFC83A" />
      </>
    );
  };
  const guardian = () => {
    const pose0 = mixPose(LP.strain, LP.pull, 0.5);
    const pose: Pose = { ...pose0, head: (pose0.head ?? 0) + track(F, [[C.guardian - 4, 0], [C.guardian + 2, -6, "io"], [C.guardian + 12, 2, "io"]]) };
    const J = heroJoints("lokigod", pose);
    const handR: V3 = add3(LK, [J.armR.ha[0], J.armR.ha[1], 0.1]);
    const handL: V3 = add3(LK, [J.armL.ha[0], J.armL.ha[1], 0.1]);
    const cam = orbCam(F, [
      { f: C.guardian - 4, at: [0, 5.6, -3.0], yaw: 10, dist: 13, h: -3.6, roll: -1.5 },
      { f: C.old + 10, at: [0, 5.6, -3.0], yaw: 3, dist: 12.4, h: -3.6, roll: 0 },
    ]);
    const pos = cam.position;
    const k = 0.9 + 0.3 * hit(C.guardian, 8);
    return (
      <>
        <CineStage sky="#04050A" look="lit" cardLight={{ tint: "#D8E4F0", key: [-0.5, 0.5, 1], keyK: 0.35, rim: "#8CFFB0", rimDir: [0, 6, -5], rimK: 0.9 }} exposure={1.05} bloom={0.6} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[18, 60]} fogColor="#0A0C18" lens={{ focus: Math.hypot(pos[0] - LK[0], pos[1] - 2.4, pos[2] - LK[2]), blur: 3.5, k: 1.0, far: 0.1 }} punch={easePunch(F, C.guardian - 1, 0.025)}>
          <EndOfTime frame={F} glow={0.75 + 0.25 * k} fg={[[-2.7, 1.5, 4.4], [3.1, 3.6, 5.2]]} seat={LSEAT} />
          <Timelines handL={handL} handR={handR} grow={1} wave={F >= C.guardian - 2 ? -0.15 + 1.5 * ((F - C.guardian + 2) / 22) : -1} k={k} t={F} />
          {man("lokigod", LK, { pose, mood: F >= C.guardian + 4 ? "smirk" : "neutral", gaze: gz([[C.guardian - 4, [0, 2.2]], [C.guardian + 1, [0, 0]]], 4), brow: 0.5 * bump(C.guardian + 2, 3, 12), glow: 0.7, wind: 0.25, frame: f2 })}
          {[handR, handL].map((hp, i) => (
            <Flare key={`gh${i}`} at={add3(hp, [0, 0, 0.12])} size={0.55 + 0.15 * Math.sin(F * 1.3 + i)} color="#B8FFD0" power={2.2} k={0.85} />
          ))}
        </CineStage>
        <Caption lines={["A *GUARDIAN*."]} start={C.guardian - 2} end={C.old - 4} y={CAP_Y} size={120} highlight="#8CFFB0" />
      </>
    );
  };
  const villain = () => {
    const m = seated("magneto2", MP.lift);
    const cam = orbCam(F, [
      { f: C.old - 8, at: [0.05, m.face - 0.55, -1.05], yaw: -22, dist: 3.0, h: 0.05, roll: 1.5 },
      { f: C.endL + 14, at: [0.03, m.face - 0.52, -1.1], yaw: -17, dist: 2.6, h: 0.05, roll: 0 },
    ]);
    const pos = cam.position;
    const palm: V3 = [0.42, m.face - 0.98, -0.8];
    const kq = e5((F - C.old + 10) / 12);
    return (
      <>
        <CineStage sky="#1A1210" look="lit" cardLight={studyLight} exposure={1.05} bloom={0.6} bloomRadius={0.7} camera={cam} overscan={1.03} fog={false} lens={{ focus: Math.hypot(pos[0], pos[1] - m.face, pos[2] + 1.22), blur: 4.5, k: 1.1, far: 0.3 }} punch={easePunch(F, C.villain - 1, 0.03)}>
          {studyCast({ ...MP.lift, head: (MP.lift.head ?? 0) + track(F, [[C.old - 8, 0], [C.villain, 0], [C.villain + 8, -4, "io"]]) }, { mood: "smirk", glow: 0.3 + 0.5 * kq, gaze: gz([[C.old - 8, lookAt([0, m.face, -1.22], palm)], [C.villain - 2, [0, 0.1]]], 4), brow: 0.7 * bump(C.villain - 1, 3, 14) }, null)}
          {/* the black king turning over his palm */}
          <Piece kind="king" at={add3(palm, [0, 0.04 * Math.sin(F * 0.15), 0])} white={false} s={1.6 * kq} ry={F * 0.06} />
          <Flare at={add3(palm, [0, 0.1, 0.05])} size={0.4 + 0.08 * Math.sin(F * 1.2)} color="#C8A8FF" power={2.2} k={0.8 * kq} />
          <pointLight position={add3(palm, [0, 0.1, 0.3])} color="#B890FF" intensity={4 * kq} distance={2.5} decay={1.5} />
        </CineStage>
        <Caption lines={["AND AN OLD", "*VILLAIN*."]} start={C.old - 4} end={C.endL + 8} y={CAP_Y} size={110} highlight="#C8A8FF" />
      </>
    );
  };

  const rest = () => <AbsoluteFill style={{ background: "#000" }} />;
  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.steve - 4, push: "left", render: steveHome },
    { from: C.brutal, push: "down", render: brutal },
    { from: C.loki, push: "left", render: loki },
    { from: C.sky, push: "left", render: sky },
    { from: C.magneto, push: "left", render: magneto },
    { from: C.xavier - 2, push: "left", render: xavierShot },
    { from: C.rumor, push: "left", render: rumorScene },
    { from: C.three, push: "left", render: father },
    { from: C.guardian - 4, push: "left", render: guardian },
    { from: C.old - 8, push: "left", render: villain },
    { from: C.endL, push: "left", render: hook },
  ];
  // Panel pushes, no gap between the panels. One direction for every change of scene ("left"); "down" (top to bottom)
  // only when something falls into the next shot, "up" only when something rises. Both panels stay at or above full
  // size, so no background ever shows round them.
  const PUSH = 14;
  const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  const GUT = 0;
  return (
    <AbsoluteFill style={{ background: "#000000", fontFamily: COMIC_FONT }}>
      {shots.map((s, i) => {
        const next = shots[i + 1];
        const to = next ? next.from + (next.push ? PUSH : 0) : C.end + 30;
        if (F < s.from || F >= to) return null;
        let tx = 0;
        let ty = 0;
        let sc = 1;
        if (s.push && F < s.from + PUSH) {
          const e = 1 - ease((F - s.from) / PUSH);
          const [dx, dy] = vec(s.push);
          tx = -dx * e * (w + GUT);
          ty = -dy * e * (h + GUT);
          sc = 1 + 0.04 * e;
        } else if (next?.push && F >= next.from) {
          const e = ease((F - next.from) / PUSH);
          const [dx, dy] = vec(next.push);
          tx = dx * e * (w + GUT);
          ty = dy * e * (h + GUT);
          sc = 1 + 0.04 * e;
        }
        return (
          <AbsoluteFill key={i} style={{ transform: tx || ty ? `translate(${tx}px, ${ty}px) scale(${sc})` : undefined, overflow: "hidden" }}>
            {s.render()}
          </AbsoluteFill>
        );
      })}
      {thumb && thumb !== "none"
        ? thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * 0.5} y={h * [0.497, 0.6][i % 2]} start={-40} size={Math.min([150, 260][i % 2], (w * 0.84) / (0.5 * line.length))} rotate={-5} color={i % 2 ? GREEN : "#FFFFFF"} shadow={i % 2 ? "#C8202A" : "#0C0A12"} />)
        : null}
      {audio && !thumb ? <Audio src={staticFile("audio/survive/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
