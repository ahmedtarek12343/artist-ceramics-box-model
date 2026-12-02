import React from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Doom, DoomProps } from "../characters/Doom";
import { Avenger, AvengerWho } from "../characters/Avenger";
import { SpiderMan, SpiderManProps } from "../characters/SpiderMan";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { CastleSet } from "../comic3d/env/CastleSet";
import { CastChairs, CitySet } from "../comic3d/env/CitySet";
import { Embers } from "../comic3d/env/Embers";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { InkTube, V3 } from "../comic3d/InkTube";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { ShockLines, SweatDrop } from "../comic3d/overlays/ComicSymbols";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { comicCastlePalette, ComicPalette, INK, RED_ACCENT, spideyPalette } from "../comic3d/palette";
import { starburst } from "../comic3d/shapes";
import { ToonMesh } from "../comic3d/ToonMesh";
import { addShake, boilStep, CALM, clamp01, lerp, LOOSE, onTwos, punchIn, shake, smooth01, spr, squashPop } from "../comic3d/timing";
import timeline from "../data/spidey.timeline.json";
import { CinemaSet, TrackerPhone } from "./spideyProps";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a: number, b?: number) => L[id].words.slice(a, b);
/** Cue frames written by scripts/use_vo.py --video spidey: every cut, acting beat and sound hangs off these. */
const C = timeline.cues;
export const SPIDEY_TOTAL_FRAMES = C.end;
export const SPIDEY_HOOK_FRAMES = C.clue1;

const GREEN = "#7DFF5A";
const S = 1.15; // Spider-Man's size in every shot
const HEAD = 2.28 * S; // his head centre above his feet
const HOME: V3 = [0, 0, -1];
const DOOM_Z = 2.6;

type WorldProps = {
  frame: number;
  set: "city" | "castle" | "chairs" | "cinema";
  palette: ComicPalette;
  spidey?: Partial<SpiderManProps> | null;
  doom?: Partial<DoomProps> | null;
  /** City only: the far castle and how lit its storm is. */
  doomHorizon?: number;
  /** Chairs only: 0..1 spotlight on the empty chair. */
  spot?: number;
  children?: React.ReactNode;
};

/** The world of this story: one of four sets, plus Spider-Man and Doom driven by props per shot. */
export const SpideyWorld: React.FC<WorldProps> = ({ frame, set, palette, spidey, doom, doomHorizon, spot = 0, children }) => {
  const { fps } = useVideoConfig();
  const f = onTwos(frame);
  const boil = boilStep(frame);
  return (
    <>
      {set === "city" ? <CitySet palette={palette} boil={boil} frame={frame} doomHorizon={doomHorizon} /> : null}
      {set === "castle" ? (
        <>
          <CastleSet palette={palette} boil={boil} frame={frame} />
          <Embers frame={frame} fps={fps} color={palette.window} />
        </>
      ) : null}
      {set === "chairs" ? <CastChairs palette={palette} boil={boil} count={6} mystery={0} spot={spot} /> : null}
      {set === "cinema" ? <CinemaSet frame={f} boil={boil} /> : null}
      {spidey ? <SpiderMan frame={f} fps={fps} position={HOME} scale={S} shadowColor={palette.shadow} {...spidey} /> : null}
      {doom ? (
        <group position={[0, 0, DOOM_Z]} rotation={[0, Math.PI, 0]}>
          <Doom frame={f} fps={fps} wind={0.25} shadowColor={palette.shadow} {...doom} />
        </group>
      ) : null}
      {children}
    </>
  );
};

/** White comic-page frame around a shot (used for the "in the comics" scenes). */
const ComicFrame: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none", border: "22px solid #FFFFFF", boxShadow: `inset 0 0 0 8px ${INK}` }} />
);

export const SpideyDoomsday: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const P = spideyPalette;
  const PC = comicCastlePalette;
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const city = { palette: P, halftone: { dotSize: 7, angle: 45, strength: 0.35 }, keyLight: [-4, 7, 6] as V3 };
  const comic = { palette: PC, halftone: { dotSize: 8, angle: 45, strength: 0.55, misregistration: 2 }, ambient: 0.34 };
  const CAP_Y = 0.75;

  // ============================================================ HOOK
  // A: frame 0 is one thing only: his mask, huge. His eyes jump wide on "missing".
  const hookA = () => {
    const crash = 1 - (1 - clamp01(F / 8)) ** 3;
    const drift = u(8, C.avengers);
    const pop = spr(F, fps, C.missing - 1, { damping: 8, stiffness: 260, mass: 0.5 });
    const cam: CameraShot = { position: [0.1, 2.3, lerp(1.05, 0.62, crash) - 0.1 * drift], lookAt: [0, 2.4, -1], fov: 36, roll: lerp(-5, -1.5, crash) };
    return (
      <>
        <ComicStage {...city} camera={cam} flash={0.6 * hit(0, 3.5) + 0.35 * hit(C.missing, 4)} punch={punchIn(F, fps, C.missing, 0.07, 8)} shake={addShake(shake(F, 0, { amp: 12, dur: 8, seed: "h0" }), shake(F, C.missing, { amp: 10, dur: 8, seed: "h1" }))}>
          <SpideyWorld frame={F} set="city" palette={P} spidey={{ eyes: F >= C.missing - 1 ? "wide" : "neutral", eyePop: 1 + 0.22 * pop, head: lerp(-4, 3, pop), squash: squashPop(F, fps, C.missing - 1, 0.05) }} />
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.33} seed={f2} color={P.flash} inner={640} count={20} thickness={1.4} opacity={0.3 + 0.5 * hit(0, 5)} />
        <ShockLines x={w * 0.5} y={h * 0.1} start={C.missing - 1} size={230} color="#FFFFFF" />
        <Caption lines={["SPIDER-MAN IS", "*MISSING*"]} start={-12} y={0.73} size={132} highlight={P.flash} />
      </>
    );
  };

  // B: the cast chairs. One is empty.
  const hookB = () => {
    const p = u(C.avengers, C.but);
    const spot = spr(F, fps, C.doomsday - 2);
    const cam: CameraShot = { position: [lerp(-1.5, -0.55, p), lerp(2.3, 1.75, p), lerp(4.6, 2.7, p)], lookAt: [lerp(0.9, 0.12, p), lerp(1.2, 1.3, p), lerp(-1.6, -0.1, p)], fov: 44, roll: -2 };
    return (
      <>
        <ComicStage palette={P} halftone={city.halftone} keyLight={[-3, 7, 5]} ambient={0.3} camera={cam} flash={0.35 * hit(C.doomsday, 5)} punch={punchIn(F, fps, C.doomsday, 0.06, 8)} shake={shake(F, C.doomsday, { amp: 9, dur: 8, seed: "ch" })}>
          <SpideyWorld frame={F} set="chairs" palette={P} spot={spot} />
        </ComicStage>
        <ActionWord text="?" x={w * 0.52} y={h * 0.3} start={C.doomsday} size={420} rotate={9} color="#FFFFFF" shadow={RED_ACCENT} />
        <WordCaptions words={W("hook", 3, 6)} end={C.but} emphasis={["doomsday"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // C: he drops in upside down on a web. "Three clues."
  const hookC = () => {
    const drop = spr(F, fps, C.but + 2, { damping: 11, stiffness: 130, mass: 0.7 });
    const y = lerp(6.2, 2.0, drop);
    const sway = (0.7 * Math.sin((F - C.but) / 9) * Math.PI) / 180;
    const wave = spr(f2, fps, C.coming - 2, LOOSE);
    const cam: CameraShot = { position: [0.55, 2.3, lerp(1.9, 1.55, u(C.but, C.andLast))], lookAt: [0.22, 2.32, -1], fov: 40, roll: 2 };
    const ANCHOR = 14;
    return (
      <>
        <ComicStage {...city} camera={cam} flash={0.3 * hit(C.three, 4)} punch={punchIn(F, fps, C.three, 0.05, 8)} shake={shake(F, C.but + 9, { amp: 8, dur: 7, seed: "dr" })}>
          <SpideyWorld frame={F} set="city" palette={P}>
            <group position={[0, ANCHOR, -1]} rotation={[0, 0, sway]}>
              <Ribbon pts={[[0, y + 2.55 * S - ANCHOR], [0, 12]]} width={0.028} color="#FFFFFF" z={-0.02} />
              <SpiderMan frame={f2} fps={fps} position={[0, y - ANCHOR, 0]} scale={S} turn={180} shadow={false} eyes={F >= C.coming ? "happy" : "neutral"} armL={lerp(14, 20, wave)} armR={lerp(14, 118, wave)} foreL={12} foreR={lerp(10, 42, wave)} legL={10} legR={-2} kneeL={34} kneeR={8} head={-4 * wave} />
            </group>
          </SpideyWorld>
        </ComicStage>
        <ActionWord text="3" x={w * 0.8} y={h * 0.4} start={C.three} size={380} rotate={8} color={P.flash} shadow={RED_ACCENT} />
        <ActionWord text="CLUES" x={w * 0.79} y={h * 0.53} start={C.clues} size={120} rotate={8} color="#FFFFFF" shadow={RED_ACCENT} />
        <WordCaptions words={W("hook", 6, 13)} end={C.andLast} emphasis={["three", "clues", "coming"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // D: the tease. A phone with something on it; on "hiding" he pops up over the top of it.
  const hookD = () => {
    const p = u(C.andLast, C.clue1);
    const peek = spr(f2, fps, C.hiding - 2, { damping: 9, stiffness: 170, mass: 0.7 });
    const cam: CameraShot = { position: [lerp(0.5, -0.2, p), 2.3 + 0.25 * peek, lerp(5.6, 5.0, p)], lookAt: [0, 2.2 + 0.35 * peek, 0.4], fov: 40, roll: -2 };
    return (
      <>
        <ComicStage {...city} camera={cam} flash={0.3 * hit(C.last, 4) + 0.25 * hit(C.hiding, 4)} punch={punchIn(F, fps, C.last, 0.05, 8)} shake={shake(F, C.hiding, { amp: 8, dur: 7, seed: "pk" })}>
          <SpideyWorld
            frame={F}
            set="city"
            palette={P}
            spidey={F >= C.hiding - 2 ? { position: [0.05, lerp(0.1, 1.15, peek), 0.2], shadow: false, lean: -3, head: 6, eyes: F >= C.movie ? "wide" : "squint", eyePop: 1 + 0.15 * spr(F, fps, C.movie, { damping: 8, stiffness: 240, mass: 0.5 }), squash: squashPop(f2, fps, C.hiding, 0.06) } : null}
          >
            <TrackerPhone frame={f2} position={[0, 2.3 - 0.42 * peek + 0.05 * Math.sin(F / 14), 0.5]} rotation={[0.04, 0.28 * Math.sin(F / 24) - 0.1, -0.06]} scale={1.3} mode="locked" boil={boilStep(F)} />
          </SpideyWorld>
        </ComicStage>
        <ActionWord text="?" x={w * 0.79} y={h * 0.34} start={C.last} size={330} rotate={12} color={P.flash} shadow={RED_ACCENT} />
        <WordCaptions words={W("hook", 13)} end={C.clue1} emphasis={["last", "hiding", "movie"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ CLUE 1
  // A: one real swing, animated on ones: in on a web from far away, let go at the top, catch a second web and swing back
  type Pose = { armL: number; armR: number; foreL: number; foreR: number; legL: number; legR: number; kneeL: number; kneeR: number };
  const mixPose = (a: Pose, b: Pose, t: number): Pose => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k as keyof Pose], b[k as keyof Pose], t)])) as Pose;
  const SW_IN: Pose = { armR: 165, foreR: 4, armL: 55, foreL: 25, legL: 28, legR: -28, kneeL: 60, kneeR: 34 }; // legs trailing
  const SW_OUT: Pose = { armR: 165, foreR: 4, armL: 95, foreL: 25, legL: -44, legR: 40, kneeL: -6, kneeR: -26 }; // legs kicked through
  const FLOAT: Pose = { armR: 118, foreR: 30, armL: 128, foreL: 24, legL: -24, legR: 30, kneeL: 58, kneeR: 34 }; // weightless at the top, reaching for the next web
  const CATCH: Pose = { armL: 165, foreL: 4, armR: 72, foreR: 30, legL: -36, legR: 34, kneeL: -46, kneeR: -30 };
  const HANG: Pose = { armL: 165, foreL: 4, armR: 38, foreR: 34, legL: 16, legR: -12, kneeL: 30, kneeR: 12 };
  const SW0 = C.clue1 + 1;
  const SW_REL = C.takes - 11; // lets go of the first web
  const SW_CAT = C.takes; // the second web catches
  const SW_END = C.before - 2;
  const swingAt = (fr: number): { phase: number; pos: V3; tilt: number; speed: number; pose: Pose } => {
    if (fr < SW_REL) {
      const p = clamp01((fr - SW0) / (SW_REL - SW0));
      const q = (1 - Math.cos(Math.PI * p)) / 2; // pendulum: slow at the ends, fast through the bottom
      return { phase: 0, pos: [lerp(-2.3, 0.85, q), 3.3 + 2.0 * (2 * q - 1) ** 2 * (q < 0.5 ? 1.15 : 0.9), lerp(-5, 0.2, q)], tilt: lerp(-42, 36, q), speed: Math.sin(Math.PI * p), pose: mixPose(SW_IN, SW_OUT, smooth01(q * 1.15)) };
    }
    if (fr < SW_CAT) {
      // the top of the arc: he lets go, hangs in the air for a moment and reaches for the next web. No flip.
      const p = (fr - SW_REL) / (SW_CAT - SW_REL);
      const pose = p < 0.5 ? mixPose(SW_OUT, FLOAT, smooth01(p / 0.5)) : mixPose(FLOAT, CATCH, smooth01((p - 0.5) / 0.5));
      return { phase: 1, pos: [lerp(0.85, 0.35, p), 5.1 + 0.9 * p - 2.0 * p * p, lerp(0.2, 0.7, p)], tilt: lerp(36, 30, smooth01(p)), speed: 0.3, pose };
    }
    const p = clamp01((fr - SW_CAT) / (SW_END - SW_CAT));
    const q = Math.sin((Math.PI / 2) * p); // off the catch fast, easing out
    return { phase: 2, pos: [lerp(0.35, -0.12, q), 4.0 - 1.0 * q + 0.72 * q * q, lerp(0.7, 1.7, q)], tilt: 30 - 37 * q, speed: Math.cos((Math.PI / 2) * p), pose: mixPose(CATCH, HANG, smooth01(p)) };
  };
  const clue1A = () => {
    const sw = swingAt(F);
    const [x, y, z] = sw.pos;
    // far away the camera shows the whole arc; as he comes close it locks on to his head and chest
    const near = smooth01((z + 5) / 5.4);
    const cam: CameraShot = {
      position: [lerp(0.25 + 0.25 * x, 0.15 + 0.7 * x, near), lerp(3.2 + 0.25 * (y - 4), y + 0.15, near), 5.0],
      lookAt: [lerp(0.45 * x, 0.95 * x, near), lerp(3.9 + 0.55 * (y - 4), y + 0.5, near), z],
      fov: 46,
      roll: -3 * Math.sin((sw.tilt * Math.PI) / 180),
    };
    const shoot = clamp01((F - (SW_CAT - 3)) / 3); // the second web flies out over three frames
    const trail = Array.from({ length: 8 }, (_, k) => swingAt(F - k).pos);
    const fast = sw.speed;
    return (
      <>
        <ComicStage {...city} camera={cam} flash={0.25 * hit(C.clue1 + 3, 4) + 0.2 * hit(SW_CAT, 3)} shake={shake(F, SW_CAT, { amp: 7, dur: 6, seed: "ct" })}>
          <SpideyWorld frame={F} set="city" palette={P} doomHorizon={0.2}>
            {/* a white streak along the path he just travelled */}
            {fast > 0.25 && F > SW0 + 3
              ? [-0.34, 0.3].map((off) => (
                  <group key={off} position={[0, 0, z - 0.25]}>
                    <Ribbon pts={trail.map(([tx, ty]) => [tx, ty + off] as [number, number])} width={(t) => 0.07 * fast * (1 - t)} color="#FFFFFF" />
                  </group>
                ))
              : null}
            <group position={sw.pos} rotation={[0, 0, (sw.tilt * Math.PI) / 180]}>
              {sw.phase === 0 ? <Ribbon pts={[[0.5 * S, 1.42 * S], [0.5 * S, 18]]} width={0.026} color="#FFFFFF" z={-0.02} /> : null}
              {shoot > 0 ? <Ribbon pts={[[-0.5 * S, 1.42 * S], [-0.5 * S, 1.42 * S + 17 * shoot]]} width={0.026} color="#FFFFFF" z={-0.02} /> : null}
              <SpiderMan frame={F} fps={fps} position={[0, -1.3 * S, 0]} scale={S} shadow={false} eyes={sw.phase === 2 ? "happy" : "squint"} head={sw.phase === 2 ? -6 : 6} squash={[1 - 0.06 * fast, 1 + 0.09 * fast]} {...sw.pose} />
            </group>
          </SpideyWorld>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.42} seed={f2} color="#FFFFFF" inner={860} count={14} thickness={1.2} opacity={0.12 + 0.3 * fast} />
        <CaptionBox text="BRAND NEW DAY" x={w * 0.62} y={h * 0.63} start={C.one + 12} end={SW_END} size={64} rotate={3} />
        <WordCaptions words={W("clue1", 0, 8)} end={SW_END} emphasis={["last", "movie"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // B: and behind him, the storm. "Doomsday."
  const clue1B = () => {
    const p = u(C.before - 2, C.clue2);
    const lit = spr(F, fps, C.dooms1 - 1, { damping: 9, stiffness: 200, mass: 0.6 });
    const cam: CameraShot = { position: [1.2, 2.2, lerp(3.4, 3.1, p)], lookAt: [-1.4, 3.0, -8], fov: 40, roll: 3 };
    return (
      <>
        <ComicStage {...city} camera={cam} flash={0.6 * hit(C.dooms1, 5)} flashColor={GREEN} impact={impactAt(C.dooms1)} punch={punchIn(F, fps, C.dooms1, 0.09, 8)} shake={shake(F, C.dooms1, { amp: 18, dur: 11, seed: "d1" })}>
          <SpideyWorld frame={F} set="city" palette={P} doomHorizon={0.25 + 0.75 * lit} spidey={{ position: [0.9, 2.2 - HEAD, 0.82], shadow: false, eyes: F >= C.dooms1 ? "wide" : "neutral", eyePop: 1 + 0.2 * lit, head: 5 * lit, squash: squashPop(F, fps, C.dooms1, 0.06) }} />
        </ComicStage>
        <WordCaptions words={W("clue1", 8)} end={C.clue2} emphasis={["doomsday"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // ============================================================ CLUE 2 (inside a comic page)
  // A: "in the comics": he stands on Doom's battlements
  const clue2A = () => {
    const p = u(C.clue2, C.war);
    const look = spr(f2, fps, C.comics - 4, CALM);
    const cam: CameraShot = { position: [lerp(0.9, 0.2, p), 2.1, lerp(1.1, 0.8, p)], lookAt: [0, 2.42, -1.5], fov: 40, roll: -2 };
    return (
      <>
        <ComicStage {...comic} camera={cam} flash={0.25 * hit(C.clue2 + 3, 4)}>
          <SpideyWorld frame={F} set="castle" palette={PC} spidey={{ position: [0, 0, -1.5], head: lerp(-5, 7, look), armR: lerp(6, 18, look), eyes: F > C.comics ? "squint" : "neutral" }} />
        </ComicStage>
        <ComicFrame />
        <CaptionBox text="SECRET WARS, 1984" x={w * 0.5} y={h * 0.215} start={C.comics - 2} size={70} rotate={-3} />
        <WordCaptions words={W("clue2", 0, 5)} end={C.war} emphasis={["comics"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // B: Doom. Mask huge, the spell lights on his name.
  const doomCam = (p: number): CameraShot => ({ position: [-0.45, 1.5, lerp(-0.25, 0.25, p)], lookAt: [0, 2.08, DOOM_Z], fov: 36, roll: 4 });
  const clue2B = () => {
    const p = u(C.war, C.where);
    const raise = spr(f2, fps, C.doom2 - 9, { damping: 11, stiffness: 160, mass: 0.7 });
    return (
      <>
        <ComicStage {...comic} camera={doomCam(p)} keyLight={[-5, 6, -4]} flash={0.15 + 0.55 * hit(C.doom2, 5)} flashColor={GREEN} impact={impactAt(C.doom2)} punch={punchIn(F, fps, C.doom2, 0.1, 9)} shake={shake(F, C.doom2, { amp: 18, dur: 11, seed: "dm" })}>
          <SpideyWorld frame={F} set="castle" palette={PC} doom={{ eyeGlow: 0.6 + 0.4 * raise, armR: lerp(8, 140, raise), foreR: lerp(0, -22, raise), magic: raise, head: -3 * raise, squash: squashPop(f2, fps, C.doom2, 0.05) }} />
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.4} seed={Math.floor(F / 3)} color={GREEN} inner={640} count={20} opacity={0.25 + 0.5 * hit(C.doom2, 8)} />
        <ComicFrame />
        <WordCaptions words={W("clue2", 5, 10)} end={C.where} emphasis={["war", "doom"]} y={CAP_Y} highlight={GREEN} />
      </>
    );
  };

  // C: the black suit crawls up him and takes over on "black"
  const clue2C = () => {
    const g = u(C.where + 2, C.black - 1); // the goo climbing
    const sym = clamp01((F - C.found) / (C.black - C.found));
    const done = F >= C.black;
    const gone = u(C.black, C.black + 7);
    const cam: CameraShot = { position: [0.3, 2.15, lerp(0.95, 0.6, u(C.where, C.problem))], lookAt: [0, 2.42, -1.5], fov: 40, roll: lerp(-3, 2, sym) };
    const burst = spr(F, fps, C.black, { damping: 10, stiffness: 220, mass: 0.6 });
    return (
      <>
        <ComicStage {...comic} camera={cam} flash={0.55 * hit(C.black, 5) + 0.2 * hit(C.found, 4)} flashColor="#FFFFFF" impact={impactAt(C.black)} punch={punchIn(F, fps, C.black, 0.1, 10)} shake={addShake(shake(F, C.found, { amp: 8, dur: 8, seed: "gf" }), shake(F, C.black, { amp: 18, dur: 11, seed: "gb" }))}>
          <SpideyWorld
            frame={F}
            set="castle"
            palette={PC}
            spidey={{ position: [0, 0, -1.5], symbiote: sym, eyes: done ? "angry" : F >= C.found - 6 ? "wide" : "neutral", eyePop: 1 + 0.15 * burst, head: done ? -3 : lerp(0, 9, g), armL: lerp(6, 30, g), armR: lerp(6, 30, g), foreL: lerp(5, 40, g), foreR: lerp(5, 40, g), squash: squashPop(F, fps, C.black, 0.07) }}
          >
            {/* a bright burst behind him, so the black suit has something to stand out against */}
            {done ? (
              <group position={[0, 2.5, -1.75]} scale={Math.max(0.001, burst) * 0.95}>
                <InkShape pts={starburst(0, 0, 0.8, 1.5, 13, `bs-${f2}`)} fill="#FFE46A" ink={0.05} seed="bs" />
                <InkShape pts={starburst(0, 0, 0.42, 0.8, 11, `bs2-${f2}`)} fill="#FFFFFF" ink={0} z={0.01} />
              </group>
            ) : null}
            {gone < 0.98
              ? Array.from({ length: 7 }, (_, i) => {
                  const x0 = (i / 6 - 0.5) * 0.9;
                  const top = g * (0.75 + 0.6 * random(`goo-h-${i}`));
                  const pts: V3[] = Array.from({ length: 8 }, (_, k) => {
                    const t = k / 7;
                    return [x0 * (1 - 0.35 * t) + 0.07 * Math.sin(t * 6 + i * 1.7 + f2 * 0.35), 1.35 + t * top, -1.5 + 0.07 + 0.02 * Math.sin(i)];
                  });
                  return <InkTube key={i} pts={pts} radius={(t) => (0.055 * (1 - t) + 0.014) * (1 - gone)} color="#14101A" outlineWidth={0.02} outlineColor="#8A5CF0" boil={boilStep(F)} />;
                })
              : null}
          </SpideyWorld>
        </ComicStage>
        <ComicFrame />
        <WordCaptions words={W("clue2", 10)} end={C.problem} emphasis={["black", "suit"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ ONE PROBLEM
  const HEROES: { who: AvengerWho; x: number; z: number; at: number; sx: number }[] = [
    { who: "thor", x: -1.12, z: -3.05, at: C.no, sx: 0.17 },
    { who: "cap", x: 0, z: -2.9, at: C.avenger, sx: 0.5 },
    { who: "panther", x: 1.12, z: -3.05, at: C.remembers, sx: 0.83 },
  ];
  const problem = () => {
    const p = u(C.problem, C.clue3);
    const sad = spr(f2, fps, C.peter - 2, CALM);
    const cam: CameraShot = { position: [lerp(0.25, -0.15, p), 3.3, lerp(5.2, 4.9, p)], lookAt: [0, 2.35, 0], fov: 40, roll: 0 };
    return (
      <>
        <ComicStage {...city} camera={cam} flash={0.25 * hit(C.problem + 3, 4)}>
          <SpideyWorld frame={F} set="city" palette={P} spidey={{ position: [0, 0, 3.0], eyes: F >= C.peter - 2 ? "sad" : "neutral", head: lerp(0, 9, sad), lean: lerp(0, 3, sad), armL: 5, armR: 5 }}>
            {/* the Avengers stand on a low ledge behind him, so their faces clear his head */}
            <ToonMesh shape="box" args={[5.2, 0.55, 1.5]} color={P.stoneDark} outlineWidth={0.05} boil={boilStep(F)} position={[0, 0.275, -3]} />
            {HEROES.map((hr, i) => {
              const q = spr(f2, fps, hr.at, { damping: 9, stiffness: 150, mass: 0.7 }); // each one shrugs as their "?" lands
              return <Avenger key={hr.who} frame={f2} fps={fps} who={hr.who} position={[hr.x, 0.55, hr.z]} scale={1.3} shadowColor={P.shadow} puzzled={q} head={(i - 1) * 3 + 7 * q * (i === 1 ? -1 : 1)} armL={7 + 9 * q} armR={7 + (hr.who === "thor" ? 2 : 9) * q} foreL={6 + 20 * q} foreR={6 + (hr.who === "thor" ? 0 : 20) * q} />;
            })}
          </SpideyWorld>
        </ComicStage>
        {HEROES.map((hr, i) => (
          <ActionWord key={i} text="?" x={w * hr.sx} y={h * (0.105 - (i === 1 ? 0.015 : 0))} start={hr.at} size={190} rotate={(i - 1) * 9} color="#FFFFFF" shadow={RED_ACCENT} />
        ))}
        <SweatDrop x={w * 0.68} y={h * 0.62} start={C.peter} size={70} />
        <WordCaptions words={W("problem", 0)} end={C.clue3} emphasis={["problem", "no", "peter", "parker"]} y={0.5} size={108} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ CLUE 3
  // A: the cinema, the credits roll
  const clue3A = () => {
    const p = u(C.clue3, C.neds);
    const cam: CameraShot = { position: [lerp(0.7, 0.15, p), lerp(2.0, 2.2, p), lerp(5.2, 3.9, p)], lookAt: [0, 3.25, -6], fov: 44, roll: -2 };
    return (
      <>
        <ComicStage palette={P} halftone={city.halftone} keyLight={[0, 5, 6]} ambient={0.32} camera={cam} flash={0.3 * hit(C.credits, 4)} punch={punchIn(F, fps, C.credits, 0.06, 8)} shake={shake(F, C.credits, { amp: 10, dur: 8, seed: "pc" })}>
          <SpideyWorld frame={F} set="cinema" palette={P} />
        </ComicStage>
        <ActionWord text="POST-CREDITS" x={w * 0.5} y={h * 0.4} start={C.credits} size={150} rotate={-8} color={P.flash} shadow={RED_ACCENT} />
        <WordCaptions words={W("clue3", 0, 5)} end={C.neds} emphasis={["credits"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // B + C: the tracker. New York... then the dot leaves the planet.
  const phoneShot = (space: boolean) => {
    const p = u(C.neds, C.question);
    const dot = spr(F, fps, C.spider3 - 1, { damping: 8, stiffness: 240, mass: 0.5 });
    const fly = smooth01((F - C.then - 4) / (C.space - 3 - C.then - 4));
    const up = spr(f2, fps, C.space + 1, { damping: 9, stiffness: 170, mass: 0.7 });
    const settle = spr(F, fps, C.neds, { damping: 13, stiffness: 110, mass: 0.8 });
    const cam: CameraShot = { position: [lerp(-0.3, 0.25, p), 2.5, lerp(5.6, 5.1, p)], lookAt: [0, 2.55, 0.5], fov: 40, roll: space ? 2 : -2 };
    return (
      <>
        <ComicStage
          {...city}
          camera={cam}
          flash={0.3 * hit(C.spider3, 4) + 0.45 * hit(C.then, 3) + 0.6 * hit(C.space, 5)}
          flashColor={space && F < C.space ? "#8AE6FF" : undefined}
          impact={impactAt(C.then) || impactAt(C.space)}
          punch={punchIn(F, fps, C.spider3, 0.05, 8) * punchIn(F, fps, C.space, 0.1, 10)}
          shake={addShake(shake(F, C.then, { amp: 22, dur: 9, seed: "gl" }), shake(F, C.space, { amp: 18, dur: 11, seed: "sp" }))}
        >
          <SpideyWorld frame={F} set="city" palette={P} spidey={space && F >= C.space ? { position: [0.3, lerp(0.2, 1.22, up), 0.2], shadow: false, eyes: "wide", eyePop: 1.2, head: 5, lean: -3 } : null}>
            <TrackerPhone
              frame={f2}
              position={[0, lerp(-1.5, 2.3, settle) - (space ? 0.32 * up : 0) + 0.04 * Math.sin(F / 14), 0.5]}
              rotation={[0.03, lerp(0.7, 0.12, settle) + 0.1 * Math.sin(F / 26), -0.05]}
              scale={1.3}
              mode={space ? "space" : "map"}
              dot={space ? 1 : dot}
              fly={fly}
              boil={boilStep(F)}
            />
          </SpideyWorld>
        </ComicStage>
        {!space ? <CaptionBox text="NEW YORK" x={w * 0.36} y={h * 0.54} start={C.york - 2} size={72} rotate={-4} /> : null}
        {space ? <ActionWord text="?!" x={w * 0.76} y={h * 0.3} start={C.space} size={300} rotate={10} color={P.flash} shadow={RED_ACCENT} /> : null}
        <WordCaptions words={W("clue3", space ? 12 : 5, space ? undefined : 12)} end={space ? C.question : C.then} emphasis={["tracker", "spider-man", "york", "outer", "space"]} y={CAP_Y} highlight={P.flash} />
      </>
    );
  };

  // ============================================================ THE QUESTION
  const question = () => {
    const p = u(C.question, C.end);
    const sym = clamp01((F - C.secret + 2) / (C.wars - C.secret + 2));
    const spCam: CameraShot = { position: [0.25, 2.3, lerp(0.9, 0.55, p)], lookAt: [0, 2.5, -1], fov: 38, roll: -4 };
    return (
      <>
        <SplitPanel
          start={C.question}
          frame={false}
          topShift={-h * 0.22}
          bottomShift={h * 0.27}
          top={
            <>
              <ComicStage {...comic} camera={doomCam(p)} keyLight={[-5, 6, -4]} flash={0.15 + 0.4 * hit(C.qDoomsday, 6)} flashColor={GREEN} punch={punchIn(F, fps, C.qDoomsday, 0.1, 10)} shake={shake(F, C.qDoomsday, { amp: 12, dur: 10, seed: "qd" })}>
                <SpideyWorld frame={F} set="castle" palette={PC} doom={{ eyeGlow: 0.7 + 0.3 * Math.sin(f2 / 3) }} />
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={Math.floor(F / 4)} color={GREEN} inner={520} count={22} opacity={0.4} />
            </>
          }
          bottom={
            <>
              <ComicStage {...city} camera={spCam} flash={0.5 * hit(C.wars, 6)} flashColor="#FFFFFF" punch={punchIn(F, fps, C.wars, 0.12, 10)} shake={shake(F, C.wars, { amp: 14, dur: 10, seed: "qw" })}>
                <SpideyWorld frame={F} set="city" palette={P} spidey={{ symbiote: sym, eyes: sym > 0.9 ? "angry" : F >= C.orr ? "wide" : "neutral", eyePop: 1 + 0.12 * spr(F, fps, C.wars, { damping: 8, stiffness: 240, mass: 0.5 }) }}>
                  {sym > 0.3 ? (
                    <group position={[0, 2.6, -1.3]} scale={Math.max(0.001, spr(F, fps, C.secret + 2, { damping: 10, stiffness: 220, mass: 0.6 })) * 0.5}>
                      <InkShape pts={starburst(0, 0, 0.8, 1.5, 13, `qs-${f2}`)} fill="#FFE46A" ink={0.05} seed="qs" />
                      <InkShape pts={starburst(0, 0, 0.42, 0.8, 11, `qs2-${f2}`)} fill="#FFFFFF" ink={0} z={0.01} />
                    </group>
                  ) : null}
                </SpideyWorld>
              </ComicStage>
              <SpeedLines cx={0.5} cy={0.5} seed={Math.floor(F / 4)} color={sym > 0.5 ? "#FFFFFF" : P.flash} inner={520} count={22} opacity={0.4} />
            </>
          }
        />
        <Caption lines={["IS HE IN *DOOMSDAY*…"]} start={C.question + 5} end={C.orr - 2} y={0.5} size={104} rotate={-12.5} highlight="#B6FF5C" />
        <Caption lines={["IS HE IN *DOOMSDAY*…", "OR *SECRET WARS*?"]} start={C.orr - 2} y={0.5} size={100} rotate={-12.5} highlight="#B6FF5C" />
      </>
    );
  };

  // `push`: the old panel slides out as the new one slides in (eased, no overshoot). No push = a straight cut.
  type Dir = "left" | "right" | "up" | "down";
  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: C.avengers, push: "left", render: hookB },
    { from: C.but, push: "down", render: hookC },
    { from: C.andLast, push: "left", render: hookD },
    { from: C.clue1, push: "left", render: clue1A },
    { from: C.before - 2, render: clue1B },
    { from: C.clue2, push: "left", render: clue2A },
    { from: C.war, render: clue2B },
    { from: C.where, render: clue2C },
    { from: C.problem, push: "right", render: problem },
    { from: C.clue3, push: "left", render: clue3A },
    { from: C.neds, push: "up", render: () => phoneShot(false) },
    { from: C.then, render: () => phoneShot(true) },
    { from: C.question, push: "left", render: question },
  ];
  const PUSH = 10;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  const GUT = 26;

  // section stamps ("CLUE 1") land over the cut, then shrink to a tag that stays for the whole section
  const sections: { from: number; to: number; text: string; tag: string; fill: string; color: string }[] = [
    { from: C.clue1, to: C.clue2, text: "CLUE 1", tag: "CLUE 1 OF 3", fill: P.flash, color: INK },
    { from: C.clue2, to: C.problem, text: "CLUE 2", tag: "CLUE 2 OF 3", fill: P.flash, color: INK },
    { from: C.problem, to: C.clue3, text: "1 PROBLEM", tag: "", fill: RED_ACCENT, color: "#FFFFFF" },
    { from: C.clue3, to: C.question, text: "CLUE 3", tag: "CLUE 3 OF 3", fill: P.flash, color: INK },
  ];
  const STAMP = 15;

  return (
    <AbsoluteFill style={{ background: "#FFFFFF" }}>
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
      {sections.map((s) => (
        <React.Fragment key={s.text}>
          <CaptionBox text={s.text} x={w * 0.5} y={h * 0.3} start={s.from + 3} end={s.from + 3 + STAMP} size={170} rotate={-6} fill={s.fill} color={s.color} />
          {s.tag ? <CaptionBox text={s.tag} x={w * 0.3} y={h * 0.105} start={s.from + 3 + STAMP} end={s.to} size={58} rotate={-4} fill={s.fill} color={s.color} /> : null}
        </React.Fragment>
      ))}
      {audio ? <Audio src={staticFile("audio/spidey/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
