import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Bolt3D, InkTube, V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { addShake, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr } from "../comic3d/timing";
import { boilStep } from "../comic3d/timing";
import timeline from "../data/threats.timeline.json";
import { Ease, keyed, track } from "./armyPoses";
import { Impact, Shard } from "./fightFx";

// "Which Avengers could actually hurt Doctor Doom?", v2: the cinematic 3D look of Superman vs Sentry and Emperor Doom.
// A ruined city in a thunderstorm, real lights and shadows, lens blur and bloom; the heroes stay drawn cards.
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
/** The frame a word starts on (line id, word index). */
const wf = (id: string, i: number) => Math.round(L[id].words[i].t * timeline.fps);
const C = timeline.cues;
export const THREATS2_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const DEG = Math.PI / 180;
const GREEN = "#7DFF5A";
const GREEN_HOT = "#E8FFD8";
const GOLD = "#FFC83A";
const GOLD_HOT = "#FFF4C8";
const BOLT = "#B8D4FF";
const BLUE = "#4AC8FF";
const hot = (col: string, k: number) => new THREE.Color(col).multiplyScalar(k);
const orb = (c: V3, deg: number, R: number, y: number, fov = 50, roll = 0): CameraShot => ({ position: [c[0] + Math.sin(deg * DEG) * R, y, c[2] + Math.cos(deg * DEG) * R], lookAt: c, fov, roll });
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const STAND: Pose = { view: 0, armR: [12, 6], armL: [-12, -6], legR: [8, 1], legL: [-8, -1] };
/** One hand up against the hit, braced. */
type DP = { armL: number; foreL: number; armR: number; foreR: number; head: number; lean: number };
const BRACE: DP = { armL: 150, foreL: 16, armR: 22, foreR: 12, head: -6, lean: 0 };
/** Shoves the hand out: the bolt goes back where it came from. */
const SHOVE: DP = { armL: 100, foreL: 2, armR: 26, foreR: 16, head: -2, lean: 5 };
/** Arms out, the shield gone, unhurt. */
const PROUD: DP = { armL: 34, foreL: 34, armR: 34, foreR: 34, head: -6, lean: 0 };
const IDLE: DP = { armL: 16, foreL: 10, armR: 16, foreR: 10, head: 0, lean: 0 };
const LOOK_UP: DP = { armL: 22, foreL: 18, armR: 22, foreR: 18, head: -10, lean: -3 };

// ================================================================== the set
const SUNSET_GEO = new THREE.SphereGeometry(400, 32, 16);
const sunsetMat = new THREE.ShaderMaterial({
  uniforms: { uFlash: { value: 0 } },
  vertexShader: `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uFlash; varying vec3 vP;
    void main() {
      float y = vP.y;
      vec3 low = vec3(0.22, 0.10, 0.22); vec3 hor = vec3(1.0, 0.5, 0.18); vec3 band = vec3(0.52, 0.16, 0.36); vec3 top = vec3(0.04, 0.04, 0.14);
      vec3 c = y < 0.0 ? mix(hor, low, smoothstep(0.0, -0.25, y)) : mix(mix(hor, band, smoothstep(0.0, 0.06, y)), top, smoothstep(0.05, 0.3, y));
      float sun = max(0.0, dot(vP, normalize(vec3(-0.25, 0.05, -1.0))));
      c += vec3(1.0, 0.7, 0.4) * pow(sun, 18.0) * 0.6;
      c += uFlash * vec3(0.5, 0.55, 0.75) * (1.0 - smoothstep(0.0, 0.7, abs(y)));
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});
const A_GEO = (() => {
  // the Avengers "A": two legs meeting at the top and a crossbar that runs out past the ring to the right
  const s = new THREE.Shape();
  s.moveTo(-1.25, -1.7);
  s.lineTo(-0.3, 1.7);
  s.lineTo(0.35, 1.7);
  s.lineTo(1.0, -0.55);
  s.lineTo(2.7, -0.55);
  s.lineTo(2.7, -0.05);
  s.lineTo(1.15, -0.05);
  s.lineTo(0.55, 1.95);
  s.lineTo(-0.55, 1.95);
  s.lineTo(-1.65, -1.7);
  s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.55, -0.05);
  hole.lineTo(0.55, -0.05);
  hole.lineTo(0.05, 1.3);
  hole.closePath();
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
})();
/**
 * The top of Avengers Tower at sunset: a landing deck high over the city, glass railings, the big "A" fallen off the
 * tower and lying cracked on the deck, other towers far below and around, a warm haze and a low sun behind.
 * `flash` lights everything (lightning, blasts).
 */
const TowerTop: React.FC<{ frame: number; flash?: number }> = ({ frame, flash = 0 }) => {
  const city = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => {
        const r = (k: string) => random(`ct-${k}-${i}`);
        const a = r("a") * Math.PI * 2;
        const d = 26 + r("d") ** 0.7 * 110;
        const tall = r("t") > 0.8;
        return { x: Math.cos(a) * d, z: Math.sin(a) * d - 20, w: 5 + r("w") * 8, top: tall ? 4 + r("h") * 24 : -50 + r("h") * 44, tone: r("c") };
      }),
    [],
  );
  const chunks = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const r = (k: string) => random(`ch-${k}-${i}`);
        const x = (r("x") - 0.5) * 16;
        const z = 5 - r("z") * 17;
        return { x: Math.abs(x) < 1.6 && Math.abs(z) < 2 ? x + 2.4 : x, z, s: 0.12 + r("s") ** 2 * 0.55, ry: r("r") * 6 };
      }),
    [],
  );
  sunsetMat.uniforms.uFlash.value = flash;
  const deck = "#6A6470";
  return (
    <>
      <mesh geometry={SUNSET_GEO} material={sunsetMat} />
      <mesh position={[-95, 22, -380]}>
        <sphereGeometry args={[26, 32, 16]} />
        <meshBasicMaterial color={hot("#FFD49A", 1.4)} toneMapped={false} fog={false} />
      </mesh>
      <Flare at={[-90, 22, -360]} size={120} color="#FF8A3A" power={1.3} k={0.5} />
      {/* clouds: a sunlit layer above and a sea of cloud far below the deck */}
      {Array.from({ length: 14 }, (_, i) => {
        const r = (k: string) => random(`sc-${k}-${i}`);
        return <Puff key={`ca${i}`} at={[(r("x") < 0.5 ? -1 : 1) * (60 + r("x") * 140), 70 + r("y") * 60, -200 - r("z") * 120]} size={40 + r("s") * 40} color={mixC("#2A1430", "#4A2240", r("c"))} k={0.6} />;
      })}
      {Array.from({ length: 18 }, (_, i) => {
        const r = (k: string) => random(`cb-${k}-${i}`);
        return <Puff key={`cb${i}`} at={[(r("x") - 0.5) * 260 + Math.sin(frame * 0.003 + i) * 3, -42 + r("y") * 8, -40 - r("z") * 160]} size={36 + r("s") * 40} color={mixC("#5A2A4E", "#A05060", r("c"))} k={0.7} />;
      })}
      <hemisphereLight args={[mixC("#7A5AB0", "#D8E0FF", flash), "#2A1A26", 0.85 + 1.8 * flash]} />
      {/* the low sun behind, a cool fill from the front */}
      <directionalLight position={[-9, 4.5, -12]} intensity={3.2} color="#FFB070" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-16, 16, 16, -16, 1, 60]} />
      </directionalLight>
      <directionalLight position={[6, 7, 9]} intensity={0.9 + 2.5 * flash} color="#A8B4FF" />
      {/* the tower itself, falling away below the deck */}
      <mesh position={[0, -60.3, -3]} receiveShadow>
        <boxGeometry args={[20, 120, 22]} />
        <meshStandardMaterial color="#3E4458" roughness={0.25} metalness={0.7} />
      </mesh>
      {/* the deck and the landing pad */}
      <mesh position={[0, -0.15, -3]} receiveShadow castShadow>
        <boxGeometry args={[20, 0.3, 22]} />
        <meshStandardMaterial color={deck} roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.4, 0.006, -1.2]} receiveShadow>
        <circleGeometry args={[5.2, 64]} />
        <meshStandardMaterial color="#3A3842" roughness={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.4, 0.012, -1.2]}>
        <ringGeometry args={[4.6, 4.9, 64]} />
        <meshStandardMaterial color="#E0B040" roughness={0.5} />
      </mesh>
      {/* landing lights round the pad */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const on = (Math.floor(frame / 6) + i) % 4 === 0;
        return <Flare key={`ll${i}`} at={[0.4 + Math.cos(a) * 5.4, 0.08, -1.2 + Math.sin(a) * 5.4]} size={on ? 0.6 : 0.35} color="#FFD27A" power={on ? 3 : 1.5} k={0.9} />;
      })}
      {/* glass railings at the edges, some panels smashed out */}
      {Array.from({ length: 10 }, (_, i) => {
        if (i === 3 || i === 7) return null;
        const x = -9 + i * 2;
        return (
          <group key={`gl${i}`} position={[x, 0.65, -13.6]}>
            <mesh>
              <boxGeometry args={[1.9, 1.1, 0.05]} />
              <meshStandardMaterial color="#9AC0E0" roughness={0.05} metalness={0.3} transparent opacity={0.28} />
            </mesh>
            <mesh position={[0.95, 0, 0]} castShadow>
              <boxGeometry args={[0.07, 1.2, 0.07]} />
              <meshStandardMaterial color="#2A2C34" metalness={0.8} roughness={0.3} />
            </mesh>
          </group>
        );
      })}
      {[-1, 1].map((sd) =>
        Array.from({ length: 10 }, (_, i) => (
          <group key={`gs${sd}${i}`} position={[sd * 9.8, 0.65, 7.2 - i * 2.1]}>
            <mesh rotation={[0, Math.PI / 2, 0]}>
              <boxGeometry args={[2.0, 1.1, 0.05]} />
              <meshStandardMaterial color="#9AC0E0" roughness={0.05} metalness={0.3} transparent opacity={0.25} />
            </mesh>
          </group>
        )),
      )}
      {/* the fallen A: its ring and the letter, cracked, leaning back on the deck */}
      <group position={[-1.5, 2.1, -8.8]} rotation={[-0.3, 0.22, 0.1]}>
        <mesh castShadow receiveShadow>
          <torusGeometry args={[2.35, 0.2, 14, 64, Math.PI * 1.78]} />
          <meshStandardMaterial color="#C8CCD8" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh geometry={A_GEO} position={[-0.25, 0, -0.17]} castShadow receiveShadow>
          <meshStandardMaterial color="#D8DCE6" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
      {/* the broken-off piece of the ring */}
      <mesh position={[1.6, 0.25, -7.4]} rotation={[Math.PI / 2, 0, 1.2]} castShadow>
        <torusGeometry args={[2.35, 0.2, 12, 24, 0.5]} />
        <meshStandardMaterial color="#C8CCD8" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* rubble on the deck */}
      {chunks.map((b, i) => (
        <mesh key={`k${i}`} position={[b.x, b.s * 0.4, b.z]} rotation={[b.ry, b.ry * 0.6, 0]} scale={b.s} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={i % 3 ? "#7A7480" : "#8E8890"} roughness={1} flatShading />
        </mesh>
      ))}
      {/* an antenna mast with a blinking red light */}
      <mesh position={[7.5, 4, -11]} castShadow>
        <cylinderGeometry args={[0.08, 0.14, 8, 8]} />
        <meshStandardMaterial color="#2A2C34" metalness={0.7} roughness={0.4} />
      </mesh>
      <Flare at={[7.5, 8.1, -11]} size={Math.floor(frame / 15) % 2 ? 0.9 : 0.4} color="#FF3A2A" power={3} k={0.9} />
      {/* the skyline ahead: dark towers standing against the sunset, windows coming on */}
      {Array.from({ length: 22 }, (_, i) => {
        const r = (k: string) => random(`sl-${k}-${i}`);
        const x = (i - 10.5) * 9 + (r("x") - 0.5) * 5;
        const z = -60 - r("z") * 90;
        const top = -6 + r("h") ** 1.5 * 48;
        const wd = 5 + r("w") * 7;
        return (
          <group key={`sl${i}`} position={[x, top, z]}>
            <mesh position={[0, -70, 0]}>
              <boxGeometry args={[wd, 140, wd]} />
              <meshStandardMaterial color={mixC("#1A1428", "#2A2038", r("c"))} roughness={0.4} metalness={0.5} />
            </mesh>
            {r("s") > 0.6 ? (
              <mesh position={[0, 4, 0]}>
                <coneGeometry args={[wd * 0.3, 8, 4]} />
                <meshStandardMaterial color="#1A1428" roughness={0.4} metalness={0.5} />
              </mesh>
            ) : null}
            {Array.from({ length: 7 }, (_, j) =>
              random(`slw-${i}-${j}`) > 0.45 ? (
                <mesh key={j} position={[(random(`slx-${i}-${j}`) - 0.5) * wd * 0.6, -2 - j * 3.4, wd / 2 + 0.05]}>
                  <planeGeometry args={[wd * 0.25, 0.7]} />
                  <meshBasicMaterial color={hot("#FFC27A", 1.3)} toneMapped={false} />
                </mesh>
              ) : null,
            )}
          </group>
        );
      })}
      {/* the city around and below */}
      {city.map((t, i) => (
        <group key={`ct${i}`} position={[t.x, t.top, t.z]}>
          <mesh position={[0, -60, 0]}>
            <boxGeometry args={[t.w, 120, t.w]} />
            <meshStandardMaterial color={mixC("#3A3452", "#5A4A6A", t.tone)} roughness={0.3} metalness={0.6} />
          </mesh>
          {[-2, -6, -10, -14].map((y, j) =>
            random(`cw-${i}-${j}`) > 0.35 ? (
              <mesh key={j} position={[0, y, t.w / 2 + 0.02]}>
                <planeGeometry args={[t.w * 0.8, 0.5]} />
                <meshBasicMaterial color={hot(random(`cc-${i}-${j}`) > 0.5 ? "#FFC27A" : "#FFE6B0", 1.2)} toneMapped={false} />
              </mesh>
            ) : null,
          )}
        </group>
      ))}
    </>
  );
};
const mixC = (a: string, b: string, t: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(t)).getHexString();

// ================================================================== Doom's dome
const DOME_GEO = new THREE.IcosahedronGeometry(1, 3);
const fresnelCache = new Map<string, THREE.ShaderMaterial>();
/** Clear in the middle, glowing at the rim: the classic force field. Additive, so it only ever adds light. */
const fresnelMat = (key: string, wire: boolean) => {
  const hitM = fresnelCache.get(key);
  if (hitM) return hitM;
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(GREEN) }, uK: { value: 1 }, uPow: { value: 2.6 }, uBase: { value: 0.02 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uK; uniform float uPow; uniform float uBase; varying vec3 vN; varying vec3 vV;
      void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = (pow(f, uPow) + uBase) * uK; gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    wireframe: wire,
    toneMapped: false,
  });
  fresnelCache.set(key, m);
  return m;
};

/** A cracked line running over the dome from a hit. */
const crackPts = (c: V3, r: number, hitDir: V3, k: number, seed: string, len: number): V3[] => {
  const pts: V3[] = [];
  let d = hitDir;
  const n = 7;
  for (let i = 0; i <= Math.ceil(n * k); i++) {
    pts.push(add3(c, d, r * 1.004));
    const j = (s: string) => (random(`${seed}-${s}-${i}`) - 0.5) * 2;
    d = norm3(add3(d, [j("x") * len, j("y") * len, j("z") * len]));
  }
  return pts;
};

// ================================================================== the video
export const DoomThreats2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const up = (t: number, d = 14, k = 70) => (F >= t ? spr(F, fps, t, { damping: d, stiffness: k, mass: 1 }) : 0);
  const stage = { sky: "#070A16", exposure: 1.05, bloom: 0.75, bloomRadius: 0.7 };
  const CAP_Y = 0.75;
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} {...p} />;
  /** A hero card in the set, with glowing eyes when `eyes` > 0. */
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number; eyes?: number; eyeColor?: string } = {}) => {
    const { sc = 1, eyes = 0, eyeColor = GREEN, ...rest } = p;
    const pose = (rest.pose ?? STAND) as Pose;
    const J = heroJoints(who, pose);
    const fl = 0.85 + 0.15 * Math.sin(F * 0.8 + at[0]);
    return (
      <React.Fragment key={`${who}-${rest.name ?? ""}`}>
        <Casts>
          <group position={at} scale={sc}>{HR(who, rest)}</group>
        </Casts>
        {eyes > 0.01
          ? [-1, 1].map((s) => {
              const e = J.head(s * 0.086, 0.262);
              const fx = rest.facing === -1 ? -e[0] : e[0];
              return <Flare key={s} at={[at[0] + sc * fx, at[1] + sc * e[1], at[2] + 0.12]} size={0.34 * sc * fl} color={eyeColor} power={4} k={0.9 * eyes} />;
            })
          : null}
      </React.Fragment>
    );
  };
  // the witches' Doom (the drawn Doom card), lit by the set
  const DS = 1.25;
  const DC: V3 = [0, 1.35, 0];
  const DR = 1.95;
  /** Doom's pose between keys. */
  const dkeys = (keys: [number, DP, Ease?][]): DP => {
    const ch = (k: keyof DP) => track(F, keys.map(([t, p, e]) => [t, p[k], e] as [number, number, Ease?]));
    return { armL: ch("armL"), foreL: ch("foreL"), armR: ch("armR"), foreR: ch("foreR"), head: ch("head"), lean: ch("lean") };
  };
  const DM = (p: Partial<DoomProps> = {}, at: V3 = [0, 0, 0]) => {
    const eg = p.eyeGlow ?? 0.85;
    const fl = 0.85 + 0.15 * Math.sin(F * 0.8);
    return (
      <React.Fragment key="doom">
        <Casts>
          <Doom frame={f2} fps={fps} name="doom" scale={DS} eyeGlow={eg} wind={Math.sin(f2 * 0.07) * 0.5} shadow={false} {...p} position={at} />
        </Casts>
        {[-1, 1].map((sd) => (
          <Flare key={`de${sd}`} at={[at[0] + sd * 0.09 * DS, at[1] + 2.11 * DS, at[2] + 0.2]} size={0.28 * DS * fl} color={GREEN} power={4} k={0.85 * eg} />
        ))}
      </React.Fragment>
    );
  };

  /** The dome round Doom: a faint skin, a glowing lattice, hit ripples and cracks. */
  const dome = (k: number, energy: number, hits: { t: number; dir: V3; color: string }[], crackK: number) => {
    if (k <= 0.01) return null;
    const skin = fresnelMat("skin", false);
    skin.uniforms.uK.value = 0.7 + 1.0 * energy;
    skin.uniforms.uPow.value = 3.2;
    skin.uniforms.uBase.value = 0.0;
    const lattice = fresnelMat("lat", true);
    lattice.uniforms.uK.value = 0.35 + 0.9 * energy;
    lattice.uniforms.uPow.value = 2.4;
    lattice.uniforms.uBase.value = 0.0;
    return (
      <group>
        <mesh position={DC} scale={DR * k} material={skin}>
          <sphereGeometry args={[1, 48, 32]} />
        </mesh>
        <mesh position={DC} scale={DR * k * 1.002} geometry={DOME_GEO} material={lattice} />
        {hits.map(({ t, dir, color }, i) => {
          const q = (F - t) / 14;
          if (q < 0 || q > 1) return null;
          const at = add3(DC, dir, DR * k * 1.01);
          const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...dir));
          const r = 0.2 + 1.6 * (1 - (1 - q) ** 2);
          return (
            <group key={`rp${i}`} position={at} quaternion={quat}>
              <mesh>
                <torusGeometry args={[r, 0.05 * (1 - q) + 0.01, 6, 48]} />
                <meshBasicMaterial color={hot(color, 3)} transparent opacity={1 - q} toneMapped={false} />
              </mesh>
            </group>
          );
        })}
        {crackK > 0.01
          ? Array.from({ length: 7 }, (_, i) => {
              const base = hits[hits.length - 1].dir;
              return <InkTube key={`ck${i}`} pts={crackPts(DC, DR * k, base, crackK, `ck${i}`, 0.35)} radius={0.028} color="#F0FFE8" outlineWidth={0} />;
            })
          : null}
      </group>
    );
  };

  // ============================================================ HOOK A: a bolt slams Doom's dome on frame 0
  const H1 = norm3([-0.55, 0.72, 0.42]);
  const H2 = norm3([0.6, 0.68, 0.42]);
  const tDoomsday = wf("hook", 4);
  const tShatter = C.doom;
  const hookA = () => {
    const p = u(0, tShatter + 8);
    const cam = orb([0, 1.85, 0], lerp(26, -14, p), lerp(5.4, 4.6, p), lerp(1.0, 1.45, p), 50, lerp(4, -2, p));
    const pose = dkeys([[0, BRACE], [tDoomsday - 4, BRACE], [tDoomsday + 2, SHOVE, "snap"], [tDoomsday + 14, BRACE, "io"], [C.hurt, BRACE], [C.hurt + 4, { ...BRACE, head: 6, lean: -6 }, "snap"], [tShatter - 2, BRACE, "io"], [tShatter + 6, PROUD, "back"]]);
    const shattered = F >= tShatter;
    const p1 = add3(DC, H1, DR);
    const p2 = add3(DC, H2, DR);
    const sky1: V3 = [-4.6, 15, 3.6];
    const sky2: V3 = [4.8, 15, 3.4];
    const energy = 0.35 + 0.65 * Math.max(hit(0, 10), F < 24 ? 1 : 0, hit(tDoomsday, 8), hit(C.hurt, 10));
    const crack = F >= C.hurt ? smooth01((F - C.hurt) / 6) * (0.55 + 0.45 * u(C.hurt + 6, tShatter)) : 0;
    const flash = 0.7 * hit(0, 6) + 0.3 * hit(tDoomsday, 4) + 0.5 * hit(C.hurt, 5) + 0.4 * hit(tShatter, 5) + 0.12;
    const q = shattered ? (F - tShatter) / fps : 0;
    return (
      <>
        <CineStage {...stage} camera={cam} fog={[30, 170]} fogColor="#6A2E4E" lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 6, k: 1.1, far: 0.1 }} flash={0.12 * hit(0, 3) + 0.15 * hit(C.hurt, 3) + 0.25 * hit(tShatter, 4)} flashColor="#E8FFE0" punch={punchIn(F, fps, C.hurt, 0.05, 10) * punchIn(F, fps, tShatter, 0.07, 12)} shake={addShake(addShake(shake(F, 0, { amp: 16, dur: 12, seed: "h0" }), shake(F, tDoomsday, { amp: 8, dur: 8, seed: "h1" })), addShake(shake(F, C.hurt, { amp: 15, dur: 11, seed: "h2" }), shake(F, tShatter, { amp: 20, dur: 14, seed: "h3" })))}>
          <TowerTop frame={F} flash={flash} />
          {DM({ ...pose, eyeGlow: 0.85 + 0.15 * hit(tShatter, 12), magic: 0.3 + 0.7 * hit(tShatter, 14), wind: 0.25 + 0.5 * hit(0, 14) + 0.6 * hit(tShatter, 14) })}
          {!shattered ? dome(1, energy, [{ t: 0, dir: H1, color: BOLT }, { t: tDoomsday, dir: H1, color: GREEN }, ...(F >= C.hurt ? [{ t: C.hurt, dir: H2, color: GOLD }] : [])], crack) : null}
          {/* the bolt pressing on the dome, then thrown back up */}
          {F < 24 ? <Bolt3D from={sky1} to={p1} seed={`b1-${f2}`} color={BOLT} radius={0.1} jag={0.06} /> : null}
          {F < 24 ? <Flare at={p1} size={1.4 + 0.3 * Math.sin(F * 2)} color={BOLT} power={3} k={0.85} /> : null}
          {F < 24 ? <pointLight position={add3(p1, H1, 0.5)} color={BOLT} intensity={40} distance={10} decay={1.6} /> : null}
          {F >= tDoomsday && F < tDoomsday + 9 ? <Bolt3D from={p1} to={sky1} seed={`b2-${f2}`} color={GREEN} radius={0.12} jag={0.05} /> : null}
          {F >= tDoomsday && F < tDoomsday + 9 ? <Flare at={p1} size={2.4} color={GREEN} power={4} k={1 - (F - tDoomsday) / 9} /> : null}
          {/* the gold blast */}
          {F >= C.hurt - 3 && F < C.hurt + 6 ? <Bolt3D from={sky2} to={p2} seed="gb" color={GOLD} radius={0.22} jag={0.008} segments={3} /> : null}
          {F >= C.hurt - 3 && F < C.hurt + 10 ? <Flare at={p2} size={1.8} color={GOLD} power={3} k={F < C.hurt + 6 ? 1 : 1 - (F - C.hurt - 6) / 4} /> : null}
          {F >= C.hurt && F < C.hurt + 14 ? <pointLight position={add3(p2, H2, 0.6)} color={GOLD} intensity={50 * hit(C.hurt, 8)} distance={10} decay={1.6} /> : null}
          <Impact frame={f2} start={0} at={add3(p1, H1, 0.15)} size={0.6} color={BOLT} hot="#6A9AFF" life={10} rays={12} sparks={12} />
          <Impact frame={f2} start={C.hurt} at={add3(p2, H2, 0.15)} size={0.7} color={GOLD_HOT} hot={GOLD} life={11} rays={14} sparks={14} />
          {/* the dome breaks into shards that fly off and fall */}
          {shattered
            ? Array.from({ length: 70 }, (_, i) => {
                const r = (k: string) => random(`sd-${k}-${i}`);
                const dir = norm3([r("x") - 0.5, r("y") * 0.9 + 0.05, r("z") - 0.5]);
                const v = 3.5 + 4 * r("v");
                const at = add3(add3(DC, dir, DR + v * q), [0, -5 * q * q, 0]);
                if (at[1] < 0.05) return null;
                return <Shard key={`sh${i}`} at={at} angle={r("a") * 6 + F * 0.3 * (r("w") - 0.5)} length={0.25 + 0.4 * r("s")} width={0.12 + 0.14 * r("q")} color={i % 3 ? "#7DFF5A" : "#C8FFB0"} core="#FFFFFF" />;
              })
            : null}
          {shattered ? <Flare at={DC} size={5 * hit(tShatter, 6) + 0.1} color={GREEN} power={2} k={0.7 * hit(tShatter, 6)} /> : null}
          {shattered ? <pointLight position={[0, 2.2, 1.4]} color={GREEN} intensity={60 * hit(tShatter, 8)} distance={14} decay={1.5} /> : null}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.42} seed={f2} color="#FFFFFF" inner={460} count={20} thickness={1.3} opacity={0.6 * hit(0, 6) + 0.6 * hit(tShatter, 7)} />
        <Caption lines={["WHO CAN HURT", "*DOCTOR DOOM?*"]} start={-12} end={C.doom + 6} y={CAP_Y} size={118} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ HOOK B: three things fall out of the storm behind him
  const hookB = () => {
    const t3 = C.three;
    const p = u(C.doom + 6, C.thor);
    const cam: CameraShot = { position: [lerp(0.9, 0.2, p), lerp(1.3, 1.7, p), lerp(8.0, 7.2, p)], lookAt: [lerp(0.3, 0, p), lerp(4.0, 4.6, p), -6], fov: 50, roll: lerp(-4, 1, p) };
    const LZ: V3[] = [
      [-3.0, 0, -6.0],
      [1.4, 0, -12.5],
      [2.9, 0, -6.5],
    ];
    const land = [t3, t3 + 4, t3 + 8];
    const fall = (i: number, from: V3, dur: number) => {
      const k = clamp01((F - (land[i] - dur)) / dur);
      return { k, at: mix3(from, LZ[i], k * k) as V3 };
    };
    const comet = fall(1, [7, 22, -20], 22);
    const rings = fall(2, [5.5, 15, -7], 22);
    const flash = 0.7 * hit(t3, 5) + 0.4 * hit(t3 + 4, 5) + 0.3 * hit(t3 + 8, 5) + 0.12;
    const look = dkeys([[C.doom, PROUD], [C.doom + 10, IDLE, "io"], [t3 - 6, IDLE], [t3, LOOK_UP, "snap"]]);
    return (
      <>
        <CineStage {...stage} camera={cam} fog={[30, 170]} fogColor="#6A2E4E" lens={{ focus: 7.5, blur: 4, k: 1.0, far: 0.08 }} flash={0.25 * hit(t3, 4)} flashColor="#FFFFFF" punch={punchIn(F, fps, t3, 0.04, 8)} shake={addShake(shake(F, t3, { amp: 12, dur: 9, seed: "t1" }), addShake(shake(F, t3 + 4, { amp: 9, dur: 8, seed: "t2" }), shake(F, t3 + 8, { amp: 9, dur: 8, seed: "t3" })))}>
          <TowerTop frame={F} flash={flash} />
          {DM({ ...look, eyeGlow: 1, magic: 0.4 })}
          {/* Thor's lightning: it crawls through the clouds first, then strikes */}
          {F >= t3 - 12 && F < t3 - 1 && (F - t3) % 4 < 2 ? <Bolt3D from={[LZ[0][0] - 6, 24, LZ[0][2] - 8]} to={[LZ[0][0] + 3, 21 + 2 * Math.sin(F), LZ[0][2] - 6]} seed={`cc-${f2}`} color={BOLT} radius={0.12} jag={0.1} /> : null}
          {land.map((t, i) => (F >= t && F < t + 10 ? <Bolt3D key={`pl${i}`} from={[LZ[i][0], 0, LZ[i][2]]} to={[LZ[i][0], 30, LZ[i][2]]} seed={`pl${i}`} color={["#E0ECFF", GOLD_HOT, "#C8F4FF"][i]} radius={0.7 * (1 - (F - t) / 10) + 0.05} jag={0.004} segments={2} outlineWidth={0} /> : null))}
          {/* Thor's lightning */}
          {F >= t3 - 1 && F < t3 + 7 ? <Bolt3D from={[LZ[0][0] + 1.5, 26, LZ[0][2] - 2]} to={LZ[0]} seed={`s1-${f2}`} color={BOLT} radius={0.16} jag={0.07} /> : null}
          {F >= t3 ? <Flare at={[LZ[0][0], 1.2, LZ[0][2]]} size={3 + 3 * hit(t3, 6)} color={BOLT} power={3} k={0.4 + 0.6 * hit(t3, 8)} /> : null}
          {/* the Sentry's gold comet */}
          {F >= land[1] - 22 && F < land[1] ? <Bolt3D from={mix3([7, 22, -20], LZ[1], clamp01(comet.k - 0.25) ** 2)} to={comet.at} seed="cm" color={GOLD} radius={0.2} jag={0.01} segments={3} /> : null}
          {F >= land[1] - 22 ? <Flare at={F < land[1] ? comet.at : [LZ[1][0], 1.6, LZ[1][2]]} size={F < land[1] ? 3 : 4 + 4 * hit(land[1], 6)} color={GOLD} power={4} k={F < land[1] ? 1 : 0.45 + 0.55 * hit(land[1], 8)} /> : null}
          {/* the Ten Rings, spinning down */}
          {F >= land[2] - 22
            ? Array.from({ length: 10 }, (_, i) => {
                const a = (i / 10) * Math.PI * 2 + F * 0.25;
                const spread = F < land[2] ? 0.5 : 0.5 + 1.2 * (1 - hit(land[2], 8));
                const at: V3 = [rings.at[0] + Math.cos(a) * spread, rings.at[1] + 0.4 + Math.sin(a * 2) * 0.1 + (F >= land[2] ? 0.6 : 0), rings.at[2] + Math.sin(a) * spread];
                return (
                  <mesh key={`rg${i}`} position={at} rotation={[Math.PI / 2 + 0.4 * Math.sin(a), a, 0]}>
                    <torusGeometry args={[0.32, 0.07, 10, 32]} />
                    <meshStandardMaterial color="#9AA4B8" metalness={0.9} roughness={0.25} emissive={hot(BLUE, 1)} emissiveIntensity={1.4} toneMapped={false} />
                  </mesh>
                );
              })
            : null}
          {F >= land[2] - 22 ? <Flare at={[rings.at[0], rings.at[1] + 0.6, rings.at[2]]} size={2.6 + 3 * hit(land[2], 6)} color={BLUE} power={3} k={0.7} /> : null}
          {land.map((t, i) => (
            <React.Fragment key={`ld${i}`}>
              {F >= t ? <pointLight position={[LZ[i][0], 1.5, LZ[i][2] + 1]} color={[BOLT, GOLD, BLUE][i]} intensity={45 * hit(t, 10) + 8} distance={14} decay={1.5} /> : null}
              <Impact frame={f2} start={t} at={[LZ[i][0], 0.6, LZ[i][2]]} size={1.6} color={["#E0ECFF", GOLD_HOT, "#C8F4FF"][i]} hot={[BOLT, GOLD, BLUE][i]} life={11} rays={12} sparks={12} squashY={0.6} />
              {F >= t
                ? Array.from({ length: 8 }, (_, j) => {
                    const q2 = (F - t) / 40;
                    if (q2 > 1) return null;
                    const a = (j / 8) * Math.PI * 2;
                    return <Puff key={j} at={[LZ[i][0] + Math.cos(a) * (0.5 + 3 * q2), 0.5 + q2 * 1.4, LZ[i][2] + Math.sin(a) * (0.5 + 2 * q2)]} size={2 + 3 * q2} color="#6A6A78" k={0.6 * (1 - q2)} />;
                  })
                : null}
            </React.Fragment>
          ))}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.25} seed={f2} color="#FFFFFF" inner={420} count={18} thickness={1.2} opacity={0.5 * hit(t3, 7)} />
        <Caption lines={["ONE OF", "*THESE THREE*"]} start={wf("hook", 11) - 3} end={C.thor + 12} y={CAP_Y} size={118} highlight={GREEN} />
      </>
    );
  };

  const rest = () => <AbsoluteFill style={{ background: "#000" }} />;
  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: C.doom + 6, render: hookB },
    { from: C.thor, push: "left", render: rest },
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
      {audio ? <Audio src={staticFile("audio/threats/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
