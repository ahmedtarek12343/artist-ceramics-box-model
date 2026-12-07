import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { Pose } from "../characters/Figure";
import { AXE_HEAD, Hero, heroHeight, HeroProps, heroJoints, HeroWho, Stormbreaker } from "../characters/Hero";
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
const TowerTop: React.FC<{ frame: number; flash?: number; aShake?: V3 }> = ({ frame, flash = 0, aShake = [0, 0, 0] }) => {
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
      <group position={[-1.5 + aShake[0], 2.1 + aShake[1], -8.8 + aShake[2]]} rotation={[-0.3, 0.22, 0.1]}>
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

  // ============================================================ THE HOOK: all three hit Doom, one after another, then he breaks free
  const sideP = (p: Partial<Pose>): Pose => ({ view: 1, ...p, footR: p.footR ?? p.legR?.[1] ?? 0, footL: p.footL ?? p.legL?.[1] ?? 0 });
  // Thor, in profile facing +x
  const T_FOLLOW = sideP({ lean: 18, head: -6, armR: [72, 80], armL: [-30, 10], legR: [44, 6], legL: [-26, -36] });
  const T_CATCH = sideP({ lean: 2, head: -10, armR: [118, 128], armL: [-20, 30], legR: [24, 2], legL: [-20, -24] });
  const T_RAISE = sideP({ lean: -6, head: -24, armR: [166, 174], armL: [30, 60], legR: [26, 0], legL: [-22, -26] });
  const T_POINT = sideP({ lean: 16, head: -4, armR: [98, 94], armL: [-30, 6], legR: [44, 6], legL: [-26, -36] });
  // the Sentry, in profile facing -x
  const S_COMET = sideP({ lean: 46, head: -14, armR: [112, 112], armL: [20, 40], legR: [-30, -40], legL: [-46, -60], footR: 40, footL: 40 });
  const S_PUNCH = sideP({ lean: 24, head: -6, armR: [88, 90], armL: [8, 100], legR: [-24, -46], legL: [-44, -70], footR: 40, footL: 40 });
  const S_HOVER = sideP({ lean: 8, head: -4, armR: [40, 90], armL: [20, 70], legR: [-6, -24], legL: [-20, -40], footR: 40, footL: 40 });
  const S_BLAST = sideP({ lean: 12, head: -2, armR: [92, 90], armL: [84, 86], legR: [-10, -30], legL: [-26, -46], footR: 40, footL: 40 });
  // front views
  const SH_THROW: Pose = { view: 0, lean: 6, head: 0, armR: [124, 134], armL: [-50, -80], legR: [26, 6], legL: [-24, -6] };
  const SH_GUARD: Pose = { view: 0, lean: 0, head: 0, armR: [64, 140], armL: [-56, -130], legR: [24, 4], legL: [-24, -4] };
  const TH_FRONT: Pose = { view: 0, armR: [62, 120], armL: [-26, -14], legR: [18, 4], legL: [-18, -4] };
  const SE_FRONT: Pose = { view: 0, armR: [34, 22], armL: [-34, -22], legR: [6, 14], legL: [-4, 18] };

  const tAv = C.avengers;
  const tDd = C.doomsday;
  const tCan = C.can;
  const tIts = wf("hook", 10);
  const tCatch = 16;
  const tSwing = tAv + 7;
  const tCrash = tDd + 12;
  const tBurst = C.doom;
  const AS = heroHeight("thor");

  /** Where Doom's hand is (side -1 = his left, on screen left), leaning with him. */
  const dHand = (at: V3, sd: 1 | -1, arm: number, fore: number, lean = 0, along = 0.5): V3 => {
    const a = arm * DEG;
    const b = (arm + fore) * DEG;
    const x = DS * sd * (0.48 + 0.35 * Math.sin(a) + along * Math.sin(b));
    const y = DS * (1.72 - 0.35 * Math.cos(a) - along * Math.cos(b));
    const l = lean * DEG;
    return [at[0] + x * Math.cos(l) - y * Math.sin(l), at[1] + x * Math.sin(l) + y * Math.cos(l), at[2] + 0.06];
  };
  /** Doom's green shield: a glowing lens of force with a lattice, turned toward the attacker. */
  const gShield = (at: V3, k: number, energy: number, ry: number) => {
    if (k <= 0.01) return null;
    const s = fresnelMat("shs", false);
    s.uniforms.uK.value = 0.9 + 1.4 * energy;
    s.uniforms.uPow.value = 2.2;
    s.uniforms.uBase.value = 0.06;
    const l = fresnelMat("shl", true);
    l.uniforms.uK.value = 0.5 + 1.0 * energy;
    l.uniforms.uPow.value = 1.6;
    l.uniforms.uBase.value = 0.05;
    return (
      <group key="gsh" position={at} rotation={[0, ry, 0]} scale={k}>
        <mesh scale={[0.12, 0.7, 0.7]} material={s}>
          <sphereGeometry args={[1, 32, 24]} />
        </mesh>
        <mesh scale={[0.125, 0.71, 0.71]} geometry={DOME_GEO} material={l} />
        <pointLight color={GREEN} intensity={10 + 30 * energy} distance={6} decay={1.6} />
      </group>
    );
  };
  const thorHand = (pose: Pose, at: V3): V3 => {
    const J = heroJoints("thor", pose);
    return [at[0] + J.armR.ha[0], at[1] + J.armR.ha[1], at[2] + 0.06];
  };
  const thorAxeHead = (pose: Pose, at: V3): V3 => {
    const J = heroJoints("thor", pose);
    const k = AXE_HEAD / 0.13;
    return [at[0] + J.armR.ha[0] + (J.armR.tip[0] - J.armR.ha[0]) * k, at[1] + J.armR.ha[1] + (J.armR.tip[1] - J.armR.ha[1]) * k, at[2] + 0.06];
  };
  const camOf = (pos: V3, la: V3, roll = 0, fov = 50): CameraShot => ({ position: pos, lookAt: la, fov, roll });
  const caps = () => (
    <>
      <Caption lines={["WHO CAN HURT", "*DOCTOR DOOM?*"]} start={-12} end={C.doom + 8} y={CAP_Y} size={118} highlight={GREEN} />
      <Caption lines={["ONE OF", "*THESE THREE*"]} start={C.one - 3} end={C.thor + 12} y={0.88} size={118} highlight={GREEN} />
    </>
  );

  // ---- 1: frame 0, Stormbreaker slams into Doom's shield; it flies back to Thor, lightning hits it, he throws the lightning
  const TH: V3 = [-2.4, 0, 0];
  const D1: V3 = [1.0, 0, -2.6];
  const hook1 = () => {
    const skid = track(F, [[0, 0], [8, 0.45, "out"], [tSwing + 1, 0.45], [tSwing + 8, 0.8, "out"]]);
    const D: V3 = [D1[0] + skid, 0, D1[2]];
    const recoil = hit(0, 6) + hit(tSwing + 1, 6);
    const dp = { armL: 100 - 16 * recoil, foreL: 4 + 20 * recoil, armR: 22 + 10 * recoil, foreR: 14, head: -4 + 8 * recoil, lean: -10 * recoil };
    const S = add3(dHand(D, -1, dp.armL, dp.foreL, dp.lean), [-0.24, 0.04, 0.3]);
    const tpose = keyed(F, [[0, T_FOLLOW], [7, T_FOLLOW], [tCatch - 3, T_CATCH, "io"], [tCatch + 3, T_CATCH], [tAv - 3, T_RAISE, "io"], [tSwing - 2, T_RAISE], [tSwing, T_POINT, "snap"]]);
    // the axe: pressed into the shield, then spinning back to his hand
    let axe: { at: V3; rot: number } | null = null;
    const gripOf = (head: V3, rot: number): V3 => [head[0] + 0.62 * AS * Math.sin(rot), head[1] - 0.62 * AS * Math.cos(rot), head[2]];
    const g0rot = -Math.PI / 2;
    const g0 = gripOf(add3(S, [-0.1, 0, 0]), g0rot);
    if (F < 5) {
      const rot = g0rot + 0.06 * Math.sin(F * 2.7);
      axe = { at: gripOf(add3(S, [-0.1 + 0.03 * Math.sin(F * 3), 0, 0]), rot), rot };
    } else if (F < tCatch) {
      const q = (F - 5) / (tCatch - 5);
      const H0 = thorHand(T_CATCH, TH);
      const at = mix3(g0, H0, q);
      axe = { at: [at[0], at[1] + Math.sin(q * Math.PI) * 1.0, at[2] + 0.3 * Math.sin(q * Math.PI)], rot: g0rot + q * Math.PI * 5 };
    }
    const head = thorAxeHead(T_RAISE, TH);
    const point = thorAxeHead(T_POINT, TH);
    const w1 = u(7, 14);
    const w2 = u(tSwing - 2, tSwing + 6);
    const LA_D: V3 = [0.3, 2.35, -2.4];
    const P_D: V3 = [1.0, 2.2, 3.4];
    const LA_T: V3 = [TH[0] + 0.5, 2.4, TH[2]];
    const P_T: V3 = [TH[0] + 0.9, 2.0, TH[2] + 5.0];
    let la = mix3(add3(LA_D, [0.1 * u(0, 7), 0, 0]), add3(LA_T, [0, 0.45 * u(tCatch, tAv), 0]), w1);
    let pos = mix3(add3(P_D, [0, 0, -0.3 * u(0, 7)]), add3(P_T, [0, -0.25 * u(tCatch, tAv), -0.5 * u(tCatch, tSwing)]), w1);
    la = mix3(la, [-0.6, 2.3, -1.3], w2);
    pos = mix3(pos, [-0.3, 2.1, 8.4 - 0.5 * u(tSwing + 6, tDd)], w2);
    const flash = 0.35 * hit(0, 6) + 0.3 * hit(tAv, 5) + 0.25 * hit(tSwing + 1, 5) + 0.12;
    const crackle = F >= tAv && F < tSwing + 10;
    return (
      <>
        <CineStage {...stage} camera={camOf(pos, la, lerp(4, -2, w1) + 2 * w2)} fog={[30, 170]} fogColor="#6A2E4E" lens={{ focus: Math.hypot(pos[0] - la[0], pos[2] - la[2]), blur: 5, k: 1.0, far: 0.08 }} flash={0.08 * hit(0, 3) + 0.08 * hit(tAv, 3) + 0.06 * hit(tSwing + 1, 3)} flashColor="#E8F0FF" punch={punchIn(F, fps, 0, 0.06, 10) * punchIn(F, fps, tAv, 0.04, 8)} shake={addShake(addShake(shake(F, 0, { amp: 18, dur: 12, seed: "a0" }), shake(F, tAv, { amp: 10, dur: 9, seed: "a1" })), shake(F, tSwing + 1, { amp: 12, dur: 10, seed: "a2" }))}>
          <TowerTop frame={F} flash={flash} />
          {DM({ ...dp, eyeGlow: 0.9 + 0.1 * recoil, wind: 0.3 + 0.6 * recoil }, D)}
          {gShield(S, 1 + 0.12 * recoil, 0.4 + 0.6 * recoil, 0.785)}
          {man("thor", TH, { pose: tpose, glow: F >= tAv ? 1 : 0.5, eyes: F >= tAv ? 1 : 0, eyeColor: BOLT, mood: "angry", expr: (F >= tAv - 2 && F < tAv + 12) || (F >= tSwing && F < tSwing + 10) ? "shout" : undefined, item: F >= tCatch, wind: 0.5 + 0.4 * u(tAv, tAv + 6) })}
          {axe ? <Stormbreaker position={axe.at} rotation={axe.rot} scale={AS} boil={boil} glow={1} seed={f2} /> : null}
          {axe && F >= 5 ? <Flare at={axe.at} size={0.8} color={BOLT} power={2} k={0.45} /> : null}
          {/* the hit on frame 0: lightning crawling between the axe and the shield */}
          {F < 7 ? <Bolt3D from={add3(S, [-0.9, 0.5, 0])} to={S} seed={`g0-${f2}`} color={BOLT} radius={0.07} jag={0.12} /> : null}
          {F < 7 ? <Bolt3D from={add3(S, [-0.7, -0.6, 0.1])} to={S} seed={`g1-${f2}`} color={BOLT} radius={0.05} jag={0.14} /> : null}
          <Flare at={S} size={1.1 * hit(0, 5) + 0.7 * hit(tSwing + 1, 5) + 0.45} color={F < 8 ? "#CFE0FF" : GREEN} power={2} k={0.6} />
          <Impact frame={f2} start={0} at={add3(S, [-0.15, 0, 0.1])} size={0.65} color="#E0ECFF" hot={BOLT} life={11} rays={14} sparks={16} />
          {/* lightning on "Avengers" */}
          {F >= tAv - 1 && F < tAv + 7 ? <Bolt3D from={[TH[0] + 1.8, 18, TH[2] - 5]} to={head} seed={`la-${f2}`} color={BOLT} radius={0.11} jag={0.07} /> : null}
          {crackle && F < tSwing ? <Bolt3D from={head} to={add3(head, [0.4 * Math.sin(F * 1.7), 0.7, 0.2])} seed={`ck-${f2}`} color={BOLT} radius={0.04} jag={0.14} /> : null}
          {crackle ? <Flare at={F < tSwing ? head : point} size={0.9 + 0.3 * Math.sin(F * 2.1) + 1.0 * hit(tAv, 6)} color={BOLT} power={2} k={0.55} /> : null}
          {crackle ? <pointLight position={add3(F < tSwing ? head : point, [0, 0, 0.6])} color={BOLT} intensity={14 + 22 * hit(tAv, 8)} distance={9} decay={1.5} /> : null}
          {/* he throws the lightning */}
          {F >= tSwing && F < tSwing + 10 ? <Bolt3D from={point} to={S} seed={`bm-${f2}`} color={BOLT} radius={0.15 * (1 - (F - tSwing) / 12)} jag={0.05} /> : null}
          <Impact frame={f2} start={tSwing + 1} at={add3(S, [-0.12, 0, 0.1])} size={0.8} color="#E0ECFF" hot={BOLT} life={10} rays={12} sparks={12} />
          <Impact frame={f2} start={tAv} at={head} size={0.45} color="#E0ECFF" hot={BOLT} life={9} rays={10} sparks={10} />
        </CineStage>
        <SpeedLines cx={0.5} cy={0.42} seed={f2} color="#FFFFFF" inner={460} count={20} thickness={1.3} opacity={0.7 * hit(0, 6) + 0.5 * hit(tAv, 6)} />
        {caps()}
      </>
    );
  };

  // ---- 2: on "Doomsday" the Sentry comes down like a comet and punches Doom into the fallen A; on "can" he blasts him
  const D2: V3 = [D1[0] + 0.8, 0, D1[2]];
  const DCR: V3 = [-0.7, 0, -7.4];
  const SP: V3 = [D2[0] + 1.2, 0.35, D2[2] + 0.3];
  const SHV: V3 = [1.9, 0.75, -3.2];
  const SE_FROM: V3 = [3.9, 10.4, -7.2];
  const hook2 = () => {
    const fq = clamp01((F - tDd) / (tCrash - tDd));
    const fe = 1 - (1 - fq) ** 1.6;
    const D: V3 = F < tDd ? D2 : F < tCrash ? [lerp(D2[0], DCR[0], fe), Math.sin(fq * Math.PI) * 1.3, lerp(D2[2], DCR[2], fe)] : DCR;
    const dp = dkeys([
      [tDd - 6, { armL: 100, foreL: 4, armR: 22, foreR: 14, head: -4, lean: 0 }],
      [tDd, { armL: 120, foreL: 30, armR: 110, foreR: 30, head: 14, lean: -28 }, "snap"],
      [tCrash, { armL: 130, foreL: 20, armR: 120, foreR: 20, head: 18, lean: -18 }],
      [tCrash + 4, { armL: 30, foreL: 20, armR: 40, foreR: 20, head: 16, lean: -6 }, "out"],
      [tCan - 3, { armL: 24, foreL: 16, armR: 30, foreR: 20, head: 10, lean: -4 }],
      [tCan + 2, { armL: 20, foreL: 10, armR: 100, foreR: 4, head: -4, lean: 4 }, "snap"],
    ]);
    const squash: [number, number] = F >= tCrash && F < tCrash + 6 ? [1 + 0.1 * hit(tCrash, 2), 1 - 0.12 * hit(tCrash, 2)] : [1, 1];
    // the Sentry
    const sq = clamp01((F - (tDd - 7)) / 7);
    const after = add3(SP, [-0.4, 0.2, 0]);
    let SA: V3 = F < tDd ? mix3(SE_FROM, SP, sq * sq) : F < tDd + 10 ? add3(SP, [-0.4 * u(tDd, tDd + 6), 0.2 * u(tDd, tDd + 10), 0]) : mix3(after, SHV, u(tDd + 10, tCan - 4));
    if (F >= tDd + 10) SA = add3(SA, [0, 0.06 * Math.sin(F * 0.2), 0]);
    const spose = keyed(F, [[tDd - 7, S_COMET], [tDd - 2, S_COMET], [tDd, S_PUNCH, "snap"], [tDd + 10, S_PUNCH], [tDd + 18, S_HOVER, "io"], [tCan - 3, S_HOVER], [tCan, S_BLAST, "snap"]]);
    const SJ = heroJoints("sentry", S_BLAST);
    const sHands: V3 = [SA[0] - (SJ.armR.ha[0] + SJ.armL.ha[0]) / 2, SA[1] + (SJ.armR.ha[1] + SJ.armL.ha[1]) / 2, SA[2] + 0.1];
    const shield = add3(dHand(DCR, 1, dp.armR, dp.foreR, dp.lean), [0.24, 0.04, 0.3]);
    const blasting = F >= tCan && F < tCan + 10;
    const chest: V3 = [D2[0], 2.0, D2[2] + 0.3];
    const c1 = u(tDd, tCrash + 2);
    const c2 = u(tCrash, C.hurt - 8);
    const la = add3(mix3([2.4, 2.7, -2.6], [0.3, 2.0, -5.4], c1), [0.2 * c2, 0, 0.2 * c2]);
    const pos = add3(mix3([5.4, 2.2, 3.4], [1.6, 2.3, 3.4], c1), [-0.2 * c2, -0.1 * c2, -0.6 * c2]);
    const aJ = hit(tCrash, 5) * 0.14 * Math.sin(F * 3.1);
    const flash = 0.35 * hit(tDd, 5) + 0.3 * hit(tCrash, 5) + 0.12 * (blasting ? 1 : 0) + 0.12;
    return (
      <>
        <CineStage {...stage} camera={camOf(pos, la, lerp(-4, 2, c1))} fog={[30, 170]} fogColor="#6A2E4E" lens={{ focus: Math.hypot(pos[0] - la[0], pos[2] - la[2]), blur: 4, k: 1.0, far: 0.08 }} flash={0.08 * hit(tDd, 3) + 0.06 * hit(tCrash, 3)} flashColor="#FFF4D8" punch={punchIn(F, fps, tDd, 0.06, 10) * punchIn(F, fps, tCrash, 0.04, 8)} shake={addShake(addShake(shake(F, tDd, { amp: 20, dur: 12, seed: "b0" }), shake(F, tCrash, { amp: 14, dur: 10, seed: "b1" })), shake(F, tCan, { amp: 6, dur: 10, seed: "b2" }))}>
          <TowerTop frame={F} flash={flash} aShake={[aJ, aJ * 0.4, 0]} />
          {DM({ ...dp, squash, eyeGlow: F >= tCan ? 1 : 0.8, wind: 0.3 + 0.6 * hit(tDd, 10), magic: F >= tCan ? 0.6 : 0 }, D)}
          {F < tDd ? gShield(add3(dHand(D, -1, dp.armL, dp.foreL, dp.lean), [-0.24, 0.04, 0.3]), 1 - u(tDd - 6, tDd - 1), 0.4, 0.785) : null}
          {F >= tCan - 1 ? gShield(shield, 0.4 + 0.6 * u(tCan - 1, tCan + 2), blasting ? 1 : 0.5, -0.785) : null}
          {man("sentry", SA, { pose: spose, facing: -1, glow: 1, mood: "angry", expr: F >= tDd - 2 && F < tDd + 10 ? "shout" : F >= tCan && F < tCan + 10 ? "grit" : undefined, wind: 0.9 })}
          {/* the comet trail on the way down */}
          {F < tDd ? <Bolt3D from={mix3(SE_FROM, SP, clamp01(sq - 0.35) ** 2)} to={SA} seed="sct" color={GOLD} radius={0.22} jag={0.01} segments={3} /> : null}
          {F < tDd + 4 ? <Flare at={add3(SA, [0, 1.5, 0.2])} size={F < tDd ? 2.2 : 2 * hit(tDd, 3)} color={GOLD} power={2} k={0.7} /> : null}
          <pointLight position={add3(SA, [0, 1.6, 0.8])} color={GOLD} intensity={18 + 30 * hit(tDd, 8) + (blasting ? 18 : 0)} distance={9} decay={1.5} />
          <Impact frame={f2} start={tDd} at={chest} size={0.75} color={GOLD_HOT} hot={GOLD} life={11} rays={14} sparks={16} />
          <Impact frame={f2} start={tCrash} at={[DCR[0], 1.4, DCR[2] + 0.3]} size={1.2} color="#E8E0D8" hot="#A89880" life={12} rays={10} sparks={14} />
          {F >= tCrash
            ? Array.from({ length: 10 }, (_, j) => {
                const q2 = (F - tCrash) / 36;
                if (q2 > 1) return null;
                const a = (j / 10) * Math.PI * 2;
                return <Puff key={`dp${j}`} at={[DCR[0] + Math.cos(a) * (0.6 + 2.2 * q2), 0.6 + 1.6 * q2 + 0.5 * Math.sin(a * 3), DCR[2] + 0.3 + Math.sin(a) * (0.4 + 1.2 * q2)]} size={1.6 + 2.6 * q2} color="#7A7280" k={0.65 * (1 - q2)} />;
              })
            : null}
          {F >= tCrash
            ? Array.from({ length: 12 }, (_, j) => {
                const r = (k: string) => random(`cr-${k}-${j}`);
                const t = (F - tCrash) / fps;
                const at: V3 = [DCR[0] + (r("x") - 0.5) * 7 * t, 1.4 + (2 + 3 * r("y")) * t - 7 * t * t, DCR[2] + 0.4 + r("z") * 3 * t];
                if (at[1] < 0.05) return null;
                return (
                  <mesh key={`rk${j}`} position={at} rotation={[t * 9 * r("a"), t * 7, 0]} scale={0.08 + 0.12 * r("s")} castShadow>
                    <dodecahedronGeometry args={[1, 0]} />
                    <meshStandardMaterial color="#8E8890" roughness={1} flatShading />
                  </mesh>
                );
              })
            : null}
          {/* "can": a gold blast from both hands, caught on the green shield */}
          {blasting ? <Bolt3D from={sHands} to={shield} seed={`gb-${f2}`} color={GOLD} radius={0.16} jag={0.01} segments={3} outlineWidth={0} /> : null}
          {blasting ? <Bolt3D from={sHands} to={shield} seed={`gc-${f2}`} color={GOLD_HOT} radius={0.06} jag={0.005} segments={3} outlineWidth={0} /> : null}
          {blasting ? <Flare at={shield} size={1.4 + 0.3 * Math.sin(F * 2.3)} color={GOLD} power={2} k={0.6} /> : null}
          {blasting ? <Flare at={sHands} size={1.0} color={GOLD_HOT} power={2} k={0.6} /> : null}
          <Impact frame={f2} start={tCan + 1} at={shield} size={0.8} color={GOLD_HOT} hot={GREEN} life={9} rays={12} sparks={14} />
        </CineStage>
        <SpeedLines cx={0.5} cy={0.4} seed={f2} color="#FFFFFF" inner={440} count={20} thickness={1.3} opacity={0.8 * hit(tDd, 7)} />
        {caps()}
      </>
    );
  };

  // ---- 3: on "hurt" Shang-Chi sends the Ten Rings in, one after another; they lock round Doom
  const SG: V3 = [-3.3, 0, -4.4];
  const RING_FLY = 7;
  const tRing = (i: number) => C.hurt - RING_FLY + i * 1.6;
  const lockY = (i: number) => DS * (0.36 + i * 0.15);
  const lockR = (i: number) => DS * (0.75 - 0.05 * (i / 9));
  const ringMat = (k: number, key: string) => <meshStandardMaterial key={key} color="#A8B2C8" metalness={0.9} roughness={0.22} emissive={hot(BLUE, 0.7)} emissiveIntensity={0.25 + 0.5 * k} toneMapped={false} />;
  /** One ring: in flight from Shang's hand, locked round Doom, or (after the burst) thrown off. */
  const ring = (i: number, hand: V3, D: V3) => {
    const q = clamp01((F - tRing(i)) / RING_FLY);
    if (F < tRing(i)) return null;
    const lock: V3 = [D[0], D[1] + lockY(i), D[2]];
    const tight = F >= tBurst - 6 ? 0.92 + 0.02 * Math.sin(F * 2.5 + i) : 1;
    let at: V3;
    let r: number;
    let rot: [number, number, number];
    if (F >= tBurst) {
      const t = (F - tBurst) / fps;
      const a = i * 2.4 + 0.5;
      const v = 5 + 3 * random(`rv${i}`);
      at = [lock[0] + Math.cos(a) * v * t, lock[1] + (2 + 2 * random(`ry${i}`)) * t - 4.9 * t * t, lock[2] - Math.abs(Math.sin(a)) * v * t * 0.8];
      r = lockR(i) * 0.6;
      rot = [Math.PI / 2 + t * 8 * (random(`rx${i}`) - 0.5), t * 12, t * 6];
    } else if (q < 1) {
      const e = q * (2 - q);
      at = mix3(hand, lock, e);
      at[1] += Math.sin(q * Math.PI) * 0.9;
      r = lerp(0.3, lockR(i), q * q);
      rot = [Math.PI / 2 - 0.25 + (1 - q) * F * 0.6, (1 - q) * F * 0.9, 0];
    } else {
      at = add3(lock, [0.02 * Math.sin(F * 3 + i), 0, 0]);
      r = lockR(i) * tight;
      rot = [Math.PI / 2 - 0.22, F * 0.15, 0];
    }
    const glow = q >= 1 ? 0.6 + 0.4 * hit(tRing(i) + RING_FLY, 6) + (F >= tBurst - 6 ? 0.4 : 0) : 0.5;
    return (
      <mesh key={`ring${i}`} position={at} rotation={rot} castShadow>
        <torusGeometry args={[r, 0.05, 10, 48]} />
        {ringMat(glow, `rm${i}`)}
      </mesh>
    );
  };
  const PINNED: DP = { armL: 10, foreL: 4, armR: 12, foreR: 4, head: 6, lean: 3 };
  const hook3 = () => {
    const shieldPose: DP = { armL: 20, foreL: 10, armR: 100, foreR: 4, head: -4, lean: 4 };
    const dp0 = dkeys([[C.hurt - 8, shieldPose], [C.hurt - 2, shieldPose], [C.hurt + 1, PINNED, "snap"]]);
    const strain = F >= C.hurt + 6 ? 1 : 0;
    const dp = { ...dp0, lean: dp0.lean + strain * 3 * Math.sin(F * 1.3), head: dp0.head + strain * 3 * Math.sin(F * 1.9) };
    const throwing = F >= tRing(0) - 2;
    const spose = throwing ? SH_THROW : SH_GUARD;
    const J = heroJoints("shang", SH_THROW);
    const hand: V3 = [SG[0] + J.armR.ha[0], SG[1] + J.armR.ha[1], SG[2] + 0.1];
    const p = u(C.hurt - 8, C.doom - 4);
    const pos = mix3([-4.4, 2.0, 1.6], [-4.0, 2.05, 0.6], p);
    const la = mix3([-2.0, 2.0, -6.6], [-1.7, 2.1, -7.0], p);
    const locked = Array.from({ length: 10 }, (_, i) => (F >= tRing(i) + RING_FLY ? 1 : 0)).reduce((a: number, b) => a + b, 0);
    const lastLock = Math.max(...Array.from({ length: 10 }, (_, i) => (F >= tRing(i) + RING_FLY ? tRing(i) + RING_FLY : -99)));
    return (
      <>
        <CineStage {...stage} camera={camOf(pos, la, lerp(3, -2, p))} fog={[30, 170]} fogColor="#6A2E4E" lens={{ focus: Math.hypot(pos[0] - DCR[0], pos[2] - DCR[2]), blur: 2, k: 1.0, far: 0.06 }} flash={0.06 * hit(C.hurt, 3)} flashColor="#C8F4FF" punch={punchIn(F, fps, C.hurt, 0.03, 8)} shake={addShake(shake(F, C.hurt, { amp: 8, dur: 8, seed: "c0" }), shake(F, lastLock, { amp: 4, dur: 5, seed: `c${locked}` }))}>
          <TowerTop frame={F} flash={0.12 + 0.2 * hit(C.hurt, 5)} />
          {DM({ ...dp, eyeGlow: 0.9 + 0.1 * strain, wind: 0.4, magic: F < C.hurt ? 0.5 : 0 }, DCR)}
          {F < C.hurt ? gShield(add3(dHand(DCR, 1, dp.armR, dp.foreR, dp.lean), [0.24, 0.04, 0.3]), 1 - u(C.hurt - 3, C.hurt), 0.5, -0.785) : null}
          {man("shang", SG, { pose: spose, glow: 1, mood: "angry", expr: throwing && F < C.hurt + 10 ? "shout" : undefined, item: !throwing, wind: 0.4 })}
          <pointLight position={[hand[0], hand[1], hand[2] + 0.6]} color={BLUE} intensity={4 + 4 * Math.sin(F * 0.7) ** 2} distance={5} decay={1.5} />
          {throwing ? <Flare at={hand} size={0.6 + 0.15 * Math.sin(F * 1.4)} color={BLUE} power={2} k={0.5} /> : null}
          {Array.from({ length: 10 }, (_, i) => ring(i, hand, DCR))}
          {locked > 0 ? <pointLight position={[DCR[0], 1.6, DCR[2] + 1.2]} color={BLUE} intensity={3 + 0.8 * locked} distance={6} decay={1.5} /> : null}
          {Array.from({ length: 10 }, (_, i) => (i % 3 ? null :
            <Impact key={`ri${i}`} frame={F} start={Math.round(tRing(i) + RING_FLY)} at={[DCR[0] + lockR(i) * 0.9, lockY(i), DCR[2] + 0.4]} size={0.16} color="#C8F4FF" hot={BLUE} life={6} rays={8} sparks={6} />
          ))}
        </CineStage>
        {caps()}
      </>
    );
  };

  // ---- 4: on "Doom" he bursts the rings off in a green explosion
  const hook4 = () => {
    const dp = dkeys([[tBurst - 5, PINNED], [tBurst - 1, { ...PINNED, armL: 18, armR: 20, head: 10 }], [tBurst + 3, { armL: 124, foreL: 30, armR: 124, foreR: 30, head: -10, lean: 0 }, "back"], [tIts, { armL: 110, foreL: 34, armR: 110, foreR: 34, head: -6, lean: 0 }, "io"]]);
    const strain = F < tBurst ? 1 : 0;
    const dpj = { ...dp, lean: dp.lean + strain * 4 * Math.sin(F * 1.7), head: dp.head + strain * 3 * Math.sin(F * 2.3) };
    const q = F >= tBurst ? (F - tBurst) / 12 : -1;
    const burst = fresnelMat("burst", false);
    burst.uniforms.uK.value = q >= 0 && q < 1 ? 1.4 * (1 - q) : 0;
    burst.uniforms.uPow.value = 1.8;
    burst.uniforms.uBase.value = 0.0;
    const p = u(tBurst, tIts);
    const pos = add3(DCR, [lerp(0.5, 0.9, p), lerp(1.6, 1.5, p), lerp(3.4 - 0.4 * u(tBurst - 4, tBurst), 5.6, p)]);
    const la = add3(DCR, [0, lerp(2.35, 2.1, p), 0]);
    const center: V3 = [DCR[0], 1.9, DCR[2] + 0.1];
    return (
      <>
        <CineStage {...stage} camera={camOf(pos, la, lerp(-3, 2, p))} fog={[30, 170]} fogColor="#6A2E4E" lens={{ focus: Math.hypot(pos[0] - la[0], pos[2] - la[2]), blur: 7, k: 1.1, far: 0.1 }} flash={0.12 * hit(tBurst, 4)} flashColor="#E8FFE0" punch={punchIn(F, fps, tBurst, 0.09, 12)} shake={addShake(shake(F, tBurst - 5, { amp: 3, dur: 5, seed: "d0" }), shake(F, tBurst, { amp: 24, dur: 14, seed: "d1" }))}>
          <TowerTop frame={F} flash={0.12 + 0.35 * hit(tBurst, 6)} />
          {DM({ ...dpj, eyeGlow: 1, wind: 0.4 + 0.8 * hit(tBurst, 14), magic: F >= tBurst ? 0.4 + 0.6 * hit(tBurst, 14) : 0 }, DCR)}
          {Array.from({ length: 10 }, (_, i) => ring(i, DCR, DCR))}
          {F < tBurst ? <Bolt3D from={add3(center, [-0.6, 0.4 * Math.sin(F), 0.3])} to={add3(center, [0.6, 0.5 * Math.cos(F * 1.3), 0.3])} seed={`dc-${f2}`} color={GREEN} radius={0.04} jag={0.16} /> : null}
          {q >= 0 && q < 1 ? (
            <mesh position={[center[0], 1.2, center[2]]} rotation={[Math.PI / 2 - 0.2, 0, 0]}>
              <torusGeometry args={[0.6 + 5 * (1 - (1 - q) ** 3), 0.08 * (1 - q) + 0.02, 8, 72]} />
              <meshBasicMaterial color={hot(GREEN, 2.5)} transparent opacity={1 - q} toneMapped={false} />
            </mesh>
          ) : null}
          <Flare at={center} size={F >= tBurst ? 1.5 * hit(tBurst, 6) + 0.1 : 0.7 + 0.3 * u(tBurst - 5, tBurst)} color={GREEN} power={2} k={F >= tBurst ? 0.7 * hit(tBurst, 6) : 0.35} />
          <pointLight position={add3(center, [0, 0.3, 1.4])} color={GREEN} intensity={F >= tBurst ? 45 * hit(tBurst, 10) + 10 : 12} distance={14} decay={1.5} />
          <Impact frame={f2} start={tBurst} at={add3(center, [0, 0, -0.2])} size={0.8} color={GREEN_HOT} hot={GREEN} life={12} rays={18} sparks={20} />
          {F >= tBurst
            ? Array.from({ length: 26 }, (_, i) => {
                const r = (k: string) => random(`bs-${k}-${i}`);
                const t = (F - tBurst) / fps;
                const dir = norm3([(r("x") - 0.5) * 2, r("y") * 0.8 - 0.1, -0.2 - r("z")]);
                const at = add3(add3(center, dir, 0.4 + (4 + 4 * r("v")) * t), [0, -3 * t * t, 0]);
                if (at[1] < 0.05) return null;
                return <Shard key={`bs${i}`} at={at} angle={r("a") * 6 + F * 0.3 * (r("w") - 0.5)} length={0.2 + 0.3 * r("s")} width={0.1 + 0.1 * r("q")} color={i % 3 ? GREEN : "#C8FFB0"} core="#FFFFFF" />;
              })
            : null}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.38} seed={f2} color="#FFFFFF" inner={420} count={22} thickness={1.4} opacity={0.85 * hit(tBurst, 8)} />
        {caps()}
      </>
    );
  };

  // ---- 5: the three land in front of him, one on each word: Thor in lightning, the Sentry in gold, Shang-Chi with the rings
  const P_TH: V3 = [-1.35, 0, -3.0];
  const P_SE: V3 = [0.05, 0.35, -3.6];
  const P_SG: V3 = [1.35, 0, -3.0];
  const hook5 = () => {
    const land = [C.one, C.these, C.three];
    const drop = (t: number, from: number, dur = 6) => (F < t - dur ? null : F < t ? from * (1 - ((F - (t - dur)) / dur) ** 2) : 0);
    const sq = (t: number): [number, number, number] => (F >= t && F < t + 6 ? [1 + 0.1 * hit(t, 2), 1 - 0.12 * hit(t, 2), 1] : [1, 1, 1]);
    const yT = drop(land[0], 3, 3);
    const yS = drop(land[1], 9, 7);
    const yG = drop(land[2], 6);
    const lift = 0.4 + 2.3 * u(tIts, C.thor);
    const D: V3 = [-0.1, lift, DCR[2]];
    const p = u(tIts, C.thor);
    const pos: V3 = [lerp(0.3, 0.1, p), lerp(1.0, 1.15, p), lerp(8.8, 8.0, p)];
    const la: V3 = [-0.1, lerp(2.7, 2.9, p), -4];
    const flash = 0.35 * hit(land[0], 5) + 0.25 * hit(land[1], 5) + 0.2 * hit(land[2], 5) + 0.12;
    return (
      <>
        <CineStage {...stage} camera={camOf(pos, la, lerp(-3, 1, p))} fog={[30, 170]} fogColor="#6A2E4E" lens={{ focus: Math.hypot(pos[0] - P_SE[0], pos[2] - P_SE[2]), blur: 4, k: 1.0, far: 0.1 }} flash={0.08 * hit(land[0], 4)} flashColor="#FFFFFF" punch={punchIn(F, fps, land[0], 0.04, 8)} shake={addShake(shake(F, land[0], { amp: 12, dur: 9, seed: "e1" }), addShake(shake(F, land[1], { amp: 10, dur: 8, seed: "e2" }), shake(F, land[2], { amp: 9, dur: 8, seed: "e3" })))}>
          <TowerTop frame={F} flash={flash} />
          {DM({ armL: 70, foreL: 40, armR: 70, foreR: 40, head: -4, lean: 0, eyeGlow: 1, magic: 0.5 + 0.2 * Math.sin(F * 0.3), wind: 0.6 }, D)}
          <Flare at={[D[0], D[1] + 1.4, D[2] - 0.2]} size={3} color={GREEN} power={1.2} k={0.4} />
          <pointLight position={[D[0], D[1] + 1.5, D[2] + 1.2]} color={GREEN} intensity={25} distance={10} decay={1.5} />
          {yT !== null ? <group scale={sq(land[0])}>{man("thor", [P_TH[0], yT, P_TH[2]], { pose: TH_FRONT, glow: 1, eyes: 1, eyeColor: BOLT, mood: "angry", item: true, wind: 0.5 })}</group> : null}
          {yS !== null ? man("sentry", [P_SE[0], P_SE[1] + yS + 0.06 * Math.sin(F * 0.2), P_SE[2]], { pose: SE_FRONT, glow: 1, mood: "angry", wind: 0.6 }) : null}
          {yG !== null ? <group scale={sq(land[2])}>{man("shang", [P_SG[0], yG, P_SG[2]], { pose: SH_GUARD, glow: 1, mood: "angry", item: true, wind: 0.4 })}</group> : null}
          {/* Thor's lightning, the Sentry's gold, the rings' blue */}
          {F >= land[0] - 2 && F < land[0] + 6 ? <Bolt3D from={[P_TH[0] + 1.2, 24, P_TH[2] - 3]} to={[P_TH[0], 0.1, P_TH[2]]} seed={`lt-${f2}`} color={BOLT} radius={0.18} jag={0.07} /> : null}
          {F >= land[1] - 7 && F < land[1] ? <Bolt3D from={[P_SE[0] + 2, 22, P_SE[2] - 6]} to={[P_SE[0], P_SE[1] + (yS ?? 0) + 1.5, P_SE[2]]} seed="ls" color={GOLD} radius={0.22} jag={0.01} segments={3} /> : null}
          {land.map((t, i) => (F >= t && F < t + 7 ? <Bolt3D key={`pl${i}`} from={[[P_TH, P_SE, P_SG][i][0], 0, [P_TH, P_SE, P_SG][i][2]]} to={[[P_TH, P_SE, P_SG][i][0], 30, [P_TH, P_SE, P_SG][i][2]]} seed={`pl${i}`} color={["#E0ECFF", GOLD_HOT, "#C8F4FF"][i]} radius={0.22 * (1 - (F - t) / 7) + 0.02} jag={0.004} segments={2} outlineWidth={0} /> : null))}
          {F >= land[2] - 6 && F < land[2] + 4
            ? Array.from({ length: 10 }, (_, i) => {
                const a = (i / 10) * Math.PI * 2 + F * 0.4;
                const yy = (yG ?? 0) + 1.4 + Math.sin(a * 2) * 0.2;
                return (
                  <mesh key={`lr${i}`} position={[P_SG[0] + Math.cos(a) * 0.8, yy, P_SG[2] + Math.sin(a) * 0.8]} rotation={[Math.PI / 2 + 0.4 * Math.sin(a), a, 0]}>
                    <torusGeometry args={[0.3, 0.06, 10, 32]} />
                    {ringMat(1, `lrm${i}`)}
                  </mesh>
                );
              })
            : null}
          {land.map((t, i) => {
            const P = [P_TH, P_SE, P_SG][i];
            return (
              <React.Fragment key={`ld${i}`}>
                {F >= t ? <pointLight position={[P[0], 1.6, P[2] + 1.2]} color={[BOLT, GOLD, BLUE][i]} intensity={40 * hit(t, 10) + 10} distance={10} decay={1.5} /> : null}
                <Impact frame={f2} start={t} at={[P[0], 0.5, P[2] + 0.3]} size={1.0} color={["#E0ECFF", GOLD_HOT, "#C8F4FF"][i]} hot={[BOLT, GOLD, BLUE][i]} life={10} rays={12} sparks={12} squashY={0.6} />
                {F >= t
                  ? Array.from({ length: 8 }, (_, j) => {
                      const q2 = (F - t) / 34;
                      if (q2 > 1) return null;
                      const a = (j / 8) * Math.PI * 2;
                      return <Puff key={j} at={[P[0] + Math.cos(a) * (0.4 + 2.2 * q2), 0.35 + q2 * 1.0, P[2] + Math.sin(a) * (0.4 + 1.4 * q2)]} size={1.4 + 2.4 * q2} color="#6A6A78" k={0.55 * (1 - q2)} />;
                    })
                  : null}
              </React.Fragment>
            );
          })}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#FFFFFF" inner={420} count={18} thickness={1.2} opacity={0.5 * hit(land[0], 7)} />
        {caps()}
      </>
    );
  };

  const rest = () => <AbsoluteFill style={{ background: "#000" }} />;
  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook1 },
    { from: tDd - 6, render: hook2 },
    { from: C.hurt - 8, render: hook3 },
    { from: C.doom - 4, render: hook4 },
    { from: tIts, render: hook5 },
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
