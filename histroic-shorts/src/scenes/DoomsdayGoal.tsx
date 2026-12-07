import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, HeroWho } from "../characters/Hero";
import { Stick } from "../characters/Stick";
import { Casts, CineStage, Clip, Flare } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Stars } from "../comic3d/env/MoonSet";
import { Ribbon } from "../comic3d/InkShape";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { boilStep, clamp01, lerp, onTwos, shake, smooth01, spr } from "../comic3d/timing";
import timeline from "../data/doomsday.timeline.json";
import { keyed, track } from "./armyPoses";
import { Impact } from "./fightFx";
import { FRONT } from "./supermanPoses";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const DOOMSDAY_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const DEG = Math.PI / 180;
const DOOMG = "#9CFF5A";
const DOOMG_HOT = "#D8FFB0";
const TIME = "#7AD8FF";
const TIME_HOT = "#D8F4FF";
const GOLD = "#FFC83C";
const DUST = "#B86A3A";

const STAND: Pose = { view: 0, armR: [12, 6], armL: [-12, -6], legR: [7, 1], legL: [-7, -1] };
const POINT: Pose = { view: 0, head: -4, armR: [96, 98], armL: [-14, -8], legR: [9, 2], legL: [-9, -2] };
const REACH: Pose = { view: 0, head: 14, armR: [58, 40], armL: [-14, -6], legR: [9, 2], legL: [-9, -2] };
const GRIEF: Pose = { view: 0, head: 26, armR: [10, 4], armL: [-10, -4], legR: [6, 0], legL: [-6, 0] };
const THRUST: Pose = { view: 0, head: -6, armR: [100, 104], armL: [-60, -100], legR: [16, 6], legL: [-12, -4] };
const OPEN: Pose = { view: 0, head: -6, armR: [72, 96], armL: [-72, -96], legR: [9, 2], legL: [-9, -2] };
const READY: Pose = { view: 0, head: -2, armR: [34, 70], armL: [-34, -70], legR: [14, 6], legL: [-14, -6] };
const FLINCH: Pose = { view: 0, head: 10, armR: [60, 130], armL: [-20, -10], legR: [10, 4], legL: [-10, -4] };

const orb = (c: V3, deg: number, R: number, y: number, fov = 50, roll = 0): CameraShot => ({ position: [c[0] + Math.sin(deg * DEG) * R, y, c[2] + Math.cos(deg * DEG) * R], lookAt: c, fov, roll });
const hot = (col: string, k: number) => new THREE.Color(col).multiplyScalar(k);
const camLerp = (a: CameraShot, b: CameraShot, t: number): CameraShot => ({
  position: [lerp(a.position[0], b.position[0], t), lerp(a.position[1], b.position[1], t), lerp(a.position[2], b.position[2], t)],
  lookAt: [lerp(a.lookAt[0], b.lookAt[0], t), lerp(a.lookAt[1], b.lookAt[1], t), lerp(a.lookAt[2], b.lookAt[2], t)],
  fov: lerp(a.fov ?? 50, b.fov ?? 50, t),
  roll: lerp(a.roll ?? 0, b.roll ?? 0, t),
});

// ================================================================== sets
const Lights: React.FC<{ keyAt?: V3; keyColor?: string; keyPower?: number; rim?: V3; rimColor?: string; rimPower?: number; sky?: string; ground?: string; fill?: number }> = ({
  keyAt = [5, 9, 8],
  keyColor = "#FFE8D0",
  keyPower = 2.6,
  rim = [-6, 6, -9],
  rimColor = "#7AD8FF",
  rimPower = 2.4,
  sky = "#3A4A7E",
  ground = "#1E1A24",
  fill = 0.75,
}) => (
  <>
    <hemisphereLight args={[sky, ground, fill]} />
    <directionalLight position={keyAt} intensity={keyPower} color={keyColor} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
      <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 60]} />
    </directionalLight>
    <directionalLight position={rim} intensity={rimPower} color={rimColor} />
  </>
);

/** The ring of time: a bronze clock ring, its hands, a glowing face, and cracks that open across it. */
const TimeRing: React.FC<{ at: V3; r: number; frame: number; spin?: number; glow?: number; crack?: number; green?: number; tilt?: number }> = ({ at, r, frame, spin = 0, glow = 1, crack = 0, green = 0, tilt = 0 }) => {
  const face = new THREE.Color(TIME).lerp(new THREE.Color(DOOMG), green);
  const faceHot = new THREE.Color(TIME_HOT).lerp(new THREE.Color(DOOMG_HOT), green);
  const cracks = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const a0 = random(`cr-a-${i}`) * Math.PI * 2;
        const pts: [number, number][] = [[0, 0]];
        let x = 0;
        let y = 0;
        for (let j = 1; j <= 6; j++) {
          const a = a0 + (random(`cr-j-${i}-${j}`) - 0.5) * 0.9;
          x += Math.cos(a) * 0.17;
          y += Math.sin(a) * 0.17;
          pts.push([x, y]);
        }
        return pts;
      }),
    [],
  );
  const pulse = 0.85 + 0.15 * Math.sin(frame * 0.2);
  return (
    <group position={at} rotation={[0, tilt * DEG, 0]} scale={r}>
      {/* the glowing face */}
      <mesh position={[0, 0, -0.04]}>
        <circleGeometry args={[0.92, 64]} />
        <meshBasicMaterial color={face.clone().multiplyScalar(0.06 + 0.22 * glow * pulse)} toneMapped={false} />
      </mesh>
      {/* rings of light inside it */}
      {[0.35, 0.6, 0.82].map((rr, i) => (
        <mesh key={rr} position={[0, 0, -0.03]} rotation={[0, 0, frame * 0.01 * (i % 2 ? 1 : -1)]}>
          <ringGeometry args={[rr - 0.008, rr + 0.008, 64]} />
          <meshBasicMaterial color={faceHot.clone().multiplyScalar(0.9 * glow)} toneMapped={false} transparent opacity={0.55} />
        </mesh>
      ))}
      {/* the bronze ring */}
      <mesh castShadow>
        <torusGeometry args={[1, 0.09, 12, 96]} />
        <meshStandardMaterial color="#8A6A3A" roughness={0.45} metalness={0.6} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.9, 0.025, 8, 96]} />
        <meshStandardMaterial color="#5A4428" roughness={0.6} metalness={0.5} />
      </mesh>
      {/* the hour marks */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * 0.8, Math.cos(a) * 0.8, 0]} rotation={[0, 0, -a]}>
            <boxGeometry args={[0.035, i % 3 ? 0.08 : 0.15, 0.03]} />
            <meshStandardMaterial color="#E8D8A8" roughness={0.4} metalness={0.4} />
          </mesh>
        );
      })}
      {/* the hands */}
      {[
        [0.72, 0.03, spin],
        [0.5, 0.05, spin / 12],
      ].map(([len, wd, a], i) => (
        <group key={i} rotation={[0, 0, -a]}>
          <mesh position={[0, len / 2, 0.02]}>
            <boxGeometry args={[wd, len, 0.02]} />
            <meshStandardMaterial color="#F0E0B0" roughness={0.4} metalness={0.5} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.03, 16]} />
        <meshStandardMaterial color="#8A6A3A" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* the cracks: bright fissures spreading from the middle */}
      {crack > 0
        ? cracks.map((pts, i) => {
            const n = Math.max(2, Math.round(pts.length * clamp01(crack * 1.4 - i * 0.06)));
            return (
              <group key={i} position={[0, 0, 0.05]}>
                <Ribbon pts={pts.slice(0, n)} width={0.022} color={i % 2 ? "#FFFFFF" : TIME_HOT} seed={`crk${i}`} />
              </group>
            );
          })
        : null}
    </group>
  );
};

/** A ruined hall at dusk: a round stone floor, broken pillars and rubble, under a torn green sky. */
const Ruin: React.FC<{ frame: number; ring?: React.ReactNode }> = ({ frame, ring }) => {
  const pillars = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (-0.95 + (i / 8) * 1.9) * Math.PI * 0.62;
        const R = 9.5;
        return { x: Math.sin(a) * R, z: -Math.cos(a) * R - 2, h: 2.5 + 5 * random(`ph-${i}`), tilt: (random(`pt-${i}`) - 0.5) * 0.12 };
      }),
    [],
  );
  return (
    <>
      <Stars />
      <Lights keyAt={[5, 8, 9]} keyColor="#FFD8B8" keyPower={2.4} rim={[-6, 6, -9]} rimColor={TIME} rimPower={2.6} sky="#4A3A6E" ground="#1A1620" fill={0.75} />
      {/* the floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, -2]}>
        <circleGeometry args={[14, 64]} />
        <meshStandardMaterial color="#4A4652" roughness={0.9} />
      </mesh>
      {[3, 6, 9].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, -2]}>
          <ringGeometry args={[r - 0.05, r + 0.05, 64]} />
          <meshBasicMaterial color="#2E2A36" />
        </mesh>
      ))}
      {/* the dais the ring stands on */}
      <mesh position={[0, 0.2, -5.5]} receiveShadow castShadow>
        <cylinderGeometry args={[3.6, 3.9, 0.4, 48]} />
        <meshStandardMaterial color="#56505E" roughness={0.85} />
      </mesh>
      {pillars.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, 0, p.tilt]}>
          <mesh position={[0, p.h / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.55, 0.62, p.h, 14]} />
            <meshStandardMaterial color="#6A6472" roughness={0.85} />
          </mesh>
          <mesh position={[0, p.h + 0.05, 0]} rotation={[0.2, 0.4, 0.3]} castShadow>
            <dodecahedronGeometry args={[0.6, 0]} />
            <meshStandardMaterial color="#5A5462" roughness={1} flatShading />
          </mesh>
        </group>
      ))}
      {/* rubble */}
      {Array.from({ length: 18 }, (_, i) => {
        const r = (s: string) => random(`rb-${s}-${i}`);
        const a = (r("a") - 0.5) * Math.PI * 1.4;
        const R = 4 + r("r") * 7;
        return (
          <mesh key={i} position={[Math.sin(a) * R, 0.15, -Math.cos(a) * R - 1]} rotation={[r("x"), r("y"), r("z")]} castShadow>
            <dodecahedronGeometry args={[0.15 + 0.35 * r("s"), 0]} />
            <meshStandardMaterial color="#58525E" roughness={1} flatShading />
          </mesh>
        );
      })}
      {/* the sky: a dusk glow low down, a green tear high up */}
      <mesh position={[0, 6, -40]}>
        <planeGeometry args={[140, 40]} />
        <meshBasicMaterial color="#3A2448" />
      </mesh>
      <Flare at={[0, 3, -38]} size={40} color="#FF8A4A" power={1} k={0.35} />
      <Flare at={[-6, 16, -36]} size={22} color={DOOMG} power={1.2} k={0.25} />
      {ring}
      {/* embers drifting through */}
      {Array.from({ length: 16 }, (_, i) => {
        const r = (s: string) => random(`em-${s}-${i}`);
        const life = 90 + r("l") * 60;
        const q = ((frame + r("o") * life) % life) / life;
        return <Flare key={i} at={[(r("x") - 0.5) * 12 + 0.6 * Math.sin(q * 6 + i), q * 7, -1 - r("z") * 8]} size={0.12 + 0.12 * r("s")} color={i % 3 ? "#FFB070" : TIME_HOT} power={3} k={Math.sin(Math.PI * q) * 0.8} />;
      })}
    </>
  );
};

/** Snap dust: flakes drifting off a figure (or, reversed, flying back into it). */
const Dust: React.FC<{ at: V3; frame: number; start: number; life?: number; count?: number; h?: number; reverse?: boolean; seed: string; color?: string }> = ({ at, frame, start, life = 40, count = 40, h = 2.6, reverse = false, seed, color = DUST }) => {
  if (frame < start - 2) return null;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const r = (s: string) => random(`${seed}-${s}-${i}`);
        const t0 = start + r("t") * life * 0.6;
        let q = (frame - t0) / (life * 0.7);
        if (reverse) q = 1 - q;
        if (q < 0 || q > 1) return null;
        const y0 = at[1] + r("y") * h;
        const x = at[0] + (r("x") - 0.5) * 0.6 + q * (1.6 + 2 * r("d")) * (r("s") > 0.3 ? -1 : 1) * 0.7;
        const y = y0 + q * (0.6 + 1.4 * r("u")) + 0.1 * Math.sin(q * 9 + i);
        const s = 0.04 + 0.05 * r("z");
        return (
          <mesh key={i} position={[x, y, at[2] + (r("w") - 0.5) * 0.6]} rotation={[0, 0, q * 6 + i]}>
            <planeGeometry args={[s, s * 0.7]} />
            <meshBasicMaterial color={color} transparent opacity={(1 - q) * 0.95} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </>
  );
};

/** A spiral galaxy made of glowing points, which can turn from gold to Doom's green. */
const Galaxy: React.FC<{ frame: number; r: number; green: number }> = ({ frame, r, green }) => {
  const pts = useMemo(
    () =>
      Array.from({ length: 120 }, (_, i) => {
        const arm = i % 3;
        const d = Math.pow(random(`gx-d-${i}`), 0.7);
        const a = arm * ((Math.PI * 2) / 3) + d * 4.2 + (random(`gx-a-${i}`) - 0.5) * 0.5;
        return { a, d, s: 0.15 + 0.3 * random(`gx-s-${i}`), y: (random(`gx-y-${i}`) - 0.5) * 0.15 };
      }),
    [],
  );
  const spin = frame * 0.004;
  return (
    <group rotation={[1.1, 0, 0.25]}>
      {pts.map((p, i) => {
        const g = clamp01(green * 1.6 - p.d * 0.8);
        const col = new THREE.Color(i % 4 ? "#FFE0A0" : "#A0C8FF").lerp(new THREE.Color(DOOMG), g);
        return <Flare key={i} at={[Math.cos(p.a + spin) * p.d * r, p.y * r, Math.sin(p.a + spin) * p.d * r]} size={p.s * (1 + 0.6 * g)} color={`#${col.getHexString()}`} power={3} k={0.85} />;
      })}
      <Flare at={[0, 0, 0]} size={r * 0.9} color={green > 0.5 ? DOOMG : "#FFD8A0"} power={2.5} k={0.8} />
    </group>
  );
};

// ================================================================== the video
export const DoomsdayGoal: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const stage = { sky: "#0A0612", exposure: 1.0, bloom: 0.6, bloomRadius: 0.7 };
  const CAP_Y = 0.75;
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} {...p} />;
  const words = (id: string, end: number, emphasis: string[], size = 124, maxWords = 3, a = 0) => <WordCaptions words={W(id, a)} end={end} emphasis={emphasis} y={CAP_Y} highlight={DOOMG_HOT} size={size} maxWords={maxWords} />;
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number } = {}) => {
    const { sc = 1, ...rest } = p;
    return (
      <Casts key={`${who}-${at.join(",")}`}>
        <group position={at} scale={sc}>{HR(who, rest)}</group>
      </Casts>
    );
  };
  const RING: V3 = [0, 4.6, -5.6];

  // ============================================================ hook + ending: Doom before the ring, the Avengers facing him
  // "Doctor Doom looks the Avengers in the eye and says: you're living stolen lives."
  const HOOK_CAM: CameraShot = { position: [0.5, 1.9, 1.8], lookAt: [0, 2.7, -3.4], fov: 50, roll: -3 };
  const throneShot = (ending: boolean) => () => {
    let cam: CameraShot;
    let dPose: Pose;
    let glow = 0.6;
    if (!ending) {
      const p = u(0, C.who);
      cam = camLerp(HOOK_CAM, { position: [-0.3, 2.3, 0.8], lookAt: [0, 2.9, -3.4], fov: 48, roll: 2 }, p);
      dPose = keyed(F, [[0, STAND], [C.says - 6, STAND], [C.says + 2, POINT, "back"]]);
      glow = 0.55 + 0.45 * Math.max(u(C.stolen - 6, C.stolen), 0) * (0.85 + 0.15 * Math.sin(F * 0.6));
    } else {
      // from behind the heroes, wide, gliding back in to the hook's first frame so the Short loops
      const g = u(C.real - 10, C.end);
      const far: CameraShot = { position: [1.6, 3.0, 11.5], lookAt: [0, 2.4, -3], fov: 50, roll: 3 };
      cam = camLerp(far, HOOK_CAM, g);
      dPose = keyed(F, [[C.endL, FRONT.proud], [C.real - 8, FRONT.proud], [C.end - 4, STAND, "io"]]);
      glow = 0.55 + 0.4 * hit(C.villain, 10);
    }
    const heroes = (
      <>
        {man("sam", [-1.7, 0, 3.4], { pose: READY, facing: 1, mood: "angry", glow: 0, wind: 0.2 })}
        {man("thor", [1.8, 0, 3.2], { pose: READY, facing: 1, mood: "angry", wind: 0.25 })}
      </>
    );
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2] + 3.4), blur: ending ? 4 : 6, k: 1.2, far: 0.3 }} flash={0.3 * hit(C.stolen, 5)} flashColor={DOOMG_HOT} shake={shake(F, C.stolen, { amp: 10, dur: 9, seed: "st" })}>
          <Ruin frame={F} ring={<TimeRing at={RING} r={3.6} frame={F} spin={F * 0.03} glow={0.8} crack={1} />} />
          {man("doom", [0, 0.4, -3.4], { pose: dPose, glow, wind: 0.2 + 0.08 * Math.sin(f2 * 0.3) })}
          <Flare at={[0, 2.9, -3.8]} size={2.6} color={DOOMG} power={1.5} k={0.3 * glow} />
          {ending ? heroes : null}
        </CineStage>
        {!ending ? (
          <>
            <SpeedLines cx={0.5} cy={0.32} seed={f2} color="#FFFFFF" inner={520} count={18} thickness={1.2} opacity={0.45 * hit(C.stolen, 7)} />
            <Caption lines={["YOU'RE LIVING", "*STOLEN LIVES*"]} start={-12} end={C.who} y={CAP_Y} size={122} highlight={DOOMG_HOT} />
          </>
        ) : (
          <>
            {F < C.real - 2 ? words("end", C.real - 2, ["happy", "child"]) : null}
            <Caption lines={["WHO'S THE REAL", "*VILLAIN?*"]} start={C.real - 2} end={C.end + 2} y={CAP_Y} size={124} highlight={DOOMG_HOT} />
          </>
        )}
      </>
    );
  };

  // ============================================================ "Stolen from who?"
  const whoShot = () => {
    const p = u(C.who, C.heist);
    const cam: CameraShot = { position: [lerp(0.3, -0.2, p), 2.3, lerp(5.2, 4.7, p)], lookAt: [0, 2.4, 0.6], fov: 48, roll: lerp(2, -1, p) };
    const look = track(F, [[C.who, 0], [C.fromW - 4, 0], [C.fromW + 2, 1, "io"]]);
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 4.4, blur: 10, k: 1.4, far: 0.5 }}>
          <Ruin frame={F} ring={<TimeRing at={RING} r={3.6} frame={F} spin={F * 0.03} glow={0.8} crack={1} />} />
          {man("sam", [-0.85, 0, 0.6], { pose: { ...STAND, head: -4 + 6 * look }, mood: "wide", facing: 1, wind: 0.15 })}
          {man("thor", [0.9, 0, 0.5], { pose: { ...STAND, head: -2 + 4 * look }, mood: "wide", facing: -1, wind: 0.2 })}
        </CineStage>
        <CaptionBox text="STOLEN FROM WHO?" x={w * 0.5} y={h * 0.14} start={C.who + 2} end={C.heist + 10} size={84} />
      </>
    );
  };

  // ============================================================ "To undo the Snap, the Avengers broke time itself."
  const heistShot = () => {
    const p = u(C.heist, C.cost);
    const crack = u(C.broke - 2, C.broke + 14);
    const rewind = u(C.heist, C.broke);
    const cam: CameraShot = { position: [lerp(-1.2, 1.2, p), lerp(2.2, 2.8, p), lerp(9.5, 11.5, p)], lookAt: [0, 3, -2], fov: 50, roll: lerp(-3, 3, p) };
    // the dusted come back: dust streams back in and they appear from the feet up
    const back = u(C.snap, C.snap + 22);
    const appear = (x: number, who: HeroWho, facing: 1 | -1) => (
      <React.Fragment key={who}>
        <Casts>
          <Clip normal={[0, -1, 0]} point={[0, lerp(-0.1, 3.4, back), 0]}>
            <group position={[x, 0, 0.6]}>{HR(who, { pose: STAND, facing, mood: "wide", wind: 0.2 })}</group>
          </Clip>
        </Casts>
        <Dust at={[x, 0, 0.6]} frame={F} start={C.snap - 6} life={30} count={36} reverse seed={`bk${who}`} />
      </React.Fragment>
    );
    return (
      <>
        <CineStage {...stage} sky="#04040C" camera={cam} lens={{ focus: 10, blur: 6, k: 1.2, far: 0.3 }} flash={0.55 * hit(C.broke, 5) + 0.3 * hit(C.snap, 4)} flashColor={TIME_HOT} shake={shake(F, C.broke, { amp: 16, dur: 12, seed: "bk" })}>
          <Stars />
          <Lights keyAt={[4, 8, 9]} keyPower={2} rimColor={TIME} rimPower={3} sky="#2A3A6E" fill={0.6} />
          <TimeRing at={[0, 4.2, -4]} r={4.4} frame={F} spin={F * 0.03 - rewind * 40} glow={0.8 + 0.6 * hit(C.broke, 10)} crack={crack} />
          <Flare at={[0, 4.2, -3.8]} size={6 + 6 * hit(C.broke, 8)} color={TIME} power={2} k={0.35 + 0.5 * hit(C.broke, 10)} />
          {/* shards of the ring's face, thrown out when it breaks */}
          {F >= C.broke
            ? Array.from({ length: 14 }, (_, i) => {
                const r = (s: string) => random(`sh-${s}-${i}`);
                const a = r("a") * Math.PI * 2;
                const q = (F - C.broke) / 40;
                const d = 1 + q * (5 + 4 * r("d"));
                return (
                  <mesh key={i} position={[Math.cos(a) * d, 4.2 + Math.sin(a) * d, -3.6 + q * 4 * r("z")]} rotation={[q * 5 * r("x"), q * 4, a]}>
                    <circleGeometry args={[0.18 + 0.25 * r("s"), 3]} />
                    <meshBasicMaterial color={hot(TIME_HOT, 1.4)} toneMapped={false} transparent opacity={clamp01(1 - q)} side={THREE.DoubleSide} />
                  </mesh>
                );
              })
            : null}
          <Impact frame={F} start={C.broke} at={[0, 4.2, -3.5]} size={3.2} color={TIME} hot={TIME_HOT} life={14} rays={16} sparks={14} />
          {appear(-1.6, "sam", 1)}
          {appear(1.6, "thor", -1)}
        </CineStage>
        {words("heist", C.cost, ["snap", "broke", "time"])}
      </>
    );
  };

  // ============================================================ "And fans think something broke with it... and Doom paid the price."
  const costShot = () => {
    const p = u(C.cost, C.child);
    const run = u(C.broke2 - 4, C.paid);
    const ISLE: V3 = [0, 0, 0];
    const cam: CameraShot = { position: [lerp(2.5, 0.6, p), lerp(3.6, 2.0, p), lerp(13, 8.4, p)], lookAt: [0, lerp(2.4, 2.2, p), -1], fov: 50, roll: lerp(3, -2, p) };
    // the crack runs from the far ring, across the dark, to Doom's rock
    const from: V3 = [-9, 9, -26];
    const tip: V3 = [lerp(from[0], -0.2, run), lerp(from[1], 2.2, run), lerp(from[2], -0.3, run)];
    const dPose = keyed(F, [[C.cost, GRIEF], [C.paid - 2, GRIEF], [C.paid + 2, FLINCH, "snap"], [C.price + 10, { ...GRIEF, head: 18 }, "io"]]);
    return (
      <>
        <CineStage {...stage} sky="#05040C" camera={cam} lens={{ focus: 8.5, blur: 7, k: 1.2, far: 0.2 }} flash={0.4 * hit(C.paid, 5)} flashColor={TIME_HOT} shake={shake(F, C.paid, { amp: 12, dur: 10, seed: "pd" })}>
          <Stars />
          <Lights keyAt={[-6, 7, -6]} keyColor={TIME_HOT} keyPower={1.8} rim={[6, 5, 6]} rimColor="#FFB070" rimPower={1.2} sky="#22284A" fill={0.5} />
          <TimeRing at={from} r={4} frame={F} spin={F * 0.02} glow={0.7} crack={1} />
          {/* Doom's lone rock */}
          <mesh position={[0, -1.4, -0.5]} scale={[3.2, 1.5, 2.6]} receiveShadow>
            <dodecahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color="#3A3640" roughness={1} flatShading />
          </mesh>
          {run > 0.01
            ? [0, 1, 2].map((i) => <Bolt3D key={i} seed={`run-${i}-${Math.floor(F / 3)}`} from={from} to={tip} color={i ? TIME_HOT : "#FFFFFF"} radius={0.09 - i * 0.025} segments={14} jag={0.06} outlineWidth={0.02} />)
            : null}
          <Flare at={tip} size={1.2 + 2.4 * hit(C.paid, 8)} color={TIME} power={3} k={run > 0.01 ? 0.9 : 0} />
          <Impact frame={F} start={C.paid} at={[0, 2.2, 0]} size={2} color={TIME} hot={TIME_HOT} life={12} rays={14} sparks={12} />
          {man("doom", ISLE, { pose: dPose, glow: 0.35 + 0.5 * hit(C.paid, 12), wind: 0.25 })}
        </CineStage>
        {words("cost", C.child, ["broke", "paid", "price"])}
      </>
    );
  };

  // ============================================================ "Because Joe Russo says this is personal. Doom lost his child."
  const childShot = () => {
    const p = u(C.child, C.rdj);
    const fade = u(C.lost - 2, C.childW + 20);
    const K: V3 = [0.95, 0, 0.4];
    const dPose = keyed(F, [[C.child, { ...STAND, head: 10 }], [C.lost - 4, { ...STAND, head: 10 }], [C.lost + 4, REACH, "io"], [C.childW + 22, GRIEF, "io"]]);
    const cam: CameraShot = { position: [lerp(1.8, 0.6, p), lerp(1.6, 1.4, p), lerp(6.8, 5.4, p)], lookAt: [0.3, lerp(2.0, 1.7, p), 0], fov: 46, roll: lerp(-2, 1, p) };
    return (
      <>
        <CineStage {...stage} sky="#140A18" camera={cam} lens={{ focus: 5.6, blur: 11, k: 1.5, far: 0.6 }} saturation={lerp(1, 0.75, fade)} exposure={lerp(1.0, 0.9, fade)}>
          <Ruin frame={F} ring={<TimeRing at={RING} r={3.6} frame={F} spin={F * 0.01} glow={0.4} crack={1} />} />
          {man("doom", [-0.7, 0, 0], { pose: dPose, glow: 0.35, wind: 0.15 })}
          {/* the child, turning to dust from the head down */}
          <Clip normal={[0, -1, 0]} point={[0, lerp(1.6, -0.05, fade), 0]}>
            <Stick position={K} scale={0.5} facing={-1} boil={boil} top="#2E7A46" skin="#E8B48A" hair="#3A2418" scarf={false} eyes="neutral" mouth="flat" look={[-0.6, 0.4]} armL={[50, 0.2]} armR={[8, 0]} name="child" />
          </Clip>
          <Dust at={[K[0], 0, K[2]]} frame={F} start={C.lost - 2} life={50} count={60} h={1.5} seed="kid" />
        </CineStage>
        {words("child", C.rdj, ["personal", "lost", "child"])}
      </>
    );
  };

  // ============================================================ "So he's not just coming for the heroes."
  const passShot = () => {
    const p = u(C.rdj, C.downey);
    const z = lerp(-4.5, 1.5, p);
    const st = Math.sin(f2 * 0.38);
    const walk: Pose = { ...STAND, head: -2, armR: [12 - 8 * st, 6], armL: [-12 - 8 * st, -6], legR: [7 + 8 * st, 12 * Math.max(0, st)], legL: [-7 + 8 * st, -12 * Math.max(0, -st)] };
    const cam: CameraShot = { position: [lerp(0.4, -0.6, p), 1.6, lerp(5.2, 7.6, p)], lookAt: [0, 2.2, z - 1], fov: 50, roll: lerp(-2, 2, p) };
    const turn = u(C.heroes - 6, C.heroes + 6);
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.abs(cam.position[2] - z), blur: 8, k: 1.3, far: 0.4 }}>
          <Ruin frame={F} ring={<TimeRing at={RING} r={3.6} frame={F} spin={F * 0.03} glow={0.8} crack={1} />} />
          {man("doom", [0, 0, z], { pose: walk, glow: 0.7, wind: 0.3 })}
          {man("sam", [-1.5, 0, 0.2], { pose: mixPose(READY, STAND, turn), facing: 1, mood: turn > 0.5 ? "wide" : "angry", wind: 0.15 })}
          {man("thor", [1.6, 0, 0.0], { pose: mixPose(READY, STAND, turn), facing: -1, mood: turn > 0.5 ? "wide" : "angry", wind: 0.2 })}
        </CineStage>
        {words("rdj", C.downey, ["heroes"])}
      </>
    );
  };

  // ============================================================ "Downey says he wants revenge on the very thing that made their stories possible."
  const revengeShot = () => {
    const p = u(C.downey, C.thanos);
    const grip = u(C.revenge - 4, C.revenge + 6);
    const many = u(C.possible - 14, C.possible + 4);
    const dPose = keyed(F, [[C.downey, FRONT.proud], [C.revenge - 6, FRONT.proud], [C.revenge, THRUST, "back"]]);
    const D: V3 = [-2.4, 0.4, -1.2];
    const RR: V3 = [1.2, 4.6, -5.6];
    const cam: CameraShot = { position: [lerp(-4.6, -3.4, p), lerp(1.6, 2.6, p), lerp(6.4, 8.8, p) + 6 * many], lookAt: [lerp(-0.4, 0.2, p), lerp(3.0, 3.6, p), -4], fov: 50, roll: lerp(-4, 2, p) };
    const hand: V3 = [D[0] + 1.55, D[1] + 2.45, D[2] + 0.1];
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0] - D[0], cam.position[2] - D[2]), blur: 6, k: 1.1, far: 0.2 }} flash={0.4 * hit(C.revenge, 5)} flashColor={DOOMG_HOT} shake={shake(F, C.revenge, { amp: 12, dur: 10, seed: "rv" })}>
          <Ruin frame={F} ring={<TimeRing at={RR} r={3.6} frame={F} spin={F * 0.03 + grip * 4} glow={0.8 + 0.4 * grip} crack={1} green={grip} />} />
          {/* behind it, ring after ring: every story it ever made */}
          {Array.from({ length: 6 }, (_, i) => {
            const k = clamp01(many * 7 - i);
            if (k <= 0) return null;
            return <TimeRing key={i} at={[RR[0] + (i % 2 ? 1 : -1) * (3 + i * 1.6), RR[1] + 1 + i * 0.9, RR[2] - 6 - i * 5]} r={3.2 * k} frame={F + i * 20} spin={F * 0.03 * (i % 2 ? -1 : 1)} glow={0.7} green={grip * 0.6} />;
          })}
          {man("doom", D, { pose: dPose, glow: 0.6 + 0.4 * grip, wind: 0.3 })}
          {grip > 0.01
            ? [0, 1, 2, 3].map((i) => (
                <Bolt3D key={i} seed={`gr-${i}-${Math.floor(F / 3)}`} from={hand} to={[RR[0] + Math.cos(i * 1.7) * 3.4, RR[1] + Math.sin(i * 1.7) * 3.4, RR[2]]} color={i % 2 ? DOOMG_HOT : DOOMG} radius={0.06} segments={10} jag={0.12} outlineWidth={0.018} />
              ))
            : null}
          <Flare at={hand} size={1 + 1.5 * hit(C.revenge, 8)} color={DOOMG} power={3} k={grip} />
          <Impact frame={F} start={C.revenge} at={[RR[0], RR[1], RR[2] + 0.3]} size={2.6} color={DOOMG} hot={DOOMG_HOT} life={12} rays={14} sparks={14} />
        </CineStage>
        {words("rdj", C.thanos, ["revenge", "possible"], 116, 3, 9)}
      </>
    );
  };

  // ============================================================ "Thanos wanted to save the universe. Doom wants to remake it."
  const galaxyShot = () => {
    const p = u(C.thanos, C.endL);
    const green = u(C.remake - 6, C.remake + 18);
    const gems = 1 - u(C.doomW - 4, C.doomW + 6);
    const cam: CameraShot = { position: [lerp(-1, 1.2, p), lerp(2.4, 1.6, p), lerp(13, 11, p)], lookAt: [0, 3, -6], fov: 50, roll: lerp(3, -2, p) };
    const GX: V3 = [0, 5.2, -8];
    const gemCols = ["#FF3A3A", "#FF9A2A", "#FFE23A", "#3AE06A", "#3A8AFF", "#B04AFF"];
    const show = u(C.doomW - 6, C.doomW + 4);
    return (
      <>
        <CineStage {...stage} sky="#03030A" camera={cam} flash={0.45 * hit(C.remake, 5)} flashColor={DOOMG_HOT} shake={shake(F, C.remake, { amp: 12, dur: 10, seed: "rm" })}>
          <Stars />
          <Lights keyAt={[0, 6, -6]} keyColor={green > 0.5 ? DOOMG_HOT : "#FFE8C0"} keyPower={1.6} rim={[0, 4, -10]} rimColor={green > 0.5 ? DOOMG : GOLD} rimPower={3} sky="#2A2A4A" fill={0.5} />
          <group position={GX}>
            <Galaxy frame={F} r={5.5} green={green} />
          </group>
          {/* Thanos's six stones, circling the universe he meant to save */}
          {gems > 0.01
            ? gemCols.map((c, i) => {
                const a = (i / 6) * Math.PI * 2 + F * 0.03;
                return <Flare key={c} at={[GX[0] + Math.cos(a) * 6.5, GX[1] + Math.sin(a) * 2.2, GX[2] + Math.sin(a) * 3]} size={1.1} color={c} power={4} k={gems} />;
              })
            : null}
          {F < C.doomW + 4 ? <Flare at={GX} size={13} color={GOLD} power={1.2} k={0.25 * gems} /> : null}
          <Impact frame={F} start={C.remake} at={[GX[0], GX[1], GX[2] + 1]} size={4} color={DOOMG} hot={DOOMG_HOT} life={16} rays={18} sparks={16} />
          {show > 0.01 ? (
            <group position={[0, -0.5 - 2 * (1 - spr(F, fps, C.doomW - 4)), 0.8]}>
              <mesh position={[0, -0.8, 0]} scale={[1.8, 0.9, 1.4]}>
                <dodecahedronGeometry args={[1, 1]} />
                <meshStandardMaterial color="#3A3640" roughness={1} flatShading />
              </mesh>
              {man("doom", [0, 0, 0], { pose: keyed(F, [[C.doomW, STAND], [C.remake - 6, STAND], [C.remake + 2, OPEN, "back"]]), glow: 0.6 + 0.4 * green, wind: 0.3 })}
            </group>
          ) : null}
        </CineStage>
        {words("remake", C.endL, ["save", "remake"])}
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: throneShot(false) },
    { from: C.who, render: whoShot },
    { from: C.heist, push: "up", render: heistShot },
    { from: C.cost, push: "left", render: costShot },
    { from: C.child, push: "up", render: childShot },
    { from: C.rdj, push: "left", render: passShot },
    { from: C.downey - 4, render: revengeShot },
    { from: C.thanos, push: "up", render: galaxyShot },
    { from: C.endL, push: "left", render: throneShot(true) },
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
      {audio ? <Audio src={staticFile("audio/doomsday/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
