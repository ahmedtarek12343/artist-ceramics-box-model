import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { Stick, StickProps } from "../characters/Stick";
import { Casts, CineStage, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Earth, Stars } from "../comic3d/env/MoonSet";
import { WarZone } from "../comic3d/env/WarZone";
import { Ribbon } from "../comic3d/InkShape";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ellipse } from "../comic3d/shapes";
import { addShake, boilStep, clamp01, lerp, onTwos, shake, smooth01, spr } from "../comic3d/timing";
import timeline from "../data/emperor.timeline.json";
import { keyed, track } from "./armyPoses";
import { Impact, Shard } from "./fightFx";
import { FRONT } from "./supermanPoses";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const EMPEROR_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const DEG = Math.PI / 180;
const PURP = "#B040FF";
const PURP_HOT = "#F2B8FF";
const DOOMG = "#9CFF5A";
const GOLD = "#FFD23C";

const STAND: Pose = { view: 0, armR: [12, 6], armL: [-12, -6], legR: [7, 1], legL: [-7, -1] };
const FIST_UP: Pose = { view: 0, head: -6, armR: [166, 176], armL: [-16, -8], legR: [9, 2], legL: [-9, -2] };
const OPEN: Pose = { view: 0, head: -4, armR: [72, 96], armL: [-72, -96], legR: [9, 2], legL: [-9, -2] };
const HAND_OUT: Pose = { view: 0, armR: [84, 98], armL: [-14, -6], legR: [8, 1], legL: [-8, -1] };
const BOUND: Pose = { view: 0, head: 10, armR: [14, -22], armL: [-14, 22], legR: [5, 0], legL: [-5, 0] };
const BOW: Pose = { view: 0, head: 24, armR: [8, 2], armL: [-8, -2], legR: [6, 0], legL: [-6, 0] };
const SHRUG: Pose = { view: 0, head: -4, armR: [44, 120], armL: [-44, -120], legR: [8, 1], legL: [-8, -1] };
const SPREAD: Pose = { view: 0, head: -8, armR: [118, 130], armL: [-118, -130], legR: [14, 6], legL: [-14, -6] };
const PUNCH: Pose = { view: 0, lean: 0, head: -4, armR: [92, 92], armL: [-40, -110], legR: [22, 40], legL: [-6, 20] };
const COCK: Pose = { view: 0, lean: 0, head: -2, armR: [40, 150], armL: [-50, -100], legR: [26, 50], legL: [-4, 30] };

/** Camera on a circle round a point. */
const orb = (c: V3, deg: number, R: number, y: number, fov = 50, roll = 0): CameraShot => ({ position: [c[0] + Math.sin(deg * DEG) * R, y, c[2] + Math.cos(deg * DEG) * R], lookAt: c, fov, roll });
const hot = (col: string, k: number) => new THREE.Color(col).multiplyScalar(k);

// ================================================================== sets
/** Key, rim and fill: the same three lights everywhere, coloured per place. */
const Lights: React.FC<{ keyAt?: V3; keyColor?: string; keyPower?: number; rim?: V3; rimColor?: string; rimPower?: number; sky?: string; ground?: string; fill?: number; shadows?: boolean }> = ({
  keyAt = [5, 9, 8],
  keyColor = "#FFF2E0",
  keyPower = 3,
  rim = [-7, 5, -8],
  rimColor = "#8A6AFF",
  rimPower = 2,
  sky = "#3A4A7E",
  ground = "#2A2430",
  fill = 0.8,
  shadows = true,
}) => (
  <>
    <hemisphereLight args={[sky, ground, fill]} />
    <directionalLight position={keyAt} intensity={keyPower} color={keyColor} castShadow={shadows} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
      <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 60]} />
    </directionalLight>
    <directionalLight position={rim} intensity={rimPower} color={rimColor} />
  </>
);

/** Purple mind control spreading over a sphere from one pole: a glowing cap and its bright edge. */
const Veil: React.FC<{ r: number; cover: number; k: number; tilt?: V3 }> = ({ r, cover, k, tilt = [0.5, 0, 0.3] }) => {
  const th = Math.max(0.002, Math.min(Math.PI, cover * Math.PI));
  const q = Math.round(th * 300);
  const cap = useMemo(() => new THREE.SphereGeometry(1, 72, 48, 0, Math.PI * 2, 0, q / 300), [q]);
  const ring = useMemo(() => new THREE.TorusGeometry(Math.max(0.01, Math.sin(q / 300)), 0.012, 6, 160), [q]);
  if (k <= 0.001 || cover <= 0.001) return null;
  return (
    <group rotation={tilt} scale={r * 1.012}>
      <mesh geometry={cap}>
        <meshBasicMaterial color="#6A18C0" transparent opacity={0.5 * k} depthWrite={false} />
      </mesh>
      {cover < 0.995 ? (
        <mesh geometry={ring} position={[0, Math.cos(q / 300), 0]} rotation={[Math.PI / 2, 0, 0]}>
          <meshBasicMaterial color={hot(PURP_HOT, 3)} transparent opacity={k} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
};

/** A ring running out over a sphere from its top: a shock of power across the world. */
const SurfaceRing: React.FC<{ r: number; frame: number; start: number; life?: number; color?: string; tilt?: V3 }> = ({ r, frame, start, life = 26, color = PURP_HOT, tilt = [0, 0, 0] }) => {
  const q = (frame - start) / life;
  const th = clamp01(q) * Math.PI * 0.62 + 0.02;
  const k = Math.round(th * 200);
  const geo = useMemo(() => new THREE.TorusGeometry(Math.sin(k / 200), 0.02, 6, 160), [k]);
  if (q < 0 || q > 1) return null;
  return (
    <group rotation={tilt} scale={r * 1.015}>
      <mesh geometry={geo} position={[0, Math.cos(k / 200), 0]} rotation={[Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color={hot(color, 4)} transparent opacity={(1 - q) ** 0.7} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** War flashes on the face of the world. */
const WarFlashes: React.FC<{ at: V3; r: number; frame: number; k: number; count?: number }> = ({ at, r, frame, k, count = 16 }) => {
  if (k <= 0) return null;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const rr = (s: string) => random(`wf-${s}-${i}`);
        const a = (rr("a") - 0.5) * 2.4;
        const b = 0.15 + rr("b") * 1.1;
        const d: V3 = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
        const per = 10 + Math.floor(rr("p") * 14);
        const ph = (frame + Math.floor(rr("o") * per)) % per;
        const on = ph < 5 ? 1 - ph / 5 : 0;
        if (on <= 0) return null;
        return <Flare key={i} at={[at[0] + d[0] * r * 1.01, at[1] + d[1] * r * 1.01, at[2] + d[2] * r * 1.01]} size={(0.35 + 0.5 * rr("s")) * (r / 6)} color={i % 3 ? "#FF8A3A" : "#FFD27A"} power={4} k={k * on} />;
      })}
    </>
  );
};

/** Space: the stars, the sun from the upper left and a purple rim light. */
const Space: React.FC<{ purple?: number }> = ({ purple = 1 }) => (
  <>
    <Stars />
    <ambientLight intensity={0.12} />
    <hemisphereLight args={["#3A4A8E", "#1A1420", 0.55]} />
    <directionalLight position={[-6, 8, 10]} intensity={3.4} color="#FFF4E6" />
    <directionalLight position={[8, 3, -6]} intensity={2.2 * purple} color="#B070FF" />
  </>
);

/** Doom's island fortress at night: a stone terrace over the sea, towers with green banners, the moon. */
const Fortress: React.FC<{ frame: number }> = ({ frame }) => {
  const stone = "#4A4E5C";
  const stoneD = "#30333E";
  const green = "#1F6A3A";
  const merlons = Array.from({ length: 13 }, (_, i) => -9 + i * 1.5);
  return (
    <>
      <Stars />
      <Lights keyAt={[4, 9, 9]} keyColor="#DDE4FF" keyPower={2.4} rim={[-6, 6, -9]} rimColor="#7A9AFF" rimPower={2.6} sky="#3A4A8E" ground="#1A1820" fill={0.7} />
      {/* the moon */}
      <mesh position={[-14, 22, -70]}>
        <sphereGeometry args={[5, 32, 24]} />
        <meshBasicMaterial color={hot("#F4F0D8", 1.6)} toneMapped={false} />
      </mesh>
      <Flare at={[-14, 22, -69]} size={26} color="#A8B8FF" power={1.2} k={0.4} />
      {/* the sea, far below */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -9, -60]}>
        <planeGeometry args={[400, 200]} />
        <meshStandardMaterial color="#0C1A36" roughness={0.25} metalness={0.4} />
      </mesh>
      {/* moonlight on the water */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-8 + 0.6 * Math.sin(frame * 0.05 + i), -8.95, -30 - i * 4.5]}>
          <planeGeometry args={[3 - i * 0.2 + 0.4 * Math.sin(frame * 0.08 + i * 2), 0.18]} />
          <meshBasicMaterial color={hot("#C8D4FF", 1.2)} toneMapped={false} transparent opacity={0.55} />
        </mesh>
      ))}
      {/* the rock under the castle */}
      <mesh position={[0, -6, -4]} scale={[14, 6, 9]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#2A2A30" roughness={1} flatShading />
      </mesh>
      {/* the terrace */}
      <mesh position={[0, -0.3, -1]} receiveShadow>
        <boxGeometry args={[20, 0.6, 12]} />
        <meshStandardMaterial color={stone} roughness={0.9} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} position={[-9 + i * 2, 0.005, -1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.04, 12]} />
          <meshBasicMaterial color={stoneD} />
        </mesh>
      ))}
      {/* the parapet behind them, with merlons */}
      <mesh position={[0, 0.5, -4.6]} castShadow receiveShadow>
        <boxGeometry args={[20, 1.0, 0.6]} />
        <meshStandardMaterial color={stone} roughness={0.9} />
      </mesh>
      {merlons.map((x) => (
        <mesh key={x} position={[x, 1.3, -4.6]} castShadow>
          <boxGeometry args={[0.8, 0.6, 0.6]} />
          <meshStandardMaterial color={stone} roughness={0.9} />
        </mesh>
      ))}
      {/* the keep's towers, left and right, far back */}
      {[
        [-7.5, -11, 2.4, 13],
        [8.5, -14, 2.0, 11],
        [2.5, -26, 2.8, 17],
      ].map(([x, z, r, hgt], i) => (
        <group key={i} position={[x, -2, z]}>
          <mesh position={[0, hgt / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[r, r * 1.08, hgt, 20]} />
            <meshStandardMaterial color={i === 2 ? "#3A3E4C" : stone} roughness={0.9} />
          </mesh>
          <mesh position={[0, hgt + r * 0.9, 0]}>
            <coneGeometry args={[r * 1.25, r * 1.9, 20]} />
            <meshStandardMaterial color={green} roughness={0.7} />
          </mesh>
          {/* lit windows */}
          {[0.35, 0.6, 0.8].map((t, j) => (
            <mesh key={j} position={[Math.sin(j * 1.3) * r * 0.5, hgt * t, r * 0.98]}>
              <planeGeometry args={[0.35, 0.7]} />
              <meshBasicMaterial color={hot("#7DFF8A", 2)} toneMapped={false} />
            </mesh>
          ))}
          {/* a long green banner */}
          <mesh position={[0, hgt * 0.62, r * 1.02]}>
            <planeGeometry args={[r * 0.7, hgt * 0.5]} />
            <meshStandardMaterial color="#2FA24A" roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {/* two braziers */}
      {[-3.4, 3.4].map((x) => (
        <group key={x} position={[x, 0, -3.6]}>
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.18, 1.2, 12]} />
            <meshStandardMaterial color="#22242C" roughness={0.6} metalness={0.6} />
          </mesh>
          <Flare at={[0, 1.4 + 0.05 * Math.sin(frame * 0.7 + x), 0]} size={1.1 + 0.15 * Math.sin(frame * 0.9 + x)} color="#7DFF5A" power={3} k={0.8} />
          <pointLight position={[0, 1.6, 0.2]} color="#7DFF5A" intensity={9} distance={9} decay={1.6} />
        </group>
      ))}
    </>
  );
};

/** The chamber under the fortress: a round dark room, machines round the walls, the crystal in the middle. */
const Chamber: React.FC<{ frame: number; glow: number }> = ({ frame, glow }) => (
  <>
    <Lights keyAt={[4, 10, 7]} keyColor="#E8E0FF" keyPower={1.6} rim={[-5, 6, -6]} rimColor="#B070FF" rimPower={2.4} sky="#3A2A6A" ground="#120E1A" fill={0.6} />
    <pointLight position={[0, 3.6, 0.6]} color={PURP} intensity={60 * glow} distance={22} decay={1.6} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <circleGeometry args={[14, 64]} />
      <meshStandardMaterial color="#26222E" roughness={0.5} metalness={0.3} />
    </mesh>
    {/* rings cut in the floor */}
    {[2.2, 3.4, 5].map((r) => (
      <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[r, r + 0.06, 80]} />
        <meshBasicMaterial color={hot(PURP, 0.6 + 1.4 * glow)} toneMapped={false} />
      </mesh>
    ))}
    {/* the pedestal */}
    <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[1.5, 1.8, 0.7, 24]} />
      <meshStandardMaterial color="#3A3646" roughness={0.6} metalness={0.5} />
    </mesh>
    {/* walls */}
    <mesh position={[0, 6, 0]}>
      <cylinderGeometry args={[12, 12, 14, 48, 1, true]} />
      <meshStandardMaterial color="#1C1824" roughness={0.9} side={THREE.BackSide} />
    </mesh>
    {/* machines and pipes round the wall */}
    {Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const x = Math.sin(a) * 10.6;
      const z = Math.cos(a) * 10.6;
      return (
        <group key={i} position={[x, 0, z]} rotation={[0, a, 0]}>
          <mesh position={[0, 3, 0]} castShadow>
            <boxGeometry args={[1.6, 6, 1.2]} />
            <meshStandardMaterial color="#2E3A34" roughness={0.6} metalness={0.5} />
          </mesh>
          {[1.2, 2.4, 3.6, 4.8].map((y, j) => (
            <mesh key={j} position={[0, y, -0.62]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.1, 0.22]} />
              <meshBasicMaterial color={hot((i + j + Math.floor(frame / 8)) % 3 ? "#5AFF7A" : "#2A8A3A", 1.6)} toneMapped={false} />
            </mesh>
          ))}
        </group>
      );
    })}
    {/* cables from the crystal to the machines */}
    {Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2 + 0.9;
      const pts: V3[] = Array.from({ length: 7 }, (_, j) => {
        const q = j / 6;
        return [Math.sin(a) * lerp(1.3, 10, q), 0.15 + 0.4 * Math.sin(Math.PI * q) * 0, Math.cos(a) * lerp(1.3, 10, q)];
      });
      return <Bolt3D key={i} seed={`cab${i}`} from={pts[0]} to={pts[6]} color="#2A2E3A" radius={0.09} segments={2} jag={0} outlineWidth={0.02} />;
    })}
  </>
);

/** The giant crystal round the Purple Man: see-through, glowing from inside. */
const Crystal: React.FC<{ at: V3; grow: number; glow: number; crack?: number; frame: number }> = ({ at, grow, glow, crack = 0, frame }) => {
  if (grow <= 0.001) return null;
  return (
    <group position={at}>
      <mesh scale={[1.55, 3.1 * grow, 1.55]} rotation={[0, 0.4, 0]}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#C070FF" emissive={PURP} emissiveIntensity={0.25 + 0.5 * glow} transparent opacity={0.46} roughness={0.15} metalness={0.1} flatShading depthWrite={false} />
      </mesh>
      <mesh scale={[1.58, 3.15 * grow, 1.58]} rotation={[0, 0.4, 0]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={hot(PURP_HOT, 1.4 + 1.4 * glow)} wireframe toneMapped={false} transparent opacity={0.7} />
      </mesh>
      <Flare at={[0, 0, 0.4]} size={2.2 + 1.6 * glow + 0.2 * Math.sin(frame * 0.3)} color={PURP} power={2} k={0.35 + 0.4 * glow} />
      {crack > 0
        ? Array.from({ length: 9 }, (_, i) => {
            const a0 = random(`ck-a-${i}`) * Math.PI * 2;
            const len = (0.6 + 1.5 * random(`ck-l-${i}`)) * crack;
            const pts: [number, number][] = Array.from({ length: 6 }, (_, j) => {
              const q = j / 5;
              const a = a0 + 0.5 * (random(`ck-j-${i}-${j}`) - 0.5);
              return [0.9 + Math.cos(a) * len * q, 0.2 + Math.sin(a) * len * q * 1.6];
            });
            return <Ribbon key={i} pts={pts} width={(q) => 0.05 * (1 - q) + 0.01} color="#FFFFFF" z={1.25} seed={`ck${i}`} />;
          })
        : null}
    </group>
  );
};

/** The assembly hall: tiers of desks in an arc, a great green emblem on the wall. */
const HALL_ROWS = 4;
const HALL_SEATS = 7;
const seatAt = (row: number, i: number): V3 => {
  const x = (i - (HALL_SEATS - 1) / 2) * 1.05 + (row % 2 ? 0.5 : 0);
  return [x, 0.55 * row, -(2.6 + 1.5 * row) + 0.07 * x * x];
};
const Hall: React.FC<{ frame: number; glow: number }> = ({ glow }) => (
  <>
    <Lights keyAt={[3, 10, 8]} keyColor="#FFE8D0" keyPower={2.4} rim={[-6, 7, -10]} rimColor="#B070FF" rimPower={1.6 + 1.4 * glow} sky="#5A4A7A" ground="#2A1E1A" fill={0.8} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
      <planeGeometry args={[40, 30]} />
      <meshStandardMaterial color="#5A2A2A" roughness={0.9} />
    </mesh>
    {Array.from({ length: HALL_ROWS }, (_, r) => (
      <mesh key={r} position={[0, 0.55 * r - 0.25, -(2.6 + 1.5 * r) - 0.2]} receiveShadow>
        <boxGeometry args={[14, 0.5, 1.5]} />
        <meshStandardMaterial color="#4A3A34" roughness={0.9} />
      </mesh>
    ))}
    {/* the back wall and the emblem: a globe in laurels, in Doom green */}
    <mesh position={[0, 6, -10.5]} receiveShadow>
      <boxGeometry args={[30, 16, 0.4]} />
      <meshStandardMaterial color="#C8B89A" roughness={0.9} />
    </mesh>
    <mesh position={[0, 7.2, -10.2]}>
      <circleGeometry args={[2.3, 48]} />
      <meshStandardMaterial color="#2FA24A" emissive="#1F6A3A" emissiveIntensity={0.4} roughness={0.5} />
    </mesh>
    <group position={[0, 7.2, -10.15]}>
      <Ribbon pts={ellipse(0, 0, 1.6, 1.6, 40)} closed width={0.07} color="#E8F8E0" seed="gl1" />
      <Ribbon pts={ellipse(0, 0, 0.7, 1.6, 30)} closed width={0.05} color="#E8F8E0" seed="gl2" />
      <Ribbon pts={[[-1.6, 0], [1.6, 0]]} width={0.05} color="#E8F8E0" seed="gl3" />
      <Ribbon pts={[[-1.35, 0.8], [1.35, 0.8]]} width={0.04} color="#E8F8E0" seed="gl4" />
      <Ribbon pts={[[-1.35, -0.8], [1.35, -0.8]]} width={0.04} color="#E8F8E0" seed="gl5" />
      {[-1, 1].map((s) => (
        <Ribbon key={s} pts={Array.from({ length: 12 }, (_, i) => [s * 2.1 * Math.sin(0.3 + i * 0.22), -2.1 * Math.cos(0.3 + i * 0.22)] as [number, number])} width={0.16} color={GOLD} seed={`lau${s}`} />
      ))}
    </group>
    {/* long green banners down the wall */}
    {[-6, 6].map((x) => (
      <mesh key={x} position={[x, 7, -10.2]}>
        <planeGeometry args={[2.2, 9]} />
        <meshStandardMaterial color="#2FA24A" roughness={0.8} />
      </mesh>
    ))}
    {/* the podium */}
    <mesh position={[1.1, 0.55, 2.5]} castShadow receiveShadow>
      <boxGeometry args={[1.5, 1.1, 0.7]} />
      <meshStandardMaterial color="#3A2A24" roughness={0.7} />
    </mesh>
    <mesh position={[1.1, 0.62, 2.86]}>
      <circleGeometry args={[0.3, 24]} />
      <meshStandardMaterial color={GOLD} roughness={0.4} metalness={0.6} />
    </mesh>
    <Flare at={[0, 6, -9]} size={14} color={PURP} power={1.2} k={0.25 * glow} />
  </>
);

/** A city street at night, drowned in purple haze. */
const Street: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    <Lights keyAt={[3, 9, 7]} keyColor="#E8D8FF" keyPower={1.6} rim={[-5, 6, -10]} rimColor="#C070FF" rimPower={2.4} sky="#6A3A9A" ground="#1A1020" fill={0.8} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -20]} receiveShadow>
      <planeGeometry args={[9, 80]} />
      <meshStandardMaterial color="#26222C" roughness={0.6} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[s * 5.5, 0.12, -20]} receiveShadow>
        <planeGeometry args={[2.2, 80]} />
        <meshStandardMaterial color="#4A4652" roughness={0.9} />
      </mesh>
    ))}
    {Array.from({ length: 12 }, (_, i) => (
      <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 4 - i * 5]}>
        <planeGeometry args={[0.12, 2]} />
        <meshBasicMaterial color="#C8B86A" />
      </mesh>
    ))}
    {Array.from({ length: 14 }, (_, i) => {
      const s = i % 2 ? 1 : -1;
      const z = 2 - Math.floor(i / 2) * 7;
      const hgt = 9 + 10 * random(`bh-${i}`);
      const wd = 5.5 + random(`bw-${i}`) * 1.5;
      const col = ["#3A3448", "#4A3A4A", "#2E3446"][i % 3];
      return (
        <group key={i} position={[s * (6.6 + wd / 2), 0, z]}>
          <mesh position={[0, hgt / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wd, hgt, 6.2]} />
            <meshStandardMaterial color={col} roughness={0.9} />
          </mesh>
          {Array.from({ length: Math.floor(hgt / 2.2) }, (_, j) =>
            [-1.6, 1.6].map((dz) =>
              random(`win-${i}-${j}-${dz}`) > 0.45 ? (
                <mesh key={`${j}${dz}`} position={[-s * (wd / 2 + 0.01), 1.6 + j * 2.2, dz]} rotation={[0, -s * Math.PI / 2, 0]}>
                  <planeGeometry args={[1.4, 0.9]} />
                  <meshBasicMaterial color={hot(random(`wc-${i}-${j}-${dz}`) > 0.5 ? "#FFD88A" : "#C8A8FF", 1.4)} toneMapped={false} />
                </mesh>
              ) : null,
            ),
          )}
        </group>
      );
    })}
    {/* a car stopped dead in the road */}
    <group position={[-1.9, 0, -6]} rotation={[0, 0.25, 0]}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[1.8, 0.7, 3.8]} />
        <meshStandardMaterial color="#C83A3A" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, 1.1, -0.2]} castShadow>
        <boxGeometry args={[1.6, 0.5, 2]} />
        <meshStandardMaterial color="#B03030" roughness={0.4} metalness={0.3} />
      </mesh>
      {[-0.6, 0.6].map((x) => (
        <Flare key={x} at={[x, 0.6, 1.95]} size={0.5} color="#FFF2C8" power={3} k={0.8} />
      ))}
    </group>
    {/* drifting haze */}
    {Array.from({ length: 14 }, (_, i) => {
      const r = (s: string) => random(`hz-${s}-${i}`);
      const x = (r("x") - 0.5) * 10 + 0.4 * Math.sin(frame * 0.02 + i);
      const z = -2 - r("z") * 22;
      return <Puff key={i} at={[x, 0.6 + r("y") * 2, z]} size={3 + 3 * r("s")} color="#8A4ACA" k={0.3} />;
    })}
  </>
);

// ================================================================== the video
export const EmperorDoom: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const stage = { sky: "#01020A", exposure: 1.0, bloom: 0.6, bloomRadius: 0.7 };
  const CAP_Y = 0.75;
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} {...p} />;
  const words = (id: string, end: number, emphasis: string[], size = 124, maxWords = 3, a = 0) => <WordCaptions words={W(id, a)} end={end} emphasis={emphasis} y={CAP_Y} highlight={PURP_HOT} size={size} maxWords={maxWords} />;
  /** A hero standing at `at`, scaled, with purple light in his eyes while he is under control. */
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number; mind?: number } = {}) => {
    const { sc = 1, mind = 0, ...rest } = p;
    const pose = (rest.pose ?? STAND) as Pose;
    const J = heroJoints(who, pose);
    const fl = 0.85 + 0.15 * Math.sin(F * 0.8 + at[0]);
    return (
      <React.Fragment key={`${who}-${at.join(",")}`}>
        <Casts>
          <group position={at} scale={sc}>{HR(who, rest)}</group>
        </Casts>
        {mind > 0.01
          ? [-1, 1].map((s) => {
              const e = J.head(s * 0.086, 0.262);
              const fx = rest.facing === -1 ? -e[0] : e[0];
              return <Flare key={s} at={[at[0] + sc * fx, at[1] + sc * e[1], at[2] + 0.12]} size={0.32 * sc * fl} color={PURP} power={4} k={0.85 * mind} />;
            })
          : null}
      </React.Fragment>
    );
  };
  /** An ordinary person (a stick card), purple-eyed while controlled. */
  const person = (key: string, at: V3, p: Partial<StickProps> & { mind?: number } = {}) => {
    const { mind = 0, ...rest } = p;
    const sc = rest.scale ?? 0.7;
    return (
      <React.Fragment key={key}>
        <Stick position={at} scale={sc} boil={boil} eyes={mind > 0.5 ? "wide" : "neutral"} mouth="flat" scarf={false} {...rest} name={key} />
        {mind > 0.01 ? <Flare at={[at[0], at[1] + 2.52 * sc, at[2] + 0.15]} size={0.5 * sc} color={PURP} power={4} k={0.75 * mind} /> : null}
      </React.Fragment>
    );
  };

  // ============================================================ "Doctor Doom once conquered the entire world... and made it better."
  // Doom standing on top of the world, the world glowing purple under him. The last shot runs back into this one.
  const ER = 6;
  const worldShot = (ending: boolean) => () => {
    const t0 = ending ? C.endL : 0;
    // the hook: close on Doom; the ending: from far out, gliding back in to the hook's frame
    let cam: CameraShot;
    let pose: Pose;
    let cover = 1;
    let veilK = 0.9 + 0.1 * Math.sin(F * 0.15);
    let wars = 0;
    let glow = 0.6;
    if (!ending) {
      const p = u(0, C.purple);
      pose = keyed(F, [[0, STAND], [C.conquered - 5, mixPose(STAND, FIST_UP, 0.15), "io"], [C.conquered + 1, FIST_UP, "back"], [C.better - 8, FIST_UP], [C.better, OPEN, "io"]]);
      cam = { position: [lerp(1.4, -0.8, p), lerp(0.7, 0.2, p), lerp(8.2, 9.6, p)], lookAt: [0, lerp(2.2, 2.6, p), 0], fov: 50, roll: lerp(-3, 2, p) };
      glow = 0.6 + 0.4 * hit(C.conquered, 8);
    } else {
      const g = u(C.so - 6, C.end);
      pose = keyed(F, [[t0, STAND], [C.right - 6, STAND], [C.right + 4, mixPose(STAND, OPEN, 0.35), "io"]]);
      const far: CameraShot = { position: [2, 6, 30], lookAt: [0, -2, 0], fov: 50, roll: 4 };
      const near: CameraShot = { position: [1.4, 0.7, 8.2], lookAt: [0, 2.2, 0], fov: 50, roll: -3 };
      const m = (a: number, b: number) => lerp(a, b, g);
      cam = { position: [m(far.position[0], near.position[0]), m(far.position[1], near.position[1]), m(far.position[2], near.position[2])], lookAt: [m(far.lookAt[0], near.lookAt[0]), m(far.lookAt[1], near.lookAt[1]), m(far.lookAt[2], near.lookAt[2])], fov: 50, roll: m(4, -3) };
      cover = u(C.right - 4, C.end);
      veilK = cover;
      wars = 1 - 0.7 * cover;
      glow = 0.6 + 0.4 * u(C.right - 6, C.right);
    }
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: ending ? 0 : 8, k: 1.2, far: 0.2 }} flash={ending ? 0 : 0.35 * hit(C.conquered, 5)} flashColor="#D8A0FF" shake={ending ? [0, 0] : shake(F, C.conquered, { amp: 12, dur: 10, seed: "cq" })}>
          <Space purple={veilK} />
          <Earth at={[0, -ER, 0]} r={ER} sun={[-0.5, 0.6, 0.6]} t={F * 0.0006} spin={F * 0.004} />
          <group position={[0, -ER, 0]}>
            <Veil r={ER} cover={cover} k={veilK} tilt={[0, 0, 0]} />
          </group>
          <group position={[0, -ER, 0]}>
            <SurfaceRing r={ER} frame={F} start={ending ? 99999 : C.conquered} life={30} />
            <SurfaceRing r={ER} frame={F} start={ending ? C.right : C.better} life={34} color={PURP} />
          </group>
          <WarFlashes at={[0, -ER, 0]} r={ER} frame={F} k={wars} count={22} />
          <Flare at={[-30, 26, -80]} size={14} color="#FFF4D8" power={3} k={0.7} />
          {man("doom", [0, 0, 0], { pose, glow, wind: 0.2 + 0.08 * Math.sin(f2 * 0.3), head: 0 })}
          <Flare at={[0, 2.6, -0.6]} size={2.6} color={DOOMG} power={1.5} k={0.25 * glow} />
        </CineStage>
        {!ending ? (
          <>
            <SpeedLines cx={0.5} cy={0.3} seed={f2} color="#FFFFFF" inner={520} count={18} thickness={1.2} opacity={0.5 * hit(C.conquered, 7)} />
            <Caption lines={["DOCTOR DOOM", "*RULED THE WORLD*"]} start={-12} end={C.better - 10} y={CAP_Y} size={122} highlight={PURP_HOT} />
            {words("hook", C.purple, ["better"], 124, 3, 7)}
          </>
        ) : (
          <>
            {F < C.so ? words("end", C.so, ["wars"]) : null}
            <Caption lines={["WERE THE HEROES", "*RIGHT?*"]} start={C.so} end={C.end + 2} y={CAP_Y} size={124} highlight={PURP_HOT} />
          </>
        )}
      </>
    );
  };

  // ============================================================ "He captured the Purple Man, a man who can make anyone obey,"
  const captureShot = () => {
    const p = u(C.purple, C.prism);
    const drag = spr(F, fps, C.purple + 2, { damping: 14, stiffness: 90, mass: 0.9 });
    const PM: V3 = [lerp(3.4, 1.05, drag), 0, 0.3];
    const DM: V3 = [-1.0, 0, -0.2];
    const look = u(C.purpleW - 4, C.purpleW + 6);
    const cmd = u(C.obey - 8, C.obey);
    const pmPose = keyed(F, [[C.purple, BOUND], [C.purpleW - 2, BOUND], [C.purpleW + 6, { ...BOUND, head: -4 }, "io"]]);
    const dmPose = keyed(F, [[C.purple, HAND_OUT], [C.purple + 18, { ...HAND_OUT, armR: [62, 70] }, "io"], [C.obey - 6, { ...HAND_OUT, armR: [62, 70] }], [C.obey + 2, FRONT.proud, "io"]]);
    const JP = heroJoints("purpleman", pmPose);
    const wrist = (k: "armR" | "armL"): V3 => [PM[0] + JP[k].ha[0], PM[1] + JP[k].ha[1], PM[2] + 0.1];
    const JD = heroJoints("doom", dmPose);
    const dHand: V3 = [DM[0] + JD.armR.tip[0], DM[1] + JD.armR.tip[1], DM[2] + 0.1];
    const focus: V3 = [lerp(0, PM[0], cmd * 0.7), lerp(2.0, 2.6, cmd), 0];
    const cam = orb(focus, lerp(-10, 9, p), lerp(7.6, 5.4, cmd), lerp(1.5, 2.1, p), 50, lerp(-3, 3, p));
    return (
      <>
        <CineStage {...stage} sky="#04050E" camera={cam} lens={{ focus: cam.position[2], blur: 10, k: 1.4, far: 0.4 }} flash={0.3 * hit(C.obey, 5)} flashColor="#D8A0FF" shake={shake(F, C.obey, { amp: 9, dur: 9, seed: "ob" })}>
          <Fortress frame={F} />
          {man("doom", DM, { pose: dmPose, glow: 0.55 + 0.45 * hit(C.obey + 1, 10), wind: 0.15 })}
          {man("purpleman", PM, { pose: pmPose, mood: look > 0.5 ? "smirk" : "sad", expr: F >= C.obey - 2 ? "grin" : undefined, glow: 0.5 + 0.5 * cmd })}
          {/* the shackles of green light, and the beam that holds them to Doom's hand */}
          {(["armR", "armL"] as const).map((k) => (
            <React.Fragment key={k}>
              <group position={wrist(k)}>
                <Ribbon pts={ellipse(0, 0, 0.12, 0.06, 16)} closed width={0.04} color="#9CFF5A" seed={`sh${k}`} />
              </group>
              <Flare at={wrist(k)} size={0.6} color={DOOMG} power={3} k={0.6} />
            </React.Fragment>
          ))}
          {F < C.obey ? <Ribbon pts={[[dHand[0], dHand[1]], [(dHand[0] + wrist("armL")[0]) / 2, Math.min(dHand[1], wrist("armL")[1]) - 0.15 + 0.04 * Math.sin(F * 0.7)], [wrist("armL")[0], wrist("armL")[1]]]} width={0.035} color="#C8FF9A" z={0.12} seed="leash" /> : null}
          {/* "obey": his power rolls out of him... and does nothing to Doom */}
          {[0, 6, 12].map((d) => (
            <PurpleRing key={d} frame={F} start={C.obey - 2 + d} at={[PM[0], 2.5, -0.3]} size={1.3 + d * 0.1} life={18} />
          ))}
          <Flare at={[PM[0], 2.4, -0.4]} size={3 + 2 * cmd} color={PURP} power={1.6} k={0.15 + 0.45 * cmd} />
        </CineStage>
        {words("purple", C.prism, ["purple", "obey"])}
      </>
    );
  };

  // ============================================================ "and locked him inside a giant crystal..."
  const CRY: V3 = [0, 3.5, 0];
  const crystalShot = () => {
    const grow = spr(F, fps, C.locked, { damping: 13, stiffness: 110, mass: 0.8 });
    const build = u(C.crystal + 8, C.power);
    const up = u(C.crystal - 6, C.crystal + 16);
    const cam: CameraShot = { position: [lerp(0.8, 2.2, up), lerp(3.0, 1.4, up), lerp(7.4, 11.5, up)], lookAt: [0, lerp(3.4, 3.9, up), 0], fov: 50, roll: lerp(2, -3, up) };
    const pm: Pose = keyed(F, [[C.prism, BOUND], [C.locked + 4, SPREAD, "back"]]);
    return (
      <>
        <CineStage {...stage} sky="#06040C" camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 9, k: 1.4, far: 0.3 }} flash={0.35 * hit(C.locked + 2, 5)} flashColor="#E0B0FF" shake={addShake(shake(F, C.locked + 2, { amp: 8, dur: 8, seed: "lk" }), build > 0 ? [(random(`bx-${F}`) - 0.5) * 4 * build, (random(`by-${F}`) - 0.5) * 4 * build] : [0, 0])}>
          <Chamber frame={F} glow={0.3 + 0.7 * build + 0.3 * grow} />
          {man("purpleman", [0, CRY[1] - 1.25, CRY[2]], { pose: pm, sc: 0.8, glow: 1, expr: F >= C.locked ? "pain" : undefined, mood: "angry", mind: 0 })}
          <Crystal at={CRY} grow={grow} glow={build} frame={F} />
          {man("doom", [2.4, 0, 2.2], { pose: FRONT.proud, facing: -1, glow: 0.6 + 0.3 * build, wind: 0.12 })}
          {build > 0.05
            ? [0, 1, 2, 3].map((i) => {
                const a = random(`cb-${Math.floor(F / 3)}-${i}`) * Math.PI * 2;
                return <Bolt3D key={i} seed={`cb-${Math.floor(F / 3)}-${i}`} from={[CRY[0], CRY[1], 0.3]} to={[Math.cos(a) * (2.2 + 2 * build), CRY[1] + Math.sin(a) * (2.4 + 2 * build), 0.4]} color={PURP_HOT} radius={0.035} segments={7} jag={0.25} outlineWidth={0.012} />;
              })
            : null}
        </CineStage>
        {words("prism", C.power, ["crystal"])}
      </>
    );
  };

  // ============================================================ "...that pushed his power across the whole planet."
  const waveShot = () => {
    const p = u(C.power - 2, C.vote);
    const cover = u(C.power, C.vote - 4);
    const cam: CameraShot = { position: [lerp(-2, 2, p), lerp(3, 1.5, p), lerp(17, 15.5, p)], lookAt: [0, 0, 0], fov: 50, roll: lerp(-4, 2, p) };
    const tilt: V3 = [0.9, 0, 0.7];
    return (
      <>
        <CineStage {...stage} camera={cam} flash={0.5 * hit(C.power - 2, 5)} flashColor="#E0B0FF" shake={shake(F, C.power - 2, { amp: 14, dur: 12, seed: "pw" })}>
          <Space purple={cover} />
          <Earth at={[0, 0, 0]} r={4.2} sun={[-0.5, 0.6, 0.6]} t={F * 0.0006} spin={F * 0.004} />
          <Veil r={4.2} cover={cover} k={0.6 + 0.4 * cover} tilt={tilt} />
          {/* where it starts: a point of light on the surface */}
          <Flare at={[Math.sin(0.7) * -4.3 * Math.cos(0.9) + 0.0, Math.cos(0.9) * 4.3 * Math.cos(0.7), Math.sin(0.9) * 4.3]} size={1.6 + 1.2 * hit(C.power, 8)} color={PURP_HOT} power={4} k={0.8} />
        </CineStage>
        {words("prism", C.vote, ["planet"], 124, 3, 7)}
      </>
    );
  };

  // ============================================================ "The world voted Doom its Emperor. Every single vote."
  const voteShot = () => {
    const p = u(C.vote, C.peace);
    const raise = (row: number, i: number) => spr(F, fps, C.every - 2 + ((row * 3 + i) % 4), { damping: 12, stiffness: 150, mass: 0.6 });
    const cam: CameraShot = { position: [lerp(-1.6, 0.2, p), lerp(2.6, 2.2, p), lerp(10.5, 9.2, p)], lookAt: [lerp(-0.3, 0.1, p), 2.2, -2], fov: 50, roll: lerp(-2, 2, p) };
    const tops = ["#2E3A5A", "#3A3A44", "#5A4A3A", "#2E4A3A", "#4A2E3A", "#3A4A6A"];
    const crown = u(C.emperor - 4, C.emperor + 4);
    return (
      <>
        <CineStage {...stage} sky="#1A1020" camera={cam} lens={{ focus: 7.5, blur: 8, k: 1.2, far: 0.4 }} flash={0.2 * hit(C.every, 5)} flashColor="#E0B0FF">
          <Hall frame={F} glow={1} />
          {Array.from({ length: HALL_ROWS }, (_, r) =>
            Array.from({ length: HALL_SEATS }, (_, i) => {
              const at = seatAt(r, i);
              const k = raise(r, i);
              const key = `d${r}-${i}`;
              const sw = 0.04 * Math.sin(F * 0.05 + r + i);
              return (
                <React.Fragment key={key}>
                  {person(key, at, { scale: 0.62, top: tops[(r * 7 + i) % tops.length], skin: ["#E9B48A", "#C8946A", "#8A5A3A", "#F0C8A0"][(r + i) % 4], hair: ["#1A1412", "#4A3020", "#B8B0A8"][(r * 2 + i) % 3], mind: 1, armR: [lerp(10, 165, k), lerp(0, 0.1, k)], armL: [8, 0], tilt: 3 * Math.sin(F * 0.04 + i), lean: sw * 20 })}
                  <mesh position={[at[0], at[1] + 0.42, at[2] + 0.42]} castShadow receiveShadow>
                    <boxGeometry args={[0.9, 0.84, 0.36]} />
                    <meshStandardMaterial color="#6A4A3A" roughness={0.8} />
                  </mesh>
                </React.Fragment>
              );
            }),
          )}
          {man("doom", [1.15, 0, 2.0], { pose: keyed(F, [[C.vote, FRONT.proud], [C.emperor - 4, FRONT.proud], [C.emperor + 2, FIST_UP, "back"], [C.single + 6, FIST_UP], [C.peace, OPEN, "io"]]), glow: 0.6 + 0.4 * crown, wind: 0.1 })}
        </CineStage>
        {F >= C.single ? <CaptionBox text="100% YES" x={w * 0.5} y={h * 0.14} start={C.single} end={C.peace + 10} size={96} /> : null}
        {words("vote", C.peace, ["emperor", "every", "single"])}
      </>
    );
  };

  // ============================================================ "Wars stopped. Armies went home."
  const warShot = () => {
    const p = u(C.peace, C.avengers);
    const fire = 1 - u(C.wars + 2, C.wars + 24);
    const go = (i: number) => clamp01((F - C.armies - i * 2) / 46);
    const cam: CameraShot = { position: [lerp(-0.8, 0.8, p), lerp(1.5, 2.6, p), lerp(9.6, 11.5, p)], lookAt: [0, lerp(2.0, 2.4, p), 0], fov: 50, roll: lerp(3, -2, p) };
    const soldiers: [number, number][] = [
      [-2.2, 1.2],
      [-0.9, 2.2],
      [0.5, 1.0],
      [1.8, 2.0],
      [-1.6, -0.6],
      [1.2, -0.8],
      [0.0, -2.2],
    ];
    return (
      <>
        <CineStage {...stage} sky="#05070F" camera={cam} lens={{ focus: 9.5, blur: 7, k: 1.2, far: 0.3 }}>
          <WarZone frame={F} fire={fire} embers={fire > 0.2} />
          {soldiers.map(([x, z], i) => {
            const g = go(i);
            const walk = g > 0 ? Math.sin((F - C.armies) * 0.45 + i) : 0;
            const down = clamp01((F - C.wars - 4 - (i % 3) * 3) / 8);
            const at: V3 = [x + (x > 0 ? 1 : -1) * 0.6 * g, 0, z - 9 * g];
            const sc = 0.72;
            // the rifle: held across the chest, then let fall
            const hx = at[0] + 0.05;
            const hy = at[1] + 1.15 * sc + 0.5;
            const fallY = lerp(hy, 0.08, down * down);
            const ang = lerp(0.8, 0.02, down);
            return (
              <React.Fragment key={i}>
                {person(`s${i}`, at, { scale: sc, top: "#4A5A2E", boots: "#2A2418", hat: "cap", hatColor: "#3E4A26", hair: "#2A1A12", mind: 1, facing: g > 0.02 ? -1 : 1, armR: [lerp(40, 10, down) + 18 * walk * (g > 0 ? 1 : 0), 0.3], armL: [lerp(30, 10, down) - 18 * walk * (g > 0 ? 1 : 0), 0.3], legR: [14 * walk, 0], legL: [-14 * walk, 0], look: [0, down > 0.5 ? -0.3 : 0] })}
                <group position={[g > 0 ? at[0] - 9 * 0 : hx, fallY, (g > 0 ? z : at[2]) + 0.25]} rotation={[0, 0, ang]}>
                  <mesh castShadow>
                    <boxGeometry args={[1.05, 0.08, 0.08]} />
                    <meshStandardMaterial color="#1E1A16" roughness={0.6} metalness={0.4} />
                  </mesh>
                </group>
              </React.Fragment>
            );
          })}
        </CineStage>
        {words("peace", C.avengers - 3, ["stopped", "home"])}
      </>
    );
  };

  // ============================================================ "Even the Avengers obeyed him."
  const kneelShot = () => {
    const p = u(C.avengers - 3, C.wonder);
    const bow = u(C.obeyed - 6, C.obeyed + 4);
    const cam: CameraShot = { position: [lerp(0.8, -0.4, p), lerp(1.6, 1.9, p), lerp(8.6, 7.6, p)], lookAt: [0, 2.3, -0.5], fov: 50, roll: lerp(-2, 2, p) };
    const BOWED = mixPose(STAND, BOW, bow);
    return (
      <>
        <CineStage {...stage} sky="#04050E" camera={cam} lens={{ focus: 7.8, blur: 9, k: 1.4, far: 0.4 }} flash={0.15 * hit(C.obeyed, 5)} flashColor="#D8A0FF">
          <Fortress frame={F} />
          {man("doom", [0, 0, -2.4], { pose: keyed(F, [[C.avengers - 3, FRONT.proud], [C.obeyed - 2, FRONT.proud], [C.obeyed + 6, HAND_OUT, "io"]]), glow: 0.8, wind: 0.15 })}
          {man("steve", [-1.25, 0, 0.6], { pose: { ...BOWED, lean: 4 * bow }, mind: 1, mood: "neutral" })}
          {man("thor", [1.3, 0, 0.5], { pose: { ...BOWED, lean: -4 * bow }, mind: 1, mood: "neutral", facing: -1 })}
        </CineStage>
        {words("peace", C.wonder, ["avengers", "obeyed"], 124, 3, 5)}
      </>
    );
  };

  // ============================================================ "Only Wonder Man was immune. He doesn't breathe."
  const wonderShot = () => {
    const p = u(C.wonder, C.smash);
    const walk = 1 - u(C.immune - 10, C.immune);
    const z = lerp(-5, 0.5, u(C.wonder, C.immune));
    const st = Math.sin(F * 0.42) * walk;
    const pose = keyed(F, [[C.wonder, { ...STAND, legR: [7 + 6 * st, 10 * Math.max(0, st)], legL: [-7 + 6 * st, -10 * Math.max(0, -st)] }], [C.immune, STAND, "io"], [C.breathe - 4, STAND], [C.breathe + 4, SHRUG, "back"]]);
    const cam: CameraShot = { position: [lerp(0.6, -0.4, p), lerp(1.8, 2.2, p), z + lerp(7.5, 5.8, p)], lookAt: [0, 2.3, z - 1], fov: 50, roll: lerp(-2, 2, p) };
    const people: [number, number, string][] = [
      [-2.4, -2, "#3A5A8A"],
      [2.2, -3.5, "#8A3A4A"],
      [-1.6, -8, "#4A6A3A"],
      [2.7, -9, "#6A5A3A"],
      [-3, -13, "#3A3A6A"],
      [1.4, -14, "#7A4A6A"],
    ];
    const head = track(F, [[C.wonder, 0], [C.wonder + 20, -6, "io"], [C.immune - 6, 5, "io"], [C.breathe, 0, "io"]]);
    return (
      <>
        <CineStage {...stage} sky="#2A1040" fog={[8, 42]} fogColor="#3A1858" camera={cam} lens={{ focus: 6.5, blur: 9, k: 1.3, far: 0.5 }} saturation={1.05}>
          <Street frame={F} />
          {people.map(([x, pz, top], i) => person(`p${i}`, [x, 0, pz], { scale: 0.72, top, mind: 1, facing: x > 0 ? -1 : 1, armR: [8, 0], armL: [8, 0], look: [x > 0 ? -0.4 : 0.4, 0] }))}
          {man("wonderman", [0, 0, z], { pose, head, mood: F >= C.breathe ? "smirk" : "neutral", wind: 0.1 })}
          {/* the purple air, curling round him and passing straight by */}
          {Array.from({ length: 10 }, (_, i) => {
            const r = (s: string) => random(`ws-${s}-${i}`);
            const life = 36;
            const q = ((F - C.immune + r("o") * life) % life) / life;
            if (F < C.immune - 20) return null;
            const sd = i % 2 ? 1 : -1;
            const x = sd * lerp(1.6, 0.25, Math.sin(Math.PI * q)) + 0.1 * Math.sin(q * 9 + i);
            const y = 2.2 + 0.6 * r("y") + 0.25 * Math.sin(q * 6 + i);
            const pts: [number, number][] = Array.from({ length: 6 }, (_, j) => [x - sd * j * 0.12, y + 0.06 * Math.sin(j + q * 8)]);
            return (
              <group key={i} position={[0, 0, z + 0.3 + lerp(1.2, -1.2, q)]}>
                <Ribbon pts={pts} width={(tt) => 0.09 * Math.sin(Math.PI * tt) + 0.005} color={i % 3 ? "#C080FF" : "#E8C0FF"} seed={`ws${i}`} />
              </group>
            );
          })}
        </CineStage>
        {words("wonder", C.smash, ["immune", "breathe"])}
      </>
    );
  };

  // ============================================================ "He woke the Avengers,"
  const wakeShot = () => {
    const p = u(C.smash, C.namor);
    const wake = u(C.woke - 2, C.woke + 8);
    const cam: CameraShot = { position: [lerp(0.4, -0.3, p), 2.0, lerp(7.4, 6.6, p)], lookAt: [0, 2.3, 0], fov: 50, roll: lerp(2, -1, p) };
    const capHead = track(F, [[C.smash, 24], [C.woke - 1, 24], [C.woke + 3, -8, "snap"], [C.woke + 12, 0, "io"]]);
    return (
      <>
        <CineStage {...stage} sky="#04050E" camera={cam} lens={{ focus: 7, blur: 9, k: 1.4, far: 0.4 }} flash={0.25 * hit(C.woke, 4)} flashColor="#FFFFFF" shake={shake(F, C.woke, { amp: 8, dur: 7, seed: "wk" })}>
          <Fortress frame={F} />
          {man("steve", [-1.0, 0, 0.3], { pose: { ...STAND, head: capHead }, mind: 1 - wake, mood: wake > 0.5 ? "wide" : "neutral" })}
          {man("thor", [1.45, 0, -0.6], { pose: { ...STAND, head: lerp(22, 0, u(C.woke + 4, C.woke + 14)) }, mind: 1 - u(C.woke + 4, C.woke + 12), mood: "angry", facing: -1 })}
          {man("wonderman", [0.25, 0, 1.2], { pose: keyed(F, [[C.smash, STAND], [C.woke - 6, { ...STAND, armL: [-70, -80] }, "io"], [C.woke + 2, { ...STAND, armL: [-84, -100] }, "snap"]]), mood: "angry", sc: 1 })}
          {/* the purple leaving their eyes */}
          {[0, 1].map((i) => (
            <Puff key={i} at={[i ? 1.45 : -1.0, 2.75, 0.6]} size={1.4 + 2 * wake} color="#B070FF" k={0.4 * wake * (1 - wake) * 4} />
          ))}
        </CineStage>
        {words("smash", C.namor, ["woke"])}
      </>
    );
  };

  // ============================================================ "Namor smashed the crystal,"
  const smashShot = () => {
    const p = u(C.namor - 3, C.free);
    const fly = spr(F, fps, C.namor - 2, { damping: 16, stiffness: 70, mass: 1 });
    const smashed = F >= C.smashed;
    const crack = u(C.smashed - 8, C.smashed);
    const NX = lerp(7, 2.15, fly) + (F >= C.smashed - 6 && !smashed ? 0.3 * u(C.smashed - 6, C.smashed - 2) : 0) - (smashed ? 0.4 * u(C.smashed, C.smashed + 4) : 0);
    const npose = keyed(F, [[C.namor - 3, COCK], [C.smashed - 4, COCK], [C.smashed, PUNCH, "snap"], [C.smashed + 18, PUNCH], [C.free, mixPose(PUNCH, STAND, 0.5), "io"]]);
    const out = smashed ? 1 - Math.exp(-(F - C.smashed) / 6) : 0;
    const fall = smashed ? clamp01((F - C.smashed) / 14) : 0;
    const cam: CameraShot = { position: [lerp(1.6, 0.2, p), lerp(2.6, 2.2, p), lerp(9.6, 9.0, p)], lookAt: [0.5, 3.0, 0], fov: 50, roll: lerp(-3, 2, p) };
    return (
      <>
        <CineStage {...stage} sky="#06040C" camera={cam} lens={{ focus: 9.3, blur: 7, k: 1.2, far: 0.3 }} flash={0.55 * hit(C.smashed, 5)} flashColor="#F0D8FF" shake={addShake(shake(F, C.smashed, { amp: 24, dur: 14, seed: "sm" }), shake(F, C.namor, { amp: 6, dur: 6, seed: "nm" }))}>
          <Chamber frame={F} glow={smashed ? 0.2 * (1 - out) : 0.8} />
          {man("purpleman", [0, lerp(CRY[1] - 1.25, 0.05, fall * fall), CRY[2]], { pose: smashed ? mixPose(SPREAD, BOW, fall) : SPREAD, sc: lerp(0.8, 0.95, fall), glow: smashed ? 0.3 : 1, expr: "pain", mood: "wide" })}
          {!smashed ? <Crystal at={CRY} grow={1} glow={0.8} crack={crack} frame={F} /> : null}
          {man("namor", [NX, lerp(1.4, 0.0, u(C.smashed + 6, C.free)) + 0.1 * Math.sin(F * 0.12) * (1 - fall), 0.6], { pose: npose, facing: -1, mood: "angry", expr: F >= C.smashed - 2 && F < C.smashed + 16 ? "shout" : "grit", wind: 0.3 })}
          {man("wonderman", [-2.6, 0, 1.6], { pose: keyed(F, [[C.namor, STAND], [C.smashed + 2, { ...STAND, head: -6 }, "io"]]), mood: "wide" })}
          {smashed
            ? Array.from({ length: 46 }, (_, i) => {
                const r = (k: string) => random(`cs-${k}-${i}`);
                const a = r("a") * Math.PI * 2;
                const d = (0.4 + 5 * r("d")) * out;
                const x = CRY[0] + Math.cos(a) * d;
                const y = CRY[1] + Math.sin(a) * d * 1.2 - 2.5 * fall * fall * r("g");
                return <Shard key={i} at={[x, y, 0.2 + 0.6 * (r("z") - 0.5)]} angle={a + F * 0.2 * (r("w") - 0.5)} length={0.25 + 0.45 * r("s")} width={0.1 + 0.12 * r("q")} color={i % 3 ? "#C070FF" : "#E8C0FF"} core="#FFFFFF" />;
              })
            : null}
          <Impact frame={f2} start={C.smashed} at={[1.0, CRY[1] + 0.2, 0.8]} size={0.7} color="#E8C0FF" hot={PURP} life={10} rays={14} sparks={14} />
        </CineStage>
        <SpeedLines cx={0.55} cy={0.4} seed={f2} color="#FFFFFF" inner={500} count={20} thickness={1.3} opacity={0.55 * hit(C.smashed, 7)} />
        {words("smash", C.free, ["namor", "smashed"], 124, 3, 4)}
      </>
    );
  };

  // ============================================================ "and the world was free again."
  const freeShot = () => {
    const p = u(C.free - 8, C.endL);
    const cover = 1 - u(C.free - 10, C.free + 14);
    const cam: CameraShot = { position: [lerp(2, -1, p), lerp(2, 3, p), lerp(15, 16.5, p)], lookAt: [0, 0, 0], fov: 50, roll: lerp(2, -2, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} exposure={1 + 0.1 * (1 - cover)}>
          <Space purple={cover} />
          <Earth at={[0, 0, 0]} r={4.2} sun={[-0.5, 0.6, 0.6]} t={F * 0.0006} spin={F * 0.004} />
          <Veil r={4.2} cover={cover} k={0.4 + 0.6 * cover} tilt={[0.9, 0, 0.7]} />
          <Flare at={[-24, 18, -60]} size={14} color="#FFF4D8" power={3} k={0.9} />
        </CineStage>
        {words("smash", C.endL, ["free"], 124, 3, 8)}
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: worldShot(false) },
    { from: C.purple, push: "left", render: captureShot },
    { from: C.prism, push: "up", render: crystalShot },
    { from: C.power - 2, render: waveShot },
    { from: C.vote, push: "left", render: voteShot },
    { from: C.peace, push: "up", render: warShot },
    { from: C.avengers - 3, push: "left", render: kneelShot },
    { from: C.wonder, push: "up", render: wonderShot },
    { from: C.smash, push: "left", render: wakeShot },
    { from: C.namor - 3, render: smashShot },
    { from: C.free - 8, push: "up", render: freeShot },
    { from: C.endL, push: "left", render: worldShot(true) },
  ];
  const PUSH = 10;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  const GUT = 26;

  return (
    <AbsoluteFill style={{ background: "#FFFFFF", fontFamily: COMIC_FONT }}>
      {shots.map((s, i) => {
        const next = shots[i + 1];
        const to = next ? next.from + (next.push ? PUSH : 0) : C.end + 30;
        if (F < s.from || F >= to) return null;
        let tx = 0;
        let ty = 0;
        if (s.push && F < s.from + PUSH) {
          const e = 1 - ease((F - s.from) / PUSH);
          const [dx, dy] = vec(s.push);
          tx = -dx * e * (w + GUT);
          ty = -dy * e * (h + GUT);
        } else if (next?.push && F >= next.from) {
          const e = ease((F - next.from) / PUSH);
          const [dx, dy] = vec(next.push);
          tx = dx * e * (w + GUT);
          ty = dy * e * (h + GUT);
        }
        return (
          <AbsoluteFill key={i} style={{ transform: tx || ty ? `translate(${tx}px, ${ty}px)` : undefined, overflow: "hidden" }}>
            {s.render()}
          </AbsoluteFill>
        );
      })}
      {audio ? <Audio src={staticFile("audio/emperor/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};

/** A purple shock ring, face on to the camera. */
const PurpleRing: React.FC<{ frame: number; start: number; at: V3; size?: number; life?: number }> = ({ frame, start, at, size = 3, life = 16 }) => {
  const q = (frame - start) / life;
  if (q < 0 || q > 1) return null;
  const e = 1 - (1 - q) ** 3;
  return (
    <group position={at}>
      <Ribbon pts={ellipse(0, 0, size * e, size * e, 34)} closed width={0.22 * (1 - q) + 0.02} color={PURP_HOT} seed="pring" />
      <Ribbon pts={ellipse(0, 0, size * e * 0.75, size * e * 0.75, 28)} closed width={0.1 * (1 - q) + 0.01} color={PURP} seed="pring2" />
    </group>
  );
};
