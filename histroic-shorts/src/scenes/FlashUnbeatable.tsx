import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Figure, FigureProps, Look, LOOKS, mixPose, Pose, sprint } from "../characters/Figure";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { SunRig } from "../comic3d/env/CentralCity";
import { CentralStreet } from "../comic3d/env/CentralStreet";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { Bolt3D, InkTube, V3 } from "../comic3d/InkTube";
import { Embers } from "../comic3d/env/Embers";
import { Lightning } from "../comic3d/Lightning";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { ShockLines, SweatDrop } from "../comic3d/overlays/ComicSymbols";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, INK, mixHex, RED_ACCENT, spideyPalette } from "../comic3d/palette";
import { ellipse, Pt, smooth, starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, CALM, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr, squashPop } from "../comic3d/timing";
import timeline from "../data/flash.timeline.json";
import { Burst } from "./fx";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const FLASH_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const S = 1.15;
const YELLOW = "#FFD23C";
/** The first look: Central City's rooftops at golden hour (kept for reference, with the CentralCity set). */
export const flashSunsetPalette: ComicPalette = { ...spideyPalette, sky: "#2B4FB8", skyGlow: "#FFB04D", cloud: "#FF8F6A", far: "#4660C8", stone: "#A9B4E0", stoneDark: "#7682C4", roof: "#F2C230", shadow: "#4A56A6", dot: "#162060", flash: YELLOW };
/** Central City at night, at street level: deep blue and teal, so his red and yellow are the brightest things on screen. */
export const flashPalette: ComicPalette = { ...spideyPalette, sky: "#1C1A6B", skyGlow: "#2FD3C9", cloud: "#3B2FA0", far: "#3A47B8", stone: "#474CA6", stoneDark: "#2E2B7A", roof: "#FF4D6D", window: "#FFD86A", moon: "#F4F1D0", shadow: "#201E58", dot: "#0E0B3A", flash: YELLOW };
/** The same city after time has been broken. */
const brokenPalette: ComicPalette = { ...flashPalette, sky: "#5A1430", skyGlow: "#E0252B", cloud: "#8A1E3C", far: "#6E1C3C", stone: "#B07A90", stoneDark: "#7E4A64", roof: "#3A1428", window: "#FF5A4A", moon: "#FF8A6A", shadow: "#4A1E3A", dot: "#2A0A1A" };
const mixPalette = (a: ComicPalette, b: ComicPalette, t: number) => Object.fromEntries(Object.keys(a).map((k) => [k, mixHex(a[k as keyof ComicPalette], b[k as keyof ComicPalette], t)])) as ComicPalette;
const P = flashPalette;

const STAND: Pose = { view: 0, armR: [10, 4], armL: [-10, -4], legR: [6, 3], legL: [-6, -3] };
const SHOCK: Pose = { view: 0, armR: [50, 120], armL: [-50, -120], legR: [10, 3], legL: [-10, -3] };
const CHEER: Pose = { view: 0, armR: [150, 165], armL: [-150, -165], legR: [8, 3], legL: [-8, -3] };
const PUNCH: Pose = { view: 1, lean: 16, head: -10, armR: [84, 88], armL: [-45, 35], legR: [40, 8], legL: [-32, -50], footL: 30 };
const WIND: Pose = { view: 1, lean: -6, head: 0, armR: [-50, 60], armL: [40, 100], legR: [20, -5], legL: [-20, -30] };
const REACH: Pose = { view: 1, lean: 6, head: -4, armR: [80, 86], armL: [-10, 10], legR: [14, 2], legL: [-12, -16] };

/** Speed-force lightning crackling around a figure (in its card plane). */
const DEG = Math.PI / 180;
/** Camera on a circle round a point: the cards, the set and the effects slide apart as it moves. */
const orb = (c: V3, deg: number, R: number, y: number, lookY: number, fov = 40, roll = 0): CameraShot => ({ position: [c[0] + Math.sin(deg * DEG) * R, y, c[2] + Math.cos(deg * DEG) * R], lookAt: [c[0], lookY, c[2]], fov, roll });

/** Speed-force lightning arcing round a figure in real depth (in front of and behind the card). */
const Crackle: React.FC<{ seed: number; at: [number, number]; r?: number; n?: number; color?: string }> = ({ seed, at, r = 1, n = 3, color = YELLOW }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const a = random(`cr-a-${seed}-${i}`) * Math.PI * 2;
      const b = a + 0.6 + random(`cr-b-${seed}-${i}`) * 1.0;
      const za = (random(`cr-z-${seed}-${i}`) - 0.5) * 1.1;
      return <Bolt3D key={i} seed={`${seed}-${i}`} from={[at[0] + Math.cos(a) * r * 0.6, at[1] + Math.sin(a) * r * 0.75, za]} to={[at[0] + Math.cos(b) * r, at[1] + Math.sin(b) * r * 1.15, -za * 0.8]} color={color} radius={0.028} segments={6} jag={0.14} outlineWidth={0.014} />;
    })}
  </>
);

/** The trail he leaves: three bolts fanning out behind him in depth. */
const Trail: React.FC<{ seed: string | number; dir?: number; len?: number; k?: number }> = ({ seed, dir = 1, len = 3.4, k = 1 }) => (
  <>
    <Bolt3D seed={`${seed}-a`} from={[-dir * 0.25, 1.95, 0.05]} to={[-dir * len, 1.75, -0.7]} color={YELLOW} radius={0.075 * k} segments={8} jag={0.045} outlineWidth={0.03} />
    <Bolt3D seed={`${seed}-b`} from={[-dir * 0.25, 1.3, 0.1]} to={[-dir * len * 0.8, 1.2, 0.75]} color="#FFFFFF" radius={0.05 * k} segments={7} jag={0.05} outlineWidth={0.026} />
    <Bolt3D seed={`${seed}-c`} from={[-dir * 0.2, 0.55, 0]} to={[-dir * len * 0.65, 0.35, -0.3]} color="#FF5A3C" radius={0.04 * k} segments={6} jag={0.06} outlineWidth={0.022} />
  </>
);

/** A shock ring spreading across the floor from an impact. */
const Ring: React.FC<{ frame: number; start: number; at: [number, number]; size?: number; color?: string; life?: number }> = ({ frame, start, at, size = 3, color = "#FFFFFF", life = 14 }) => {
  const q = (frame - start) / life;
  if (q < 0 || q > 1) return null;
  const e = 1 - (1 - q) ** 3;
  return (
    <group position={[at[0], 0.05, at[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <Ribbon pts={ellipse(0, 0, size * e, size * e, 30)} closed width={0.34 * (1 - q) + 0.02} color={color} seed="ring" />
      <Ribbon pts={ellipse(0, 0, size * e * 0.72, size * e * 0.72, 26)} closed width={0.16 * (1 - q) + 0.01} color={YELLOW} seed="ring2" />
    </group>
  );
};

/** Chunks thrown out from an impact, tumbling under gravity. */
const Debris: React.FC<{ frame: number; start: number; at: V3; n?: number; color?: string; dark?: string; push?: V3; seed?: string }> = ({ frame, start, at, n = 9, color = "#C4553C", dark = "#8A3628", push = [0, 0, 0], seed = "deb" }) => {
  const f = frame - start;
  if (f < 0 || f > 34) return null;
  const tt = f / 30;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const r = (k: string) => random(`${seed}-${k}-${i}`);
        const v: V3 = [(r("x") - 0.5) * 6 + push[0], 2.5 + r("y") * 4.5 + push[1], (r("z") - 0.5) * 6 + push[2]];
        const y = Math.max(0.08, at[1] + v[1] * tt - 9 * tt * tt);
        const s = 0.14 + r("s") * 0.2;
        return <ToonMesh key={i} shape="box" args={[s * 1.6, s, s]} color={i % 3 ? color : dark} outlineWidth={0.03} position={[at[0] + v[0] * tt, y, at[2] + v[2] * tt]} rotation={[tt * 9 * r("a"), tt * 7 * r("b"), tt * 8 * r("c")]} />;
      })}
    </>
  );
};

export const FlashUnbeatable: React.FC<{ audio?: boolean; thumb?: string }> = ({ audio = true, thumb }) => {
  /** `thumb` makes a still for the thumbnail with that text ("LINE|LINE"): the Flash in front of the crowd he saved, the bomb going off behind. */
  const liveFrame = useCurrentFrame();
  const F = thumb ? C.walls - 6 : liveFrame;
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const stage = { palette: P, halftone: { dotSize: 7, angle: 45, strength: 0.3 }, keyLight: [-6, 9, 5] as V3, keyIntensity: 0, ambient: 0.1, fog: [16, 80] as [number, number] };
  const CAP_Y = 0.75;
  const FL = (p: Partial<FigureProps> & { pose: Pose }) => <Figure scale={S} shadowColor={P.shadow} boil={boil} name="flash" {...p} />;
  const RV = (p: Partial<FigureProps> & { pose: Pose }) => <Figure scale={S} look={LOOKS.reverse} shadowColor={P.shadow} boil={boil} name="reverse" {...p} />;
  /** A label with no box: slanted letters riding three speed streaks, sliding in from the left. */
  const tag = (text: string, x: number, y: number, start: number, size: number, color: string, end = 1e9) => {
    if (F < start || F >= end) return null;
    const a = spr(F, fps, start, { damping: 14, stiffness: 220, mass: 0.5 });
    const fill = color === "#FFFFFF" ? "#FFFFFF" : color;
    const wpx = text.length * size * 0.5;
    return (
      <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) translateX(${(a - 1) * 500}px) rotate(-5deg) skewX(-14deg)`, opacity: Math.min(1, a * 2), whiteSpace: "nowrap" }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ position: "absolute", right: "38%", top: `${22 + i * 28}%`, width: wpx * (1.5 - i * 0.28) + ((F * 37 + i * 61) % 60), height: size * (0.2 - i * 0.045), background: `linear-gradient(90deg, transparent, ${[RED_ACCENT, fill === "#FFFFFF" ? YELLOW : "#FFFFFF", RED_ACCENT][i]})`, borderRadius: size }} />
        ))}
        <span style={{ position: "relative", fontFamily: COMIC_FONT, fontSize: size * 1.2, lineHeight: 1, color: fill, WebkitTextStroke: `${Math.round(size * 0.12)}px ${INK}`, paintOrder: "stroke fill", letterSpacing: 2, textShadow: `${size * 0.07}px ${size * 0.08}px 0 ${RED_ACCENT}` }}>{text}</span>
      </div>
    );
  };
  const city = (pal: ComicPalette = P) => (
    <>
      <SunRig from={[-6, 10, 3]} sky={pal === P ? "#6C7CFF" : "#B0507A"} bounce={pal === P ? "#3FB8C8" : "#FF4A3C"} color={pal === P ? "#C4D0FF" : "#FFB0A0"} intensity={0.85} fill={0.5} rim={pal === P ? "#35E0D0" : "#FF5A4A"} rimIntensity={0.5} />
      <CentralStreet palette={pal} boil={boil} frame={F} />
      <Embers frame={F} fps={fps} count={34} color={pal === P ? YELLOW : "#FF5A4A"} area={[9, 6, 10]} center={[0, -1.5]} size={0.07} seed="spark" />
    </>
  );

  // ============================================================ HOOK
  // A: frame 0 is his face, huge, with lightning.
  const hookA = () => {
    const crash = 1 - (1 - clamp01(F / 8)) ** 3;
    const drift = u(8, C.already);
    const pop = spr(F, fps, C.flash - 1, { damping: 8, stiffness: 260, mass: 0.5 });
    const cam: CameraShot = { position: [0.08, 2.55, lerp(1.35, 0.95, crash) - 0.1 * drift], lookAt: [0, 2.68, -1], fov: 36, roll: lerp(-5, -1.5, crash) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.6 * hit(0, 3.5) + 0.3 * hit(C.flash, 4)} punch={punchIn(F, fps, C.flash, 0.06, 8)} shake={addShake(shake(F, 0, { amp: 12, dur: 8, seed: "h0" }), shake(F, C.flash, { amp: 8, dur: 7, seed: "h1" }))}>
          {city()}
          <group position={[0, 0, -1.02]}>
            <Crackle seed={f2} at={[0, 2.8]} r={0.7} n={4} />
          </group>
          {FL({ position: [0, 0, -1], pose: { ...STAND, head: lerp(-3, 2, pop) }, eyes: "angry", mouth: "smirk" })}
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.34} seed={f2} color={P.flash} inner={620} count={22} thickness={1.4} opacity={0.35 + 0.4 * hit(0, 5)} />
        <Caption lines={["YOU CAN'T BEAT", "*THE FLASH*"]} start={-12} y={0.73} size={128} highlight={P.flash} />
      </>
    );
  };

  // B: the Reverse-Flash is still throwing the punch. The Flash is already standing in front of us.
  const hookB = () => {
    const p = u(C.already, C.city);
    const arrive = spr(F, fps, C.already + 2, { damping: 13, stiffness: 190, mass: 0.6 });
    const fall = F >= C.moved ? clamp01((F - C.moved) / 14) : 0;
    const cam: CameraShot = orb([0.1, 0, -0.6], lerp(-22, 10, p), lerp(6.4, 5.9, p), lerp(1.4, 2.5, p), 2.25, 40, -2);
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.35 * hit(C.won, 4) + 0.5 * hit(C.moved, 4)} impact={impactAt(C.moved)} shake={shake(F, C.moved, { amp: 14, dur: 10, seed: "mv" })} punch={punchIn(F, fps, C.won, 0.05, 8)}>
          {city()}
          {/* where the Flash was a moment ago: an after-image */}
          {fall < 0.2 ? <Figure pose={STAND} scale={S} position={[-0.5, 0, -2.4]} mono="#FFE98A" shadow={false} name="ghost" /> : null}
          <group position={[0.75 + 2.2 * fall, 3.2 * fall - 2.6 * fall * fall, -2.4 - 2 * fall]} rotation={[0, 0, -fall * 2.6]}>
            {RV({ pose: PUNCH, facing: -1, eyes: fall > 0 ? "wide" : "angry", mouth: fall > 0 ? "open" : "grit", shadow: fall === 0 })}
          </group>
          <Burst frame={f2} fps={fps} start={C.moved} at={[0.6, 2.1, -2.3]} size={0.9} color={YELLOW} />
          <Ring frame={F} start={C.moved} at={[0.6, -2.4]} size={3.2} />
          <group position={[lerp(-3.2, -0.35, arrive), 0, 1.3]}>
            {FL({ pose: { ...STAND, lean: lerp(14, 0, arrive), head: -4 }, eyes: "happy", mouth: "smirk" })}
            {arrive < 0.98 ? <Crackle seed={f2} at={[0, 2.3]} r={0.8} /> : null}
          </group>
        </ComicStage>
        <ActionWord text="TOO SLOW" x={w * 0.64} y={h * 0.3} start={C.moved} size={150} rotate={7} color="#FFFFFF" shadow={RED_ACCENT} />
        <WordCaptions words={W("hook", 5)} end={C.city} emphasis={["won", "moved"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ THE BOMB
  // The nuclear blast, frozen half way up: a mushroom cloud standing a few blocks down the avenue. Shared by the next two shots.
  const puff = (cx: number, cy: number, rx: number, ry: number, seed: string, n = 14): Pt[] =>
    smooth(
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const r = 0.84 + 0.3 * random(`puff-${seed}-${i}`);
        return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r] as Pt;
      }),
      2,
    );
  const bomb = (grow: number) => (
    <group position={[0.3, 0, -38]} scale={1.25 * (0.82 + 0.18 * grow)}>
      {/* the fireball on the ground */}
      <InkShape pts={puff(0, 0.9, 5.4, 1.5, "base")} fill="#E0452B" ink={0.16} z={-0.5} shade={0.8} seed="mb-base" />
      <InkShape pts={puff(0, 0.8, 3.6, 0.95, "base2")} fill={YELLOW} ink={0} z={-0.4} />
      {/* the stem */}
      <InkShape pts={smooth([[-1.9, 0.5], [-1.1, 3], [-1.0, 6.5], [-1.9, 9.6], [1.9, 9.6], [1.0, 6.5], [1.1, 3], [1.9, 0.5]], 2)} fill="#FF7A2A" ink={0.16} seed="mb-stem" />
      <InkShape pts={smooth([[-0.5, 1], [-0.34, 4], [-0.4, 9], [0.4, 9], [0.34, 4], [0.5, 1]], 2)} fill={YELLOW} ink={0} z={0.05} />
      <Ribbon pts={ellipse(0, 6.3, 3.3, 0.62, 30)} closed width={0.24} color="#FFFFFF" z={0.3} seed="mb-ring" />
      {/* the cap, in layers that slide apart as the camera moves */}
      <InkShape pts={puff(0, 12.6, 7.2, 4.3, "cap0")} fill="#E0452B" ink={0.18} z={-0.9} shade={0.8} seed="mb-cap0" />
      <InkShape pts={puff(-4.9, 10.5, 1.9, 1.5, "curlL", 10)} fill="#E0452B" ink={0.16} z={-0.3} shade={0.8} seed="mb-cl" />
      <InkShape pts={puff(4.9, 10.5, 1.9, 1.5, "curlR", 10)} fill="#E0452B" ink={0.16} z={-0.3} shade={0.8} seed="mb-cr" />
      <InkShape pts={puff(0, 12.8, 6.0, 3.4, "cap1")} fill="#FF7A2A" ink={0.1} z={0.2} seed="mb-cap1" />
      <InkShape pts={puff(0.2, 13.3, 4.3, 2.4, "cap2")} fill="#FFB23C" ink={0} z={0.9} />
      <InkShape pts={puff(0.3, 13.7, 2.5, 1.35, "cap3", 10)} fill="#FFF3B0" ink={0} z={1.5} />
    </group>
  );
  /** One sprint across the frame. Returns null when he is off screen. `carry` puts a person over his head. */
  const pass = (start: number, dur: number, z: number, dir: 1 | -1, span: number, carry?: Look, key = "p") => {
    const q = (F - start) / dur;
    if (q < 0 || q > 1) return null;
    const x = dir * lerp(-span, span, q);
    const ph = q * span * 5.2 + start;
    const pose = sprint(ph);
    return (
      <group key={key + start} position={[x, 0, z]}>
        <Trail seed={`${f2}-${start}`} dir={dir} />
        {carry ? (
          <group position={[dir * 0.5, 3.45, 0.02]} rotation={[0, 0, (dir * Math.PI) / 2]}>
            <Figure pose={{ ...STAND, armR: [150, 165], armL: [-150, -165] }} look={carry} scale={0.95} position={[0, -1.4, 0]} shadow={false} eyes="wide" mouth="open" name="carried" />
          </group>
        ) : null}
        <Figure pose={carry ? { ...pose, armR: [168, 176], armL: [160, 170] } : pose} scale={S} facing={dir} eyes="angry" mouth="grit" shadowColor={P.shadow} name="runner" />
      </group>
    );
  };

  // A: three terrified people under the bomb. He takes them one at a time, then the whole city.
  const CROWD = [LOOKS.man, LOOKS.woman, LOOKS.elder, LOOKS.kid, LOOKS.worker];
  const cityA = () => {
    const p = u(C.city, C.people);
    const saved = Math.round(500000 * clamp01((F - C.emptied) / (C.exploding + 6 - C.emptied)) ** 1.6);
    const wide = F >= C.bomb - 2;
    const T0 = C.emptied - 4;
    const GAP = Math.max(6, Math.floor((C.bomb - 4 - T0) / 3));
    const trio: [Look, number, number][] = [[LOOKS.man, -0.72, 0.95], [LOOKS.kid, 0.02, 0.74], [LOOKS.woman, 0.74, 0.92]];
    const cam: CameraShot = wide
      ? orb([0, 0, -2], lerp(16, -14, u(C.bomb, C.people)), 8.8, lerp(1.5, 2.9, u(C.bomb, C.people)), 3.0, 44, -1)
      : orb([0, 0, -1], lerp(-16, 12, u(C.city, C.bomb)), lerp(4.9, 4.3, u(C.city, C.bomb)), 1.35, 2.3, 42, -2);
    const passes: [number, number, 1 | -1][] = [];
    for (let s = C.bomb - 2, i = 0; s < C.people - 4; s += 8, i++) passes.push([s, [-0.6, -2.4, -4.2][i % 3], i % 2 ? -1 : 1]);
    const zip = trio.map((_, i) => T0 + i * GAP);
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.4 * hit(C.bomb, 6) + 0.35 * Math.max(...zip.map((z) => hit(z, 3)))} flashColor="#FFB04D" shake={wide ? undefined : addShake(shake(F, zip[0], { amp: 8, dur: 5, seed: "z0" }), addShake(shake(F, zip[1], { amp: 8, dur: 5, seed: "z1" }), shake(F, zip[2], { amp: 8, dur: 5, seed: "z2" })))}>
          {city()}
          {bomb(u(C.city, C.walls))}
          {wide
            ? passes.map(([s, z, d]) => pass(s, 8, z, d, 3.6 - z * 0.45))
            : trio.map(([lk, x, sc], i) => {
                const gone = F >= zip[i];
                const jit = (random(`sh-${f2}-${i}`) - 0.5) * 0.03;
                if (!gone) return <Figure key={i} name={`t${i}`} pose={{ ...SHOCK, head: i === 1 ? 0 : (i - 1) * -5 }} look={lk} scale={sc} position={[x + jit, 0, -1 - 0.2 * Math.abs(i - 1)]} shadowColor={P.shadow} eyes="wide" mouth="open" />;
                const k = (F - zip[i]) / 5;
                return k < 1 ? (
                  <group key={i} position={[x, 0, -1]}>
                    <group scale={[1 + 0.7 * k, 1 - 0.25 * k, 1]}>
                      <Figure name={`g${i}`} pose={SHOCK} look={lk} scale={sc} mono={k < 0.5 ? "#FFFFFF" : YELLOW} shadow={false} />
                    </group>
                    <Bolt3D seed={`${f2}-z${i}`} from={[-3.2, 1.6, -2.2]} to={[3.2, 2.0, 1.2]} color={YELLOW} radius={0.09} segments={9} jag={0.05} />
                  </group>
                ) : null;
              })}
        </ComicStage>
        {!wide ? zip.map((z, i) => <ActionWord key={i} text="ZIP!" x={w * [0.24, 0.52, 0.76][i]} y={h * [0.3, 0.4, 0.3][i]} start={z} duration={9} size={130} rotate={[-8, 5, 9][i]} color={P.flash} shadow={RED_ACCENT} />) : null}
        {tag("THE BOMB: FROZEN", w * 0.5, h * 0.13, C.bomb, 78, "#FFFFFF")}
        {tag(`SAVED: ${saved.toLocaleString("en-US")}`, w * 0.5, wide ? h * 0.42 : h * 0.14, C.emptied, 106, P.flash)}
        <WordCaptions words={W("city")} end={C.people} emphasis={["city", "nuclear", "bomb"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // B: faster and faster, one by one. Then the bomb finally goes off behind an empty city.
  const cityB = () => {
    const p = u(C.people, C.walls);
    const times: number[] = [];
    for (let s = C.people, g = 10; s < C.walls - 22; s += g, g = Math.max(4, g - 1)) times.push(s);
    const n = times.filter((s) => F >= s + 5).length;
    const BOOM = C.walls - 16;
    const boom = F >= BOOM;
    const land = spr(F, fps, BOOM - 4, { damping: 12, stiffness: 200, mass: 0.6 });
    const cam: CameraShot = orb([0, 0, -1.6], lerp(-18, 14, p), lerp(7.4, 8.6, p), lerp(1.7, 3.5, p), 2.4, 40, 1);
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.3 * hit(C.million, 4) + 0.95 * hit(BOOM, 5)} impact={impactAt(BOOM)} shake={shake(F, BOOM, { amp: 24, dur: 14, seed: "boom" })} punch={punchIn(F, fps, C.million, 0.05, 8)}>
          {city()}
          <Ring frame={F} start={BOOM} at={[0, -4]} size={9} life={22} />
          {bomb(1 + (boom ? 1.6 * (1 - Math.exp(-(F - BOOM) / 5)) : 0))}
          {Array.from({ length: Math.min(n, 12) }, (_, i) => {
            const q = spr(f2, fps, times[i] + 4, { damping: 9, stiffness: 200, mass: 0.5 });
            const lk = CROWD[i % CROWD.length];
            return <Figure key={i} name={`sv${i}`} pose={boom || i % 3 === 0 ? CHEER : STAND} look={lk} position={[-1.5 + (i % 4) * 1.0 + (Math.floor(i / 4) % 2) * 0.4, 0, -4.4 + Math.floor(i / 4) * 0.95]} scale={(lk === LOOKS.kid ? 0.72 : 0.95) * q} shadowColor={P.shadow} eyes="happy" mouth={boom ? "open" : "smirk"} />;
          })}
          {times.map((s, i) => pass(s, 9, -0.8, i % 2 ? -1 : 1, 2.5, CROWD[i % CROWD.length], "c"))}
          {F >= BOOM - 4 ? (
            <group position={[lerp(3, 0, land), 0, 0.6]}>
              {FL({ pose: { view: 0, armR: [38, -30], armL: [-38, 30], legR: [12, 4], legL: [-12, -4], lean: lerp(-12, 0, land) }, eyes: "happy", mouth: "smirk" })}
              {thumb ? null : <Crackle seed={f2} at={[0, 2]} r={1} />}
            </group>
          ) : null}
        </ComicStage>
        {thumb ? (
          thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * [0.44, 0.54][i % 2]} y={h * [0.13, 0.25][i % 2]} start={-40} size={[170, 300][i % 2]} rotate={-6} color={i % 2 ? P.flash : "#FFFFFF"} shadow={i % 2 ? RED_ACCENT : INK} />)
        ) : (
          <>
            {tag("SAVED: 500,000", w * 0.5, h * 0.16, C.million - 2, 106, P.flash)}
            <ActionWord text="BOOM" x={w * 0.5} y={h * 0.3} start={BOOM} duration={16} size={230} rotate={-6} color="#FFFFFF" shadow={RED_ACCENT} />
            <WordCaptions words={W("people")} end={C.walls} emphasis={["million", "one"]} y={CAP_Y} highlight={P.flash} />
          </>
        )}
      </>
    );
  };

  // ============================================================ THROUGH WALLS, AND THROUGH YOU
  /** A vibrating Flash: the figure plus two flat copies shaking either side of it. */
  const vibrating = (pos: V3, amt: number, props: Partial<FigureProps> & { pose: Pose }) => {
    const j = (k: number) => (random(`vib-${F}-${k}`) - 0.5) * 0.14 * amt;
    return (
      <group position={pos}>
        {amt > 0.05 ? <Figure scale={S} position={[-0.09 * amt + j(1), j(2) * 0.3, -0.03]} shadow={false} name="v1" {...props} mono={YELLOW} /> : null}
        {amt > 0.05 ? <Figure scale={S} position={[0.09 * amt + j(3), j(4) * 0.3, -0.06]} shadow={false} name="v2" {...props} mono="#FF7A5A" /> : null}
        <Figure scale={S} position={[j(5) * 0.4, 0, 0]} shadowColor={P.shadow} name="vmain" {...props} />
      </group>
    );
  };
  // One continuous exchange, side on: through the wall, the punch passes through him,
  // he runs through the Reverse-Flash, then knocks him back into the wall.
  const SIDE: Pose = { view: 1, armR: [10, 40], armL: [-14, 20], legR: [10, 2], legL: [-10, -14] };
  const GUARD: Pose = { view: 1, lean: 6, armR: [50, 130], armL: [30, 120], legR: [18, 2], legL: [-16, -22] };
  const WALL_X = -1.35;
  const fightShot = () => {
    const DASH = C.you - 7;
    const HIT = C.you + 4;
    const stop = smooth01((F - C.vibrate) / (C.wallsWord + 4 - C.vibrate));
    const dash = clamp01((F - DASH) / 6);
    const fx = F < DASH ? lerp(-3.6, -0.25, stop) : lerp(-0.25, 1.65, dash);
    const inWall = Math.abs(fx - WALL_X) < 0.55;
    const swing = spr(F, fps, C.andYou - 3, { damping: 11, stiffness: 240, mass: 0.5 });
    const hitT = F >= HIT ? clamp01((F - HIT) / 5) : 0;
    const counter = spr(F, fps, HIT - 3, { damping: 11, stiffness: 260, mass: 0.5 });
    const camT = u(C.wallsWord, C.andYou + 6);
    const cam: CameraShot = orb([lerp(-0.6, 0.25, camT), 0, -1], lerp(-24, 20, u(C.walls, C.steal)), lerp(7.4, 8.5, camT), lerp(1.5, 2.6, u(C.walls, C.steal)), 2.05, 40, lerp(2, -2, camT));
    const passed = F >= DASH + 3;
    const rvX = lerp(1.0, WALL_X + 0.8, hitT);
    const vib = F < C.vibrate ? 0 : F < HIT - 3 ? 1 : 0;
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.3 * (inWall ? 1 : 0) + 0.4 * hit(DASH + 3, 4) + 0.8 * hit(HIT, 4)} impact={impactAt(HIT)} shake={addShake(shake(F, DASH + 3, { amp: 10, dur: 8, seed: "you" }), shake(F, HIT + 5, { amp: 22, dur: 12, seed: "wallhit" }))} punch={punchIn(F, fps, HIT, 0.08, 6)}>
          {city()}
          {/* a brick wall, seen end on */}
          <ToonMesh shape="box" args={[0.5, 3.9, 3.2]} color="#C4553C" outlineWidth={0.05} boil={boil} position={[WALL_X, 1.95, -1.6]} />
          {inWall ? (
            <group position={[WALL_X + 0.3, 1.9, 0.05]}>
              <InkShape pts={starburst(0, 0, 0.3, 0.75, 10, `wl-${f2}`)} fill={YELLOW} ink={0.03} seed="wl" />
            </group>
          ) : null}
          {/* the Reverse-Flash */}
          <group position={[rvX + (passed && hitT === 0 ? (random(`shv-${F}`) - 0.5) * 0.07 : 0), 0.5 * Math.sin(hitT * Math.PI), -1]} rotation={[0, 0, hitT * 0.5]}>
            {passed
              ? RV({ pose: SHOCK, eyes: "wide", mouth: "open" })
              : RV({ pose: mixPose(F < C.wallsWord ? SIDE : GUARD, PUNCH, swing), facing: -1, eyes: F >= C.wallsWord - 4 && swing < 0.1 ? "wide" : "angry", mouth: "grit" })}
            {passed && hitT === 0 ? (
              <group position={[0, 1.95 * S, 0.12]}>
                <InkShape pts={starburst(0, 0, 0.22, 0.5, 9, `hole-${f2}`)} fill={YELLOW} ink={0.03} seed="hole" />
              </group>
            ) : null}
          </group>
          <Burst frame={f2} fps={fps} start={HIT + 5} at={[WALL_X + 0.5, 2.0, -0.8]} size={1.4} color={YELLOW} life={12} />
          <Debris frame={F} start={HIT + 5} at={[WALL_X + 0.4, 2.0, -1]} n={12} push={[2.5, 0, 1.5]} seed="brick" />
          <Ring frame={F} start={HIT + 5} at={[WALL_X + 0.6, -1]} size={2.8} />
          <Ring frame={F} start={DASH + 3} at={[1.0, -1]} size={2.2} color={YELLOW} />
          {/* the Flash */}
          <group position={[fx, 0, -0.95]}>
            {F >= DASH && dash < 1 ? (
              <Trail seed={`${f2}-ty`} len={2.8} />
            ) : null}
            {vibrating([0, 0, 0], vib, {
              pose: F >= HIT - 3 ? mixPose(WIND, PUNCH, counter) : F >= DASH ? sprint(fx * 3) : mixPose(sprint(fx * 3), SIDE, smooth01((stop - 0.75) * 4)),
              facing: F >= DASH + 6 ? -1 : 1,
              eyes: "angry",
              mouth: F >= HIT ? "open" : "smirk",
            })}
          </group>
        </ComicStage>
        <ActionWord text="VVVVVV" x={w * 0.5} y={h * 0.12} start={C.vibrate} duration={C.wallsWord - C.vibrate} size={130} rotate={-6} color={P.flash} shadow={RED_ACCENT} />
        <ActionWord text="WHIFF" x={w * 0.5} y={h * 0.2} start={C.andYou} duration={14} size={140} rotate={6} color="#FFFFFF" shadow={RED_ACCENT} />
        <ActionWord text="CRACK!" x={w * 0.4} y={h * 0.22} start={HIT + 5} duration={14} size={170} rotate={-8} color={P.flash} shadow={RED_ACCENT} />
        <WordCaptions words={W("walls")} end={C.steal} emphasis={["vibrate", "walls", "you"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ STEALING SPEED
  // The Reverse-Flash charges in from the right and runs out of speed mid-stride.
  const rvRun = (f: number) => {
    let x = 3.4;
    for (let i = C.steal; i <= f; i++) x -= 0.06 * (1 - smooth01((i - C.stealWord - 2) / (C.frozen - C.stealWord - 2)));
    return x;
  };
  const RV_STOP = rvRun(C.frozen + 10);
  const stealShot = () => {
    const p = u(C.steal, C.punch);
    const drain = u(C.stealWord + 2, C.frozen);
    const stone = u(C.speed + 4, C.frozen + 4);
    const x = rvRun(F);
    const reachT = spr(f2, fps, C.stealWord - 3, CALM);
    const cam: CameraShot = orb([0.1, 0, -1], lerp(22, -16, p), lerp(7.5, 6.9, p), lerp(1.5, 2.5, p), 2.1, 40, 2);
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.3 * hit(C.stealWord, 5) + 0.35 * hit(C.statue, 4)} punch={punchIn(F, fps, C.statue, 0.06, 8)} shake={shake(F, C.statue, { amp: 10, dur: 8, seed: "st" })}>
          {city()}
          <group position={[x, 0, -1]}>{RV({ pose: sprint((3.4 - x) * 6), facing: -1, stone, eyes: drain > 0.3 ? "wide" : "angry", mouth: drain > 0.3 ? "open" : "grit" })}</group>
          {drain > 0.02 && drain < 1 ? (
            <group position={[0, 0, -0.9]}>
              {[0, 1, 2].map((i) => (
                <Bolt3D key={i} seed={`${f2}-${i}`} from={[x - 0.2, 1.4 + i * 0.5, (i - 1) * 0.7]} to={[-0.35, 2.02, 0]} color={i === 1 ? "#FF5A4A" : YELLOW} radius={0.06} segments={9} jag={0.1} />
              ))}
            </group>
          ) : null}
          <group position={[-1.15, 0, -1]}>
            {FL({ pose: mixPose({ ...REACH, armR: [0, 14] }, REACH, reachT), eyes: "angry", mouth: "smirk" })}
            {drain > 0.02 ? <Crackle seed={f2} at={[0, 1.9]} r={1.0} n={2 + Math.round(3 * drain)} /> : null}
          </group>
        </ComicStage>
        {tag("FROZEN", w * 0.66, h * 0.2, C.statue, 132, "#FFFFFF")}
        <WordCaptions words={W("steal")} end={C.punch} emphasis={["steal", "speed", "frozen", "statue"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ THE PUNCH
  // A: the run-up, side on, the camera racing along with him.
  const runUp = () => {
    const q = clamp01((F - C.punch) / (C.punchWord - C.punch));
    const x = lerp(-6.5, 3.5, q);
    const cam: CameraShot = { position: [x + lerp(3.6, 2.4, q), lerp(1.2, 1.7, q), lerp(3.4, 2.6, q)], lookAt: [x + 0.1, 1.95, -1], fov: 46, roll: lerp(-4, 3, q) };
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.15 + 0.2 * hit(C.light, 4)} flashColor={YELLOW} shake={[(random(`ru-x-${F}`) - 0.5) * 8 * q, (random(`ru-y-${F}`) - 0.5) * 8 * q]}>
          {city()}
          <group position={[x, 0, -1]}>
            <Trail seed={`${f2}-ru`} len={5.2} k={1.5} />
            {[1, 2].map((i) => (
              <Figure key={i} pose={sprint(x * 3.4 - i * 0.9)} scale={S} position={[-i * 0.55, 0, -0.05 * i]} mono={i === 1 ? "#FF7A5A" : YELLOW} shadow={false} name={`after${i}`} />
            ))}
            {FL({ pose: sprint(x * 3.4, 1, 30), eyes: "angry", mouth: "grit" })}
          </group>
        </ComicStage>
        {tag("NEAR LIGHT SPEED", w * 0.5, h * 0.16, C.light - 2, 92, P.flash)}
        <WordCaptions words={W("punch", 0, 8)} end={C.punchWord} emphasis={["light", "speed"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };
  // B: the hit. The statue leaves the city like a star.
  const hitShot = () => {
    const wind = clamp01((F - C.punchWord) / (C.lands - C.punchWord));
    const fly = F >= C.lands ? clamp01((F - C.lands) / 22) : 0;
    const e = 1 - (1 - fly) ** 2.4;
    const home: V3 = [RV_STOP, 0, -1];
    const rv: V3 = [home[0] + 2.6 * e, 19 * e, home[2] - 30 * e];
    const follow = spr(F, fps, C.lands, { damping: 12, stiffness: 220, mass: 0.5 });
    const STAR: V3 = [home[0] + 2.6, 19, home[2] - 30];
    const base = orb([0.4, 0, -1], lerp(-20, 6, smooth01(wind)) + 8 * e, lerp(6.9, 7.2, e), lerp(1.3, 1.6, e), lerp(2.1, 3.0, e), 42, -3);
    // after the hit the camera swings up and to the right, after the statue, and holds on the star it becomes
    const pan = smooth01((F - (C.lands + 3)) / 15);
    const dirTo = (q: V3) => new THREE.Vector3(q[0] - base.position[0], q[1] - base.position[1], q[2] - base.position[2]).normalize();
    const look = dirTo(base.lookAt as V3).lerp(dirTo(STAR), 0.78 * pan).normalize();
    const cam: CameraShot = { ...base, lookAt: [base.position[0] + look.x * 10, base.position[1] + look.y * 10, base.position[2] + look.z * 10], roll: lerp(-3, 2, pan) };
    const star = spr(F, fps, C.lands + 20, { damping: 7, stiffness: 220, mass: 0.5 });
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.9 * hit(C.lands, 5)} impact={impactAt(C.lands)} shake={shake(F, C.lands, { amp: 26, dur: 14, seed: "ln" })} punch={punchIn(F, fps, C.lands, 0.1, 6)}>
          {city()}
          {fly < 1 ? (
            <>
              {fly > 0.02 ? <InkTube pts={[rv, [home[0] + 2.6 * e * 0.6, 19 * e * 0.6 + 1.5, home[2] - 30 * e * 0.6] as V3, [home[0], 2, home[2]] as V3]} radius={(t) => 0.22 * (1 - t) + 0.02} color="#FFFFFF" outlineColor={YELLOW} outlineWidth={0.06} /> : null}
              <group position={rv} rotation={[0, 0, -e * 7]}>
                {RV({ pose: sprint((3.4 - RV_STOP) * 6), facing: -1, stone: 1, eyes: "wide", mouth: "open", shadow: fly === 0 })}
              </group>
            </>
          ) : null}
          {star > 0.01 ? (
            <group position={STAR}>
              <group scale={3.4 * star * (1 + 0.16 * Math.sin(F / 2))}>
                <InkShape pts={starburst(0, 0, 0.16, 1, 4, "twinkle")} fill="#FFFFFF" ink={0.05} seed="tw" />
              </group>
              <group scale={1.9 * star * (1 + 0.2 * Math.sin(F / 2 + 1.6))} rotation={[0, 0, Math.PI / 4]}>
                <InkShape pts={starburst(0, 0, 0.16, 1, 4, "twinkle2")} fill={YELLOW} ink={0} z={-0.05} seed="tw2" />
              </group>
            </group>
          ) : null}
          <Burst frame={f2} fps={fps} start={C.lands} at={[RV_STOP - 0.3, 2.1, -0.9]} size={1.4} color={YELLOW} life={16} />
          <Debris frame={F} start={C.lands} at={[RV_STOP, 1.6, -1]} n={12} color="#B9BED0" dark="#8A90A8" push={[2, 1.5, -1.5]} seed="stone" />
          <Ring frame={F} start={C.lands} at={[RV_STOP, -1]} size={4.5} life={18} />
          <Ring frame={F} start={C.lands + 4} at={[RV_STOP, -1]} size={3} color={YELLOW} life={16} />
          <group position={[lerp(-2.4, RV_STOP - 1.25, smooth01(wind)), 0, -1]}>
            {FL({ pose: follow > 0.02 ? mixPose(WIND, PUNCH, follow) : mixPose(sprint(F * 0.9), WIND, wind), eyes: "angry", mouth: follow > 0.1 ? "open" : "grit" })}
            {fly < 0.6 ? <Crackle seed={f2} at={[0.3, 1.9]} r={1.2} n={4} /> : null}
          </group>
        </ComicStage>
        <ActionWord text="KRAKOOM!" x={w * 0.5} y={h * 0.27} start={C.lands} duration={20} size={210} rotate={-7} color={P.flash} shadow={RED_ACCENT} />
        <WordCaptions words={W("punch", 8)} end={C.time} emphasis={["punch", "star"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ TIME
  const timeShot = () => {
    const p = u(C.time, C.cons);
    const rew = clamp01((F - C.runs) / (C.again - 8 - C.runs));
    const up = smooth01(rew);
    const fallT = smooth01((F - C.lose) / 8);
    const dodge = spr(F, fps, C.again - 4, { damping: 10, stiffness: 200, mass: 0.5 });
    const POW = C.again + 5;
    const counter = spr(F, fps, POW - 3, { damping: 11, stiffness: 260, mass: 0.5 });
    const out = F >= POW ? clamp01((F - POW) / 9) : 0;
    const cam: CameraShot = orb([0.2, 0, -0.7], lerp(-20, 18, p), lerp(7.3, 6.8, p), lerp(1.7, 2.4, p), lerp(lerp(2.0, 1.5, fallT), 2.0, up), 40, -1);
    const rewinding = F >= C.runs && rew < 1;
    const down = fallT * (1 - up);
    const gloat = F >= C.lose + 10;
    return (
      <>
        <ComicStage {...stage} camera={cam} flash={0.7 * hit(C.lose, 4) + (rewinding ? 0.25 : 0) + 0.8 * hit(POW, 4)} impact={impactAt(C.lose) || impactAt(POW)} flashColor={rewinding ? "#9FD0FF" : undefined} shake={addShake(shake(F, C.lose, { amp: 20, dur: 10, seed: "ls" }), shake(F, POW, { amp: 22, dur: 10, seed: "pw" }))} style={rewinding ? { filter: "saturate(0.7) hue-rotate(-12deg)" } : undefined}>
          {city()}
          <Burst frame={f2} fps={fps} start={C.lose} at={[-0.2, 2.3, -0.5]} size={0.6} color="#FF5A4A" life={10} />
          <Burst frame={f2} fps={fps} start={POW} at={[0.6, 2.3, -0.5]} size={0.7} color={YELLOW} life={12} />
          <Ring frame={F} start={POW} at={[0.7, -0.7]} size={3.2} />
          <Ring frame={F} start={C.lose} at={[-0.2, -0.6]} size={2.6} color="#FF5A4A" />
          {/* the Flash: takes the hit, lies flat, then is pulled upright as time runs backward */}
          <group position={[lerp(-0.45, 0.6, down) - 0.25 * dodge * (1 - counter), 0.3 * down, -0.6]} rotation={[0, 0, (down * Math.PI) / 2 + 0.22 * dodge * (1 - counter)]}>
            {FL({ pose: F >= POW - 3 ? mixPose(WIND, PUNCH, counter) : mixPose(STAND, { ...STAND, armR: [60, 30], armL: [-40, -20] }, down), eyes: down > 0.4 ? "shut" : dodge > 0.3 ? "happy" : F < C.lose ? "wide" : "angry", mouth: down > 0.4 ? "frown" : F < C.lose ? "open" : "smirk", shadow: down < 0.3 })}
            {rewinding ? <Crackle seed={f2} at={[0, 1.5]} r={1.3} n={5} color="#9FD0FF" /> : null}
          </group>
          {/* the Reverse-Flash: lands the punch, gloats, throws the same punch again and misses */}
          <group position={[0.95 + 3.2 * out, 2.6 * out - 1.6 * out * out, -0.7 - out]} rotation={[0, 0, -out * 2.4]}>
            {out > 0
              ? RV({ pose: SHOCK, eyes: "wide", mouth: "open", shadow: false })
              : dodge > 0.02
                ? RV({ pose: mixPose(WIND, PUNCH, dodge), facing: -1, eyes: dodge > 0.6 ? "wide" : "angry", mouth: dodge > 0.6 ? "open" : "grit" })
                : !gloat
                  ? RV({ pose: PUNCH, facing: -1, eyes: "angry", mouth: "grit" })
                  : RV({ pose: mixPose(CHEER, STAND, up), eyes: "happy", mouth: "smirk" })}
          </group>
        </ComicStage>
        {F < C.runs ? <ActionWord text="K.O." x={w * 0.3} y={h * 0.3} start={C.lose} duration={C.runs - C.lose - 4} size={170} rotate={-8} color="#FFFFFF" shadow={RED_ACCENT} /> : null}
        {rewinding ? (
          <>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} style={{ position: "absolute", left: 0, right: 0, top: ((random(`bar-${f2}-${i}`) * 1.1 - 0.05) * h) | 0, height: 10 + 26 * random(`bh-${f2}-${i}`), background: "rgba(255,255,255,0.55)", transform: `translateX(${(random(`bx-${f2}-${i}`) - 0.5) * 60}px)` }} />
            ))}
            <svg width={300} height={300} viewBox="-150 -150 300 300" style={{ position: "absolute", left: w * 0.72 - 150, top: h * 0.22 - 150 }}>
              <circle r={120} fill="#FFFFFF" stroke={INK} strokeWidth={14} />
              {Array.from({ length: 12 }, (_, i) => (
                <line key={i} x1={0} y1={-98} x2={0} y2={-112} stroke={INK} strokeWidth={8} transform={`rotate(${i * 30})`} />
              ))}
              <line x1={0} y1={0} x2={0} y2={-84} stroke={INK} strokeWidth={12} strokeLinecap="round" transform={`rotate(${-(F - C.runs) * 34})`} />
              <line x1={0} y1={0} x2={0} y2={-56} stroke={RED_ACCENT} strokeWidth={14} strokeLinecap="round" transform={`rotate(${-(F - C.runs) * 5})`} />
              <circle r={10} fill={INK} />
            </svg>
          </>
        ) : null}
        {tag("◀◀ REWIND", w * 0.36, h * 0.17, C.runs, 106, "#FFFFFF", C.again - 8)}
        <ActionWord text="MISS!" x={w * 0.3} y={h * 0.2} start={C.again - 6} duration={8} size={150} rotate={8} color="#FFFFFF" shadow={RED_ACCENT} />
        <ActionWord text="POW!" x={w * 0.6} y={h * 0.22} start={POW} size={190} rotate={-7} color={P.flash} shadow={RED_ACCENT} />
        <WordCaptions words={W("time")} end={C.cons} emphasis={["lose", "time", "again"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ THE QUESTION
  const consShot = () => {
    const t = u(C.cons + 4, C.consequences + 4);
    const pal = mixPalette(P, brokenPalette, t);
    const turn = spr(f2, fps, C.consequences - 6, CALM);
    const p = u(C.cons, C.end);
    const cam: CameraShot = { position: [lerp(0.3, 0.1, p), 2.5, lerp(2.9, 2.0, p)], lookAt: [0.05, 2.65, -1], fov: 38, roll: lerp(0, -4, t) };
    return (
      <>
        <ComicStage palette={pal} halftone={{ dotSize: 7, angle: 45, strength: lerp(0.35, 0.6, t), misregistration: 3 * t }} keyLight={[-6, 9, 5]} keyIntensity={0} ambient={0.1} fog={[16, 80]} camera={cam} flash={0.5 * hit(C.consequences, 5)} flashColor={RED_ACCENT} shake={shake(F, C.consequences, { amp: 12, dur: 10, seed: "cq" })}>
          {city(pal)}
          {t > 0.2 ? (
            <group position={[0, 0, -20]}>
              {[-6, 5, 1].map((x, i) => (
                <Lightning key={i} seed={`${f2}-c${i}`} from={[x, 22]} to={[x + (i - 1) * 2, 3]} color={RED_ACCENT} width={0.35} segments={8} jag={0.14} branches={2} />
              ))}
            </group>
          ) : null}
          {FL({ position: [0, 0, -1], pose: { ...STAND, head: lerp(0, 6, turn) }, eyes: turn > 0.4 ? "wide" : "happy", mouth: turn > 0.4 ? "open" : "smirk" })}
        </ComicStage>
        <ShockLines x={w * 0.5} y={h * 0.1} start={C.consequences - 4} size={230} color="#FFFFFF" />
        <WordCaptions words={W("end")} end={C.end + 30} emphasis={["consequences"]} maxWords={3} y={CAP_Y} highlight={RED_ACCENT} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: C.already, render: hookB },
    { from: C.city, push: "left", render: cityA },
    { from: C.people, render: cityB },
    { from: C.walls, push: "left", render: fightShot },
    { from: C.steal, push: "left", render: stealShot },
    { from: C.punch, push: "up", render: runUp },
    { from: C.punchWord, render: hitShot },
    { from: C.time, push: "left", render: timeShot },
    { from: C.cons, render: consShot },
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
      {audio && !thumb ? <Audio src={staticFile("audio/flash/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
