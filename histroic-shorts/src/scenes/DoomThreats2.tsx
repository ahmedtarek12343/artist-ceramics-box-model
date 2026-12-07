import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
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
import { keyed, track } from "./armyPoses";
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
const BRACE: Pose = { view: 0, head: -8, armR: [26, 14], armL: [-132, -150], legR: [16, 3], legL: [-14, -2] };
/** Shoves the hand out: the bolt goes back where it came from. */
const SHOVE: Pose = { view: 0, head: -2, armR: [30, 20], armL: [-104, -98], legR: [18, 4], legL: [-16, -3] };
/** Arms out, the shield gone, unhurt. */
const PROUD: Pose = { view: 0, head: -6, armR: [34, 40], armL: [-34, -40], legR: [12, 2], legL: [-12, -2] };
const LOOK_UP: Pose = { view: 0, head: -16, armR: [18, 24], armL: [-18, -24], legR: [12, 2], legL: [-12, -2] };

// ================================================================== the set
const RAIN = 150;
/**
 * The battlefield: a ruined avenue at night in a thunderstorm. Wet asphalt with puddles, broken towers with a few lit
 * windows, wrecked cars, rubble, Doom's green fires and rain. `flash` is a lightning flash lighting everything.
 */
const StormRuins: React.FC<{ frame: number; flash?: number; green?: number }> = ({ frame, flash = 0, green = 1 }) => {
  const towers = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const r = (k: string) => random(`tw-${k}-${i}`);
        const side = i % 2 ? 1 : -1;
        const z = -3 - Math.floor(i / 2) * 6.5 - r("z") * 2;
        return { x: side * (7 + r("x") * 5), z, w: 4 + r("w") * 3, d: 4 + r("d") * 3, h: 9 + r("h") * 20, broken: r("b") > 0.45, tilt: (r("t") - 0.5) * 0.5, tone: r("c") };
      }),
    [],
  );
  const rubble = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => {
        const r = (k: string) => random(`rb-${k}-${i}`);
        const x = (r("x") - 0.5) * 13;
        const z = 2 - r("z") * 30;
        return { x: Math.abs(x) < 1.4 && z > -3 ? x + Math.sign(x || 1) * 1.6 : x, z, s: 0.15 + r("s") ** 2 * 0.9, ry: r("r") * 6 };
      }),
    [],
  );
  const asphalt = "#24252E";
  skyMat.uniforms.uFlash.value = flash;
  return (
    <>
      <mesh geometry={SKY_GEO} material={skyMat} />
      {/* storm clouds, lit from inside when the lightning goes */}
      {Array.from({ length: 16 }, (_, i) => {
        const r = (k: string) => random(`cl-${k}-${i}`);
        return <Puff key={`cl${i}`} at={[(r("x") - 0.5) * 90 + Math.sin(frame * 0.004 + i) * 2, 22 + r("y") * 20, -40 - r("z") * 40]} size={22 + r("s") * 26} color={mixC("#1C2440", "#6A7AB0", flash * (0.5 + 0.5 * r("f")))} k={0.85} />;
      })}
      <hemisphereLight args={[mixC("#4A5A9E", "#B8C8FF", flash), "#1A1620", 1.25 + 2.2 * flash]} />
      <directionalLight position={[-7, 11, 7]} intensity={2.4 + 3 * flash} color="#C8D4FF" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 60]} />
      </directionalLight>
      <directionalLight position={[6, 5, -9]} intensity={1.1 * green} color="#6AFF8A" />
      {/* wet road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -30]} receiveShadow>
        <planeGeometry args={[60, 90]} />
        <meshStandardMaterial color={asphalt} roughness={0.55} metalness={0.15} />
      </mesh>
      {/* puddles: they catch the sky and the fires */}
      {[[-1.8, 1.2, 1.4, 0.7], [2.2, -1.5, 1.8, 0.9], [-3.4, -6, 2.4, 1.0], [1.2, -10, 2.0, 0.8], [3.8, 2.6, 1.2, 0.6]].map(([x, z, a, b], i) => (
        <mesh key={`pd${i}`} rotation={[-Math.PI / 2, 0, 0.4 * i]} position={[x, 0.01, z]} scale={[a, b, 1]} receiveShadow>
          <circleGeometry args={[1, 28]} />
          <meshStandardMaterial color="#0C0E16" roughness={0.08} metalness={0.85} />
        </mesh>
      ))}
      {/* broken lane markings */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={`ln${i}`} rotation={[-Math.PI / 2, 0, 0.05 * Math.sin(i * 3)]} position={[0.1 * Math.sin(i), 0.008, 3 - i * 4.4]}>
          <planeGeometry args={[0.16, 1.8]} />
          <meshStandardMaterial color="#8A7A4A" roughness={0.8} />
        </mesh>
      ))}
      {/* sidewalks */}
      {[-1, 1].map((s) => (
        <mesh key={`sw${s}`} position={[s * 6.2, 0.12, -30]} receiveShadow castShadow>
          <boxGeometry args={[2.4, 0.24, 90]} />
          <meshStandardMaterial color="#3A3B46" roughness={0.85} />
        </mesh>
      ))}
      {/* the towers */}
      {towers.map((t, i) => {
        const col = mixC("#2E3140", "#454858", t.tone);
        const winCols = Math.max(2, Math.floor(t.w / 1.1));
        return (
          <group key={`tw${i}`} position={[t.x, 0, t.z]}>
            <mesh position={[0, t.h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[t.w, t.h, t.d]} />
              <meshStandardMaterial color={col} roughness={0.9} />
            </mesh>
            {t.broken ? (
              <mesh position={[t.w * 0.18, t.h + 1.2, 0]} rotation={[0, 0, t.tilt]} castShadow>
                <boxGeometry args={[t.w * 0.55, 3, t.d * 0.8]} />
                <meshStandardMaterial color={col} roughness={0.9} flatShading />
              </mesh>
            ) : null}
            {/* windows on the face toward the street */}
            {Array.from({ length: Math.floor(t.h / 2.2) }, (_, row) =>
              Array.from({ length: winCols }, (_, c) => {
                const on = random(`wn-${i}-${row}-${c}`);
                if (on < 0.5) return null;
                const lit = on > 0.86;
                const gx = -t.w / 2 + (c + 0.5) * (t.w / winCols);
                return (
                  <mesh key={`w${row}-${c}`} position={[-Math.sign(t.x) * (t.w / 2 + 0.01), 1.4 + row * 2.2, gx]} rotation={[0, -Math.sign(t.x) * Math.PI / 2, 0]}>
                    <planeGeometry args={[0.6, 1.0]} />
                    {lit ? <meshBasicMaterial color={hot(on > 0.95 ? "#9AFF8A" : "#FFC27A", 1.6)} toneMapped={false} /> : <meshStandardMaterial color="#14161E" roughness={0.2} metalness={0.6} />}
                  </mesh>
                );
              }),
            )}
          </group>
        );
      })}
      {/* a far broken skyscraper with Doom's green light in it */}
      <mesh position={[-4, 22, -78]}>
        <boxGeometry args={[9, 44, 8]} />
        <meshStandardMaterial color="#1E2230" roughness={0.9} />
      </mesh>
      <Flare at={[-4, 30, -73]} size={18} color="#5AFF7A" power={1.4} k={0.35 * green} />
      {/* wrecked cars */}
      {[
        [-3.6, -3.2, 0.5, 0.12],
        [3.9, -7.5, -0.9, -0.3],
      ].map(([x, z, ry, rz], i) => (
        <group key={`car${i}`} position={[x, 0.45, z]} rotation={[0, ry, rz]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.9, 0.7, 4.2]} />
            <meshStandardMaterial color={i ? "#6A2A26" : "#3A4A5E"} roughness={0.45} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.6, -0.2]} castShadow>
            <boxGeometry args={[1.6, 0.55, 2.0]} />
            <meshStandardMaterial color="#14161C" roughness={0.15} metalness={0.7} />
          </mesh>
        </group>
      ))}
      {/* rubble */}
      {rubble.map((b, i) => (
        <mesh key={`r${i}`} position={[b.x, b.s * 0.4, b.z]} rotation={[b.ry, b.ry * 0.7, 0]} scale={b.s} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={i % 3 ? "#4A4A54" : "#5E5A58"} roughness={1} flatShading />
        </mesh>
      ))}
      {/* fires: Doom's green ones and burning wrecks */}
      {(
        [
          [-3.6, 1.3, -3.2, "#FF7A2A"],
          [4.6, 0.9, -12, "#FF8A3A"],
          [-5.4, 0.8, -16, "#FF6A2A"],
          [5.2, 1.4, -2.0, "#FF9A4A"],
        ] as [number, number, number, string][]
      ).map(([x, y, z, c], i) => {
        const fl = 1 + 0.18 * Math.sin(frame * 0.9 + i * 2) + 0.1 * Math.sin(frame * 2.3 + i);
        return (
          <group key={`fire${i}`}>
            <Flare at={[x, y, z]} size={1.8 * fl} color={c} power={3} k={0.9} />
            <Flare at={[x, y + 0.6, z]} size={1.1 * fl} color="#FFF0C0" power={2} k={0.6} />
            <pointLight position={[x, y + 0.4, z + 0.3]} color={c} intensity={8 * fl} distance={9} decay={1.6} />
            {Array.from({ length: 4 }, (_, j) => {
              const q = ((frame * 0.012 + j / 4 + i * 0.3) % 1 + 1) % 1;
              return <Puff key={j} at={[x + 0.3 * Math.sin(j + q * 3), y + 0.8 + q * 6, z - 0.2]} size={1.4 + q * 4} color="#1A1A22" k={0.55 * (1 - q)} />;
            })}
          </group>
        );
      })}
      {/* rain */}
      {Array.from({ length: RAIN }, (_, i) => {
        const r = (k: string) => random(`rn-${k}-${i}`);
        const span = 14;
        const q = ((frame * (0.11 + 0.04 * r("v")) + r("p")) % 1 + 1) % 1;
        return (
          <mesh key={`rn${i}`} position={[(r("x") - 0.5) * 16, span * (1 - q), 4 - r("z") * 22]} rotation={[0, 0, 0.12]}>
            <planeGeometry args={[0.012, 0.55]} />
            <meshBasicMaterial color="#9AA8C8" transparent opacity={0.35} depthWrite={false} />
          </mesh>
        );
      })}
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
const SKY_GEO = new THREE.SphereGeometry(120, 32, 16);
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uFlash: { value: 0 } },
  vertexShader: `varying float vY; void main() { vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uFlash; varying float vY;
    void main() { vec3 hor = vec3(0.20, 0.25, 0.42); vec3 top = vec3(0.03, 0.04, 0.09); vec3 c = mix(hor, top, smoothstep(-0.02, 0.45, vY));
      c += uFlash * vec3(0.45, 0.5, 0.7) * (1.0 - smoothstep(0.0, 0.6, vY)); gl_FragColor = vec4(c, 1.0); }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});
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
  const DS = 1.12;
  const DC: V3 = [0, 1.55, 0];
  const DR = 2.05;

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
    const cam = orb([0, 2.05, 0], lerp(26, -14, p), lerp(5.6, 4.7, p), lerp(1.15, 1.6, p), 50, lerp(4, -2, p));
    const pose = keyed(F, [[0, BRACE], [tDoomsday - 4, BRACE], [tDoomsday + 2, SHOVE, "snap"], [tDoomsday + 14, BRACE, "io"], [C.hurt, BRACE], [C.hurt + 4, { ...BRACE, head: 4, lean: -6 }, "snap"], [tShatter - 2, BRACE, "io"], [tShatter + 6, PROUD, "back"]]);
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
        <CineStage {...stage} camera={cam} fog={[10, 70]} fogColor="#141A2E" lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 8, k: 1.2, far: 0.35 }} flash={0.12 * hit(0, 3) + 0.15 * hit(C.hurt, 3) + 0.25 * hit(tShatter, 4)} flashColor="#E8FFE0" punch={punchIn(F, fps, C.hurt, 0.05, 10) * punchIn(F, fps, tShatter, 0.07, 12)} shake={addShake(addShake(shake(F, 0, { amp: 16, dur: 12, seed: "h0" }), shake(F, tDoomsday, { amp: 8, dur: 8, seed: "h1" })), addShake(shake(F, C.hurt, { amp: 15, dur: 11, seed: "h2" }), shake(F, tShatter, { amp: 20, dur: 14, seed: "h3" })))}>
          <StormRuins frame={F} flash={flash} />
          {man("doom", [0, 0, 0], { sc: DS, pose, glow: 0.8 + 0.2 * hit(tShatter, 10), eyes: 0.8 + 0.2 * hit(tShatter, 12), wind: 0.25 + 0.4 * hit(0, 14) + 0.5 * hit(tShatter, 14), name: "dm" })}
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
      [-3.3, 0, -8],
      [0.5, 0, -15],
      [2.7, 0, -7],
    ];
    const land = [t3, t3 + 4, t3 + 8];
    const fall = (i: number, from: V3, dur: number) => {
      const k = clamp01((F - (land[i] - dur)) / dur);
      return { k, at: mix3(from, LZ[i], k * k) as V3 };
    };
    const comet = fall(1, [7, 22, -20], 22);
    const rings = fall(2, [5.5, 15, -7], 22);
    const flash = 0.7 * hit(t3, 5) + 0.4 * hit(t3 + 4, 5) + 0.3 * hit(t3 + 8, 5) + 0.12;
    const look = keyed(F, [[C.doom, PROUD], [C.doom + 10, STAND, "io"], [t3 - 6, STAND], [t3, LOOK_UP, "snap"]]);
    return (
      <>
        <CineStage {...stage} camera={cam} fog={[10, 70]} fogColor="#141A2E" lens={{ focus: 7.5, blur: 5, k: 1.0, far: 0.2 }} flash={0.25 * hit(t3, 4)} flashColor="#FFFFFF" punch={punchIn(F, fps, t3, 0.04, 8)} shake={addShake(shake(F, t3, { amp: 12, dur: 9, seed: "t1" }), addShake(shake(F, t3 + 4, { amp: 9, dur: 8, seed: "t2" }), shake(F, t3 + 8, { amp: 9, dur: 8, seed: "t3" })))}>
          <StormRuins frame={F} flash={flash} />
          {man("doom", [0, 0, 0], { sc: DS, pose: look, glow: 0.9, eyes: 1, wind: 0.3, name: "dm" })}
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
