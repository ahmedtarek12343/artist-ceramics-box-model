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
      <mesh position={[0, 0.25, 0]} geometry={rbox(8.2, 0.5, 5.2, 0.04)} material={M.stone} receiveShadow />
      <mesh position={[0, 2.45, 0]} geometry={rbox(8, 4.0, 5, 0.06)} material={M.wall} castShadow receiveShadow />
      <mesh position={[0, 5.1, 0]} scale={[8.7, 1.7, 3.25]} geometry={ROOF_GEO} material={M.roof} castShadow />
      {/* eaves trim */}
      <mesh position={[0, 4.48, 2.62]} geometry={rbox(8.8, 0.16, 0.1, 0.03)} material={M.trim} />
      <mesh position={[2.4, 5.6, -0.6]} geometry={rbox(0.7, 2.2, 0.7, 0.04)} material={M.brick} castShadow />
      {/* porch: deck, roof, posts, rail, steps */}
      <mesh position={[0, 0.25, 3.3]} geometry={rbox(8.2, 0.5, 1.8, 0.04)} material={M.wood} receiveShadow castShadow />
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
        <mesh key={`stp${i}`} position={[0, 0.08 + i * 0.12 - 0.12 * 0, 4.45 + (2 - i) * 0.0 + (0.6 - i * 0.25)]} geometry={rbox(2.2, 0.16 + i * 0.12, 0.3, 0.02)} material={M.wood} receiveShadow castShadow />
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

export const SurviveDoomsday: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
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
        <Caption lines={["WHO MIGHT NOT", "*SURVIVE DOOMSDAY?*"]} start={-12} end={C.steve + 8} y={CAP_Y} size={96} highlight={GREEN} />
        <Caption lines={["SO WHO DOESN'T", "MAKE IT *OUT?*"]} start={C.who - 2} end={C.end - 3} y={CAP_Y} size={100} highlight={GREEN} />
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
  const DD: V3 = [2.8, 2.5, -1.6]; // hovering high over the field, up and right of Steve in the two-shot
  const HOV: V3 = [2.35, 5.3, -8]; // first seen far back in the storm, over Steve's shoulder
  const DL: V3 = [-0.15, 1.0, -1.7]; // where he stops, low over Steve
  const MJ_REST: V3 = [-1.7, 0.56, -2.2]; // Mjolnir knocked away behind him, standing on its head in the grass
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
    const tC = C.chris + 13; // Mjolnir slaps into his hand
    const tS = C.says;
    const tW = C.what;
    const tH = C.steve2;
    // the fight runs past the words: the beam surges on "time", he hits the truck after it, and Doom lands on "brutal"
    // (in the beat after the line)
    const tT = C.time + 12;
    const tB = Math.max(C.brutalW + 6, tT + 12);
    // the fight, beat by beat: Doom comes down out of the storm while Steve calls the hammer and catches it; the storm
    // charges it as Doom swoops in; Steve winds up and throws it (in the pause after "says"), Doom throws up a force
    // bubble, the hammer slams into it on "what" (a hit-stop, Doom is rocked back) and glances off into the grass; Doom
    // draws his hand back and blasts Steve on "Steve"; Steve holds the beam back, sliding, until it surges and throws
    // him into the pickup on "time", and Doom drops in front of him on "brutal"
    const tThrow = tS + 3; // the hammer leaves his hand, the storm's lightning still on it
    const tHit = tW + 1; // it slams into the bubble
    const HSH = 2; // hit-stop: the hammer hangs against the bubble
    const tRest = tHit + HSH + 12; // and lands in the grass behind him
    const HS = 2; // hit-stop as the blast first hits him
    const tBlow = C.time; // the beam surges and throws him off his feet
    const stevePose = (f: number) =>
      keyed(f, [
        [C.brutal, SP.stand],
        [C.chris + 1, SP.stand],
        [C.chris + 9, SP.call, "out"],
        [tC - 1, SP.call],
        [tC + 2, SP.caught, "snap"],
        [tThrow - 2, SP.windup, "io"],
        [tThrow - 1, SP.windup],
        [tThrow + 1, SP.throw, "snap"],
        [tThrow + 6, SP.over, "out"],
        [tHit + 2, SP.over],
        [tHit + 8, SP.ready, "io"],
        [tH - 5, SP.ready],
        [tH - 1, SP.brace, "out"],
        [tH + HS, SP.brace],
        [tH + HS + 5, SP.strain, "out"],
        [tBlow - 2, SP.strain],
        [tBlow + 2, SP.blasted, "snap"],
        [tT - 1, SP.blasted],
        [tT + 1, SP.crash, "snap"],
        [tT + 7, SP.sit, "in"],
        [tB - 3, SP.slump, "io"],
        [tB, SP.flinch, "snap"],
        [tB + 4, SP.flinch],
        [tB + 14, SP.glare, "io"],
      ]);
    const sPose = stevePose(F);
    // held in the beam he is shoved back, then grinds back more slowly, trembling; then thrown into the pickup
    const SB: V3 = [S0[0] - 0.6, 0, S0[2]];
    const holdK = Math.max(0, Math.min(1, (F - tH - HS) / (tBlow - tH - HS)));
    const shove = 1 - (1 - holdK) ** 2.2;
    const tremor = F >= tH + HS && F < tBlow ? 0.014 * Math.sin(F * 2.7) : 0;
    const t1 = tBlow;
    const qf = Math.max(0, Math.min(1, (F - t1) / (tT - t1)));
    const qx = 1 - (1 - qf) ** 1.6;
    const slide = e5((F - tT - 2) / 7);
    const sPos: V3 =
      F < tH + HS ? S0 : F < t1 ? [lerp(S0[0], SB[0], shove) + tremor, 0, S0[2]] : F < tT ? [lerp(SB[0], HX, qx), 1.0 * Math.sin(Math.PI * 0.85 * qf), lerp(SB[2], -0.25, qx)] : [HX, 0.45 * (1 - slide), -0.25];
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
    const hand = G.hand;
    const head = G.head;
    const rotHand = G.rot;
    const chest: V3 = add3(sPos, [J.chest[0], J.chest[1], 0.1]);
    const holding = F >= tC && F < tThrow;
    // ---- Doom: down out of the clouds from the first frame, hovering over the field
    const desc = e5((F - C.brutal + 2) / 20);
    // he swoops in from the storm to face Steve as the camera pulls out to the two-shot
    const swoop = e5((F - (tS - 9)) / 10);
    const land = Math.max(0, Math.min(1, (F - (tB - 14)) / 14)) ** 2;
    const bob = 0.07 * Math.sin(F * 0.11) * (1 - land);
    // rocked back when the hammer hits his bubble, then he floats back in
    const rock = 0.4 * bump(tHit + 1, 1, 12);
    const dAt0: V3 = F < tB - 14 ? mix3(mix3([1.0, 9.8, -9.5], HOV, desc), DD, swoop) : mix3(DD, DL, land);
    const dAt: V3 = [dAt0[0] + 0.7 * rock, dAt0[1] + bob + 0.15 * rock, dAt0[2] - 0.5 * rock];
    // his left hand (toward Steve): palm out for the bubble, jolted by the hit; then it draws up and back, glowing, and
    // thrusts down at Steve, past the aim, and settles
    // (it presses on through the beam, then thrusts again as the beam surges)
    const armL = track(F, [[C.brutal, 30], [tThrow - 3, 30], [tThrow + 1, 72, "out"], [tHit, 72], [tHit + 1, 56, "snap"], [tHit + 5, 66, "io"], [tH - 8, 66], [tH - 3, 98, "io"], [tH, 42, "snap"], [tH + 3, 38, "out"], [tH + 8, 44, "io"], [tBlow - 4, 46], [tBlow - 1, 34, "snap"], [tBlow + 6, 40, "out"], [tBlow + 16, 24, "io"], [tB - 1, 24], [tB + 5, 72, "out"]]);
    const foreL = track(F, [[C.brutal, 12], [tThrow - 3, 12], [tThrow + 1, 22, "out"], [tH - 8, 22], [tH - 3, 52, "io"], [tH, -2, "snap"], [tBlow + 6, -2], [tBlow + 16, 16, "io"], [tB + 5, 18]]);
    // the other arm swings out for balance when he is rocked, and braces out behind the blast
    const armR = track(F, [[C.brutal, 30], [tHit, 30], [tHit + 1, 48, "snap"], [tHit + 9, 32, "io"], [tH, 32], [tH + 3, 44, "out"], [tBlow - 2, 46], [tBlow, 56, "snap"], [tBlow + 10, 30, "io"], [tB - 1, 26], [tB + 5, 36, "out"]]);
    const foreR = track(F, [[C.brutal, 12], [tHit, 12], [tHit + 1, 30, "snap"], [tHit + 9, 14, "io"], [tB + 5, 20]]);
    const dHandL = dHand(dAt, -1, armL, foreL, 0.62, DSF);
    const squash: [number, number] = F >= tB ? [1 + 0.07 * hit(tB, 4), 1 - 0.1 * hit(tB, 4)] : [1, 1];
    // ---- the force bubble: up as he raises his palm, rippling when the hammer hits, gone before he strikes back
    const bubK = e5((F - (tThrow - 1)) / 4) * (1 - e5((F - (tHit + HSH + 3)) / 4));
    const bubC: V3 = add3(dAt, [-0.35 * DSF, 1.5 * DSF, 0]);
    const bubR = 1.15 * DSF;
    BUBBLE.uniforms.uK.value = bubK * (0.9 + 1.2 * hit(tHit, 5));
    BUBBLE_WIRE.uniforms.uK.value = bubK * (0.35 + 0.8 * hit(tHit, 5));
    // ---- Mjolnir: flies in from the storm and into his hand; thrown at Doom; glances off the bubble into the grass
    const tM0 = C.chris + 1;
    const M0: V3 = [-3.2, 8.4, -8.5]; // out of the storm on the other side from Doom
    const mjAt = (q: number): V3 => add3(mix3(M0, hand, q * q), [0, 0.9 * Math.sin(Math.PI * q), 0]);
    const rel = grip(stevePose(tThrow), S0);
    const toR = [rel.head[0] - bubC[0], rel.head[1] - bubC[1], rel.head[2] - bubC[2]];
    const trl = Math.hypot(toR[0], toR[1], toR[2]) || 1;
    const bubHit: V3 = add3(bubC, [(toR[0] / trl) * bubR, (toR[1] / trl) * bubR, (toR[2] / trl) * bubR]);
    const flyAt = (q: number): V3 => add3(mix3(rel.hand, bubHit, q), [0, 0.35 * Math.sin(Math.PI * q), 0]);
    let mj: { at: V3; rot: number } | null = null;
    if (F >= tM0 && F < tC) {
      const q = (F - tM0) / (tC - tM0);
      mj = { at: mjAt(q), rot: rotHand + (1 - q * q) * 6 * Math.PI };
    } else if (F >= tThrow && F < tHit) {
      const q = (F - tThrow) / (tHit - tThrow);
      mj = { at: flyAt(q), rot: rel.rot - q * 3 * Math.PI };
    } else if (F >= tHit && F < tHit + HSH) {
      mj = { at: bubHit, rot: rel.rot - 3 * Math.PI };
    } else if (F >= tHit + HSH) {
      const q = Math.min(1, (F - tHit - HSH) / (tRest - tHit - HSH));
      const p = mix3(bubHit, MJ_REST, q);
      const bounce = F >= tRest ? 0.08 * Math.abs(Math.sin((F - tRest) * 0.6)) * Math.exp(-(F - tRest) / 3) : 0;
      mj = { at: [p[0], p[1] + 2.0 * Math.sin(Math.PI * q) + bounce, p[2]], rot: lerp(rel.rot - 3 * Math.PI, Math.PI - 6 * Math.PI, e5(q)) };
    }
    // ---- light, flashes, shakes
    const skyFlash = 0.7 * hit(tC, 4) + 1.1 * hit(tS, 5) + 0.6 * hit(tHit, 5) + 0.5 * hit(tH, 5) + 0.6 * hit(tBlow, 5) + 0.9 * hit(tB, 6);
    const shk = addShake(addShake(addShake(addShake(shake(F, tC, { amp: 4, dur: 7, seed: "b0" }), shake(F, tS, { amp: 5, dur: 8, seed: "b1" })), addShake(addShake(shake(F, tHit, { amp: 9, dur: 9, seed: "bh" }), shake(F, tH, { amp: 11, dur: 9, seed: "b2" })), shake(F, tT, { amp: 12, dur: 11, seed: "b3" }))), shake(F, tB, { amp: 10, dur: 11, seed: "b4" })), addShake(shake(F, tH + 9, { amp: 3, dur: 14, seed: "bg" }), shake(F, tBlow, { amp: 9, dur: 8, seed: "bs" })));
    // ---- the camera: low on Steve with Doom coming down behind him; out to a two-shot for the throw (a punch-in as it
    // hits); toward Steve for the blast; after him to the truck; up to Doom landing
    const TWO: V3 = [1.5, 4.1, -0.8];
    const cam = orbCam(F, [
      { f: C.brutal, at: add3(S0, [0.4, 1.8, 0]), yaw: 10, dist: 4.9, h: -0.5, roll: 2 },
      { f: tC - 2, at: add3(S0, [0.35, 1.85, 0]), yaw: 7, dist: 4.4, h: -0.5, roll: 1 },
      { f: tS - 6, at: add3(S0, [0.4, 1.9, 0]), yaw: 4, dist: 4.2, h: -0.5, roll: 0.5 },
      { f: tS + 4, at: TWO, yaw: -6, dist: 10, h: -0.9, roll: -1 },
      { f: tHit + 3, at: add3(TWO, [0.1, 0.15, 0]), yaw: -9, dist: 9.3, h: -0.9, roll: -1.5 },
      { f: tH - 2, at: [1.2, 4.45, -0.7], yaw: -10, dist: 9.0, h: -0.85, roll: -1 },
      { f: tBlow - 2, at: [0.8, 4.35, -0.5], yaw: -12, dist: 9.4, h: -0.8, roll: 1 },
      { f: tT, at: [-1.3, 1.5, -0.4], yaw: -12, dist: 6.9, h: -0.55, roll: 1.5 },
      { f: tB - 2, at: [-1.4, 3.25, -0.6], yaw: -16, dist: 7.4, h: -1.3, roll: 1 },
      { f: C.loki + 16, at: [-1.38, 3.3, -0.6], yaw: -19, dist: 6.9, h: -1.35, roll: 2 },
    ]);
    const pos = cam.position;
    const focusAt = F < tS ? S0 : F < tT ? mix3(S0, dAt, 0.4) : mix3([HX, 0, -0.25], dAt, 0.5);
    const focus = Math.hypot(pos[0] - focusAt[0], pos[1] - 1.6, pos[2] - focusAt[2]);
    const sMood: Partial<HeroProps> = F < tC ? { mood: "angry" } : F < tBlow ? { mood: "angry", expr: "grit" } : F < tB + 10 ? { mood: "sad", expr: "pain" } : { mood: "angry", expr: "grit" };
    // where Steve looks: up at the storm for the hammer (the eyes go before the arm), at the hammer as it slaps in, at
    // Doom coming down; shut on the blast and the crash; up at Doom when he lands
    const sEye = add3(sPos, [J.head(0, 0.26)[0], J.head(0, 0.26)[1], 0]);
    const dFace: V3 = add3(dAt, [0, 1.95 * DSF, 0]);
    const sGaze = gz([
      [C.brutal, [0.4, 0.4]],
      [C.chris - 3, [1.2, 2.2]],
      [tC - 2, lookAt(sEye, head)],
      [tC + 6, lookAt(sEye, dFace)],
      [tHit + 3, lookAt(sEye, MJ_REST)],
      [tHit + 9, lookAt(sEye, dFace)],
      [tB - 6, lookAt(sEye, dFace)],
    ]);
    // eyes shut on the hit, then narrowed against the glare while he holds the beam
    const squint = F >= tH + 4 && F < tBlow ? 0.45 : 0;
    const sBlink = Math.max(blinkAt(tC), squeeze(tH, 4), squint, squeeze(tBlow, 7), squeeze(tT, 7), squeeze(tB, 3));
    const sBrow = 0.7 * bump(C.chris - 3, 3, 12) - 0.6 * bump(tThrow - 8, 3, 14) + 0.6 * bump(tHit + 2, 2, 10) - (F >= tH + 4 && F < tBlow ? 0.6 : 0);
    const charge = F >= tS && F < tThrow + 1 ? 0.5 + 0.5 * hit(tS, 6) : 0;
    return (
      <>
        <CineStage sky="#0A0C12" look="lit" cardLight={{ tint: "#BCC6DE", tintK: 1 + 0.6 * skyFlash, key: [-7, 9, 8], keyK: 0.45, rim: "#8CFF7A", rimDir: [8, 3, -10], rimK: 0.55 }} exposure={1.05} bloom={0.75} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[16, 70]} fogColor="#3A4250" lens={{ focus, blur: 3.5, k: 1.0, far: 0.15 }} flash={0.06 * hit(tC, 3) + 0.1 * hit(tS, 4) + 0.1 * hit(tB, 4)} flashColor="#DDEBFF" punch={easePunch(F, tT - 1, 0.035) * easePunch(F, tB - 1, 0.03)} shake={shk}>
          <Farm frame={F} warm={0.4} storm flash={skyFlash} truck={{ at: TRUCK, ry: Math.PI / 2, jolt: hit(tT, 5) }} fg={[[1.5, 0, 3.0], [-0.9, 0, 3.3], [-2.6, 0, 3.6]]} />
          {/* storm clouds low over the field */}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Puff key={`cl${i}`} at={[-7 + i * 3.2 + Math.sin(F * 0.01 + i) * 0.6, 9 + (i % 2) * 1.6, -9 - (i % 3) * 3]} size={7} color="#1C2028" k={0.7} />
          ))}
          {man("steveciv", sPos, { pose: sPose, item: holding, ...sMood, gaze: sGaze, blink: sBlink, brow: sBrow, glow: 0.2 + 0.8 * charge, wind: 0.3 + (F >= tH && F < tBlow ? 0.5 : 0), sq: 0.06 * bump(tH, 1, 6) + (F >= tH + HS && F < tBlow ? 0.025 : 0), frame: F >= tH + HS && F < tBlow ? F : f2 })}
          {DM({ armL, foreL, armR, foreR, head: track(F, [[C.brutal, 0], [tS, 0], [tS + 10, -4, "io"], [tB - 2, -4], [tB + 2, 3, "out"], [tB + 12, -6, "io"]]), eyeGlow: 0.55 + 0.4 * hit(tH, 6) + 0.6 * hit(tB, 8), magic: F >= tB ? e5((F - tB) / 6) : 0, wind: 0.4 + 0.6 * (1 - desc) + 2.4 * swoop * (1 - swoop) + 0.5 * hit(tB, 8), squash }, dAt, DSF)}
          {/* Mjolnir in flight: spinning in, a streak of lightning behind it */}
          {mj ? <Mjolnir position={mj.at} rotation={mj.rot} boil={boil} /> : null}
          {F >= tM0 && F < tC
            ? [1, 2, 3, 4, 5].map((i) => {
                const q = Math.max(0, (F - tM0) / (tC - tM0) - i * 0.045);
                return <Flare key={`mt${i}`} at={mjAt(q)} size={0.5 - i * 0.07} color="#BFE4FF" power={2} k={0.8} />;
              })
            : null}
          <Impact frame={f2} start={tC} at={head} size={0.3} color="#E8F6FF" hot="#7FC8FF" life={8} rays={10} sparks={8} />
          {/* "says": lightning from the storm into the hammer */}
          {F >= tS && F < tS + 8 ? <Bolt3D from={add3(head, [1.4, 9, -4])} to={head} seed={`sk-${f2}`} color="#CFEAFF" radius={0.09} jag={0.08} /> : null}
          {holding && F >= tS ? <Flare at={head} size={0.8 + 0.5 * hit(tS, 6) + 0.15 * Math.sin(F * 1.9)} color="#A8DCFF" power={2.4} k={0.8} /> : null}
          {holding && F >= tS ? <pointLight position={add3(head, [0, 0, 0.6])} color="#A8DCFF" intensity={10 + 20 * hit(tS, 6)} distance={6} decay={1.5} /> : null}
          {/* "what": he throws it at Doom, and it breaks on a green force bubble */}
          {bubK > 0.01 ? (
            <group position={bubC} scale={bubR * (0.92 + 0.08 * bubK) * (1 - 0.07 * hit(tHit, 3))}>
              <mesh geometry={BUBBLE_GEO} material={BUBBLE} />
              <mesh geometry={BUBBLE_GEO} material={BUBBLE_WIRE} scale={1.01} />
            </group>
          ) : null}
          {/* the hammer in flight: a lightning trail behind it */}
          {F >= tThrow && F < tHit
            ? [1, 2, 3, 4].map((i) => {
                const q = Math.max(0, (F - tThrow) / (tHit - tThrow) - i * 0.09);
                return <Flare key={`ht${i}`} at={add3(flyAt(q), [0, 0.3, 0])} size={0.55 - i * 0.1} color="#BFE4FF" power={2} k={0.85} />;
              })
            : null}
          {F >= tThrow && F < tHit + 2 ? <pointLight position={mj ? mj.at : head} color="#A8DCFF" intensity={14} distance={6} decay={1.5} /> : null}
          {/* it slams into the bubble: a white-green burst, sparks, and the ripple */}
          <Impact frame={f2} start={tHit} at={bubHit} size={0.55} color="#F0FFF0" hot={GREEN} life={8} rays={12} sparks={14} />
          {F >= tHit && F < tHit + 6 ? <Flare at={bubHit} size={1.2 * (1 - (F - tHit) / 6)} color="#E8FFE0" power={2.2} k={0.9} /> : null}
          {F >= tHit && F < tHit + 8 ? <pointLight position={bubHit} color={GREEN} intensity={30 * (1 - (F - tHit) / 8)} distance={8} decay={1.5} /> : null}
          {/* "Steve": he draws his hand back and it fills with green, then the blast */}
          {F >= tH - 8 && F < tH + 1 ? <Flare at={dHandL} size={0.5 + 0.14 * (F - tH + 8)} color={GREEN} power={2.6} k={0.9} /> : null}
          {F >= tH - 8 && F < tH + 1 ? <pointLight position={add3(dHandL, [0, 0, 0.6])} color={GREEN} intensity={4 + 2.5 * (F - tH + 8)} distance={6} decay={1.5} /> : null}
          {/* "Steve": Doom's blast, straight down into his chest */}
          {/* he holds it back on his guard (sparks where it hits), sliding, until it surges and throws him */}
          {F >= tH && F < tBlow + 4 ? <Flare at={dHandL} size={1.4 + 0.15 * Math.sin(F * 1.9) + 0.6 * hit(tBlow - 1, 5)} color={GREEN} power={2.6} k={0.9} /> : null}
          {F >= tH - 1 && F < tBlow + 4 ? <Bolt3D from={dHandL} to={F < tBlow ? add3(chest, [0, 0.15, 0.1]) : add3(SB, [J.chest[0], J.chest[1] + 0.15, 0.2])} seed={`bl-${f2}`} color={GREEN} radius={0.15 + 0.012 * Math.sin(F * 2.3) + 0.1 * hit(tBlow - 1, 6)} jag={0.04} /> : null}
          {F >= tH + HS && F < tBlow ? <Flare at={add3(chest, [0, 0.15, 0.25])} size={0.55 + 0.15 * Math.sin(F * 2.9)} color="#E8FFE0" power={2.2} k={0.85} /> : null}
          {F >= tH && F < tBlow + 4 ? <pointLight position={add3(chest, [0, 0, 0.8])} color={GREEN} intensity={12 + 4 * Math.sin(F * 1.7)} distance={5} decay={1.5} /> : null}
          <Impact frame={f2} start={tH} at={add3(chest, [0, 0.15, 0.2])} size={0.45} color="#D8FFC8" hot={GREEN} life={9} rays={12} sparks={12} />
          <Impact frame={f2} start={tBlow} at={add3(SB, [J.chest[0], J.chest[1] + 0.15, 0.25])} size={0.55} color="#D8FFC8" hot={GREEN} life={9} rays={14} sparks={14} />
          {/* his heels plough the grass as he is shoved back */}
          {F >= tH + HS && F < tBlow + 6
            ? [-1, 1].map((sd) => {
                const g = Math.min(1, (F - tH - HS) / (tBlow - tH - HS));
                return <Puff key={`sl${sd}`} at={[sPos[0] + sd * 0.2 + 0.15, 0.12, sPos[2] + 0.1]} size={0.35 + 0.5 * g} color="#6A6A5A" k={0.45 * (F < tBlow ? 1 : 1 - (F - tBlow) / 6)} />;
              })
            : null}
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
          {F >= tRest && F < tRest + 11 ? <Puff at={[MJ_REST[0], 0.15, MJ_REST[2]]} size={0.6 + 0.08 * (F - tRest)} color="#8A8478" k={0.5 * (1 - (F - tRest) / 11)} /> : null}
          {/* "brutal": Doom drops in front of him; the ground cracks green, and his hand fills with fire */}
          <Impact frame={f2} start={tB} at={[DL[0], 0.2, DL[2] + 0.3]} size={0.9} color="#D8FFC8" hot={GREEN} life={12} rays={16} sparks={14} squashY={0.45} />
          <FireRing c={[DL[0], 0, DL[2]]} r={0.6 + 2.4 * e5((F - tB) / 12)} k={F >= tB ? 1.2 * (1 - e5((F - tB - 4) / 14)) : 0} frame={F} />
          {F >= tB ? <Flare at={dHandL} size={0.9 + 0.2 * Math.sin(F * 1.1)} color={GREEN} power={2.4} k={0.8 * e5((F - tB) / 6)} /> : null}
          {F >= tB ? <pointLight position={add3(dHandL, [0, 0, 0.8])} color={GREEN} intensity={9 * e5((F - tB) / 6)} distance={6} decay={1.5} /> : null}
          {/* lightning far off in the clouds on the big beats */}
          {F >= tC && F < tC + 5 ? <Bolt3D from={[-6, 14, -20]} to={[-4.5, 2, -22]} seed={`f1-${f2}`} color="#DDEBFF" radius={0.12} jag={0.09} /> : null}
          {F >= tB && F < tB + 6 ? <Bolt3D from={[5, 15, -18]} to={[3.5, 1, -20]} seed={`f2-${f2}`} color="#DDEBFF" radius={0.14} jag={0.09} /> : null}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#E8F6FF" inner={420} count={18} thickness={1.2} opacity={0.5 * hit(tH, 6) + 0.5 * hit(tBlow, 6) + 0.5 * hit(tB, 7)} />
        <ActionWord text="WHAM!" x={w * 0.3} y={h * 0.2} start={tT} duration={16} size={180} rotate={-7} color="#FFD84A" />
        <Caption lines={["CHRIS EVANS", "SAYS..."]} start={C.chris - 2} end={tW - 2} y={CAP_Y} size={104} highlight="#A8DCFF" />
        <Caption lines={["WHAT THEY DO", "TO *STEVE*"]} start={tW - 2} end={C.brutalW - 6} y={CAP_Y} size={104} highlight="#A8DCFF" />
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
      { f: C.xavier + 10, at: [0.02, m.face - 0.46, -1.1], yaw: 17, dist: 2.8, h: 0, roll: 0.5 },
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
  const M_LAND: V3 = [-1.5, 0, 1.4];
  const rumorScene = () => {
    // the fight over the line "And one rumor says he dies fighting Doom" (and the beat after it): Magneto rises and
    // strikes first, hurling a spearhead of iron that breaks on Doom's bubble; Doom answers on "dies" with a beam that
    // Magneto holds on an iron shield; on "fighting" the shield shatters; on "Doom" the last blast, and he falls
    const t0 = C.rumor;
    const tA = C.rumorW + 6; // Magneto hurls the iron
    const tI = tA + 6; // it breaks on Doom's bubble
    const HSI = 2; // hit-stop: the iron hangs against the bubble
    const tD = C.dies; // Doom's beam on the shield
    const tF = C.fighting; // the shield shatters
    const tM = C.doom; // the last blast
    const tFly = tM + 3; // hit-stop: he hangs in it for three frames
    const tLand = tM + 10;
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    // ---- Magneto: up out of the floor on his iron; a lunge into the throw; shoved back under the beam, and again as
    // the shield shatters; frozen in the last blast, thrown back and down (gravity), lands, the knees go
    const rise = e5((F - (t0 - 4)) / 14);
    const fz = Math.min(F, tM);
    const bob = 0.07 * Math.sin(fz * 0.12);
    const recOf = (f: number) => 0.24 * (1 - (1 - clamp01((f - tD - 2) / 9)) ** 2) + 0.1 * e5((f - tF) / 4);
    const rec = recOf(F);
    const lunge = 0.22 * bump(tA, 2, 10);
    const P0: V3 = [MF[0] - recOf(tM), MF[1] + 0.07 * Math.sin(tM * 0.12), MF[2] + 0.4 * recOf(tM)];
    const q = clamp01((F - tFly) / (tLand - tFly));
    const qx = 1 - (1 - q) ** 1.6;
    const buckle = e5((F - tLand - 1) / 5);
    const mAt: V3 =
      F < tFly
        ? [MF[0] - rec + lunge, lerp(0.5, MF[1], rise) + bob, MF[2] + 0.4 * rec]
        : F < tLand
          ? [lerp(P0[0], M_LAND[0], qx), lerp(P0[1], 0, q * q) + 0.45 * Math.sin(Math.PI * q) * (1 - q), lerp(P0[2], M_LAND[2], qx)]
          : [M_LAND[0], -0.62 * buckle, M_LAND[2]];
    const M = {
      rise: fp({ lean: 0, head: -8, armR: raise(40, 1), armL: raise(44, -1), legR: [6, 2], legL: [-6, -2] }),
      // both hands up and back, drawing the iron together over his head
      windup: fp({ lean: -14, head: -8, armR: raise(162, 1), armL: raise(166, -1), legR: [10, 4], legL: [-14, -4] }),
      throw: fp({ lean: 16, head: 6, armR: raise(98, 1), armL: raise(70, -1), legR: [4, 6], legL: [-22, -10] }),
      past: fp({ lean: 20, head: 8, armR: raise(76, 1), armL: raise(48, -1), legR: [2, 6], legL: [-24, -12] }),
      // the iron pulled in front of him, his arm thrust at Doom behind it
      shield: fp({ lean: 6, head: 4, armR: raise(86, 1), armL: raise(104, -1), legR: [4, 8], legL: [-10, 2] }),
      recoil: fp({ lean: -12, head: -8, armR: raise(84, 1), armL: raise(124, -1), legR: [16, 10], legL: [2, 12] }),
      // the shield blows apart in his hands
      flung: fp({ lean: -18, head: 8, armR: raise(128, 1), armL: raise(140, -1), legR: [24, 12], legL: [8, 6] }),
      // he sees the last blast coming: forearms up at his sides
      guard: fp({ lean: -4, head: -4, armR: [62, 152], armL: [-64, -156], legR: [10, 6], legL: [-8, 2] }),
      blasted: fp({ lean: -26, head: 10, armR: raise(140, 1), armL: raise(150, -1), legR: [34, 14], legL: [14, -2] }),
      fall: fp({ lean: -14, head: -6, armR: raise(150, 1), armL: raise(156, -1), legR: [16, -4], legL: [-10, 6] }),
      land: fp({ lean: 2, head: 14, armR: raise(54, 1), armL: raise(60, -1), legR: [30, -12], legL: [-30, 12] }),
      kneel: fp({ lean: 4, head: 22, armR: raise(16, 1), armL: raise(20, -1), legR: [4, 0], legL: [-4, 0] }),
    };
    const mPose = keyed(F, [
      [t0 - 4, M.rise],
      [t0 + 6, M.rise],
      [tA - 2, M.windup, "io"],
      [tA, M.throw, "snap"],
      [tA + 4, M.past, "out"],
      [tA + 8, M.past],
      [tD - 6, M.shield, "io"],
      [tD + 1, M.shield],
      [tD + 4, M.recoil, "snap"],
      [tF - 1, M.recoil],
      [tF + 2, M.flung, "snap"],
      [tF + 5, M.flung],
      [tM - 2, M.guard, "io"],
      [tM, M.guard],
      [tM + 1, M.blasted, "snap"],
      [tFly, M.blasted],
      [tFly + 4, M.fall, "io"],
      [tLand, M.fall],
      [tLand + 1, M.land, "snap"],
      [tLand + 8, M.kneel, "io"],
    ]);
    const chest: V3 = add3(mAt, [0, 1.55, 0.1]);
    // ---- Doom: palm out for the bubble, jolted when the iron hits it (rocked back on his heels); his left hand draws
    // back and fires on "dies", pushes through as the shield breaks; then both arms go up, the right one crackling, and
    // the left one fires the last blast
    const rock = bump(tI + 1, 1, 12);
    const dAt: V3 = [DR[0] + 0.26 * rock, DR[1], DR[2] - 0.12 * rock];
    const armL = track(F, [[t0, 30], [t0 + 10, 38, "io"], [tA - 3, 38], [tA + 1, 84, "out"], [tI, 84], [tI + 1, 100, "snap"], [tD - 8, 104, "io"], [tD - 4, 122, "io"], [tD - 1, 74, "snap"], [tD + 3, 68, "out"], [tF - 1, 66], [tF + 1, 60, "snap"], [tM - 6, 72, "io"], [tM - 3, 128, "io"], [tM - 1, 72, "snap"], [tM + 4, 66, "out"], [tM + 14, 56, "io"]]);
    const foreL = track(F, [[t0, 14], [tA - 3, 14], [tA + 1, 22, "out"], [tI, 22], [tI + 1, 40, "snap"], [tD - 4, 50, "io"], [tD - 1, 0, "snap"], [tF, 0], [tF + 1, 4, "snap"], [tM - 6, 20, "io"], [tM - 3, 56, "io"], [tM - 1, -2, "snap"], [tM + 14, 10, "io"]]);
    const armR = track(F, [[t0, 30], [tI, 30], [tI + 1, 60, "snap"], [tI + 8, 40, "io"], [tM - 8, 40], [tM - 3, 150, "io"], [tM + 1, 158, "out"], [tM + 14, 140, "io"]]);
    const foreR = track(F, [[t0, 12], [tI, 12], [tI + 1, 28, "snap"], [tI + 8, 16, "io"], [tM - 8, 16], [tM - 3, 20, "io"], [tM + 14, 14]]);
    const dHead = track(F, [[t0, 0], [t0 + 12, -5, "io"], [tI, -5], [tI + 1, 4, "snap"], [tI + 9, -4, "io"], [tM - 3, -8, "io"], [tM + 1, -2, "out"], [tM + 14, -6, "io"]]);
    const dLean = track(F, [[t0, 0], [tI, 0], [tI + 1, -8, "snap"], [tI + 9, 0, "io"], [tD - 4, -2, "io"], [tD - 1, 3, "snap"], [tF, 2], [tF + 3, 0, "io"], [tM - 3, -3, "io"], [tM - 1, 4, "snap"], [tM + 12, 1, "io"]]);
    const hL = dHand(dAt, -1, armL, foreL, 0.62, DSR);
    const hR = dHand(dAt, 1, armR, foreR, 0.62, DSR);
    const dFace: V3 = add3(dAt, [0, 2.0 * DSR, 0]);
    // ---- the bubble: up as his palm comes out, rippling as the iron breaks on it, gone again
    const bubC: V3 = add3(DR, [-0.35 * DSR, 1.5 * DSR, 0]);
    const bubR = 1.1 * DSR;
    const bubK = e5((F - (tA - 2)) / 3) * (1 - e5((F - (tI + HSI + 2)) / 4));
    BUBBLE.uniforms.uK.value = bubK * (0.9 + 1.2 * hit(tI, 5));
    BUBBLE_WIRE.uniforms.uK.value = bubK * (0.35 + 0.8 * hit(tI, 5));
    // ---- the iron: torn up out of the floor and turning round him. Half of it is drawn into a spearhead over his
    // raised hands and hurled (it breaks on the bubble and rains down on the dais and the floor); the other half
    // becomes a shield toward Doom on "dies" (it shudders under the beam) and is blown apart on "fighting"
    const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const unit = (a: V3): V3 => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    };
    const dChest: V3 = add3(DR, [0, 1.5 * DSR, 0]);
    const toD = unit(sub(dChest, chest));
    const eUp: V3 = [0, 1, 0];
    const eSide = unit([-toD[2], 0, toD[0]]);
    const shieldC = add3(chest, toD, 0.85);
    const chestOf = (f: number): V3 => [MF[0] - recOf(f), MF[1] + 0.07 * Math.sin(Math.min(f, tM) * 0.12) + 1.55, MF[2] + 0.4 * recOf(f) + 0.1];
    const chestA = chestOf(tA);
    const toDA = unit(sub(dChest, chestA));
    const tipC = add3(chestA, [0.15, 1.35, 0]);
    const chestS = chestOf(tF);
    const toDS = unit(sub(dChest, chestS));
    const eSideS = unit([-toDS[2], 0, toDS[0]]);
    const shieldS = add3(chestS, toDS, 0.85);
    const NI = 16;
    const G = 0.016;
    /** Thrown from `p0` with velocity `v` at frame `t0f`: gravity, then lying on the dais top or the floor. */
    const ballistic = (p0: V3, v: V3, t0f: number): { p: V3; t: number } => {
      const tLandFor = (y: number) => (v[1] + Math.sqrt(v[1] * v[1] + 2 * G * Math.max(0, p0[1] - y))) / G;
      const tDa = tLandFor(DAIS_H + 0.06);
      const xa = p0[0] + v[0] * tDa;
      const za = p0[2] + v[2] * tDa;
      const onDais = Math.abs(xa) < 2.6 && za > -4.1 && za < -1.05;
      const tL = onDais ? tDa : tLandFor(0.06);
      const t = Math.min(F - t0f, tL);
      return { p: [p0[0] + v[0] * t, p0[1] + v[1] * t - 0.5 * G * t * t, p0[2] + v[2] * t], t };
    };
    const iron = Array.from({ length: NI }, (_, i) => {
      const r1 = random(`ir${i}`);
      const r2 = random(`iv${i}`);
      const r3 = random(`iz${i}`);
      const spear = i % 2 === 0;
      const j = Math.floor(i / 2); // 0..7 within its half
      const floor0: V3 = [MF[0] + (r1 - 0.5) * 3.2, 0.06, MF[2] + (r3 - 0.5) * 2.0 - 0.3];
      const a = (i / NI) * Math.PI * 2 + F * (0.05 + 0.012 * (i % 3));
      const rr = 1.0 + 0.35 * r2;
      const orbit: V3 = add3(chest, [Math.cos(a) * rr, 0.35 * Math.sin(a * 2 + i) - 0.1, Math.sin(a) * rr * 0.6]);
      let p = mix3(floor0, orbit, e5((F - (t0 - 4 + j * 0.9)) / 10));
      let rot = F * (0.04 + 0.02 * (i % 4)) + i;
      if (spear) {
        // the spearhead over his hands, pointed at Doom (the tip first, wider at the back)
        const k = (j % 8) / 7;
        const spearP = add3(add3(add3(tipC, toDA, 0.6 - 1.0 * k), eUp, (r2 - 0.5) * 0.4 * k), eSide, (r1 - 0.5) * 0.4 * k);
        p = mix3(p, spearP, e5((F - (tA - 10 + (j % 3) * 0.6)) / 7));
        const tGo = tA - 1 + 0.25 * (j % 8);
        const tHitI = tI + 0.25 * (j % 8);
        const hitP = add3(bubC, unit(add3(sub(spearP, bubC), [0, (r2 - 0.5) * 1.2, (r3 - 0.5) * 1.2])), bubR);
        if (F >= tGo && F < tHitI) {
          const g = (F - tGo) / (tHitI - tGo);
          p = mix3(spearP, hitP, g * (0.4 + 0.6 * g));
          rot += g * 2;
        }
        if (F >= tHitI && F < tHitI + HSI) p = hitP;
        if (F >= tHitI + HSI) {
          const n = unit(sub(hitP, bubC));
          const b = ballistic(hitP, [n[0] * 0.09 + (r1 - 0.5) * 0.08, 0.1 + 0.08 * r2, n[2] * 0.09 + (r3 - 0.5) * 0.08], tHitI + HSI);
          p = b.p;
          rot = tHitI * (0.04 + 0.02 * (i % 4)) + i + 2 + 0.35 * b.t;
        }
      } else {
        // the shield: a ring of iron facing Doom, pressed back under the beam, blown apart on "fighting"
        const ang = (j / 8) * Math.PI * 2;
        const rad = j % 2 ? 0.72 : 0.42;
        const press = F >= tD && F < tF ? 0.03 * Math.sin(F * 2.5 + i) : 0;
        const shieldP = add3(add3(add3(shieldC, eSide, Math.cos(ang) * rad + press), eUp, Math.sin(ang) * rad), toD, -0.2 * bump(tD, 1, 8) - (F >= tD && F < tF ? 0.06 : 0));
        p = mix3(p, shieldP, e5((F - (tD - 7 + (j % 4) * 0.5)) / 4));
        if (F >= tF) {
          const at0 = add3(add3(shieldS, eSideS, Math.cos(ang) * rad), eUp, Math.sin(ang) * rad);
          const out = unit(add3(sub(at0, shieldS), toDS, -0.6));
          const b = ballistic(at0, [out[0] * 0.13, 0.06 + out[1] * 0.1 + 0.05 * r2, out[2] * 0.13], tF);
          p = b.p;
          rot = tF * (0.04 + 0.02 * (i % 4)) + i + 0.45 * b.t;
        }
      }
      return { p, rot, kind: i % 3 };
    });
    const aura = rise * (1 - e5((F - tM) / 4));
    // ---- where Magneto looks: at Doom; up at the iron as he gathers it; at Doom as he hurls it; at Doom's hand as it
    // lights up; at Doom through the shield; at Doom's hand again (the last blast); down once he is on his knees
    const mEye: V3 = add3(mAt, [0, heroJoints("magneto2", mPose).head(0, 0.26)[1], 0]);
    const mGaze = gz(
      [
        [t0, lookAt(mEye, dFace)],
        [tA - 10, lookAt(mEye, tipC)],
        [tA - 1, lookAt(mEye, dFace)],
        [tD - 8, lookAt(mEye, hL)],
        [tF + 3, lookAt(mEye, dFace)],
        [tM - 7, lookAt(mEye, hL)],
        [tLand + 3, [0.2, -1.6]],
      ],
      4,
    );
    const beamOn = F >= tD + 3 && F < tF;
    const mActing: Partial<HeroProps> & { sq?: number } = {
      gaze: mGaze,
      blink: Math.max(blinkAt(tI + 3), squeeze(tD, 3), beamOn ? 0.4 : 0, squeeze(tF, 4), squeeze(tM, 9), blinkAt(tLand + 5)),
      brow: -0.7 * bump(tA - 9, 3, 12) + 0.6 * bump(tD - 8, 3, 10) - (beamOn ? 0.6 : 0) + 0.8 * bump(tF, 2, 8) + 0.8 * bump(tM - 6, 2, 8),
      sq: 0.14 * bump(tLand, 1, 7) - (F >= tFly + 2 && F < tLand ? 0.04 : 0),
    };
    const mExpr = F < tA - 9 ? undefined : F < tA - 1 ? "grit" : F < tA + 8 ? "shout" : F < tM ? "grit" : "pain";
    // ---- the camera: up with him into a two-shot; with the iron onto Doom; in on Magneto under the beam and as the
    // shield breaks; the two-shot for the last blast; down with him as he falls
    const cam = orbCam(F, [
      { f: t0, at: [-0.2, 4.2, -0.3], yaw: 16, dist: 10.4, h: -0.8, roll: -1.5 },
      { f: tA - 6, at: [-0.25, 4.85, -0.3], yaw: 12, dist: 9.6, h: -0.6, roll: 0 },
      { f: tI + 2, at: [0.15, 4.6, -0.7], yaw: 8, dist: 9.3, h: -0.7, roll: -1.5 },
      { f: tD + 3, at: [-0.4, 4.7, -0.2], yaw: 13, dist: 9.0, h: -0.6, roll: 1 },
      { f: tF + 2, at: [-0.65, 4.75, -0.1], yaw: 14, dist: 8.8, h: -0.6, roll: 1.5 },
      { f: tFly, at: [-0.45, 4.65, -0.35], yaw: 11, dist: 10.5, h: -0.7, roll: 0 },
      { f: tLand - 1, at: [-0.4, 4.0, -0.1], yaw: 8, dist: 9.8, h: 0.2, roll: 1 },
      { f: C.three + 16, at: [-0.45, 3.95, -0.1], yaw: 6, dist: 9.5, h: 0.25, roll: 1.5 },
    ]);
    const pos = cam.position;
    const flash = 0.3 * hit(tI, 5) + 0.25 * hit(tD, 5) + 0.3 * hit(tF, 5) + 0.6 * hit(tM, 7);
    const crackle = F >= tM - 6 && F < tM + 8;
    const shieldHit = add3(shieldC, toD, 0.15);
    return (
      <>
        <CineStage {...stage} look="lit" cardLight={{ tint: "#C8CEE8", tintK: 1 + 0.5 * hit(tM, 6), key: [-5, 6, 10], keyK: 0.4, rim: "#A8C0FF", rimDir: [2, 9, -14], rimK: 0.65 }} camera={cam} overscan={1.03} fog={[14, 40]} fogColor="#0A0E14" lens={{ focus: Math.hypot(pos[0] - mAt[0], pos[1] - mAt[1] - 1.8, pos[2] - mAt[2]), blur: 3, k: 1.0, far: 0.12 }} flash={0.06 * hit(tI, 3) + 0.05 * hit(tD, 3) + 0.06 * hit(tF, 3) + 0.12 * hit(tM, 5)} flashColor="#E8FFE0" punch={easePunch(F, tD - 1, 0.025) * easePunch(F, tM - 1, 0.04)} shake={addShake(addShake(addShake(shake(F, tI, { amp: 7, dur: 9, seed: "r1" }), shake(F, tD, { amp: 5, dur: 8, seed: "r0" })), addShake(shake(F, tF, { amp: 7, dur: 8, seed: "rf" }), shake(F, tM, { amp: 12, dur: 10, seed: "r2" }))), shake(F, tLand, { amp: 6, dur: 7, seed: "r3" }))}>
          <Hall frame={F} flash={flash} fire={1 + 0.6 * hit(tM, 8)} />
          {DM({ armR, foreR, armL, foreL, head: dHead, lean: dLean, eyeGlow: 0.85 + 0.3 * hit(tD - 3, 8) + 0.5 * hit(tM, 10), magic: 0.6 + 0.4 * hit(tM, 8), wind: 0.4 + 0.4 * hit(tI, 8) + 0.6 * hit(tM, 10), squash: [1 + 0.04 * hit(tI, 4), 1 - 0.05 * hit(tI, 4)] }, dAt, DSR)}
          {bubK > 0.01 ? (
            <group position={bubC} scale={bubR * (0.92 + 0.08 * bubK) * (1 - 0.07 * hit(tI, 3))}>
              <mesh geometry={BUBBLE_GEO} material={BUBBLE} />
              <mesh geometry={BUBBLE_GEO} material={BUBBLE_WIRE} scale={1.01} />
            </group>
          ) : null}
          {man("magneto2", mAt, { pose: mPose, mood: F < tM ? "angry" : "sad", expr: mExpr, ...mActing, glow: 0.3 + 0.7 * aura, glowColor: "#C8A8FF", wind: 0.5 + 0.5 * hit(tD, 8) + 0.5 * hit(tF, 8) + 0.8 * hit(tM, 10), frame: f2 })}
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
          {/* the spearhead breaks on the bubble */}
          <Impact frame={f2} start={tI} at={add3(bubC, unit(sub(tipC, bubC)), bubR)} size={0.45} color="#F0E8FF" hot="#B890FF" life={7} rays={12} sparks={14} />
          {F >= tI && F < tI + 6 ? <pointLight position={add3(bubC, unit(sub(tipC, bubC)), bubR)} color={GREEN} intensity={20 * (1 - (F - tI) / 6)} distance={7} decay={1.5} /> : null}
          {/* "dies": his hand fills with green, the beam presses on the iron shield until it breaks on "fighting" */}
          {F >= tD - 8 && F < tD ? <Flare at={hL} size={0.3 + 0.1 * (F - tD + 8)} color={GREEN} power={2.6} k={0.9} /> : null}
          {F >= tD - 1 && F < tF + 2 ? <Flare at={hL} size={1.0 + 0.12 * Math.sin(F * 1.9) + 0.5 * hit(tF, 4)} color={GREEN} power={2.6} k={0.9} /> : null}
          {F >= tD - 1 && F < tF + 2 ? <Bolt3D from={hL} to={F < tF ? shieldHit : chest} seed={`rd-${f2}`} color={GREEN} radius={0.12 + 0.01 * Math.sin(F * 2.3) + 0.06 * hit(tF, 3)} jag={0.05} /> : null}
          {F >= tD && F < tF ? <Flare at={add3(shieldC, toD, 0.18)} size={0.5 + 0.12 * Math.sin(F * 2.9)} color="#E8FFE0" power={2.2} k={0.85} /> : null}
          {F >= tD - 1 && F < tF + 3 ? <pointLight position={add3(shieldC, [0, 0, 0.6])} color={GREEN} intensity={14 + 4 * Math.sin(F * 1.7)} distance={6} decay={1.5} /> : null}
          <Impact frame={f2} start={tD} at={shieldHit} size={0.45} color="#E8FFE0" hot={GREEN} life={8} rays={12} sparks={12} />
          <Impact frame={f2} start={tF} at={add3(shieldS, toDS, 0.15)} size={0.55} color="#E8FFE0" hot={GREEN} life={8} rays={14} sparks={16} />
          {/* "Doom": both arms up, the right one crackling, the left fills with fire; the last blast */}
          {crackle ? <Flare at={hR} size={0.6 + 0.2 * Math.sin(F * 2.1) + 0.6 * hit(tM, 6)} color={GREEN} power={2.4} k={0.85} /> : null}
          {crackle && F % 2 === 0 ? <Bolt3D from={hR} to={add3(hR, [0.5 * Math.sin(F * 1.7), 1.2 + 0.3 * Math.cos(F), -0.3])} seed={`rc-${f2}`} color={GREEN} radius={0.035} jag={0.12} /> : null}
          {F >= tM - 5 && F < tM ? <Flare at={hL} size={0.4 + 0.2 * (F - tM + 5)} color={GREEN} power={2.6} k={0.9} /> : null}
          {F >= tM - 5 && F < tM ? <pointLight position={add3(hL, [0, 0, 0.6])} color={GREEN} intensity={4 + 4 * (F - tM + 5)} distance={6} decay={1.5} /> : null}
          {F >= tM - 1 && F < tFly + 4 ? <Flare at={hL} size={1.5} color={GREEN} power={2.6} k={0.9} /> : null}
          {F >= tM - 1 && F < tFly + 4 ? <Bolt3D from={hL} to={add3(P0, [0, 1.55, 0.1])} seed={`rm-${f2}`} color={GREEN} radius={0.2} jag={0.04} /> : null}
          {F >= tM - 1 && F < tFly + 2 ? <Bolt3D from={hL} to={add3(P0, [0, 1.55, 0.1])} seed={`rmc-${f2}`} color="#F0FFE8" radius={0.07} jag={0.02} /> : null}
          {F >= tM ? <pointLight position={add3(hL, [0, 0, 1])} color={GREEN} intensity={20 * hit(tM, 8) + 6} distance={9} decay={1.5} /> : null}
          <Impact frame={f2} start={tM} at={add3(P0, [0, 1.55, 0.2])} size={0.45} color="#D8FFC8" hot={GREEN} life={8} rays={14} sparks={14} />
          {/* he hits the floor: dust */}
          {F >= tLand
            ? [0, 1, 2].map((i) => {
                const g = (F - tLand) / 20;
                return <Puff key={`kd${i}`} at={[M_LAND[0] + (i - 1) * 0.5 * (1 + g), 0.25, M_LAND[2] + 0.2]} size={0.9 + 1.2 * g} color="#5A5E68" k={0.5 * Math.max(0, 1 - g)} />;
              })
            : null}
        </CineStage>
        <SpeedLines cx={0.3} cy={0.42} seed={f2} color="#E8FFE0" inner={420} count={20} thickness={1.3} opacity={0.6 * hit(tM, 7)} />
        {/* the rumor is labelled as one for the whole scene */}
        {F >= C.rumorW - 2 ? (
          <div style={{ position: "absolute", left: w * 0.5, top: h * 0.12, transform: `translate(-50%, -50%) rotate(-8deg) scale(${1 + 0.6 * hit(C.rumorW - 2, 3)})`, border: "10px solid #E8202A", borderRadius: 18, padding: "6px 34px", color: "#E8202A", fontFamily: COMIC_FONT, fontSize: 92, letterSpacing: 6, background: "rgba(20,8,10,0.55)", textShadow: "0 0 2px #000" }}>RUMOR</div>
        ) : null}
        <Caption lines={["AND ONE", "*RUMOR* SAYS"]} start={t0 + 4} end={tD - 2} y={CAP_Y} size={104} highlight="#FF3A3A" />
        <Caption lines={["HE *DIES*"]} start={tD - 2} end={tF - 2} y={CAP_Y} size={128} highlight="#FF3A3A" />
        <Caption lines={["FIGHTING *DOOM*"]} start={tF - 2} end={C.three + 10} y={CAP_Y} size={112} highlight={GREEN} />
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
      {audio ? <Audio src={staticFile("audio/survive/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
