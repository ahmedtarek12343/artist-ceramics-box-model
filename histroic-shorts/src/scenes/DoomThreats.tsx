import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, heroHeight, heroJoints, HeroProps, HeroWho, Stormbreaker } from "../characters/Hero";
import { VoidShadow } from "../characters/VoidShadow";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { SunRig } from "../comic3d/env/CentralCity";
import { Embers } from "../comic3d/env/Embers";
import { InkShape } from "../comic3d/InkShape";
import { V3 } from "../comic3d/InkTube";
import { Lightning } from "../comic3d/Lightning";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, mixHex } from "../comic3d/palette";
import { prop, PropName } from "../comic3d/props";
import { ellipse, Pt, starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr } from "../comic3d/timing";
import timeline from "../data/threats.timeline.json";
import { keyed, THOR, track, YEL } from "./armyPoses";
import { witchPalette } from "./DoomWitches";
import { Burst } from "./fx";

// "Which Avengers could actually hurt Doctor Doom?": Thor, the Sentry, Shang-Chi. The witches' Doom, the toon look,
// one clear event on every stressed word, and the last frame runs back into the first.
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
/** The frame a word starts on (line id, word index). */
const wf = (id: string, i: number) => Math.round(L[id].words[i].t * timeline.fps);
const C = timeline.cues as unknown as Record<string, number>; // v1 was timed to the first Thor line
export const THREATS_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const GREEN = "#7DFF5A";
const GREEN_HOT = "#F0FFD8";
const GOLD = "#F2B51E";
const GOLD_HOT = "#FFF6CC";
const BOLT = "#A8C8FF";
const BOLT_HOT = "#FFFFFF";
const BLUE = "#4AC8FF";
const BLUE_HOT = "#E0FAFF";
const DUST = "#C07A44";
const P = witchPalette;
const warPalette: ComicPalette = { ...P, sky: "#2A2470", skyGlow: "#5AC88A", cloud: "#3A3490", far: "#34307C", stone: "#9C98D0", stoneDark: "#6C68AC", shadow: "#3E3A8C", dot: "#141040" };
const stormPalette: ComicPalette = { ...P, sky: "#1C2660", skyGlow: "#7A9CF0", cloud: "#2C3874", far: "#26306A", stone: "#A4AACC", stoneDark: "#7078A4", shadow: "#343C7C", dot: "#0E1238", flash: "#E8F0FF" };
const dayPalette: ComicPalette = { ...P, sky: "#3A70D8", skyGlow: "#FFE09A", cloud: "#6A98EA", far: "#4A7ACC", stone: "#EEDCB8", stoneDark: "#C4A87E", shadow: "#6A5A8A", dot: "#3A2A50", flash: "#FFF4C0" };
const voidPalette: ComicPalette = { ...P, sky: "#14082E", skyGlow: "#4A2A8A", cloud: "#22124A", far: "#1C0E3E", stone: "#5A4C8A", stoneDark: "#3A2E6A", shadow: "#140A30", dot: "#05020F", flash: "#B89AFF" };
const nightPalette: ComicPalette = { ...P, sky: "#0C2A40", skyGlow: "#2AA8C8", cloud: "#173E5A", far: "#14364E", stone: "#86B8C8", stoneDark: "#56889C", shadow: "#1A3A58", dot: "#04121E", flash: "#C8F4FF" };
const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
const mixPal = (a: ComicPalette, b: ComicPalette, t: number): ComicPalette => {
  const A = a as unknown as Record<string, unknown>;
  const B = b as unknown as Record<string, unknown>;
  return Object.fromEntries(Object.keys(A).map((k) => [k, isHex(A[k]) && isHex(B[k]) ? mixHex(A[k] as string, B[k] as string, t) : A[k]])) as unknown as ComicPalette;
};

const ROCKS: [number, number, number, number][] = [[-2.9, -1.9, 0.7, 0], [2.7, -2.3, 0.9, 1], [-1.3, -3.7, 0.5, 2], [1.6, -4.5, 0.6, 3], [-4.6, -3.2, 1.2, 4], [4.8, -3.5, 1.3, 5], [0.4, -6.9, 0.8, 6], [-2.3, -8.2, 1.1, 7], [2.5, -9.2, 1.0, 0]];
const cloudPts = (cw: number, ch: number, seed: number): Pt[] =>
  Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    const lump = 1 + 0.2 * Math.abs(Math.sin(a * 3.5 + seed * 1.7));
    const y = Math.sin(a);
    return [Math.cos(a) * cw * 0.5 * lump, (y < 0 ? y * 0.3 : y * lump) * ch * 0.5] as Pt;
  });
const unitPlane = new THREE.PlaneGeometry(1, 1);
const RING = new THREE.TorusGeometry(0.26, 0.065, 8, 30);
const SHOCK = new THREE.TorusGeometry(1, 0.05, 6, 64);
const front = (p: Pose): Pose => ({ view: 0, ...p });

export const DoomThreats: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const plane = unitPlane;
  const skyline = useMemo(
    () =>
      Array.from({ length: 15 }, (_, i) => {
        const r = (k: string) => random(`sk-${k}-${i}`);
        return { x: (i - 7) * 3.3 + (r("x") - 0.5) * 1.6, z: -30 - r("z") * 12, w: 2.2 + r("w") * 2.2, top: 2.5 + r("h") * 8.5, tilt: (r("t") - 0.5) * 0.16, cut: r("c") };
      }),
    [],
  );
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const amp = (timeline.amp as number[])[Math.min(F, timeline.amp.length - 1)] ?? 0;
  const stageOf = (pal: ComicPalette) => ({ palette: pal, halftone: { dotSize: 7, angle: 45, strength: 0.3 }, keyLight: [-6, 9, 5] as V3, keyIntensity: 0, ambient: 0.12, fog: [14, 70] as [number, number] });
  const CAP_Y = 0.77;
  const sway = (i: number) => Math.sin(f2 * 0.09 + i * 2.1) * 2.5;
  const up = (t: number, d = 14, k = 70) => (F >= t ? spr(F, fps, t, { damping: d, stiffness: k, mass: 1 }) : 0);
  const words = (id: string, end: number, emphasis: string[], a = 0, b?: number, hl = GREEN) => <WordCaptions words={W(id, a, b)} end={end} emphasis={emphasis} y={CAP_Y} highlight={hl} />;
  const lines = (t: number, cx: number, cy: number, color = "#FFFFFF", inner = 400, len = 12) => (F >= t && F < t + len ? <SpeedLines cx={cx} cy={cy} seed={f2} color={color} opacity={Math.min(1, 1.3 * hit(t, len * 0.45))} inner={inner} /> : null);
  const HR = (who: HeroWho, at: V3, p: Partial<HeroProps> = {}, key?: string) => <Hero key={key ?? who} who={who} frame={f2} fps={fps} boil={boil} shadowColor={P.shadow} name={key ?? who} {...p} position={at} />;
  const DS = 1.18;
  const DM = (p: Partial<DoomProps> = {}, at: V3 = [0, 0, 0], key = "doom") => <Doom key={key} frame={f2} fps={fps} name={key} shadowColor={P.shadow} scale={DS} eyeGlow={0.7 + 0.3 * amp} wind={Math.sin(f2 * 0.07) * 0.5} armL={14 + sway(0)} armR={14 - sway(0)} head={Math.sin(f2 * 0.05) * 2} {...p} position={at} />;
  /** Where Doom's hand is for an arm pose (side 1 = his +x arm, -1 = his -x arm). */
  const doomHand = (at: V3, side: 1 | -1, arm: number, fore: number, along = 0.3, s = DS): V3 => {
    const a = (arm * Math.PI) / 180;
    const b = ((arm + fore) * Math.PI) / 180;
    return [at[0] + s * side * (0.48 + 0.35 * Math.sin(a) + along * Math.sin(b)), at[1] + s * (1.72 - 0.35 * Math.cos(a) - along * Math.cos(b)), at[2] + 0.06];
  };
  const glowLight = (at: V3, color: string, k = 1, reach = 7) => (k <= 0.02 ? null : <pointLight position={at} color={color} intensity={6.5 * k} distance={reach} decay={1.4} />);
  /** A straight energy blast between two points, always turned to the camera. */
  const beam = (from: V3, to: V3, cam: V3, wd: number, color: string, key: string, core = GREEN_HOT) => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const d = b.clone().sub(a);
    const len = d.length();
    d.normalize();
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const view = new THREE.Vector3(...cam).sub(mid).normalize();
    const y = new THREE.Vector3().crossVectors(view, d).normalize();
    const z = new THREE.Vector3().crossVectors(d, y).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, y, z));
    const layer = (wl: number, col: string, off: number, i: number) => <mesh key={`${key}${i}`} geometry={plane} material={getFlatMaterial(col)} position={[mid.x + z.x * off, mid.y + z.y * off, mid.z + z.z * off]} quaternion={q} scale={[len, wl, 1]} />;
    return [layer(wd + 0.1, INK, 0, 0), layer(wd, color, 0.02, 1), layer(wd * 0.42, core, 0.04, 2)];
  };
  const debris = (t0: number, at: V3, n: number, seed: number, color: string, power = 1, size = 1) => {
    const tau = (F - t0) / fps;
    if (tau <= 0 || tau > 1.6) return null;
    return Array.from({ length: n }, (_, j) => {
      const r = (k: string) => random(`db-${seed}-${j}-${k}`);
      const y = at[1] + (5 + r("y") * 5) * power * tau - 11 * tau * tau;
      if (y < -0.3) return null;
      return <ToonMesh key={`db${seed}-${j}`} geometry={prop(`rock${(seed + j) % 8}` as PropName)} color={color} outlineWidth={0.03} boil={boil} position={[at[0] + (r("x") - 0.5) * 5 * power * tau, y, at[2] + (r("z") - 0.3) * 2 * tau]} rotation={[tau * 5 + j, tau * 3, tau * 4]} scale={(0.14 + r("s") * 0.2) * size} />;
    });
  };
  /** Snap dust: flakes peeling off a figure and drifting away. */
  const dust = (at: V3, start: number, life: number, n: number, hgt: number, seed: string, color = DUST) =>
    F < start
      ? null
      : Array.from({ length: n }, (_, i) => {
          const r = (k: string) => random(`${seed}-${k}-${i}`);
          const t0 = start + r("t") * life * 0.6;
          const q = (F - t0) / (life * 0.8);
          if (q < 0 || q > 1) return null;
          const sz = 0.05 + 0.06 * r("s");
          return <mesh key={`${seed}${i}`} geometry={plane} material={getFlatMaterial(i % 3 ? color : mixHex(color, "#3A2018", 0.5))} position={[at[0] + (r("x") - 0.5) * 0.5 + q * (1.2 + 1.8 * r("d")), at[1] + (1 - r("y")) * hgt + q * (0.5 + 1.2 * r("u")) + 0.08 * Math.sin(q * 9 + i), at[2] + (r("z") - 0.5) * 0.4]} rotation={[0, 0, q * 7 + i]} scale={[sz * (1 - q * 0.6), sz * 0.7 * (1 - q * 0.6), 1]} />;
        });
  const stars = (n = 70, seed = "st") =>
    Array.from({ length: n }, (_, i) => {
      const r = (k: string) => random(`${seed}-${k}-${i}`);
      const s = 0.06 + 0.14 * r("s") * (0.7 + 0.3 * Math.sin(F * 0.2 + i));
      return <mesh key={`${seed}${i}`} geometry={plane} material={getFlatMaterial(i % 5 ? "#E8E8FF" : "#FFE6A0")} position={[(r("x") - 0.5) * 70, (r("y") - 0.3) * 50, -30 - r("z") * 10]} rotation={[0, 0, 0.785]} scale={[s, s, 1]} />;
    });
  /** The battlefield: a heavy sky with a huge sun, a broken skyline, ruins and rubble. */
  const battle = (pal: ComicPalette, ember: string, sunC = "#B8FF9A") => (
    <>
      <SunRig from={[-6, 9, 6]} color="#E2EAFF" intensity={1.18} sky={mixHex(pal.skyGlow, "#6C7CF0", 0.4)} bounce={mixHex(ember, pal.stone, 0.5)} fill={0.34} rim={ember} rimFrom={[6, 5, -8]} rimIntensity={1.25} target={[0, 0, -2]} />
      <mesh geometry={plane} material={getFlatMaterial(mixHex(pal.sky, pal.skyGlow, 0.5), 0.9)} position={[0, 2.5, -63]} scale={[280, 15, 1]} />
      <mesh geometry={plane} material={getFlatMaterial(mixHex(pal.sky, pal.skyGlow, 0.22), 0.95)} position={[0, 15, -63.5]} scale={[280, 12, 1]} />
      <group position={[0, 9.5, -58]}>
        <group rotation={[0, 0, F * 0.0025]}>
          <InkShape pts={starburst(0, 0, 8.5 * 1.3, 8.5 * 2.3, 18, "sunray")} fill={mixHex(pal.sky, sunC, 0.2)} ink={0} seed="sunray" />
        </group>
        <InkShape pts={ellipse(0, 0, 8.5, 8.5, 44)} fill={sunC} ink={0.22} boil={boil} boilAmp={0.04} seed="sun" z={0.1} />
        <InkShape pts={ellipse(0, 0, 6.5, 6.5, 36)} fill={mixHex(sunC, "#FFFFFF", 0.55)} ink={0} z={0.2} />
      </group>
      {[[-15, 17, 15, 3.4], [13, 21, 19, 4], [-2, 26, 13, 2.8], [22, 12, 12, 2.6]].map(([x, y, cw, ch], i) => (
        <group key={`cl${i}`} position={[x + Math.sin(F * 0.004 + i) * 0.6, y, -56 + i * 0.3]}>
          <InkShape pts={cloudPts(cw, ch, i)} fill={pal.cloud} ink={0.16} boil={boil} boilAmp={0.03} shade={0.85} seed={`bcl${i}`} />
        </group>
      ))}
      {skyline.map((t, i) => {
        const col = i % 2 ? pal.far : mixHex(pal.far, pal.stoneDark, 0.4);
        return (
          <group key={`sk${i}`} position={[t.x, 0, t.z]} rotation={[0, 0, t.tilt]}>
            <ToonMesh shape="box" args={[t.w, 30, 3]} color={col} outlineWidth={0.14} boil={boil} position={[0, t.top - 15, 0]} />
            <ToonMesh shape="box" args={[t.w * 0.45, 2.4, 3]} color={col} outlineWidth={0.14} boil={boil} position={[(t.cut - 0.5) * t.w * 0.5, t.top + 1.0, 0]} />
          </group>
        );
      })}
      <ToonMesh shape="box" args={[90, 0.4, 90]} color={pal.stone} outlineWidth={0} position={[0, -0.2, -22]} />
      {Array.from({ length: 9 }, (_, i) => <ToonMesh key={i} shape="box" args={[80, 0.02, 0.07]} color={pal.stoneDark} outlineWidth={0} position={[0, 0.012, 4 - i * 3.2]} />)}
      {Array.from({ length: 9 }, (_, i) => <ToonMesh key={`v${i}`} shape="box" args={[0.07, 0.02, 60]} color={pal.stoneDark} outlineWidth={0} position={[-12.8 + i * 3.2, 0.012, -14]} />)}
      <ToonMesh geometry={prop("arch")} color={pal.stoneDark} outlineWidth={0.06} boil={boil} position={[-8.4, 0, -14]} rotation={[0, 0.35, 0]} scale={1.35} />
      <ToonMesh geometry={prop("arch")} color={mixHex(pal.stoneDark, pal.shadow, 0.4)} outlineWidth={0.06} boil={boil} position={[8.8, 0, -16]} rotation={[0, -0.4, 0.05]} scale={1.5} />
      <ToonMesh geometry={prop("column")} color={pal.stone} outlineWidth={0.05} boil={boil} position={[-4.0, 0, -4.4]} rotation={[0, 0, 0.1]} scale={1.0} />
      <ToonMesh geometry={prop("column")} color={pal.stone} outlineWidth={0.05} boil={boil} position={[4.2, 0, -5.6]} rotation={[0.06, 0, -0.07]} scale={[1.1, 0.8, 1.1]} />
      {ROCKS.map(([x, z, s, g], i) => (
        <ToonMesh key={`rk${i}`} geometry={prop(`rock${g}` as PropName)} color={i % 2 ? pal.stoneDark : mixHex(pal.stoneDark, pal.shadow, 0.4)} outlineWidth={0.045} boil={boil} position={[x, 0, z]} rotation={[0, i * 1.3, 0]} scale={s} />
      ))}
      <Embers frame={F} fps={fps} count={40} color={ember} area={[12, 7, 12]} center={[0, -3]} size={0.07} seed="fe" />
    </>
  );
  /** Doom's castle terrace (the witches' set). */
  /** A ground shockwave ring, growing from `at`. */
  const shock = (t0: number, at: V3, color: string, maxR = 6, life = 14) => {
    const q = (F - t0) / life;
    if (q < 0 || q > 1) return null;
    const r = 0.3 + maxR * (1 - (1 - q) ** 2);
    return <mesh key={`sw${t0}${color}`} geometry={SHOCK} material={getFlatMaterial(color)} position={[at[0], at[1] + 0.06, at[2]]} rotation={[Math.PI / 2, 0, 0]} scale={[r, r, 1 + 3 * (1 - q)]} />;
  };
  /** One of the Ten Rings. */
  const ring = (at: V3, rot: V3, glow: number, key: string, s = 1) => (
    <group key={key} position={at} rotation={rot} scale={s}>
      <ToonMesh geometry={RING} color={mixHex("#8A96AE", "#8FEAFF", glow)} outlineWidth={0.022} boil={boil} />
    </group>
  );
  /** A lightning bolt in the picture plane at depth z. */
  const bolt = (from: Pt, to: Pt, z: number, key: string, color = BOLT, core = BOLT_HOT, wd = 0.08, br = 2) => (
    <group key={key} position={[0, 0, z]}>
      <Lightning from={from} to={to} seed={`${key}${f2}`} color={color} coreColor={core} width={wd} branches={br} />
    </group>
  );
  /** Doom's hex shield, facing the camera; `crack` 0..1 runs cracks out from the middle. */
  const shield = (at: V3, r: number, k: number, crack: number, key: string) => {
    if (k <= 0.01) return null;
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      return [Math.cos(a) * r * k, Math.sin(a) * r * k] as Pt;
    });
    const bars = pts.map((p, i) => {
      const q = pts[(i + 1) % 6];
      return { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, len: Math.hypot(q[0] - p[0], q[1] - p[1]), ang: Math.atan2(q[1] - p[1], q[0] - p[0]) };
    });
    const bar = (b: (typeof bars)[number], i: number, col: string, wd: number, z: number, extra: number) => <mesh key={`${col}${i}`} geometry={plane} material={getFlatMaterial(col)} position={[b.x, b.y, z]} rotation={[0, 0, b.ang]} scale={[b.len + extra, wd, 1]} />;
    return (
      <group key={key} position={at}>
        {bars.map((b, i) => bar(b, i, INK, 0.2, 0, 0.14))}
        {bars.map((b, i) => bar(b, i, GREEN, 0.11, 0.01, 0.06))}
        {bars.map((b, i) => bar(b, i, GREEN_HOT, 0.04, 0.02, 0))}
        {[0, 1, 2].map((i) => (
          <mesh key={`sl${i}`} geometry={plane} material={getFlatMaterial(mixHex(GREEN, "#2A6A40", 0.3))} position={[0, 0, -0.01]} rotation={[0, 0, Math.PI / 6 + (i * Math.PI) / 3]} scale={[2 * r * k * 0.97, 0.035, 1]} />
        ))}
        {crack > 0.02
          ? Array.from({ length: 5 }, (_, i) => (
              <group key={`cr${i}`} position={[0, 0, 0.04]}>
                <Lightning from={[0, 0]} to={[Math.cos(i * 1.31 + 0.4) * r * k * 0.95 * crack, Math.sin(i * 1.31 + 0.4) * r * k * 0.95 * crack]} seed={`cr${key}${i}`} color="#FFFFFF" coreColor={GREEN_HOT} width={0.045} branches={1} />
              </group>
            ))
          : null}
      </group>
    );
  };
  /** Where the shield sits for Doom standing at `at` with his left (screen-left) arm out. */
  const shieldAt = (at: V3, arm: number, fore: number): V3 => {
    const hd = doomHand(at, -1, arm, fore, 0.5);
    return [hd[0] - 0.22, hd[1] + 0.05, at[2] + 0.5];
  };

  // ============================================================ HOOK: Doom's shield takes a lightning bolt on frame 0
  const HD: V3 = [0.5, 0, 0];
  const HOOK_CAM: CameraShot = { position: [-0.45, 2.0, 5.2], lookAt: [-0.4, 2.25, 0], fov: 50, roll: 3 };
  const BOLT_FROM: Pt = [-3.4, 6.4];
  const tDoomsday = wf("hook", 4);
  const hookA = () => {
    const p = u(0, C.doom);
    const skid = track(F, [[0, 0], [8, 0.22, "out"], [tDoomsday - 4, 0.22], [tDoomsday + 4, 0.02, "out"], [C.hurt, 0.02], [C.hurt + 7, 0.28, "out"]]);
    const at: V3 = [HD[0] + skid, 0, 0];
    const arm = 96 + 3 * Math.sin(f2 * 0.1);
    const S = shieldAt(at, arm, 4);
    const crack = F >= C.hurt ? 1 : F < 12 ? 0.5 * (1 - F / 12) : 0;
    const cam: CameraShot = { position: [lerp(-0.45, -0.8, p), lerp(2.0, 2.15, p), lerp(5.2, 4.7, p)], lookAt: [lerp(-0.4, -0.2, p), lerp(2.25, 2.35, p), 0], fov: 50, roll: lerp(3, -1, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.25 * hit(0, 5) + 0.35 * hit(tDoomsday, 5) + 0.7 * hit(C.hurt, 6)} flashColor="#FFFFFF" impact={impactAt(C.hurt)} punch={punchIn(F, fps, 0, 0.05, 8) * punchIn(F, fps, C.hurt, 0.07, 10)} shake={addShake(addShake(shake(F, 0, { amp: 16, dur: 12, seed: "h0" }), shake(F, tDoomsday, { amp: 8, dur: 8, seed: "h1" })), shake(F, C.hurt, { amp: 16, dur: 11, seed: "h2" }))}>
          {battle(warPalette, GREEN)}
          {glowLight([S[0], S[1], 1.2], GREEN, 0.7 + 0.5 * hit(0, 10) + 0.5 * hit(C.hurt, 10), 7)}
          {DM({ eyeGlow: F >= C.hurt ? 1 : 0.75 + 0.25 * amp, armL: arm, foreL: 4, armR: 18 + 10 * hit(C.hurt, 10), lean: 5 * hit(0, 10) - 7 * hit(C.hurt, 9) + 3 * hit(tDoomsday, 8), head: -4 * hit(C.hurt, 10), magic: 0.5 + 0.5 * hit(tDoomsday, 10) }, at)}
          {shield(S, 0.62, 1 + 0.12 * hit(tDoomsday, 6), crack, "sh")}
          {F < 11 ? bolt(BOLT_FROM, [S[0], S[1]], S[2] + 0.05, "hb", BOLT, BOLT_HOT, 0.09 * (f2 % 4 < 2 ? 1 : 0.7)) : null}
          {F >= tDoomsday && F < tDoomsday + 8 ? beam([S[0], S[1], S[2]], [BOLT_FROM[0], BOLT_FROM[1], S[2]], cam.position as V3, 0.26, GREEN, "cb") : null}
          {F >= C.hurt - 3 && F < C.hurt + 5 ? beam([S[0] + 0.6, 9, S[2]], [S[0], S[1], S[2]], cam.position as V3, 0.3, GOLD, "gb", GOLD_HOT) : null}
          <Burst frame={f2} fps={fps} start={0} at={[S[0], S[1], S[2] + 0.2]} size={0.7} color={BOLT} core={BOLT_HOT} life={10} />
          <Burst frame={f2} fps={fps} start={tDoomsday} at={[S[0], S[1], S[2] + 0.2]} size={0.6} color={GREEN} core={GREEN_HOT} life={9} />
          <Burst frame={f2} fps={fps} start={C.hurt} at={[S[0], S[1], S[2] + 0.2]} size={0.85} color={GOLD} core={GOLD_HOT} life={10} />
        </ComicStage>
        {lines(0, 0.3, 0.42, "#FFFFFF", 320, 10)}
        {lines(C.hurt, 0.3, 0.42, GOLD_HOT, 320, 10)}
        {F >= C.hurt ? <ActionWord text="KRAKK!" x={w * 0.3} y={h * 0.27} start={C.hurt} duration={18} size={120} rotate={-10} color={GOLD} shadow={INK} /> : null}
        <Caption lines={["WHO CAN HURT", "*DOCTOR DOOM?*"]} start={-12} end={C.doom + 2} y={CAP_Y} size={118} highlight={GREEN} />
      </>
    );
  };
  // B: low and wide, Doom raises both hands - and on "three" three strikes land around him.
  const hookB = () => {
    const p = u(C.doom, C.thor);
    const t3 = C.three;
    const at: V3 = [0.15, 0, -0.5];
    const raise = up(C.doom - 2, 12, 150);
    const cam: CameraShot = { position: [lerp(1.4, 0.6, p), lerp(0.75, 1.3, p), lerp(6.4, 5.8, p)], lookAt: [0.15, lerp(2.6, 2.2, p), -0.5], fov: 50, roll: lerp(-5, -1, p) };
    const ringY = F < t3 + 8 ? lerp(4, 0.3, clamp01((F - (t3 + 3)) / 5) ** 2) : 0.3;
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.5 * hit(t3, 5) + 0.4 * hit(t3 + 4, 5) + 0.4 * hit(t3 + 8, 5)} flashColor="#FFFFFF" impact={impactAt(t3)} punch={punchIn(F, fps, t3, 0.05, 8)} shake={addShake(shake(F, t3, { amp: 12, dur: 8, seed: "t1" }), shake(F, t3 + 6, { amp: 10, dur: 8, seed: "t2" }))}>
          {battle(warPalette, GREEN)}
          {glowLight([0.15, 3.6, 0.6], GREEN, 0.5 + 0.6 * raise, 7)}
          {DM({ eyeGlow: 0.8 + 0.2 * amp, armL: lerp(30, 150, raise), foreL: lerp(14, 20, raise), armR: lerp(18, 150, raise), foreR: lerp(10, 20, raise), magic: 0.3 + 0.9 * raise, lean: 6 * hit(t3, 8) - 6 * hit(t3 + 8, 8), head: -6 * raise }, at)}
          {F >= t3 - 1 && F < t3 + 7 ? bolt([-1.15 + 0.3 * Math.sin(F), 10], [-1.15, 0.05], 0.8, "s1", BOLT, BOLT_HOT, 0.1, 3) : null}
          {F >= t3 + 3 && F < t3 + 11 ? beam([1.4, 14, -1.2], [1.4, 0, -1.2], cam.position as V3, 0.5, GOLD, "s2", GOLD_HOT) : null}
          {F >= t3 + 3 ? ring([0.8, ringY, 1.5], [0, 0.4 + F * 0.12, 0], F >= t3 + 8 ? 1 : 0.6, "s3", 1.3) : null}
          {glowLight([-1.15, 1.0, 1.0], BOLT, 1.2 * hit(t3, 8), 6)}
          {glowLight([1.4, 1.0, -0.8], GOLD, 1.2 * hit(t3 + 4, 8), 6)}
          {glowLight([0.8, 0.8, 1.7], BLUE, F >= t3 + 8 ? 0.6 + 0.6 * hit(t3 + 8, 8) : 0, 5)}
          <Burst frame={f2} fps={fps} start={t3} at={[-1.15, 0.2, 0.8]} size={0.7} color={BOLT} core={BOLT_HOT} squashY={0.5} life={9} />
          <Burst frame={f2} fps={fps} start={t3 + 4} at={[1.4, 0.2, -1.0]} size={0.8} color={GOLD} core={GOLD_HOT} squashY={0.5} life={9} />
          <Burst frame={f2} fps={fps} start={t3 + 8} at={[0.8, 0.2, 1.6]} size={0.6} color={BLUE} core={BLUE_HOT} squashY={0.5} life={9} />
          {shock(t3, [-1.15, 0, 0.8], BOLT, 3, 10)}
          {shock(t3 + 4, [1.4, 0, -1.2], GOLD, 3.5, 10)}
          {shock(t3 + 8, [0.8, 0, 1.5], BLUE, 2.5, 10)}
          {debris(t3, [-1.15, 0.2, 0.6], 5, 11, warPalette.stoneDark, 0.7, 0.4)}
          {debris(t3 + 4, [1.4, 0.2, -1.2], 5, 21, warPalette.stoneDark, 0.8, 0.45)}
        </ComicStage>
        {lines(t3, 0.5, 0.45, "#FFFFFF", 360, 12)}
        <Caption lines={["ONE OF", "*THESE THREE*"]} start={wf("hook", 11) - 3} end={C.thor + 12} y={CAP_Y} size={118} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ THOR: lands in a lightning strike, calls the storm, throws
  const THROW0 = C.throw - 12;
  const RAISE: Pose = { view: 1, lean: -4, head: -16, armR: [-168, -176], armL: [-30, 10], legR: [24, 0], legL: [-18, -20], footR: 0, footL: 0 };
  const WIND: Pose = { view: 1, lean: -14, head: -8, armR: [-150, -118], armL: [44, 66], legR: [30, 4], legL: [-24, -32], footR: 0, footL: 0 };
  const RELEASE: Pose = { view: 1, lean: 24, head: -4, armR: [104, 96], armL: [-60, -30], legR: [46, 6], legL: [-28, -44], footR: 0, footL: 0 };
  const FOLLOW: Pose = { view: 1, lean: 32, head: 2, armR: [36, 20], armL: [-64, -34], legR: [52, 8], legL: [-32, -52], footR: 0, footL: 0 };
  const thorLand = () => {
    const p = u(C.thor, THROW0);
    const tl = C.thorW + 1;
    const tR = wf("thor", 5);
    const tB = wf("thor", 7);
    const TX = -0.3;
    const y = F < tl ? 5 * ((tl - F) / 6) ** 2 : 0;
    const pose = keyed(F, [[tl - 6, THOR.apex], [tl, THOR.land, "in"], [tl + 12, THOR.stand, "io"], [tR, THOR.stand], [tR + 8, RAISE, "back"]]);
    const J = heroJoints("thor", RAISE);
    const axeTop: Pt = [TX + J.armR.ha[0] + 0.1, J.armR.ha[1] + 0.75];
    const cam: CameraShot = { position: [lerp(1.6, -0.2, p), lerp(0.85, 1.25, p), lerp(6.3, 5.4, p)], lookAt: [lerp(-0.1, -0.3, p), lerp(2.0, 2.6, p), 0], fov: 50, roll: lerp(4, -2, p) };
    return (
      <>
        <ComicStage {...stageOf(stormPalette)} fog={[24, 90]} camera={cam} flash={0.8 * hit(tl, 6) + 0.6 * hit(tB, 6)} flashColor="#E8F0FF" impact={impactAt(tl) || impactAt(tB)} punch={punchIn(F, fps, tl, 0.05, 8) * punchIn(F, fps, tB, 0.05, 8)} shake={addShake(shake(F, tl, { amp: 15, dur: 11, seed: "tl" }), shake(F, tB, { amp: 9, dur: 8, seed: "tb" }))}>
          {battle(stormPalette, BOLT, "#E8F0FF")}
          {glowLight([TX, 2.6, 1.2], BOLT, 0.4 + 0.9 * hit(tl, 10) + (F >= tB ? 0.7 : 0), 7)}
          {HR("thor", [TX, y, 0], { glow: F >= tB ? 1 : 0.5, mood: "angry", expr: F >= tB && F < tB + 14 ? "shout" : undefined, item: true, wind: 0.5, shadow: y < 0.5, pose })}
          {F >= tl - 3 && F < tl + 5 ? bolt([TX + 0.4, 12], [TX, 0.05], 0.3, "tl", BOLT, BOLT_HOT, 0.12, 3) : null}
          {F >= tB - 2 && F < tB + 10 ? bolt([axeTop[0] + 1.2, 12], axeTop, 0.3, "tb", BOLT, BOLT_HOT, 0.09, 2) : null}
          {F >= tB + 10 ? bolt(axeTop, [axeTop[0] + 0.35 * Math.sin(F * 1.3), axeTop[1] + 0.7], 0.3, "ta", BOLT, BOLT_HOT, 0.05, 1) : null}
          <Burst frame={f2} fps={fps} start={tl} at={[TX, 0.2, 0.3]} size={0.9} color={BOLT} core={BOLT_HOT} squashY={0.45} life={10} />
          <Burst frame={f2} fps={fps} start={tB} at={[axeTop[0], axeTop[1], 0.4]} size={0.6} color={BOLT} core={BOLT_HOT} life={9} />
          {shock(tl, [TX, 0, 0], "#CFE0FF", 4.5, 12)}
          {debris(tl, [TX, 0.2, -0.2], 6, 31, stormPalette.stoneDark, 0.8, 0.5)}
        </ComicStage>
        {lines(tl, 0.5, 0.6, "#FFFFFF", 360, 10)}
        <CaptionBox text="INFINITY WAR" x={w * 0.5} y={h * 0.14} start={C.last} end={C.ended + 6} size={80} />
        {words("thor", C.sentry, ["thor", "throw", "axe", "ended"], 0, undefined, BOLT)}
      </>
    );
  };
  const thorThrow = () => {
    const TX = -3.0;
    const DX: V3 = [3.3, 0, 0];
    const pose = keyed(F, [[THROW0, RAISE], [C.throw - 4, WIND, "io"], [C.throw, RELEASE, "snap"], [C.throw + 12, FOLLOW, "out"]]);
    const J = heroJoints("thor", RELEASE);
    const A0: Pt = [TX + J.armR.ha[0], J.armR.ha[1]];
    const skid = F >= C.ended ? track(F, [[C.ended, 0], [C.ended + 8, 0.45, "out"]]) : 0;
    const at: V3 = [DX[0] + skid, 0, 0];
    const S = shieldAt([DX[0], 0, 0], 96, 4);
    const S2 = shieldAt(at, 96, 4);
    const q = clamp01((F - C.throw) / (C.ended - C.throw));
    const axe = (k: number): V3 => [lerp(A0[0], S[0] - 0.1, k), lerp(A0[1], S[1], k) + Math.sin(k * Math.PI) * 0.45, 0.6];
    const ax = F >= C.ended ? ([S2[0] - 0.1, S2[1], 0.6] as V3) : axe(q);
    const axRot = F >= C.ended ? 0.9 : -q * Math.PI * 9;
    const pc = smooth01((F - (C.throw - 2)) / (C.ended - C.throw + 2));
    const camX = lerp(-2.35, 2.1, pc);
    const cam: CameraShot = { position: [camX, 1.9 + 0.35 * Math.sin(pc * Math.PI), lerp(5.6, 6.2, pc)], lookAt: [camX - 0.05, 2.15, 0], fov: 50, roll: lerp(3, -3, pc) };
    const trail = F > C.throw && F < C.ended ? axe(clamp01(q - 0.14)) : null;
    return (
      <>
        <ComicStage {...stageOf(stormPalette)} fog={[24, 90]} camera={cam} flash={0.3 * hit(C.throw, 5) + 0.9 * hit(C.ended, 6)} flashColor="#FFFFFF" impact={impactAt(C.ended)} punch={punchIn(F, fps, C.ended, 0.08, 10)} shake={addShake(shake(F, C.throw, { amp: 6, dur: 6, seed: "tt" }), shake(F, C.ended, { amp: 18, dur: 12, seed: "te" }))}>
          {battle(stormPalette, BOLT, "#E8F0FF")}
          {glowLight([ax[0], ax[1], 1.2], BOLT, 0.9, 6)}
          {glowLight([S2[0], S2[1], 1.2], GREEN, 0.6 + 0.8 * hit(C.ended, 10), 6)}
          {HR("thor", [TX, 0, 0], { glow: 1, mood: "angry", expr: F >= C.throw - 4 && F < C.throw + 14 ? "shout" : undefined, item: F < C.throw, wind: 0.5, pose })}
          {DM({ eyeGlow: F >= C.ended ? 1 : 0.8 + 0.2 * amp, armL: 96, foreL: 4, armR: 20 + 14 * hit(C.ended, 10), lean: -8 * hit(C.ended, 10), magic: 0.5 }, at)}
          {shield(F >= C.ended ? S2 : S, 0.62, 1 + 0.1 * hit(C.ended, 6), F >= C.ended ? 1 : 0, "sh2")}
          {F >= C.throw ? <Stormbreaker position={ax} rotation={axRot} scale={heroHeight("thor")} boil={boil} glow={1} seed={f2} /> : null}
          {trail ? bolt([trail[0], trail[1]], [ax[0], ax[1]], 0.55, "tr", BOLT, BOLT_HOT, 0.06, 1) : null}
          <Burst frame={f2} fps={fps} start={C.ended} at={[S2[0], S2[1], 0.9]} size={1.0} color={BOLT} core={BOLT_HOT} life={11} />
          <Burst frame={f2} fps={fps} start={C.ended + 2} at={[S2[0], S2[1], 0.85]} size={0.7} color={GREEN} core={GREEN_HOT} life={10} />
          {debris(C.ended, [at[0], 0.2, -0.2], 6, 41, stormPalette.stoneDark, 0.8, 0.45)}
        </ComicStage>
        {F >= C.axe && F < C.ended ? <SpeedLines cx={0.5} cy={0.45} seed={f2} color="#FFFFFF" opacity={0.8} inner={420} /> : null}
        {lines(C.ended, 0.45, 0.4, "#FFFFFF", 320, 12)}
        {F >= C.ended ? <ActionWord text="THOOM!" x={w * 0.62} y={h * 0.26} start={C.ended} duration={18} size={124} rotate={8} color={BOLT} shadow={INK} /> : null}
        <CaptionBox text="INFINITY WAR" x={w * 0.5} y={h * 0.14} start={C.last} end={C.ended + 6} size={80} />
        {words("thor", C.sentry, ["thor", "throw", "axe", "ended"], 0, undefined, BOLT)}
      </>
    );
  };

  // ============================================================ SENTRY: drops out of the sun, lands, Thor is shoved back
  const FLY: Pose = front({ armR: [26, 12], armL: [-26, -12], legR: [4, 8], legL: [-3, 12] });
  const LAND: Pose = front({ armR: [44, 30], armL: [-44, -30], legR: [20, 6], legL: [-20, -6] });
  const BLAST: Pose = front({ armR: [112, 100], armL: [-112, -100], legR: [16, 4], legL: [-16, -4] });
  const sentryDrop = () => {
    const end = C.thunderbolts - 4;
    const tF = wf("sentry", 3);
    const sx = 0.9;
    const sy = F < tF ? lerp(7.5, 1.3, smooth01((F - C.sentry) / (tF - C.sentry))) : F < C.strongest - 5 ? 1.3 + 0.08 * Math.sin(F * 0.25) : lerp(1.3, 0, clamp01((F - (C.strongest - 5)) / 5) ** 2);
    const tX = -1.25 - (F >= C.strongest ? 0.5 * smooth01((F - C.strongest) / 8) : 0);
    const look = clamp01((sy - 0.5) / 4);
    const cam: CameraShot = { position: [lerp(0.4, 0.0, u(C.sentry, end)), lerp(0.9, 1.6, u(C.strongest - 10, C.strongest + 6)), lerp(6.8, 6.2, u(C.sentry, end))], lookAt: [0.1, 2.0 + 2.6 * look, 0], fov: 50, roll: lerp(-3, 2, u(C.sentry, end)) };
    return (
      <>
        <ComicStage {...stageOf(dayPalette)} fog={[24, 90]} camera={cam} flash={0.4 * hit(tF, 6) + 0.7 * hit(C.strongest, 6)} flashColor={GOLD_HOT} impact={impactAt(C.strongest)} punch={punchIn(F, fps, C.strongest, 0.07, 10)} shake={addShake(shake(F, tF, { amp: 5, dur: 6, seed: "sf" }), shake(F, C.strongest, { amp: 17, dur: 12, seed: "ss" }))}>
          {battle(dayPalette, GOLD, "#FFF2B0")}
          {glowLight([sx, sy + 2.0, 1.0], GOLD, 0.9 + 0.8 * hit(C.strongest, 10), 8)}
          {HR("thor", [tX, 0, 0.6], { mood: "wide", item: true, glow: 0.2, pose: front(F >= C.strongest ? { lean: -8, head: 6, armR: [40, 70], armL: [-30, -40], legR: [16, 2], legL: [-16, -4] } : { head: -14 * look - 4, armR: [16, 20], armL: [-14, -10], legR: [10, 2], legL: [-10, -2] }) })}
          {HR("sentry", [sx, sy, -0.2], { glow: F >= tF ? 1 : 0.6, mood: F >= C.strongest ? "angry" : "neutral", wind: 0.9, shadow: sy < 0.6, pose: F < C.strongest - 5 ? FLY : LAND })}
          {F < tF + 6 ? beam([sx, sy + 12, -0.4], [sx, sy + 2.4, -0.4], cam.position as V3, 0.5 * (1 - u(tF, tF + 6)) + 0.08, GOLD, "st", GOLD_HOT) : null}
          <Burst frame={f2} fps={fps} start={tF} at={[sx, sy + 2.5, 0.3]} size={0.6} color={GOLD} core={GOLD_HOT} life={9} />
          <Burst frame={f2} fps={fps} start={C.strongest} at={[sx, 0.2, 0.2]} size={1.0} color={GOLD} core={GOLD_HOT} squashY={0.45} life={11} />
          {shock(C.strongest, [sx, 0, -0.2], GOLD, 7, 14)}
          {shock(C.strongest + 3, [sx, 0, -0.2], GOLD_HOT, 5, 12)}
          {debris(C.strongest, [sx, 0.2, -0.4], 7, 51, dayPalette.stoneDark, 0.9, 0.5)}
        </ComicStage>
        {F < tF ? <SpeedLines cx={0.62} cy={0.15} seed={f2} color="#FFFFFF" opacity={0.6} inner={380} /> : null}
        {lines(C.strongest, 0.6, 0.6, GOLD_HOT, 360, 12)}
        {words("sentry", end, ["thor", "strongest"], 0, 8, GOLD)}
      </>
    );
  };
  // The Thunderbolts charge him - and one blast throws all three away.
  const sentryFight = () => {
    const p = u(C.thunderbolts - 4, C.void);
    const tW = C.whole;
    const tH = C.himself;
    const rise = up(C.sentryW - 2, 12, 140);
    const sy = 0.35 + 0.45 * rise + 0.07 * Math.sin(F * 0.2);
    const S: V3 = [0.45, sy, -0.2];
    const charge = smooth01((F - tW) / 12);
    const tau = Math.max(0, (F - tH) / fps);
    const flung = (x: number, dir: number, s: number, z: number, y0 = 0) => ({ x: x + dir * 8 * tau * s, y: y0 + Math.max(0, 4.5 * tau - 7 * tau * tau) * s, rot: dir * -tau * 5 });
    const yel = F < tH ? { x: lerp(-1.6, -0.55, charge), y: 0, rot: 0 } : flung(-0.55, -1, 1, 0.6);
    const gua = F < tH ? { x: lerp(1.85, 1.3, charge), y: 0, rot: 0 } : flung(1.3, 1, 1, 0.4);
    const bj = clamp01((F - tW) / 18);
    const buc = F < tH ? { x: lerp(-1.4, -0.3, bj), y: Math.sin(bj * Math.PI * 0.85) * 1.6, rot: 0 } : flung(-0.3, -1, 0.8, -1.2, 1.4);
    const yPose = F < tW ? YEL.guard : F < tH ? keyed(F, [[tW, YEL.wind], [tW + 10, YEL.punch, "snap"]]) : YEL.block;
    const cam: CameraShot = { position: [lerp(0.6, -0.5, p), lerp(1.7, 2.0, p), lerp(8.4, 7.6, p)], lookAt: [0.35, 1.95, 0], fov: 50, roll: lerp(-3, 2, p) };
    const card = (who: HeroWho, o: { x: number; y: number; rot: number }, z: number, props: Partial<HeroProps>) => (
      <group key={who} position={[o.x, o.y, z]} rotation={[0, 0, o.rot]}>
        {HR(who, [0, 0, 0], { shadow: o.y < 0.5, ...props })}
      </group>
    );
    return (
      <>
        <ComicStage {...stageOf(dayPalette)} fog={[24, 90]} camera={cam} flash={0.35 * hit(C.sentryW, 5) + 0.85 * hit(tH, 6)} flashColor={GOLD_HOT} impact={impactAt(tH)} punch={punchIn(F, fps, tH, 0.07, 10)} shake={addShake(shake(F, tW, { amp: 5, dur: 6, seed: "fw" }), shake(F, tH, { amp: 18, dur: 12, seed: "fh" }))}>
          {battle(dayPalette, GOLD, "#FFF2B0")}
          {glowLight([S[0], sy + 2, 1.0], GOLD, 0.8 + 0.6 * rise + 1.0 * hit(tH, 12), 8)}
          {HR("sentry", S, { glow: 0.6 + 0.4 * rise, mood: F >= C.sentryW ? "angry" : "neutral", expr: F >= tH && F < tH + 16 ? "shout" : undefined, wind: 0.5 + 0.5 * hit(tH, 14), shadow: false, pose: F < tH - 3 ? LAND : BLAST })}
          {card("bucky", buc, -1.2, { mood: F >= tH ? "wide" : "angry", expr: F >= tH ? "pain" : "grit", pose: front(F < tW ? { armR: [20, 40], armL: [-30, -80], legR: [12, 2], legL: [-12, -2] } : { armR: [40, 60], armL: [-150, -168], legR: [30, 50], legL: [-20, -40] }) })}
          {card("guardian", gua, 0.4, { facing: -1, mood: F >= tH ? "wide" : "angry", expr: F >= tH ? "pain" : "shout", pose: front(F < tW ? { armR: [40, 110], armL: [-40, -110], legR: [14, 2], legL: [-14, -2] } : { armR: [150, 170], armL: [-30, -60], legR: [26, 8], legL: [-20, -30] }) })}
          {card("yelena", yel, 0.6, { mood: F >= tH ? "wide" : "angry", expr: F >= tH ? "pain" : undefined, pose: yPose })}
          <Burst frame={f2} fps={fps} start={C.sentryW} at={[S[0], sy + 2.5, 0.3]} size={0.5} color={GOLD} core={GOLD_HOT} life={8} />
          <Burst frame={f2} fps={fps} start={tH} at={[S[0], sy + 1.6, 0.6]} size={1.4} color={GOLD} core={GOLD_HOT} life={12} />
          {shock(tH, [S[0], 0, -0.2], GOLD, 8, 14)}
          {debris(tH, [S[0], 0.2, -0.4], 7, 61, dayPalette.stoneDark, 1, 0.5)}
        </ComicStage>
        {lines(tH, 0.5, 0.5, GOLD_HOT, 300, 14)}
        {F >= tH ? <ActionWord text="FWOOM!" x={w * 0.5} y={h * 0.25} start={tH} duration={18} size={130} rotate={-6} color={GOLD} shadow={INK} /> : null}
        <CaptionBox text="THUNDERBOLTS*" x={w * 0.5} y={h * 0.13} start={C.thunderbolts - 2} end={C.whole} size={80} />
        {words("sentry", C.void, ["sentry", "whole", "himself"], 8, undefined, GOLD)}
      </>
    );
  };

  // ============================================================ THE VOID: his dark side rises and the city goes black
  const voidShot = () => {
    const p = u(C.void, C.shang);
    const dk = u(C.dark - 2, C.swallowed + 18);
    const pal = mixPal(dayPalette, voidPalette, dk);
    const rise = up(C.dark, 16, 60);
    const lash = F >= C.shadow ? spr(F, fps, C.shadow, { damping: 8, stiffness: 120, mass: 0.8 }) * (1 - u(C.shadow + 6, C.shadow + 20)) : 0.25 * hit(C.swallowed, 10);
    const sy = 1.0 + 0.1 * Math.sin(F * 0.15);
    const cam: CameraShot = { position: [lerp(0.5, 0.0, p), lerp(1.6, 3.0, p), lerp(5.0, 11.5, p)], lookAt: [lerp(0.1, 0, p), lerp(2.4, 4.4, p), lerp(0, -3, p)], fov: 50, roll: lerp(2, -2, p) };
    return (
      <>
        <ComicStage {...stageOf(pal)} fog={[24, 90]} camera={cam} flash={0.5 * hit(C.dark, 6) + 0.4 * hit(C.shadow, 6)} flashColor="#B89AFF" impact={impactAt(C.dark)} punch={punchIn(F, fps, C.dark, 0.05, 8)} shake={addShake(shake(F, C.swallowed, { amp: 8, dur: 10, seed: "vs" }), shake(F, C.shadow, { amp: 14, dur: 12, seed: "vh" }))}>
          {battle(pal, mixHex(GOLD, "#8A5AFF", dk), mixHex("#FFF2B0", "#3A1A6A", dk))}
          {glowLight([0, sy + 2, 1.6], mixHex(GOLD, "#8A5AFF", dk), 0.9, 7)}
          {rise > 0.01 ? <VoidShadow frame={f2} fps={fps} position={[0, 0, -5.5]} scale={lerp(0.8, 2.2, rise)} rise={rise} lash={lash} rim="#8A5AFF" tendrils={8} /> : null}
          {HR("sentry", [0, sy, 1.0], { glow: F < C.dark ? 0.8 : 0, mood: F < C.dark ? "neutral" : "angry", expr: F >= C.dark && F < C.dark + 14 ? "pain" : undefined, wind: 0.6 + 0.4 * dk, shadow: false, pose: F < C.dark ? LAND : BLAST })}
          {dust([-4, 0, -2], C.swallowed, 40, 46, 4, "vd", "#07050F")}
          {dust([1, 0, -6], C.swallowed + 8, 40, 46, 6, "vd2", "#140A30")}
          {shock(C.swallowed, [0, 0, -3], "#07050F", 14, 22)}
          <Burst frame={f2} fps={fps} start={C.dark} at={[0, sy + 2.4, 1.3]} size={0.7} color="#8A5AFF" core="#E8DAFF" life={9} />
        </ComicStage>
        {lines(C.shadow, 0.5, 0.35, "#B89AFF", 340, 12)}
        <CaptionBox text="NEW YORK" x={w * 0.5} y={h * 0.14} start={C.york - 4} end={C.shang + 10} size={80} />
        {words("void", C.shang, ["dark", "swallowed", "shadow"], 0, undefined, "#B89AFF")}
      </>
    );
  };

  // ============================================================ SHANG-CHI: the rings fall out of the dark, he lands among them
  const STANCE: Pose = front({ armR: [62, 128], armL: [-38, -112], legR: [26, 6], legL: [-26, -6], head: 4 });
  const SLAND: Pose = front({ armR: [70, 40], armL: [-70, -40], legR: [40, 70], legL: [-40, -70], head: 10 });
  const ARMS_UP: Pose = front({ armR: [152, 166], armL: [-152, -166], legR: [22, 4], legL: [-22, -4], head: -14 });
  const ringLand = (i: number) => (i === 0 ? C.wild : C.wild + 6 + (i - 1) * 3);
  const ringSpot = (i: number): V3 => {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    return [1.35 * Math.cos(a), 0.28, 0.9 * Math.sin(a)];
  };
  const shangIntro = () => {
    const end = C.rings - 6;
    const p = u(C.shang, end);
    const tS = C.shangW;
    const sy = F < tS ? 4 * clamp01((tS - F) / 5) ** 2 : 0;
    const pose = keyed(F, [[tS, SLAND], [tS + 3, SLAND], [tS + 12, STANCE, "back"]]);
    const J = heroJoints("shang", STANCE);
    const armPt = (i: number): V3 => {
      const A = i < 5 ? J.armR : J.armL;
      const t = 0.2 + (i % 5) * 0.15;
      return [A.el[0] + (A.ha[0] - A.el[0]) * t, A.el[1] + (A.ha[1] - A.el[1]) * t, 0.2];
    };
    const snap = clamp01((F - tS) / 7);
    const cam: CameraShot = { position: [lerp(1.4, 0.3, p), lerp(0.8, 1.5, p), lerp(6.4, 5.6, p)], lookAt: [lerp(0.5, 0, p), lerp(1.0, 1.9, p), 0], fov: 50, roll: lerp(-4, 2, p) };
    return (
      <>
        <ComicStage {...stageOf(nightPalette)} fog={[20, 80]} camera={cam} flash={0.5 * hit(C.wild, 5) + 0.7 * hit(tS + 7, 6)} flashColor={BLUE_HOT} impact={impactAt(C.wild) || impactAt(tS)} punch={punchIn(F, fps, tS, 0.06, 10)} shake={addShake(shake(F, C.wild, { amp: 10, dur: 8, seed: "gw" }), shake(F, tS, { amp: 14, dur: 10, seed: "gs" }))}>
          {battle(nightPalette, BLUE, "#DDF6FF")}
          {glowLight([0, 1.2, 1.4], BLUE, 0.6 + 0.8 * hit(tS + 7, 10), 7)}
          {F >= tS - 5 ? HR("shang", [0, sy, 0], { glow: F >= tS + 7 ? 0.6 + 0.4 * hit(tS + 7, 12) : 0, mood: "angry", item: F >= tS + 7, shadow: sy < 0.5, pose }) : null}
          {Array.from({ length: 10 }, (_, i) => {
            const tl = ringLand(i);
            if (F < tl - 10 || F >= tS + 7) return null;
            const spot = ringSpot(i);
            let at: V3;
            if (F < tl) {
              const k = clamp01((F - (tl - 10)) / 10);
              const from: V3 = i === 0 ? [1.6, 3.6, 4.2] : [spot[0] * 1.6, 7, spot[2] - 1];
              at = [lerp(from[0], spot[0], k), lerp(from[1], spot[1], k * k), lerp(from[2], spot[2], k)];
            } else if (F >= tS) {
              const a = armPt(i);
              at = [lerp(spot[0], a[0], snap), lerp(spot[1], a[1], snap) + Math.sin(snap * Math.PI) * 0.5, lerp(spot[2], a[2], snap)];
            } else at = spot;
            const a = (i / 10) * Math.PI * 2 + 0.3;
            return ring(at, [0, -a + Math.PI / 2 + (F < tl ? F * 0.5 : 0), 0], F >= tl ? 0.8 : 0.4, `r${i}`, i === 0 && F < tl ? 1.4 : 1);
          })}
          {Array.from({ length: 10 }, (_, i) => {
            const s = ringSpot(i);
            return <Burst key={`rb${i}`} frame={f2} fps={fps} start={ringLand(i)} at={[s[0], s[1], s[2] + 0.1]} size={i === 0 ? 0.6 : 0.3} color={BLUE} core={BLUE_HOT} life={7} />;
          })}
          <Burst frame={f2} fps={fps} start={tS} at={[0, 0.2, 0.2]} size={0.8} color={BLUE} core={BLUE_HOT} squashY={0.45} life={10} />
          <Burst frame={f2} fps={fps} start={tS + 7} at={[0, 1.4, 0.4]} size={0.7} color={BLUE} core={BLUE_HOT} life={9} />
          {shock(tS, [0, 0, 0], BLUE, 4, 12)}
          {debris(tS, [0, 0.2, -0.3], 5, 71, nightPalette.stoneDark, 0.7, 0.4)}
        </ComicStage>
        {lines(tS, 0.5, 0.55, BLUE_HOT, 340, 10)}
        {words("shang", end, ["wild", "shangchi"], 0, 9, BLUE)}
      </>
    );
  };
  // The rings leave his arms, circle him, stack up - and fire a signal into the sky.
  const ringsShot = () => {
    const p = u(C.rings - 6, C.endL);
    const tFrom = wf("shang", 13);
    const tSig = C.signal;
    const up1 = up(C.rings - 3, 12, 160);
    const pose = mixPose(STANCE, ARMS_UP, up1);
    const J = heroJoints("shang", ARMS_UP);
    const top: V3 = [0, 3.55 + 9 * 0.2, 0];
    const cam: CameraShot = { position: [lerp(-1.3, 0.5, p), lerp(1.1, 1.0, p), lerp(6.0, 6.8, p)], lookAt: [0, lerp(2.0, 2.8, p) + 1.6 * u(tSig - 4, tSig + 10), 0], fov: 50, roll: lerp(3, -3, p) };
    const rings = Array.from({ length: 10 }, (_, i) => {
      const A = i < 5 ? J.armR : J.armL;
      const t = 0.2 + (i % 5) * 0.15;
      const from: V3 = [A.el[0] + (A.ha[0] - A.el[0]) * t, A.el[1] + (A.ha[1] - A.el[1]) * t, 0.2];
      const k = clamp01((F - C.rings) / 10);
      const ang = (F - C.rings) * 0.2 + (i / 10) * Math.PI * 2;
      const orbit: V3 = [1.3 * Math.cos(ang), 1.2 + i * 0.17 + 0.4 * k, 0.9 * Math.sin(ang)];
      const st = clamp01((F - (tFrom - 6)) / 12);
      const stack: V3 = [0, 3.55 + i * 0.2, 0];
      const pos: V3 = [lerp(lerp(from[0], orbit[0], k), stack[0], st), lerp(lerp(from[1], orbit[1], k), stack[1], st), lerp(lerp(from[2], orbit[2], k), stack[2], st)];
      const rot: V3 = [lerp(0, Math.PI / 2, st), (-ang + Math.PI / 2) * (1 - st), 0];
      return ring(pos, rot, 0.7 + 0.3 * Math.sin(F * 0.4 + i), `o${i}`, lerp(1, 1.5 - i * 0.04, st));
    });
    return (
      <>
        <ComicStage {...stageOf(nightPalette)} fog={[20, 80]} camera={cam} flash={0.4 * hit(C.rings, 5) + 0.3 * hit(tFrom + 6, 5) + 0.8 * hit(tSig, 6)} flashColor={BLUE_HOT} impact={impactAt(tSig)} punch={punchIn(F, fps, tSig, 0.06, 10)} shake={addShake(shake(F, C.rings, { amp: 6, dur: 6, seed: "or" }), shake(F, tSig, { amp: 14, dur: 12, seed: "os" }))}>
          {battle(nightPalette, BLUE, "#DDF6FF")}
          {glowLight([0, 2.8, 1.2], BLUE, 0.9 + 0.9 * hit(tSig, 12), 8)}
          {HR("shang", [0, 0, 0], { glow: F < C.rings ? 0.7 : 0, mood: "angry", expr: F >= C.rings && F < C.rings + 12 ? "shout" : undefined, item: F < C.rings, wind: 0.4, pose })}
          {F >= C.rings ? rings : null}
          {F >= tSig - 1 ? beam([top[0], top[1], 0], [top[0], 40, 0], cam.position as V3, 0.42 + 0.08 * Math.sin(F * 1.7), BLUE, "sig", BLUE_HOT) : null}
          {F >= tSig
            ? Array.from({ length: 4 }, (_, k) => {
                const t0 = tSig + k * 7;
                const q = (F - t0) / 20;
                if (q < 0 || q > 1) return null;
                const r = 0.6 + 4 * q;
                return <mesh key={`pl${k}`} geometry={SHOCK} material={getFlatMaterial(k % 2 ? BLUE_HOT : BLUE)} position={[0, top[1] + 1.5 + q * 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[r, r, 2]} />;
              })
            : null}
          <Burst frame={f2} fps={fps} start={tSig} at={[top[0], top[1], 0.4]} size={0.9} color={BLUE} core={BLUE_HOT} life={11} />
        </ComicStage>
        {lines(tSig, 0.5, 0.2, BLUE_HOT, 300, 14)}
        {words("shang", C.endL, ["rings", "signal"], 9, undefined, BLUE)}
      </>
    );
  };

  // ============================================================ END: Doom, then each threat arrives on its name
  const LOOP0 = C.ringsE + 10;
  const endShot = () => {
    const p = u(C.endL, LOOP0);
    const DA: V3 = [0, 0, -2.6];
    const fist = up(C.taking - 3, 12, 180);
    const thorIn = F >= C.thorE;
    const senY = F < C.sentryE ? 9 : lerp(9, 4.3, clamp01((F - C.sentryE) / 6) ** 0.5) + 0.08 * Math.sin(F * 0.2);
    const shY = F < C.ringsE ? 4 * clamp01((C.ringsE - F) / 4) ** 2 : 0;
    const cam: CameraShot = { position: [lerp(0.4, -0.2, p), lerp(1.4, 1.9, p), lerp(7.6, 6.9, p)], lookAt: [0, lerp(2.7, 3.2, p), -1.0], fov: 50, roll: lerp(-2, 2, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.4 * hit(C.taking, 5) + 0.5 * hit(C.thorE, 5) + 0.5 * hit(C.sentryE, 5) + 0.5 * hit(C.ringsE, 5)} flashColor="#FFFFFF" impact={impactAt(C.thorE)} punch={punchIn(F, fps, C.taking, 0.05, 8) * punchIn(F, fps, C.ringsE, 0.04, 8)} shake={addShake(addShake(shake(F, C.taking, { amp: 8, dur: 8, seed: "e0" }), shake(F, C.thorE, { amp: 12, dur: 9, seed: "e1" })), addShake(shake(F, C.sentryE, { amp: 10, dur: 8, seed: "e2" }), shake(F, C.ringsE, { amp: 10, dur: 8, seed: "e3" })))}>
          {battle(warPalette, GREEN)}
          {glowLight([0, 3.6, -1.4], GREEN, 0.6 + 0.6 * fist, 8)}
          {DM({ eyeGlow: 0.8 + 0.2 * amp, armR: lerp(20, 160, fist), foreR: lerp(10, 10, fist), armL: 24, magic: 0.4 + 0.8 * fist, head: -3 * fist }, DA)}
          {F >= C.sentryE ? HR("sentry", [0.15, senY, -2.2], { glow: 1, mood: "angry", wind: 0.8, shadow: false, pose: FLY }) : null}
          {thorIn ? HR("thor", [-1.6, 0, 0.6], { glow: 0.9, mood: "angry", item: true, wind: 0.4, pose: front({ armR: [22, 30], armL: [-24, -40], legR: [12, 2], legL: [-12, -2] }) }) : null}
          {F >= C.ringsE - 4 ? HR("shang", [1.25, shY, 0.8], { glow: 0.9, mood: "angry", item: true, shadow: shY < 0.5, facing: -1, pose: STANCE }) : null}
          {F >= C.thorE - 2 && F < C.thorE + 5 ? bolt([-1.3, 12], [-1.6, 0.05], 1.0, "eb", BOLT, BOLT_HOT, 0.11, 3) : null}
          {F >= C.sentryE - 2 && F < C.sentryE + 6 ? beam([0.15, 20, -2.4], [0.15, senY + 2.4, -2.4], cam.position as V3, 0.4, GOLD, "es", GOLD_HOT) : null}
          {glowLight([-1.6, 2.0, 1.2], BOLT, thorIn ? 0.6 + 0.8 * hit(C.thorE, 10) : 0, 5)}
          {glowLight([1.25, 1.4, 1.4], BLUE, F >= C.ringsE ? 0.6 + 0.8 * hit(C.ringsE, 10) : 0, 5)}
          <Burst frame={f2} fps={fps} start={C.taking} at={[0.9, 4.2, -2.2]} size={0.7} color={GREEN} core={GREEN_HOT} life={9} />
          <Burst frame={f2} fps={fps} start={C.thorE} at={[-1.6, 0.2, 0.8]} size={0.8} color={BOLT} core={BOLT_HOT} squashY={0.45} life={9} />
          <Burst frame={f2} fps={fps} start={C.sentryE} at={[0.15, senY + 2.6, -2.0]} size={0.7} color={GOLD} core={GOLD_HOT} life={9} />
          <Burst frame={f2} fps={fps} start={C.ringsE} at={[1.25, 0.2, 1.0]} size={0.7} color={BLUE} core={BLUE_HOT} squashY={0.45} life={9} />
          {shock(C.thorE, [-1.6, 0, 0.6], BOLT, 3, 10)}
          {shock(C.ringsE, [1.25, 0, 0.8], BLUE, 3, 10)}
        </ComicStage>
        {words("end", LOOP0, ["taking", "thor", "sentry", "rings"], 0, undefined, GREEN)}
      </>
    );
  };
  // back on the hook's set: Doom throws the shield up as the bolt comes in, and frame 0 is the hit
  const loopShot = () => {
    const g = smooth01((F - LOOP0) / (C.end - LOOP0));
    const k = up(LOOP0, 12, 200);
    const arm = lerp(30, 96, k);
    const fore = lerp(20, 4, k);
    const S = shieldAt(HD, arm, fore);
    const cam: CameraShot = { position: [lerp(0.4, HOOK_CAM.position[0], g), lerp(1.8, HOOK_CAM.position[1], g), lerp(6.4, HOOK_CAM.position[2], g)], lookAt: [lerp(0.2, HOOK_CAM.lookAt[0], g), lerp(2.4, HOOK_CAM.lookAt[1], g), 0], fov: 50, roll: lerp(-2, HOOK_CAM.roll ?? 0, g) };
    const reach = clamp01((F - (C.end - 5)) / 5);
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.35 * hit(LOOP0, 5)} flashColor={GREEN}>
          {battle(warPalette, GREEN)}
          {glowLight([S[0], S[1], 1.2], GREEN, 0.5 + 0.4 * k, 7)}
          {DM({ eyeGlow: 1, armL: arm, foreL: fore, armR: 18, magic: 0.4 + 0.4 * k, lean: 2 }, HD)}
          {shield(S, 0.62, k, 0, "shl")}
          {reach > 0 ? bolt(BOLT_FROM, [lerp(BOLT_FROM[0], S[0], reach), lerp(BOLT_FROM[1], S[1], reach)], S[2] + 0.05, "lb", BOLT, BOLT_HOT, 0.07) : null}
        </ComicStage>
        <Caption lines={["WHO TAKES", "*DOOM DOWN?*"]} start={LOOP0} end={C.end + 2} y={CAP_Y} size={118} highlight={GREEN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: C.doom, render: hookB },
    { from: C.thor, push: "left", render: thorLand },
    { from: THROW0, render: thorThrow },
    { from: C.sentry, push: "up", render: sentryDrop },
    { from: C.thunderbolts - 4, push: "left", render: sentryFight },
    { from: C.void, push: "up", render: voidShot },
    { from: C.shang, push: "left", render: shangIntro },
    { from: C.rings - 6, render: ringsShot },
    { from: C.endL, push: "left", render: endShot },
    { from: LOOP0, render: loopShot },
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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 55% at 28% 22%, rgba(255,250,235,0.26), rgba(255,250,235,0) 70%)", mixBlendMode: "soft-light", pointerEvents: "none" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 75% at 50% 46%, rgba(10,6,40,0) 52%, rgba(10,6,40,0.5) 100%)", mixBlendMode: "multiply", pointerEvents: "none" }} />
      {audio ? <Audio src={staticFile("audio/threats/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
