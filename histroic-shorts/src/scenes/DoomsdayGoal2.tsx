import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Doom, DoomProps } from "../characters/Doom";
import { Pose } from "../characters/Figure";
import { Hero, heroHeight, heroJoints, HeroProps, HeroWho, Stormbreaker } from "../characters/Hero";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { Clip } from "../comic3d/CineStage";
import { CastleSet } from "../comic3d/env/CastleSet";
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
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, mixHex } from "../comic3d/palette";
import { prop, PropName } from "../comic3d/props";
import { ellipse, Pt, starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr } from "../comic3d/timing";
import timeline from "../data/doomsday.timeline.json";
import { keyed, SAM, THOR, track } from "./armyPoses";
import { witchPalette } from "./DoomWitches";
import { Burst } from "./fx";

// "What Doom wants in Avengers: Doomsday", v2: the witches' Doom, the toon look, one clear event on every stressed word.
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const DOOMSDAY2_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const GREEN = "#7DFF5A";
const GREEN_HOT = "#F0FFD8";
const GOLD = "#F2B51E";
const GOLD_D = "#B07A10";
const DUST = "#C07A44";
const P = witchPalette;
/** Doom's battlefield at dusk. */
const warPalette: ComicPalette = { ...P, sky: "#2A2470", skyGlow: "#5AC88A", cloud: "#3A3490", far: "#34307C", stone: "#9C98D0", stoneDark: "#6C68AC", shadow: "#3E3A8C", dot: "#141040" };
/** The heroes' happy ending: warm daylight. */
const heroPalette: ComicPalette = { ...P, sky: "#3A7AD8", skyGlow: "#FFD89A", cloud: "#6A9AE8", far: "#4A82D0", stone: "#F0DCB4", stoneDark: "#C8A878", shadow: "#6A5A8A", dot: "#3A2A50", flash: "#FFFFFF" };
/** Space, for the gauntlet and the universe. */
const spacePalette: ComicPalette = { ...P, sky: "#0E0A2E", skyGlow: "#3A2A8A", cloud: "#1E1650", far: "#1A1446", stone: "#6A60B0", stoneDark: "#4A4090", shadow: "#241C60", dot: "#06041A", flash: "#FFFFFF" };
/** Doom's grief: the castle drained of colour. */
const griefPalette: ComicPalette = { ...P, sky: "#1E2250", skyGlow: "#4A5A9A", cloud: "#2A2E66", far: "#262A5E", stone: "#8A88B0", stoneDark: "#5E5C88", shadow: "#2E2C5C", dot: "#0E0C30" };
/** The void where the stories hang. */
const voidPalette: ComicPalette = { ...P, sky: "#2A0F5A", skyGlow: "#7A4CD0", cloud: "#4A2C8A", far: "#3A1C70", stone: "#A08CE0", stoneDark: "#6A4CB0", shadow: "#2E1A6A", dot: "#120830", flash: "#E0FFD0" };

const ROCKS: [number, number, number, number][] = [[-2.9, -1.9, 0.7, 0], [2.7, -2.3, 0.9, 1], [-1.3, -3.7, 0.5, 2], [1.6, -4.5, 0.6, 3], [-4.6, -3.2, 1.2, 4], [4.8, -3.5, 1.3, 5], [0.4, -6.9, 0.8, 6], [-2.3, -8.2, 1.1, 7], [2.5, -9.2, 1.0, 0]];
const cloudPts = (cw: number, ch: number, seed: number): Pt[] =>
  Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    const lump = 1 + 0.2 * Math.abs(Math.sin(a * 3.5 + seed * 1.7));
    const y = Math.sin(a);
    return [Math.cos(a) * cw * 0.5 * lump, (y < 0 ? y * 0.3 : y * lump) * ch * 0.5] as Pt;
  });
const GEMS = ["#3A8AFF", "#FF3A3A", "#B04AFF", "#FFE23A", "#FF9A2A", "#3AE06A"];

/** Thanos's gold gauntlet, seen from the back: fingers that curl, six stones that light one by one. */
const Gauntlet: React.FC<{ at: V3; s: number; curl: number; lit: number; boil: number; tilt?: number; spin?: number }> = ({ at, s, curl, lit, boil, tilt = 0, spin = 0 }) => {
  const fingers = [-0.33, -0.11, 0.11, 0.33];
  const gem = (i: number, pos: V3, r: number) => {
    const on = clamp01(lit * 6 - i);
    return (
      <group key={`g${i}`} position={pos}>
        <ToonMesh shape="sphere" args={[r, 14, 10]} color={mixHex("#3A3040", GEMS[i], 0.35 + 0.65 * on)} outlineWidth={0.02} boil={boil} />
        {on > 0.02 ? <InkShape pts={starburst(0, 0, r * 1.4 * on, r * 2.6 * on, 8, `gm${i}`)} fill={GEMS[i]} ink={0} z={0.05} /> : null}
      </group>
    );
  };
  return (
    <group position={at} scale={s} rotation={[0, spin, tilt]}>
      <ToonMesh shape="cylinder" args={[0.4, 0.46, 0.8, 18]} color={GOLD_D} outlineWidth={0.03} boil={boil} position={[0, -0.95, 0]} />
      <ToonMesh shape="box" args={[0.92, 1.0, 0.34]} color={GOLD} outlineWidth={0.03} boil={boil} />
      {fingers.map((x, i) => {
        const len = i === 0 || i === 3 ? 0.36 : 0.42;
        const c = curl * (i === 2 ? 1.25 : 1);
        return (
          <group key={x} position={[x, 0.5, 0]} rotation={[-c * 1.4, 0, 0]}>
            <ToonMesh shape="box" args={[0.19, len, 0.22]} color={GOLD} outlineWidth={0.025} boil={boil} position={[0, len / 2, 0]} />
            <group position={[0, len, 0]} rotation={[-c * 1.2, 0, 0]}>
              <ToonMesh shape="box" args={[0.17, len * 0.8, 0.2]} color={GOLD} outlineWidth={0.025} boil={boil} position={[0, len * 0.4, 0]} />
            </group>
          </group>
        );
      })}
      <group position={[0.5, -0.1, 0]} rotation={[-curl * 0.6, 0, -0.8 + curl * 0.5]}>
        <ToonMesh shape="box" args={[0.2, 0.45, 0.22]} color={GOLD} outlineWidth={0.025} boil={boil} position={[0, 0.22, 0]} />
      </group>
      {gem(0, [0, 0.02, 0.19], 0.14)}
      {fingers.map((x, i) => gem(i + 1, [x, 0.66, 0.13], 0.07))}
      {gem(5, [0.52, 0.12, 0.13], 0.07)}
    </group>
  );
};

/** A comic page hanging in the dark: white paper, coloured panels, one hero in the top panel. Burns away from the bottom. */
const PAGE_W = 2.0;
const PAGE_H = 2.9;
const Page: React.FC<{ at: V3; ry: number; burn: number; boil: number; tint: string; hero: React.ReactNode; seed: number }> = ({ at, ry, burn, boil, tint, hero, seed }) => {
  if (burn >= 1) return null;
  const cut = at[1] - PAGE_H / 2 + burn * PAGE_H;
  const panels: [number, number, number, number, string][] = [
    [0, 0.62, 1.76, 1.36, tint],
    [-0.45, -0.62, 0.86, 1.0, mixHex(tint, "#FFE8A0", 0.5)],
    [0.45, -0.62, 0.86, 1.0, mixHex(tint, "#202060", 0.35)],
  ];
  return (
    <>
      <Clip normal={[0, 1, 0]} point={[0, cut, 0]}>
        <group position={at} rotation={[0, ry, 0]}>
          <ToonMesh shape="box" args={[PAGE_W, PAGE_H, 0.03]} color="#F4EEDC" outlineWidth={0.03} boil={boil} />
          {panels.map(([x, y, pw, ph, col], i) => (
            <group key={i}>
              <mesh geometry={unitPlane} material={getFlatMaterial(INK)} position={[x, y, 0.017]} scale={[pw + 0.06, ph + 0.06, 1]} />
              <mesh geometry={unitPlane} material={getFlatMaterial(col)} position={[x, y, 0.019]} scale={[pw, ph, 1]} />
              {i > 0
                ? Array.from({ length: 3 }, (_, k) => (
                    <mesh key={k} geometry={unitPlane} material={getFlatMaterial(mixHex(col, "#FFFFFF", 0.45))} position={[x - 0.2 + k * 0.2, y - 0.15 + 0.3 * random(`pg-${seed}-${i}-${k}`), 0.021]} scale={[0.12, 0.12, 1]} rotation={[0, 0, 0.785]} />
                  ))
                : null}
            </group>
          ))}
          <group position={[0, 0.02, 0.05]}>{hero}</group>
        </group>
      </Clip>
      {/* the burning edge */}
      {burn > 0.001
        ? Array.from({ length: 6 }, (_, i) => {
            const x = at[0] + (i / 5 - 0.5) * PAGE_W * Math.cos(ry);
            const z = at[2] - (i / 5 - 0.5) * PAGE_W * Math.sin(ry) + 0.06;
            const sz = 0.18 + 0.14 * random(`fl-${seed}-${i}-${Math.floor(boil)}`);
            return (
              <group key={i} position={[x, cut + sz * 0.4, z]}>
                <InkShape pts={starburst(0, 0, sz * 0.6, sz * 1.5, 7, `fl${seed}${i}${boil}`)} fill={i % 2 ? GREEN : GREEN_HOT} ink={0.02} />
              </group>
            );
          })
        : null}
    </>
  );
};
const unitPlane = new THREE.PlaneGeometry(1, 1);

/** A crack running across the whole screen, as if the picture were glass. */
const ScreenCrack: React.FC<{ frame: number; start: number; seed: string; cx: number; cy: number; w: number; h: number }> = ({ frame, start, seed, cx, cy, w, h }) => {
  if (frame < start) return null;
  const g = clamp01((frame - start) / 4);
  const arms = Array.from({ length: 7 }, (_, i) => {
    const a0 = (i / 7) * Math.PI * 2 + random(`${seed}-a-${i}`);
    const pts: [number, number][] = [[cx * w, cy * h]];
    let x = cx * w;
    let y = cy * h;
    const n = 8;
    for (let j = 1; j <= n; j++) {
      const a = a0 + (random(`${seed}-j-${i}-${j}`) - 0.5) * 0.9;
      const step = (w * 0.11) * (0.8 + 0.4 * random(`${seed}-s-${i}-${j}`));
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      if (j / n <= g) pts.push([x, y]);
    }
    return pts;
  });
  const d = (pts: [number, number][]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
      {arms.map((pts, i) => (
        <g key={i}>
          <path d={d(pts)} stroke={INK} strokeWidth={16} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <path d={d(pts)} stroke="#FFFFFF" strokeWidth={7} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
};

export const DoomsdayGoal2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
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
  const words = (id: string, end: number, emphasis: string[], a = 0, b?: number) => <WordCaptions words={W(id, a, b)} end={end} emphasis={emphasis} y={CAP_Y} highlight={GREEN} />;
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
  const castle = (pal: ComicPalette = P, ember = GREEN, light = 1) => (
    <>
      <SunRig from={[-6, 8, 5]} color="#E2EAFF" intensity={1.12 * light} sky={mixHex(pal.skyGlow, "#6C7CF0", 0.5)} bounce={mixHex(ember, "#3FB870", 0.5)} fill={0.3} rim={ember} rimFrom={[6, 5, -8]} rimIntensity={1.0 * light} target={[0, 0, 0]} />
      {[-2.1, 2.1].map((x, i) => (light > 0.05 ? <pointLight key={x} position={[x, 1.7, -3.1]} color={mixHex(ember, "#FFFFFF", 0.3)} intensity={(4.5 + 1.5 * Math.sin(f2 * 0.6 + i * 2)) * light} distance={7} decay={1.4} /> : null))}
      <CastleSet palette={pal} boil={boil} frame={F} bannerColor="#1F8A62" />
      {[-3.3, 0, 3.3].map((x) => (
        <group key={x} position={[x, 0.2, -5.9]}>
          <mesh geometry={plane} material={getFlatMaterial(mixHex(ember, pal.sky, 0.62), 0.9)} position={[0, 3.3, -0.1]} scale={[3.0, 6.6, 1]} />
          <ToonMesh geometry={prop("arch")} color={pal.stoneDark} outlineWidth={0.05} boil={boil} scale={1.45} />
        </group>
      ))}
      {[-1.65, 1.65].map((x) => (
        <ToonMesh key={x} geometry={prop("column")} color={pal.stone} outlineWidth={0.045} boil={boil} position={[x, 0.2, -5.7]} scale={[1.1, 1.25, 1.1]} />
      ))}
      <Embers frame={F} fps={fps} count={30} color={ember} area={[8, 6, 9]} center={[0, 0]} size={0.06} seed="te" />
    </>
  );

  // ============================================================ HOOK: the hit is already happening at frame 0, and the ending runs back into it
  // A: Doom's blast folds Thor in half and throws him back onto one knee.
  const DAT: V3 = [0.95, 0, 0];
  const TX0 = -1.55;
  const TH = heroHeight("thor");
  const HOOK_CAM: CameraShot = { position: [-0.7, 1.9, 7.6], lookAt: [-0.85, 2.2, 0], fov: 50, roll: 3 };
  /** Thor being blasted from frame t0 (the hook) - or standing, waiting for it (the ending). */
  const thorBlast = (t0: number) => {
    const pose = keyed(F, [[t0, THOR.blasted], [t0 + 8, THOR.blasted], [t0 + 12, THOR.skid, "in"], [t0 + 18, THOR.kneel, "out"]]);
    const x = track(F, [[t0, TX0], [t0 + 10, -2.1, "out"], [t0 + 18, -2.26, "out"]]);
    const fly = clamp01((F - t0) / 10);
    const lift = F < t0 + 10 ? Math.sin(fly * Math.PI) * 0.6 : 0;
    return { pose: { ...pose, lift: lift / TH } as Pose, x, lift };
  };
  const hookA = () => {
    const p = u(0, C.eye);
    const T = thorBlast(0);
    const dArm = track(F, [[0, 90], [10, 90], [22, 40, "io"]]);
    const dFore = track(F, [[0, 2], [10, 2], [22, 20, "io"]]);
    const hand = doomHand(DAT, -1, dArm, dFore, 0.5);
    const cam: CameraShot = { position: [lerp(-0.7, -1.0, p), lerp(1.9, 1.5, p), lerp(7.6, 8.6, p)], lookAt: [lerp(-0.85, -0.7, p), lerp(2.2, 2.0, p), 0], fov: 50, roll: lerp(3, -1, p) };
    const TJ = heroJoints("thor", T.pose);
    const chest: V3 = [T.x + TJ.chest[0], TJ.chest[1], 0.14];
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.85 * hit(0, 6)} flashColor={GREEN} impact={impactAt(0)} punch={punchIn(F, fps, 0, 0.05, 8)} shake={addShake(shake(F, 0, { amp: 16, dur: 12, seed: "h0" }), shake(F, 16, { amp: 10, dur: 8, seed: "h1" }))}>
          {battle(warPalette, GREEN)}
          {glowLight([0.2, 2.6, 1.3], GREEN, 0.75 + 0.4 * hit(0, 10), 7)}
          {DM({ eyeGlow: 1, armL: dArm, foreL: dFore, lean: 4 * (1 - u(0, 20)), magic: 0.2 }, DAT)}
          {HR("thor", [T.x, 0, 0.1], { glow: 0.3, mood: F < 16 ? "wide" : "angry", item: true, wind: 0.6, shadow: T.lift < 0.5, pose: T.pose })}
          {F < 8 ? beam([hand[0] - 0.1, hand[1], 0.12], chest, cam.position as V3, 0.24 * (f2 % 4 < 2 ? 1 : 0.75), GREEN, "gb") : null}
          <Burst frame={f2} fps={fps} start={0} at={[chest[0], chest[1], 0.5]} size={0.7} color={GREEN} core={GREEN_HOT} life={10} />
          <Burst frame={f2} fps={fps} start={16} at={[-2.0, 0.25, -0.2]} size={0.55} color="#DCE6FF" squashY={0.45} life={8} />
          {debris(16, [-2.0, 0.2, -0.6], 5, 77, warPalette.stoneDark, 0.7, 0.4)}
        </ComicStage>
        {lines(0, 0.4, 0.5, "#FFFFFF", 320, 10)}
        <Caption lines={["YOU'RE LIVING", "*STOLEN LIVES*"]} start={-12} end={C.who} y={CAP_Y} size={120} highlight={GREEN} />
      </>
    );
  };
  // B: Doom's eyes flare, he lifts his hand - and on "stolen" Stormbreaker rips out of Thor's grip into his.
  const hookB = () => {
    const t0 = C.eye - 3;
    const p = u(t0, C.who);
    const reach = up(C.says - 4, 12, 160);
    const yank = up(C.stolen - 1, 13, 220);
    const raiseA = up(C.lives - 3, 12, 170);
    const DB: V3 = [lerp(0.95, 0.45, u(t0, C.says)), 0, 0];
    let armL = lerp(30, 96, reach);
    let foreL = lerp(14, 6, reach);
    if (F >= C.lives - 3) {
      armL = lerp(96, 158, raiseA);
      foreL = lerp(6, 14, raiseA);
    }
    const palm = doomHand(DB, -1, armL, foreL, 0.42);
    const thorPose: Pose = F < C.stolen ? THOR.kneel : keyed(F, [[C.stolen, { ...THOR.kneel, lean: 34, head: 10 }], [C.stolen + 6, { ...THOR.kneel, lean: 18, head: -14 }, "out"]]);
    const TJ = heroJoints("thor", thorPose);
    const tX = -2.26;
    const tHand: V3 = [tX + TJ.armR.ha[0], TJ.armR.ha[1], 0.12];
    // the axe in flight, then held high in Doom's fist
    const fly = clamp01((F - C.stolen) / 7);
    const axeAt: V3 = [lerp(tHand[0], palm[0], fly ** 0.8), lerp(tHand[1], palm[1], fly) + Math.sin(fly * Math.PI) * 0.6, 0.14];
    const axeRot = F < C.stolen + 7 ? -40 - 400 * fly : lerp(-20, 10, raiseA);
    const cam: CameraShot = { position: [lerp(-2.6, -1.4, p), lerp(1.25, 1.6, p), lerp(6.4, 5.6, p)], lookAt: [lerp(-0.6, -0.3, p), lerp(2.1, 2.6, p), 0], fov: 50, roll: lerp(-4, 2, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.35 * hit(C.eye, 5) + 0.8 * hit(C.stolen, 6) + 0.4 * hit(C.lives, 5)} flashColor={GREEN} impact={impactAt(C.stolen)} punch={punchIn(F, fps, C.eye, 0.05, 8) * punchIn(F, fps, C.stolen, 0.06, 10)} shake={addShake(shake(F, C.stolen, { amp: 14, dur: 11, seed: "hs" }), shake(F, C.lives, { amp: 8, dur: 8, seed: "hl" }))}>
          {battle(warPalette, GREEN)}
          {glowLight([palm[0], palm[1], 1.3], GREEN, 0.6 + 0.6 * hit(C.stolen, 10) + 0.4 * raiseA, 7)}
          {DM({ eyeGlow: 0.8 + 0.2 * hit(C.eye, 10) + 0.2 * amp, armL, foreL, magic: 0.3 + 0.7 * reach * (F < C.stolen ? 1 : 0.5) + 0.5 * raiseA, head: -4 * raiseA }, DB)}
          {HR("thor", [tX, 0, 0.1], { glow: F < C.stolen ? 0.6 : 0.1, mood: F < C.stolen ? "angry" : "wide", item: F < C.stolen, wind: 0.3, pose: thorPose })}
          {F >= C.stolen ? <Stormbreaker position={axeAt} rotation={(axeRot * Math.PI) / 180} scale={TH} boil={boil} glow={F < C.lives ? 0.4 : 0.9} seed={f2} tint={F >= C.lives ? GREEN : undefined} /> : null}
          {F >= C.says && F < C.stolen ? <group position={[0, 0, 0.3]}><Lightning from={[palm[0], palm[1]]} to={[lerp(palm[0], tHand[0], u(C.says, C.stolen - 2)), lerp(palm[1], tHand[1], u(C.says, C.stolen - 2))]} seed={`yk${f2}`} color={GREEN} coreColor={GREEN_HOT} width={0.07} branches={1} /></group> : null}
          {F >= C.lives ? <group position={[0, 0, 0.3]}><Lightning from={[palm[0], palm[1] + 0.3]} to={[palm[0] + 0.3 * Math.sin(F), palm[1] + 1.6]} seed={`ax${f2}`} color={GREEN} coreColor={GREEN_HOT} width={0.06} branches={2} /></group> : null}
          <Burst frame={f2} fps={fps} start={C.stolen} at={[tHand[0], tHand[1], 0.4]} size={0.6} color={GREEN} core={GREEN_HOT} life={8} />
          <Burst frame={f2} fps={fps} start={C.stolen + 7} at={[palm[0], palm[1], 0.4]} size={0.55} color={GREEN} core={GREEN_HOT} life={8} />
        </ComicStage>
        {lines(C.stolen, 0.45, 0.4, "#FFFFFF", 320, 10)}
        <Caption lines={["YOU'RE LIVING", "*STOLEN LIVES*"]} start={-12} end={C.who} y={CAP_Y} size={120} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ "Stolen from who?" Sam drops in beside Thor; they look at each other.
  const whoShot = () => {
    const p = u(C.who, C.heist);
    const land = up(C.who - 2, 13, 200);
    const sY = lerp(3.2, 0, land);
    const look = u(C.fromW - 4, C.fromW + 3);
    const cam: CameraShot = { position: [lerp(0.8, 0.2, p), lerp(1.7, 1.9, p), lerp(5.6, 5.0, p)], lookAt: [-0.1, 2.0, 0], fov: 50, roll: lerp(3, -2, p) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} shake={shake(F, C.who + 4, { amp: 8, dur: 7, seed: "wl" })}>
          {battle(warPalette, GREEN)}
          {HR("thor", [-0.9, 0, 0], { mood: "wide", item: false, pose: { ...THOR.kneel, head: lerp(14, -6, look) } })}
          {HR("sam", [1.55, sY, 0.2], { mood: look > 0.5 ? "wide" : "angry", facing: -1, pose: F < C.who + 6 ? SAM.block : { ...SAM.ready, head: lerp(0, 6, look) } })}
          <Burst frame={f2} fps={fps} start={C.who + 4} at={[1.55, 0.2, 0.1]} size={0.5} color="#DCE6FF" squashY={0.45} life={8} />
        </ComicStage>
        <CaptionBox text="STOLEN FROM WHO?" x={w * 0.5} y={h * 0.15} start={C.who + 2} end={C.heist + 10} size={88} />
      </>
    );
  };

  // ============================================================ "To undo the Snap, the Avengers broke time itself."
  const heistShot = () => {
    const p = u(C.heist, C.cost);
    const lit = u(C.heist + 2, C.snap - 2);
    const curl = up(C.snap - 1, 10, 320);
    const crack = F >= C.broke;
    const cam: CameraShot = { position: [lerp(-0.6, 0.6, p), lerp(0.4, 0.9, p), lerp(6.2, 7.6, p)], lookAt: [0, lerp(1.0, 1.4, p), 0], fov: 50, roll: lerp(-4, 3, p) };
    const ringR = F >= C.snap ? 0.5 + (F - C.snap) * 0.45 : 0;
    return (
      <>
        <ComicStage {...stageOf(spacePalette)} fog={false} camera={cam} flash={0.95 * hit(C.snap, 6) + 0.9 * hit(C.broke, 6) + 0.5 * hit(C.itself, 5)} flashColor="#FFFFFF" impact={impactAt(C.snap) || impactAt(C.broke)} punch={punchIn(F, fps, C.snap, 0.07, 10) * punchIn(F, fps, C.broke, 0.06, 8)} shake={addShake(shake(F, C.snap, { amp: 16, dur: 12, seed: "sn" }), shake(F, C.broke, { amp: 20, dur: 14, seed: "bk" }), shake(F, C.itself, { amp: 10, dur: 8, seed: "it" }))}>
          <SunRig from={[-5, 7, 8]} color="#FFF2DC" intensity={1.2} sky="#6A5AC8" bounce={GOLD} fill={0.4} rim="#FFD89A" rimFrom={[5, 4, -6]} rimIntensity={1.2} target={[0, 1, 0]} />
          {stars()}
          <Gauntlet at={[0, 1.2, 0]} s={1.9} curl={curl * 0.9} lit={lit} boil={boil} tilt={0.08 * Math.sin(F * 0.1)} spin={0.15 * Math.sin(F * 0.05)} />
          {ringR > 0 && ringR < 14 ? (
            <group position={[0, 1.4, -0.6]}>
              <InkShape pts={ellipse(0, 0, ringR, ringR, 48)} fill="#FFFFFF" ink={0.12} />
              <InkShape pts={ellipse(0, 0, ringR * 0.9, ringR * 0.9, 48)} fill={spacePalette.sky} ink={0} z={0.01} />
            </group>
          ) : null}
          <Burst frame={f2} fps={fps} start={C.snap} at={[0.2, 2.6, 0.6]} size={1.2} color="#FFE8A0" core="#FFFFFF" life={10} />
        </ComicStage>
        {crack ? <ScreenCrack frame={F} start={C.broke} seed="c1" cx={0.48} cy={0.4} w={w} h={h} /> : null}
        {F >= C.itself ? <ScreenCrack frame={F} start={C.itself} seed="c2" cx={0.62} cy={0.58} w={w} h={h} /> : null}
        {F >= C.snap && F < C.snap + 14 ? <ActionWord text="SNAP!" x={w * 0.5} y={h * 0.2} start={C.snap} duration={14} size={150} rotate={-8} color="#FFE23A" shadow={INK} /> : null}
        {words("heist", C.cost, ["snap", "broke", "time"])}
      </>
    );
  };

  // ============================================================ "And fans think something broke with it... and Doom paid the price."
  const costShot = () => {
    const near = F >= C.paid - 3;
    const p = near ? u(C.paid - 3, C.child) : u(C.cost, C.paid - 3);
    const strike = C.broke2;
    const tower: V3 = [-5.6, 10.6, -8];
    const hitK = up(C.paid, 10, 260);
    const kneel = up(C.price + 2, 13, 160);
    const cam: CameraShot = near
      ? { position: [lerp(1.2, 0.4, p), lerp(1.3, 1.6, p), lerp(6.0, 5.0, p)], lookAt: [0, lerp(2.4, 2.0, p), 0], fov: 50, roll: lerp(4, -2, p) }
      : { position: [lerp(2.2, 1.2, p), lerp(1.5, 2.2, p), lerp(6.6, 6.0, p)], lookAt: [lerp(-2.0, -3.8, p), lerp(4.6, 7.0, p), -8], fov: 52, roll: lerp(-3, 2, p) };
    const crackOn = F >= C.cost + 4 && F < C.paid + 4;
    const reach = u(C.cost + 4, strike);
    const from: [number, number] = [9, 19];
    const to: [number, number] = [lerp(from[0], tower[0], reach), lerp(from[1], tower[1], reach)];
    const light = 1 - 0.75 * u(C.paid, C.price + 8);
    return (
      <>
        <ComicStage {...stageOf(P)} fog={[24, 90]} camera={cam} flash={0.8 * hit(strike, 6) + 0.9 * hit(C.paid, 6)} flashColor="#FFFFFF" impact={impactAt(C.paid)} punch={punchIn(F, fps, C.paid, 0.06, 9)} shake={addShake(shake(F, strike, { amp: 14, dur: 12, seed: "s1" }), shake(F, C.paid, { amp: 18, dur: 12, seed: "s2" }))}>
          {castle(P, GREEN, light)}
          {crackOn ? <group position={[0, 0, tower[2]]}><Lightning from={from} to={to} seed={`ck${f2}`} color="#DCE6FF" coreColor="#FFFFFF" width={0.22} segments={11} jag={0.16} branches={2} /></group> : null}
          <Burst frame={f2} fps={fps} start={strike} at={tower} size={2.4} color="#DCE6FF" core="#FFFFFF" life={12} />
          {debris(strike, tower, 9, 31, P.stoneDark, 1.4, 1.6)}
          {DM({ eyeGlow: 0.9 * light + 0.3 * hit(C.paid, 8), armL: 14 + 70 * hitK * (1 - kneel), armR: 14 + 50 * hitK * (1 - kneel), foreL: 40 * hitK, foreR: 40 * hitK, lean: -10 * hitK * (1 - kneel), head: 14 * kneel, squash: [1 + 0.05 * kneel, 1 - 0.1 * kneel], wind: 0.9 * hitK }, [0, -0.6 * kneel, 0])}
          <Burst frame={f2} fps={fps} start={C.paid} at={[0.1, 1.6, 0.6]} size={0.7} color="#DCE6FF" core="#FFFFFF" life={10} />
        </ComicStage>
        {lines(C.paid, 0.5, 0.45, "#FFFFFF", 380, 10)}
        {words("cost", C.child, ["broke", "paid", "price"])}
      </>
    );
  };

  // ============================================================ "Because Joe Russo says this is personal. Doom lost his child."
  // Runs on past "child" into "So...": Doom rises from his knees in a rage.
  const CHILD_END = C.rdj + 16;
  const childShot = () => {
    const p = u(C.child, C.lost);
    const fade = u(C.lost - 2, C.childW + 8);
    const kneel = up(C.childW - 2, 12, 170) * (1 - up(C.rdj + 2, 12, 200));
    const rise = up(C.rdj + 2, 12, 200);
    const K: V3 = [-0.75, 0, 0.6];
    const close = u(C.personal - 6, C.personal + 8) * (1 - u(C.lost - 10, C.lost - 1));
    const cam: CameraShot = {
      position: [lerp(lerp(-0.9, -0.4, p), 0.4, close), lerp(1.3, 3.0, close) - 0.2 * fade, lerp(lerp(5.6, 5.0, p), 3.6, close) + 0.8 * fade],
      lookAt: [lerp(-0.2, 0.45, close), lerp(1.8, 3.45, close) - 0.2 * fade, 0],
      fov: 48,
      roll: lerp(-2, 2, p),
    };
    const pal = fade > 0.5 ? griefPalette : P;
    const kidCut = lerp(2.0, -0.05, fade);
    const reach = u(C.lost, C.childW);
    return (
      <>
        <ComicStage {...stageOf(pal)} fog={[24, 90]} camera={cam} flash={0.6 * hit(C.rdj + 4, 6)} flashColor={GREEN} punch={punchIn(F, fps, C.rdj + 4, 0.06, 9)} shake={shake(F, C.rdj + 4, { amp: 14, dur: 12, seed: "rs" })}>
          {castle(pal, GREEN, lerp(1, 0.35, fade) + 0.8 * rise)}
          {DM({ eyeGlow: lerp(0.85, 0.35, fade) + 0.9 * rise, armL: lerp(lerp(22, 54, reach), 120, rise), foreL: lerp(lerp(30, 10, reach), 30, rise), armR: 14 + 106 * rise, foreR: 30 * rise, magic: 1.2 * rise, head: lerp(8, 4, fade) + 16 * kneel - 6 * rise, squash: [1 + 0.05 * kneel, 1 - 0.1 * kneel], wind: 0.3 + 0.8 * rise }, [0.45, -0.6 * kneel, 0])}
          {fade < 1 ? (
            <Clip normal={[0, -1, 0]} point={[0, kidCut, 0]}>
              {HR("kid", K, { scale: 0.8, mood: fade > 0.05 ? "wide" : "neutral", pose: { view: 0, head: -10, armR: [lerp(40, 70, fade), 20], armL: [-10, -6], legR: [5, 0], legL: [-5, 0] } })}
            </Clip>
          ) : null}
          {dust([K[0], 0, K[2]], C.lost - 2, 46, 70, 1.6, "kd")}
          <Burst frame={f2} fps={fps} start={C.rdj + 4} at={[0.45, 0.4, 0.3]} size={1.2} color={GREEN} core={GREEN_HOT} squashY={0.5} life={12} />
          {debris(C.rdj + 4, [0.15, 0.2, 0], 8, 13, P.stoneDark, 0.9, 0.5)}
        </ComicStage>
        {F < C.rdj ? words("child", C.rdj, ["personal", "lost", "child"]) : words("rdj", C.downey, ["heroes"], 0, 4)}
      </>
    );
  };

  // ============================================================ "...not just coming for the heroes." Doom walks through them and throws them aside.
  const passShot = () => {
    const p = u(CHILD_END, C.downey);
    const z = lerp(-3.5, 0.3, p);
    const st = Math.sin(f2 * 0.42);
    const fling = up(C.heroes - 2, 10, 240);
    const cam: CameraShot = { position: [lerp(0.6, -0.4, p), lerp(1.4, 1.7, p), lerp(6.4, 6.9, p)], lookAt: [0, 2.2, z - 1], fov: 50, roll: lerp(-2, 3, p) };
    const sX = -1.3 - 3.2 * fling;
    const tX = 1.3 + 3.2 * fling;
    const air = Math.sin(clamp01(fling) * Math.PI) * 1.0;
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.7 * hit(C.heroes, 6)} flashColor={GREEN} impact={impactAt(C.heroes)} punch={punchIn(F, fps, C.heroes, 0.05, 8)} shake={shake(F, C.heroes, { amp: 16, dur: 12, seed: "fl" })}>
          {battle(warPalette, GREEN)}
          {glowLight([0, 2.6, z + 1.2], GREEN, 0.6 + 0.6 * hit(C.heroes, 10), 8)}
          {DM({ eyeGlow: 1, armL: 14 + 6 * st + 100 * hit(C.heroes, 8), armR: 14 - 6 * st + 100 * hit(C.heroes, 8), foreL: 10, foreR: 10, magic: 0.4 + 0.8 * hit(C.heroes, 10), head: -4, wind: 0.6, squash: [1, 1 + 0.015 * Math.abs(st)] }, [0, 0, z])}
          {HR("sam", [sX, air, 1.0], { mood: fling > 0.1 ? "wide" : "angry", pose: fling > 0.05 ? { ...SAM.flinch, lean: -30 * fling } : SAM.ready })}
          {HR("thor", [tX, air, 0.9], { facing: -1, mood: fling > 0.1 ? "wide" : "angry", item: false, pose: fling > 0.05 ? THOR.blasted : THOR.stand })}
          <Burst frame={f2} fps={fps} start={C.heroes} at={[-1.3, 2.0, 1.2]} size={0.7} color={GREEN} core={GREEN_HOT} life={9} />
          <Burst frame={f2} fps={fps} start={C.heroes} at={[1.3, 2.0, 1.1]} size={0.7} color={GREEN} core={GREEN_HOT} life={9} />
        </ComicStage>
        {lines(C.heroes, 0.5, 0.42, "#FFFFFF", 360, 10)}
        {words("rdj", C.downey, ["heroes"], 0, 8)}
      </>
    );
  };

  // ============================================================ "Downey says he wants revenge on the very thing that made their stories possible."
  // The Avengers' stories hang round him as giant comic pages. On "revenge" he sets them burning, one after another.
  const pagesShot = () => {
    const p = u(C.downey - 4, C.thanos);
    const ring = (i: number, n: number) => (i / n) * Math.PI * 2 + 0.4;
    const heroes: HeroWho[] = ["thor", "sam", "steve", "yelena", "bucky", "thor"];
    const tints = ["#3A6AD8", "#D83A3A", "#2A8AD8", "#C8A030", "#5A5A7A", "#8A3AD8"];
    const fire = (i: number) => (i === 0 ? C.revenge : C.revenge + 12 + i * 12);
    const blastOn = F >= C.revenge - 1 && F < C.revenge + 8;
    const orbit = lerp(-30, 40, p);
    const R = 10;
    const camPos: V3 = [Math.sin((orbit * Math.PI) / 180) * R, lerp(2.2, 3.4, p) + 4 * u(C.possible - 10, C.thanos), Math.cos((orbit * Math.PI) / 180) * R];
    const cam: CameraShot = { position: camPos, lookAt: [0, 2.4, 0], fov: 52, roll: lerp(-3, 3, p) };
    const handR = doomHand([0, 0, 0], 1, 96, 4, 0.5);
    const page0: V3 = [Math.sin(ring(0, 6)) * 3.6, 3.0, Math.cos(ring(0, 6)) * 3.6];
    return (
      <>
        <ComicStage {...stageOf(voidPalette)} fog={[18, 60]} camera={cam} flash={0.7 * hit(C.revenge, 6) + 0.6 * hit(C.possible, 6)} flashColor={GREEN} impact={impactAt(C.revenge)} punch={punchIn(F, fps, C.revenge, 0.06, 9) * punchIn(F, fps, C.possible, 0.05, 8)} shake={addShake(shake(F, C.revenge, { amp: 16, dur: 12, seed: "rv" }), shake(F, C.possible, { amp: 12, dur: 10, seed: "ps" }))}>
          <SunRig from={[-5, 8, 7]} color="#E8E0FF" intensity={1.1} sky="#8A6AE8" bounce={GREEN} fill={0.35} rim={GREEN} rimFrom={[5, 4, -6]} rimIntensity={1.2} target={[0, 1, 0]} />
          {stars(60, "vs")}
          <ToonMesh shape="cylinder" args={[2.2, 2.6, 0.5, 24]} color={voidPalette.stoneDark} outlineWidth={0.05} boil={boil} position={[0, -0.25, 0]} />
          {glowLight([0, 2.6, 1.0], GREEN, 0.6 + 0.8 * hit(C.revenge, 10), 9)}
          {DM({ eyeGlow: 1, armR: F >= C.revenge - 4 ? 96 : 30, foreR: F >= C.revenge - 4 ? 4 : 20, armL: 30 + 90 * u(C.possible - 6, C.possible), foreL: 20, magic: 0.3 + 0.9 * u(C.revenge - 6, C.revenge), head: -4, wind: 0.5 + 0.3 * hit(C.revenge, 8) }, [0, 0, 0])}
          {heroes.map((who, i) => {
            const a = ring(i, 6) + F * 0.004;
            const come = up(C.downey + i * 3, 13, 120);
            const r = lerp(10, 3.9, come);
            const at: V3 = [Math.sin(a) * r, 3.0 + 0.6 * Math.sin(F * 0.05 + i) + (i % 2 ? 0.8 : -0.3), Math.cos(a) * r];
            const burn = clamp01((F - fire(i)) / 34);
            return <Page key={i} at={at} ry={(orbit * Math.PI) / 180} burn={burn} boil={boil} tint={tints[i]} seed={i} hero={HR(who, [0, 0.12, 0], { scale: 0.36, item: true, mood: burn > 0 ? "wide" : "angry" }, `pg${i}`)} />;
          })}
          {blastOn ? beam([handR[0] + 0.1, handR[1], handR[2]], page0, camPos, 0.24 * (f2 % 4 < 2 ? 1 : 0.75), GREEN, "pb") : null}
          <Burst frame={f2} fps={fps} start={C.revenge} at={page0} size={1.0} color={GREEN} core={GREEN_HOT} life={10} />
          <Burst frame={f2} fps={fps} start={C.possible} at={[0, 3.2, 0]} size={2.4} color={GREEN} core={GREEN_HOT} life={14} />
          <Embers frame={F} fps={fps} count={50} color={GREEN} area={[10, 7, 10]} center={[0, 0]} size={0.08} seed="pe" />
        </ComicStage>
        {lines(C.revenge, 0.5, 0.4, "#FFFFFF", 360, 10)}
        {words("rdj", C.thanos, ["revenge", "stories", "possible"], 8)}
      </>
    );
  };

  // ============================================================ "Thanos wanted to save the universe. Doom wants to remake it."
  const galaxyShot = () => {
    const p = u(C.thanos, C.endL);
    const green = u(C.remake - 2, C.remake + 14);
    const cup = up(C.save - 4, 14, 120);
    const doomUp = up(C.doomW - 3, 13, 150);
    const gone = up(C.remake, 10, 200);
    const GX: V3 = [0, 2.6, 0.5];
    const cam: CameraShot = { position: [lerp(-0.8, 0.8, p), lerp(1.6, 2.4, p), lerp(9.5, 11.5, p)], lookAt: [0, lerp(2.6, 3.6, p), 0], fov: 52, roll: lerp(3, -3, p) };
    const spin = F * 0.02 + 0.3 * green * (F - C.remake) * 0.1;
    const pts = Array.from({ length: 110 }, (_, i) => {
      const arm = i % 3;
      const d = Math.pow(random(`gx-d-${i}`), 0.7);
      const a = arm * ((Math.PI * 2) / 3) + d * 4.2 + (random(`gx-a-${i}`) - 0.5) * 0.5 + spin;
      return { x: Math.cos(a) * d * 3.6, y: Math.sin(a) * d * 3.6 * 0.45, s: 0.05 + 0.09 * random(`gx-s-${i}`), d, i };
    });
    return (
      <>
        <ComicStage {...stageOf(spacePalette)} fog={false} camera={cam} flash={0.4 * hit(C.save, 5) + 0.5 * hit(C.doomW, 5) + 1.0 * hit(C.remake, 7)} flashColor={green > 0.3 ? GREEN : "#FFE8A0"} impact={impactAt(C.remake)} punch={punchIn(F, fps, C.doomW, 0.05, 8) * punchIn(F, fps, C.remake, 0.07, 10)} shake={addShake(shake(F, C.doomW, { amp: 10, dur: 9, seed: "dw" }), shake(F, C.remake, { amp: 18, dur: 13, seed: "rm" }))}>
          <SunRig from={[-5, 7, 8]} color="#FFF2DC" intensity={1.15} sky="#6A5AC8" bounce={green > 0.5 ? GREEN : GOLD} fill={0.4} rim={green > 0.5 ? GREEN : "#FFD89A"} rimFrom={[5, 4, -6]} rimIntensity={1.2} target={[0, 2, 0]} />
          {stars()}
          {/* Doom, huge, rising behind the universe */}
          {doomUp > 0.01 ? DM({ scale: 3.8, eyeGlow: 1, armL: 60 + 50 * green, armR: 60 + 50 * green, foreL: 50, foreR: 50, magic: 0.3 + green, head: 6 - 8 * green, wind: 0.6 }, [0, lerp(-14, -3.2, doomUp), -4.5], "doomBig") : null}
          {/* the universe */}
          <group position={GX} rotation={[0.25, 0, 0.18]}>
            {pts.map((q) => (
              <mesh key={q.i} geometry={plane} material={getFlatMaterial(green > q.d * 0.8 ? (q.i % 3 ? GREEN : GREEN_HOT) : q.i % 4 ? "#FFE6A8" : "#A8C8FF")} position={[q.x, q.y, 0.3 + 0.01 * (q.i % 7)]} rotation={[0, 0, 0.785]} scale={[q.s, q.s, 1]} />
            ))}
            <InkShape pts={starburst(0, 0, 0.5 + 0.25 * hit(C.remake, 8), 0.9 + 0.6 * hit(C.remake, 8), 10, `core${f2}`)} fill={green > 0.4 ? GREEN : "#FFE6A8"} ink={0.03} z={0.35} />
            <InkShape pts={ellipse(0, 0, 0.32, 0.32, 20)} fill="#FFFFFF" ink={0} z={0.4} />
          </group>
          {/* Thanos's gauntlet, cupped under it to save it - knocked spinning away on "remake" */}
          <Gauntlet at={[lerp(1.5, 7, gone), lerp(lerp(0.2, 0.9, cup), -4, gone), 2.2]} s={1.05} curl={0.35 + 0.35 * cup} lit={1} boil={boil} tilt={lerp(-0.5, -0.25, cup) - 6 * gone} />
          <Burst frame={f2} fps={fps} start={C.remake} at={[GX[0], GX[1], 0.8]} size={2.6} color={GREEN} core={GREEN_HOT} life={14} />
        </ComicStage>
        {lines(C.remake, 0.5, 0.4, "#FFFFFF", 360, 12)}
        {words("remake", C.endL, ["save", "doom", "remake"])}
      </>
    );
  };

  // ============================================================ "So if the Avengers' happy ending cost Doom his child... who's the real villain?"
  // The heroes celebrate; the panel splits and Doom kneels alone in the dust; then back to the hook's first frame.
  const LOOP_CUT = C.real - 4;
  const happyPanel = (t: number) => {
    const p = clamp01((F - C.endL) / 90);
    const cheer = up(C.happy - 4, 10, 180);
    const bounce = Math.abs(Math.sin(f2 * 0.2)) * 0.15 * cheer;
    const cam: CameraShot = { position: [lerp(-0.6, 0.6, p), 1.6, lerp(6.6, 5.8, p)], lookAt: [0, 2.2, 0], fov: 50, roll: lerp(2, -2, p) };
    return (
      <ComicStage {...stageOf(heroPalette)} fog={[24, 90]} camera={cam}>
        {battle(heroPalette, "#FFD89A", "#FFE9B0")}
        {HR("sam", [-1.0, bounce, 0.2], { mood: "smirk", pose: { view: 0, head: -6, armR: [lerp(12, 160, cheer), 170], armL: [-12, -6], legR: [8, 1], legL: [-8, -1] } }, `hs${t}`)}
        {HR("thor", [1.0, bounce * 0.6, 0], { mood: "smirk", facing: -1, item: true, pose: { view: 0, head: -4, armR: [lerp(12, 150, cheer), 160], armL: [-14, -8], legR: [9, 1], legL: [-9, -1] } }, `ht${t}`)}
      </ComicStage>
    );
  };
  const lonePanel = () => {
    const p = clamp01((F - C.costE) / 60);
    const cam: CameraShot = { position: [lerp(0.8, -0.2, p), 1.3, lerp(5.6, 4.8, p)], lookAt: [0, 1.6, 0], fov: 50, roll: lerp(-2, 2, p) };
    return (
      <ComicStage {...stageOf(griefPalette)} fog={[24, 90]} camera={cam}>
        {castle(griefPalette, GREEN, 0.4)}
        {DM({ eyeGlow: 0.4 + 0.6 * hit(C.childE, 10), armL: 20, armR: 48, foreR: 30, head: 20, squash: [1.05, 0.9], wind: 0.2 }, [0, -0.6, 0], "doomLone")}
        {dust([-0.9, 0, 0.4], C.costE, 60, 40, 1.4, "ld")}
        {dust([0.9, 0.9, 0.4], C.childE - 2, 40, 30, 0.6, "ld2")}
      </ComicStage>
    );
  };
  const endShot = () => {
    const split = F >= C.costE - 4;
    return (
      <>
        {split ? <SplitPanel top={happyPanel(1)} bottom={lonePanel()} start={C.costE - 4} leftY={0.56} rightY={0.44} /> : happyPanel(0)}
        {words("end", LOOP_CUT, ["happy", "cost", "child"])}
      </>
    );
  };
  // back on the hook's set, Thor on his feet with Stormbreaker, Doom winding up: the blast fires on frame 0
  const loopShot = () => {
    const wind = smooth01((F - LOOP_CUT) / (C.end - LOOP_CUT));
    const dArm = lerp(30, 62, wind);
    const dFore = lerp(20, 96, wind);
    const hand = doomHand(DAT, -1, dArm, dFore, 0.5);
    const g = smooth01((F - LOOP_CUT) / (C.end - LOOP_CUT));
    const cam: CameraShot = { position: [lerp(-0.9, HOOK_CAM.position[0], g), lerp(2.3, HOOK_CAM.position[1], g), lerp(6.4, HOOK_CAM.position[2], g)], lookAt: [lerp(-0.2, HOOK_CAM.lookAt[0], g), lerp(2.6, HOOK_CAM.lookAt[1], g), 0], fov: 50, roll: lerp(-2, HOOK_CAM.roll ?? 0, g) };
    return (
      <>
        <ComicStage {...stageOf(warPalette)} fog={[24, 90]} camera={cam} flash={0.5 * hit(LOOP_CUT, 5)} flashColor={GREEN}>
          {battle(warPalette, GREEN)}
          {glowLight([hand[0], hand[1], 1.3], GREEN, 0.5 + 0.5 * wind, 7)}
          {DM({ eyeGlow: 1, armL: dArm, foreL: dFore, magic: 0.3 + 0.9 * wind, head: -3, lean: 3 * wind }, DAT)}
          {HR("thor", [TX0, 0, 0.1], { glow: 0.7, mood: "angry", item: true, wind: 0.3, pose: THOR.stand })}
          {F >= C.end - 8 ? <Burst frame={f2} fps={fps} start={C.end - 8 + 4 * Math.floor((F - (C.end - 8)) / 4)} at={[hand[0], hand[1], 0.3]} size={0.3 + 0.3 * wind} color={GREEN} core={GREEN_HOT} life={5} /> : null}
        </ComicStage>
        <Caption lines={["WHO'S THE REAL", "*VILLAIN?*"]} start={LOOP_CUT} end={C.end + 2} y={CAP_Y} size={124} highlight={GREEN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: C.eye - 3, render: hookB },
    { from: C.who, render: whoShot },
    { from: C.heist, push: "up", render: heistShot },
    { from: C.cost, push: "left", render: costShot },
    { from: C.child, push: "up", render: childShot },
    { from: CHILD_END, render: passShot },
    { from: C.downey - 4, push: "left", render: pagesShot },
    { from: C.thanos, push: "up", render: galaxyShot },
    { from: C.endL, push: "left", render: endShot },
    { from: LOOP_CUT, render: loopShot },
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
      {audio ? <Audio src={staticFile("audio/doomsday/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
