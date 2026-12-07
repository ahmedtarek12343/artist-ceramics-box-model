import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho, Mjolnir } from "../characters/Hero";
import { raise } from "../characters/Witch";
import { Casts, CineStage, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { addShake, boilStep, lerp, onTwos, punchIn, shake, smooth01 } from "../comic3d/timing";
import timeline from "../data/survive.timeline.json";
import { keyed, track } from "./armyPoses";
import { Impact } from "./fightFx";

// "Who might not survive Avengers: Doomsday?": the formula of the witches Short (one hook, three names, a recap,
// a question), in the cinematic 3D look. Steve, Loki and Magneto wear their trailer looks.
const C = timeline.cues;
export const SURVIVE_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const GREEN = "#7DFF5A";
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

const Hall: React.FC<{ frame: number; flash?: number; fire?: number }> = ({ frame, flash = 0, fire = 1 }) => {
  const dust = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: (random(`hd-x${i}`) - 0.5) * 9, y: random(`hd-y${i}`) * 7, z: 3 - random(`hd-z${i}`) * 12, s: 0.03 + random(`hd-s${i}`) * 0.05 })), []);
  return (
    <>
      <hemisphereLight args={["#5A6A9A", "#1A1016", 0.55 + 1.6 * flash]} />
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
          <mesh key={`p${sd}${i}`} position={[sd * 4.6, 7, z]} geometry={PILLAR_GEO} material={STONE} castShadow receiveShadow />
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
      float sun = max(0.0, dot(vP, normalize(vec3(-0.55, 0.06, -1.0))));
      c += vec3(1.0, 0.78, 0.5) * (pow(sun, 60.0) * 1.6 + pow(sun, 8.0) * 0.35) * (0.7 + 0.3 * uWarm);
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});
const WALL = new THREE.MeshStandardMaterial({ color: "#E8DCC8", roughness: 0.85 });
const ROOF = new THREE.MeshStandardMaterial({ color: "#6A2E2A", roughness: 0.8 });
const WOOD = new THREE.MeshStandardMaterial({ color: "#8A6440", roughness: 0.85 });
const GRASS = new THREE.MeshStandardMaterial({ color: "#8A9A4A", roughness: 0.95 });
const TRUCK = new THREE.MeshStandardMaterial({ color: "#2E5E9A", roughness: 0.4, metalness: 0.3 });
const TYRE = new THREE.MeshStandardMaterial({ color: "#1A1A1E", roughness: 0.9 });
const LEAF = new THREE.MeshStandardMaterial({ color: "#4E6A2E", roughness: 0.9 });
const ROOF_GEO = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
  g.rotateZ(Math.PI / 2);
  return g;
})();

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

type FarmProps = { frame: number; warm?: number; storm?: boolean; flash?: number; truck?: { at: V3; ry: number; jolt?: number } };
const Farm: React.FC<FarmProps> = ({ frame, warm = 1, storm = false, flash = 0, truck = { at: [-3.3, 0, -5.2], ry: 0.7, jolt: 0 } }) => {
  goldenSky.uniforms.uWarm.value = warm;
  stormSky.uniforms.uFlash.value = flash;
  stormSky.uniforms.uT.value = frame;
  const grass = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ x: (random(`gx${i}`) - 0.5) * 14, z: 3 - random(`gz${i}`) * 10, h: 0.25 + random(`gh${i}`) * 0.35 })), []);
  const jolt = truck.jolt ?? 0;
  const gust = storm ? 0.35 : 0.15;
  return (
    <>
      <mesh geometry={SUNSET_GEO} material={storm ? stormSky : goldenSky} />
      {storm ? (
        <>
          <hemisphereLight args={["#8090B0", "#2A2A30", 0.75 + 2.2 * flash]} />
          <directionalLight position={[-7, 9, 8]} intensity={1.5 + 3 * flash} color="#B8C8E8" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
            <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 60]} />
          </directionalLight>
          <directionalLight position={[8, 3, -10]} intensity={0.9} color="#7AE06A" />
        </>
      ) : (
        <>
          <hemisphereLight args={["#FFD0A8", "#5A4A3A", 0.9]} />
          <directionalLight position={[-9, 4.5, 9]} intensity={2.4 + 0.6 * warm} color="#FFB878" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
            <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 60]} />
          </directionalLight>
          <directionalLight position={[8, 6, -10]} intensity={1.6} color="#FF9A6A" />
        </>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={GRASS}>
        <planeGeometry args={[200, 200]} />
      </mesh>
      {/* the dirt path to the porch */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.01, -1.5]} receiveShadow>
        <planeGeometry args={[2.2, 9]} />
        <meshStandardMaterial color="#B08A5E" roughness={0.95} />
      </mesh>
      {/* the farmhouse: walls, a pitched roof, a porch with posts and steps, warm windows */}
      <group position={[0.3, 0, -10.5]}>
        <mesh position={[0, 2.2, 0]} material={WALL} castShadow receiveShadow>
          <boxGeometry args={[8, 4.4, 5]} />
        </mesh>
        <mesh position={[0, 5.1, 0]} scale={[8.6, 1.7, 3.2]} geometry={ROOF_GEO} material={ROOF} castShadow />
        <mesh position={[0, 2.95, 3.3]} material={ROOF} castShadow>
          <boxGeometry args={[8.4, 0.16, 1.8]} />
        </mesh>
        <mesh position={[0, 0.25, 3.3]} material={WOOD} receiveShadow castShadow>
          <boxGeometry args={[8.2, 0.5, 1.8]} />
        </mesh>
        {[-3.8, -1.3, 1.3, 3.8].map((x) => (
          <mesh key={x} position={[x, 1.6, 4.05]} material={WOOD} castShadow>
            <boxGeometry args={[0.16, 2.7, 0.16]} />
          </mesh>
        ))}
        {[-2.6, 2.6].map((x) => (
          <mesh key={`w${x}`} position={[x, 2.0, 2.52]}>
            <planeGeometry args={[1.1, 1.4]} />
            <meshBasicMaterial color={hot("#FFC870", 0.9 + 0.5 * warm)} toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[0, 1.4, 2.52]}>
          <planeGeometry args={[1.1, 2.2]} />
          <meshStandardMaterial color="#5A3A24" roughness={0.8} />
        </mesh>
      </group>
      {/* the blue pickup */}
      <group position={[truck.at[0] - 0.14 * jolt, truck.at[1], truck.at[2]]} rotation={[0, truck.ry, 0.035 * jolt]}>
        <mesh position={[0, 0.85, 0]} material={TRUCK} castShadow>
          <boxGeometry args={[1.9, 0.8, 4.6]} />
        </mesh>
        <mesh position={[0, 1.6, 0.6]} material={TRUCK} castShadow>
          <boxGeometry args={[1.8, 0.8, 1.6]} />
        </mesh>
        <mesh position={[0, 1.62, 1.42]}>
          <planeGeometry args={[1.6, 0.6]} />
          <meshStandardMaterial color="#9AB8D8" roughness={0.1} metalness={0.6} />
        </mesh>
        {[-1, 1].flatMap((sx) =>
          [-1.5, 1.5].map((z) => (
            <mesh key={`t${sx}${z}`} position={[sx * 0.95, 0.42, z]} rotation={[0, 0, Math.PI / 2]} material={TYRE}>
              <cylinderGeometry args={[0.42, 0.42, 0.3, 16]} />
            </mesh>
          )),
        )}
      </group>
      {/* a fence, trees on the horizon */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={`f${i}`} position={[5.2 + i * 0.9, 0.55, -2 - i * 0.6]} material={WOOD} castShadow>
          <boxGeometry args={[0.1, 1.1, 0.1]} />
        </mesh>
      ))}
      {[[-12, -18, 3.2], [-8, -24, 4], [9, -20, 3.6], [14, -14, 3], [-16, -10, 2.6]].map(([x, z, r], i) => (
        <group key={`tr${i}`} position={[x, 0, z]}>
          <mesh position={[0, r * 0.8, 0]} material={WOOD}>
            <cylinderGeometry args={[0.2, 0.3, r * 1.6, 8]} />
          </mesh>
          <mesh position={[0, r * 1.9, 0]} material={LEAF} castShadow>
            <sphereGeometry args={[r, 16, 12]} />
          </mesh>
        </group>
      ))}
      {grass.map((g, i) => (
        <mesh key={`g${i}`} position={[g.x, g.h / 2, g.z]} rotation={[0, i, gust * Math.sin(frame * (storm ? 0.16 : 0.05) + i)]} material={GRASS}>
          <coneGeometry args={[0.06, g.h, 4]} />
        </mesh>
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
  /** A hero card standing in the set (casts a real shadow). */
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number } = {}) => {
    const { sc = 1, ...rest } = p;
    return (
      <Casts key={`${who}-${rest.name ?? ""}`}>
        <group position={at} scale={sc}>
          {HR(who, rest)}
        </group>
      </Casts>
    );
  };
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
        {[-1, 1].map((sd) => (
          <Flare key={`de${sd}`} at={[at[0] + sd * 0.09 * s, at[1] + 2.11 * s, at[2] + 0.2]} size={0.28 * s * fl} color={GREEN} power={4} k={0.85 * Math.min(1.3, eg)} />
        ))}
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
    ["loki", [0, 0, ROW_Z + 0.35]],
    ["magneto2", [1.25, 0, ROW_Z]],
  ];
  const hook = () => {
    // Doom: one hand up full of green fire, then both arms up on "Doomsday"
    const armR = track(F, [[0, 118], [tDd - 4, 118], [tDd, 162, "out"]]);
    const foreR = track(F, [[0, 26], [tDd - 4, 26], [tDd, 8, "out"]]);
    const armL = track(F, [[0, 18], [tDd - 4, 22], [tDd, 158, "out"]]);
    const foreL = track(F, [[0, 12], [tDd - 4, 12], [tDd, 8, "out"]]);
    const handR = dHand(D0, 1, armR, foreR, 0.62);
    const handL = dHand(D0, -1, armL, foreL, 0.62);
    // the camera: close on Doom and creeping in, then one long eased crane back over the three, then a slow orbit
    const FACE: V3 = [0.4, DAIS_H + 2.11 * DS - 1.0, DAIS_Z];
    const ROW: V3 = [0, 3.68, -0.5];
    const cam = orbCam(F, [
      { f: 0, at: FACE, yaw: 7, dist: 4.7, h: 0.7, roll: -2.5 },
      { f: tSv - 8, at: add3(FACE, [-0.05, 0, 0]), yaw: 4, dist: 4.2, h: 0.62, roll: -1.5 },
      { f: tSv + 26, at: ROW, yaw: -5, dist: 11.0, h: -0.68, roll: 1 },
      { f: C.steve + 12, at: add3(ROW, [0, -0.1, 0]), yaw: 4, dist: 10.1, h: -0.62, roll: -0.5 },
    ]);
    const pull = e5((F - (tSv - 8)) / 34);
    const pos = cam.position;
    const la = cam.lookAt;
    const ring = u(tAv - 1, tAv + 5) * (1 + 0.6 * hit(tAv, 5));
    const flash = 0.3 * hit(0, 6) + 0.25 * hit(tAv, 5) + 0.45 * hit(tDd, 6);
    const moods: Record<string, Partial<HeroProps>> = {
      steveciv: { mood: "angry", facing: -1, armR: 34, armL: 12, expr: F >= tDd && F < tDd + 14 ? "grit" : undefined },
      loki: { mood: F >= tAv ? "wide" : "neutral", armR: 12, armL: 12 },
      magneto2: { mood: "angry", armR: 22 + 28 * u(tDd, tDd + 8), armL: 22 + 28 * u(tDd, tDd + 8), wind: 0.3 + 0.5 * hit(tDd, 8) },
    };
    return (
      <>
        <CineStage {...stage} camera={cam} overscan={1.03} fog={[14, 40]} fogColor="#0A0E14" lens={{ focus: lerp(cam.dist, Math.hypot(pos[0], pos[1] - 2.4, pos[2] - ROW_Z), pull), blur: 4, k: 1.1, far: 0.12 }} flash={0.06 * hit(0, 3) + 0.1 * hit(tDd, 4)} flashColor="#E8FFE0" punch={easePunch(F, tDd - 1, 0.045)} shake={addShake(addShake(shake(F, 0, { amp: 7, dur: 10, seed: "h0" }), shake(F, tAv, { amp: 4, dur: 8, seed: "h1" })), shake(F, tDd, { amp: 11, dur: 12, seed: "h2" }))}>
          <Hall frame={F} flash={flash} fire={1 + 0.8 * hit(tDd, 8)} />
          {DM({ armR, foreR, armL, foreL, eyeGlow: 0.85 + 0.15 * hit(0, 8) + 0.15 * hit(tDd, 8), magic: 0.85 + 0.15 * Math.sin(F * 0.6), wind: 0.3 + 0.7 * hit(tDd, 10) }, D0)}
          <Flare at={handR} size={1.0 + 0.25 * Math.sin(F * 1.1) + 1.2 * hit(tDd, 8)} color={GREEN} power={2.4} k={0.8} />
          <pointLight position={add3(handR, [0, 0, 0.8])} color={GREEN} intensity={14 + 30 * hit(tDd, 8)} distance={8} decay={1.5} />
          {F >= tDd ? <Flare at={handL} size={1.0 + 1.2 * hit(tDd, 8)} color={GREEN} power={2.4} k={0.8} /> : null}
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
        <Caption lines={["WHO MIGHT NOT", "*SURVIVE*", "*DOOMSDAY?*"]} start={-12} end={C.steve + 8} y={0.5} size={104} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ STEVE: home at the farm with his son, golden hour
  const ST: V3 = [0.55, 0, 0];
  const SON: V3 = [-0.8, 0, 0.25];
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
    return (
      <>
        <CineStage sky="#2A1A30" exposure={1.05} bloom={0.6} bloomRadius={0.75} camera={cam} overscan={1.03} fog={[18, 90]} fogColor="#D89070" lens={{ focus: Math.hypot(pos[0] - ST[0], pos[2] - ST[2]), blur: 4, k: 1.0, far: 0.2 }} flash={0.05 * hit(tFam, 6)} flashColor="#FFE8C8" punch={easePunch(F, tFam - 2, 0.03)}>
          <Farm frame={F} warm={warm} />
          {man("steveciv", ST, { item: false, mood: smile ? "smirk" : "neutral", armR: 10, armL: 12, frame: f2 })}
          {man("son", SON, { mood: smile ? "smirk" : "neutral", armR: 8, armL: 10, frame: f2 + 5 })}
        </CineStage>
        <Caption lines={["*STEVE ROGERS*"]} start={C.steveW - 2} end={tCame - 2} y={0.5} size={118} highlight="#FFC83A" />
        <Caption lines={["CAME BACK", "WITH A *FAMILY*"]} start={tCame - 2} end={C.brutal + 10} y={0.5} size={106} highlight="#FFC83A" />
      </>
    );
  };

  // ============================================================ "...what they do to Steve this time is brutal": Doom comes to the farm
  const S0: V3 = [0.2, 0, 0];
  const TRUCK: V3 = [-4.3, 0, -0.45];
  const HX = TRUCK[0] + 2.3 + 0.42; // where Steve's back meets the pickup's grille
  const DSF = 1.25; // Doom at the farm: a head taller than Steve
  const DD: V3 = [2.4, 2.3, -2.2]; // hovering over the field
  const DL: V3 = [-0.15, 1.0, -1.7]; // where he stops, low over Steve
  const MJ_REST: V3 = [-0.8, 0.56, 0.6]; // Mjolnir knocked away, standing on its head in the grass
  const fp = (p: Pose): Pose => ({ view: 0, ...p });
  const SP = {
    stand: fp({ lean: 0, head: 0, armR: raise(10, 1), armL: raise(12, -1), legR: [8, 1], legL: [-8, -1] }),
    call: fp({ lean: 3, head: -6, armR: raise(160, 1), armL: raise(18, -1), legR: [11, 2], legL: [-10, -2] }),
    caught: fp({ lean: 1, head: -3, armR: raise(140, 1), armL: raise(26, -1), legR: [13, 3], legL: [-12, -3] }),
    aim: fp({ lean: 6, head: -4, armR: raise(128, 1), armL: raise(34, -1), legR: [17, 4], legL: [-15, -6] }),
    blasted: fp({ lean: -40, head: 18, armR: raise(126, 1), armL: raise(146, -1), legR: [46, 30], legL: [28, 14] }),
    crash: fp({ lean: -10, head: 14, armR: raise(56, 1), armL: raise(62, -1), legR: [26, 8], legL: [-22, -6] }),
    sit: fp({ lean: -8, head: 20, armR: raise(24, 1), armL: raise(30, -1), legR: [56, 70], legL: [-56, -70] }),
  };
  const brutal = () => {
    const tC = C.chris + 13; // Mjolnir slaps into his hand
    const tS = C.says;
    const tW = C.what;
    const tH = C.steve2;
    const tT = C.time;
    const tB = C.brutalW;
    // ---- Steve
    const sPose = keyed(F, [
      [C.brutal, SP.stand],
      [C.chris + 1, SP.stand],
      [C.chris + 9, SP.call, "out"],
      [tC - 1, SP.call],
      [tC + 2, SP.caught, "snap"],
      [tC + 8, mixPose(SP.caught, SP.call, 0.5)],
      [tW - 2, mixPose(SP.caught, SP.call, 0.4)],
      [tW + 2, SP.aim, "snap"],
      [tH - 1, SP.aim],
      [tH + 2, SP.blasted, "snap"],
      [tT - 1, SP.blasted],
      [tT + 1, SP.crash, "snap"],
      [tT + 9, SP.sit, "in"],
    ]);
    const qf = Math.max(0, Math.min(1, (F - tH) / (tT - tH)));
    const qx = 1 - (1 - qf) ** 1.6;
    const slide = e5((F - tT - 2) / 7);
    const sPos: V3 =
      F < tH ? S0 : F < tT ? [lerp(S0[0], HX, qx), 1.0 * Math.sin(Math.PI * 0.85 * qf), lerp(S0[2], -0.25, qx)] : [HX, 0.45 * (1 - slide), -0.25];
    const J = heroJoints("steveciv", sPose);
    const ha = J.armR.ha;
    const ux = J.armR.tip[0] - ha[0];
    const uy = J.armR.tip[1] - ha[1];
    const ul = Math.hypot(ux, uy) || 1;
    const hand: V3 = add3(sPos, [ha[0], ha[1], 0.08]);
    const head: V3 = add3(hand, [(ux / ul) * 0.43, (uy / ul) * 0.43, 0]);
    const rotHand = Math.atan2(-ux / ul, uy / ul);
    const chest: V3 = add3(sPos, [J.chest[0], J.chest[1], 0.1]);
    const holding = F >= tC && F < tH;
    // ---- Mjolnir: flies in from the storm, spinning, and is knocked out of his hand by the blast
    const tM0 = C.chris + 1;
    const M0: V3 = [3.6, 8.4, -8.5];
    const mjAt = (q: number): V3 => add3(mix3(M0, hand, q * q), [0, 0.9 * Math.sin(Math.PI * q), 0]);
    let mj: { at: V3; rot: number } | null = null;
    if (F >= tM0 && F < tC) {
      const q = (F - tM0) / (tC - tM0);
      mj = { at: mjAt(q), rot: rotHand + (1 - q * q) * 6 * Math.PI };
    } else if (F >= tH) {
      const q = Math.min(1, (F - tH) / 13);
      const from: V3 = add3(S0, [0.55, 1.9, 0.08]);
      const p = mix3(from, MJ_REST, q);
      const bounce = F >= tH + 13 ? 0.08 * Math.abs(Math.sin((F - tH - 13) * 0.6)) * Math.exp(-(F - tH - 13) / 3) : 0;
      mj = { at: [p[0], p[1] + 1.3 * Math.sin(Math.PI * q) + bounce, p[2]], rot: lerp(rotHand + 0.6, Math.PI, e5(q)) - (1 - q) * 4 * Math.PI };
    }
    // ---- Doom: comes down out of the clouds, shields, blasts, then drops onto Steve
    const desc = e5((F - (tS - 8)) / 18);
    const land = Math.max(0, Math.min(1, (F - (tB - 14)) / 14)) ** 2;
    const dAt: V3 = F < tB - 14 ? mix3([DD[0] + 0.6, 9.5, DD[2] - 1.5], DD, desc) : mix3(DD, DL, land);
    const armL = track(F, [[C.brutal, 30], [tW - 4, 30], [tW, 62, "out"], [tH - 5, 62], [tH - 1, 52, "snap"], [tH + 10, 52], [tH + 20, 24, "io"], [tB - 1, 24], [tB + 5, 72, "out"]]);
    const foreL = track(F, [[C.brutal, 12], [tW - 4, 12], [tW, 30, "out"], [tH - 5, 30], [tH - 1, 2, "snap"], [tH + 10, 2], [tH + 20, 16, "io"], [tB + 5, 18]]);
    const armR = track(F, [[C.brutal, 30], [tW - 4, 30], [tW, 62, "out"], [tH - 5, 62], [tH, 30, "io"], [tB - 1, 26], [tB + 5, 36, "out"]]);
    const foreR = track(F, [[C.brutal, 12], [tW - 4, 12], [tW, 30, "out"], [tH - 5, 30], [tH, 14], [tB + 5, 20]]);
    const dHandL = dHand(dAt, -1, armL, foreL, 0.62, DSF);
    const squash: [number, number] = F >= tB ? [1 + 0.07 * hit(tB, 4), 1 - 0.1 * hit(tB, 4)] : [1, 1];
    // the force bubble round Doom while Steve's lightning hits it
    const bubK = e5((F - (tW - 2)) / 5) * (1 - e5((F - (tH - 3)) / 4));
    const bubC: V3 = add3(dAt, [0, 1.45 * DSF, 0]);
    const bubR = 1.25 * DSF;
    const toS = [head[0] - bubC[0], head[1] - bubC[1], head[2] - bubC[2]];
    const tl = Math.hypot(toS[0], toS[1], toS[2]) || 1;
    const bubHit: V3 = add3(bubC, [(toS[0] / tl) * bubR, (toS[1] / tl) * bubR, (toS[2] / tl) * bubR]);
    const zap = F >= tW + 1 && F < tH - 3;
    BUBBLE.uniforms.uK.value = bubK * (0.9 + (zap ? 0.5 + 0.3 * Math.sin(F * 2.3) : 0));
    BUBBLE_WIRE.uniforms.uK.value = bubK * (0.35 + (zap ? 0.4 : 0));
    // ---- light, flashes, shakes
    const skyFlash = 0.7 * hit(tC, 4) + 1.1 * hit(tS, 5) + 0.25 * (zap ? 0.5 + 0.5 * Math.sin(F * 1.7) : 0) + 0.9 * hit(tB, 6);
    const shk = addShake(addShake(addShake(shake(F, tC, { amp: 4, dur: 7, seed: "b0" }), shake(F, tS, { amp: 5, dur: 8, seed: "b1" })), addShake(shake(F, tH, { amp: 8, dur: 9, seed: "b2" }), shake(F, tT, { amp: 12, dur: 11, seed: "b3" }))), shake(F, tB, { amp: 10, dur: 11, seed: "b4" }));
    // ---- the camera: low on Steve as the hammer comes, a crane back that finds Doom in the sky, then after Steve to the truck
    const cam = orbCam(F, [
      { f: C.brutal, at: add3(S0, [0.25, 1.4, 0]), yaw: 14, dist: 4.5, h: -0.55, roll: 2 },
      { f: tC - 2, at: add3(S0, [0.3, 1.55, 0]), yaw: 9, dist: 4.1, h: -0.5, roll: 1 },
      { f: tS - 4, at: add3(S0, [0.32, 1.6, 0]), yaw: 6, dist: 3.95, h: -0.48, roll: 0.5 },
      { f: tW + 8, at: [1.15, 2.85, -0.9], yaw: -6, dist: 7.8, h: -0.85, roll: -1.5 },
      { f: tH, at: [1.1, 2.8, -0.9], yaw: -8, dist: 7.5, h: -0.85, roll: -1.5 },
      { f: tT, at: [-1.3, 1.5, -0.4], yaw: -12, dist: 6.9, h: -0.55, roll: 1.5 },
      { f: tB - 2, at: [-1.4, 2.4, -0.6], yaw: -16, dist: 7.2, h: -0.9, roll: 1 },
      { f: C.loki + 16, at: [-1.38, 2.45, -0.6], yaw: -19, dist: 6.7, h: -0.95, roll: 2 },
    ]);
    const pos = cam.position;
    const focusAt = F < tS ? S0 : F < tT ? mix3(S0, dAt, 0.4) : mix3([HX, 0, -0.25], dAt, 0.5);
    const focus = Math.hypot(pos[0] - focusAt[0], pos[1] - 1.6, pos[2] - focusAt[2]);
    const sMood: Partial<HeroProps> = F < tC ? { mood: "angry" } : F < tH ? { mood: "angry", expr: "grit" } : { mood: "sad", expr: "pain" };
    const charge = F >= tS && F < tH ? 0.5 + 0.5 * hit(tS, 6) : 0;
    return (
      <>
        <CineStage sky="#0A0C12" exposure={1.05} bloom={0.75} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[16, 70]} fogColor="#3A4250" lens={{ focus, blur: 3.5, k: 1.0, far: 0.15 }} flash={0.06 * hit(tC, 3) + 0.1 * hit(tS, 4) + 0.1 * hit(tB, 4)} flashColor="#DDEBFF" punch={easePunch(F, tT - 1, 0.035) * easePunch(F, tB - 1, 0.03)} shake={shk}>
          <Farm frame={F} warm={0.4} storm flash={skyFlash} truck={{ at: TRUCK, ry: Math.PI / 2, jolt: hit(tT, 5) }} />
          {/* storm clouds low over the field */}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Puff key={`cl${i}`} at={[-7 + i * 3.2 + Math.sin(F * 0.01 + i) * 0.6, 9 + (i % 2) * 1.6, -9 - (i % 3) * 3]} size={7} color="#1C2028" k={0.7} />
          ))}
          {man("steveciv", sPos, { pose: sPose, item: holding, ...sMood, glow: 0.2 + 0.8 * charge, wind: 0.3, frame: f2 })}
          {DM({ armL, foreL, armR, foreR, eyeGlow: 0.55 + 0.4 * hit(tH, 6) + 0.6 * hit(tB, 8), magic: F >= tB ? e5((F - tB) / 6) : 0, wind: 0.4 + 0.6 * (1 - desc) + 0.5 * hit(tB, 8), squash }, dAt, DSF)}
          {/* Mjolnir in flight: spinning in, a streak of lightning behind it */}
          {mj ? <Mjolnir position={mj.at} rotation={mj.rot} boil={boil} /> : null}
          {F >= tM0 && F < tC
            ? [1, 2, 3, 4, 5].map((i) => {
                const q = Math.max(0, (F - tM0) / (tC - tM0) - i * 0.045);
                return <Flare key={`mt${i}`} at={mjAt(q)} size={0.5 - i * 0.07} color="#BFE4FF" power={2} k={0.8} />;
              })
            : null}
          <Impact frame={f2} start={tC} at={head} size={0.45} color="#E8F6FF" hot="#7FC8FF" life={9} rays={10} sparks={8} />
          {/* "says": lightning from the storm into the hammer */}
          {F >= tS && F < tS + 8 ? <Bolt3D from={add3(head, [1.4, 9, -4])} to={head} seed={`sk-${f2}`} color="#CFEAFF" radius={0.09} jag={0.08} /> : null}
          {holding && F >= tS ? <Flare at={head} size={0.8 + 0.5 * hit(tS, 6) + 0.15 * Math.sin(F * 1.9)} color="#A8DCFF" power={2.4} k={0.8} /> : null}
          {holding && F >= tS ? <pointLight position={add3(head, [0, 0, 0.6])} color="#A8DCFF" intensity={10 + 20 * hit(tS, 6)} distance={6} decay={1.5} /> : null}
          {/* "what": he throws it at Doom, and it breaks on a green force bubble */}
          {bubK > 0.01 ? (
            <group position={bubC} scale={bubR * (0.92 + 0.08 * bubK)}>
              <mesh geometry={BUBBLE_GEO} material={BUBBLE} />
              <mesh geometry={BUBBLE_GEO} material={BUBBLE_WIRE} scale={1.01} />
            </group>
          ) : null}
          {zap ? <Bolt3D from={head} to={bubHit} seed={`zp-${f2}`} color="#CFEAFF" radius={0.07} jag={0.1} /> : null}
          {zap ? <Flare at={bubHit} size={1.0 + 0.3 * Math.sin(F * 2.1)} color="#E8FFE0" power={2.4} k={0.85} /> : null}
          {zap ? <pointLight position={bubHit} color={GREEN} intensity={18} distance={7} decay={1.5} /> : null}
          <Impact frame={f2} start={tW + 1} at={bubHit} size={0.55} color="#E8FFE0" hot={GREEN} life={10} rays={12} sparks={10} />
          {/* "Steve": Doom's blast, straight down into his chest */}
          {F >= tH - 6 && F < tH + 4 ? <Flare at={dHandL} size={0.7 + 0.25 * (F - tH + 6)} color={GREEN} power={2.6} k={0.85} /> : null}
          {F >= tH - 1 && F < tH + 5 ? <Bolt3D from={dHandL} to={add3(S0, [0.05, 1.55, 0.1])} seed={`bl-${f2}`} color={GREEN} radius={0.13} jag={0.05} /> : null}
          <Impact frame={f2} start={tH} at={F < tH + 2 ? chest : add3(S0, [0.05, 1.55, 0.1])} size={0.6} color="#D8FFC8" hot={GREEN} life={11} rays={14} sparks={12} />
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
          {F >= tH + 13 && F < tH + 24 ? <Puff at={[MJ_REST[0], 0.15, MJ_REST[2]]} size={0.6 + 0.08 * (F - tH - 13)} color="#8A8478" k={0.5 * (1 - (F - tH - 13) / 11)} /> : null}
          {/* "brutal": Doom drops in front of him; the ground cracks green, and his hand fills with fire */}
          <Impact frame={f2} start={tB} at={[DL[0], 0.2, DL[2] + 0.3]} size={0.9} color="#D8FFC8" hot={GREEN} life={12} rays={16} sparks={14} squashY={0.45} />
          <FireRing c={[DL[0], 0, DL[2]]} r={0.6 + 2.4 * e5((F - tB) / 12)} k={F >= tB ? 1.2 * (1 - e5((F - tB - 4) / 14)) : 0} frame={F} />
          {F >= tB ? <Flare at={dHandL} size={0.9 + 0.2 * Math.sin(F * 1.1)} color={GREEN} power={2.4} k={0.8 * e5((F - tB) / 6)} /> : null}
          {F >= tB ? <pointLight position={add3(dHandL, [0, 0, 0.8])} color={GREEN} intensity={9 * e5((F - tB) / 6)} distance={6} decay={1.5} /> : null}
          {/* lightning far off in the clouds on the big beats */}
          {F >= tC && F < tC + 5 ? <Bolt3D from={[-6, 14, -20]} to={[-4.5, 2, -22]} seed={`f1-${f2}`} color="#DDEBFF" radius={0.12} jag={0.09} /> : null}
          {F >= tB && F < tB + 6 ? <Bolt3D from={[5, 15, -18]} to={[3.5, 1, -20]} seed={`f2-${f2}`} color="#DDEBFF" radius={0.14} jag={0.09} /> : null}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#E8F6FF" inner={420} count={18} thickness={1.2} opacity={0.5 * hit(tH, 6) + 0.5 * hit(tB, 7)} />
        <ActionWord text="WHAM!" x={w * 0.3} y={h * 0.2} start={tT} duration={16} size={180} rotate={-7} color="#FFD84A" />
        <Caption lines={["CHRIS EVANS", "SAYS..."]} start={C.chris - 2} end={tW - 2} y={0.5} size={104} highlight="#A8DCFF" />
        <Caption lines={["WHAT THEY DO", "TO *STEVE*"]} start={tW - 2} end={tT + 3} y={0.5} size={104} highlight="#A8DCFF" />
        <Caption lines={["IS *BRUTAL*"]} start={tB - 6} end={C.loki + 10} y={0.5} size={132} highlight="#FF3A3A" />
      </>
    );
  };

  const rest = () => <AbsoluteFill style={{ background: "#000" }} />;
  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.steve - 4, push: "left", render: steveHome },
    { from: C.brutal, push: "down", render: brutal },
    { from: C.loki, push: "left", render: rest },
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
