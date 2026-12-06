import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { FaceMood } from "../characters/face";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { VoidShadow } from "../characters/VoidShadow";
import { EYE3D, has3D, Hero3D } from "../characters/Hero3D";
import { Casts, CineStage, Clip, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Earth, moonHeight, MoonSet, MoonSetProps, SunDisc } from "../comic3d/env/MoonSet";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { Ribbon } from "../comic3d/InkShape";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, spideyPalette } from "../comic3d/palette";
import { ellipse } from "../comic3d/shapes";
import { addShake, boilStep, clamp01, lerp, onTwos, punchIn, shake, smooth01, spr } from "../comic3d/timing";
import timeline from "../data/superman.timeline.json";
import { keyed, track } from "./armyPoses";
import { HERO_EYE_SIDE } from "../characters/faceHero";
import { HeatBeam, Impact, PressureArcs, Shard, Trail } from "./fightFx";
import { FLY, FRONT } from "./supermanPoses";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const SUPERMAN_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const DEG = Math.PI / 180;
const SUN = "#FFD23C";
const HEAT = "#FF3A2A";
/** Metropolis by day: the street set under a clear sky. */
export const metroPalette: ComicPalette = { ...spideyPalette, sky: "#2F7FE6", skyGlow: "#BFE6FF", cloud: "#FFFFFF", far: "#7FA4E0", stone: "#8A92BC", stoneDark: "#5568A8", roof: "#E0483A", window: "#D6EEFF", moon: "#FFF6C8", shadow: "#39447A", dot: "#1B2A66", flash: "#FFFFFF" };
const P = metroPalette;

/** Camera on a circle round a point. */
const orb = (c: V3, deg: number, R: number, y: number, fov = 50, roll = 0): CameraShot => ({ position: [c[0] + Math.sin(deg * DEG) * R, y, c[2] + Math.cos(deg * DEG) * R], lookAt: c, fov, roll });
const rot = (q: [number, number], deg: number): [number, number] => [q[0] * Math.cos(deg * DEG) - q[1] * Math.sin(deg * DEG), q[0] * Math.sin(deg * DEG) + q[1] * Math.cos(deg * DEG)];

/** A shock ring in the air, face on to the camera. */
export const AirRing: React.FC<{ frame: number; start: number; at: V3; size?: number; color?: string; life?: number }> = ({ frame, start, at, size = 3, color = "#FFFFFF", life = 14 }) => {
  const q = (frame - start) / life;
  if (q < 0 || q > 1) return null;
  const e = 1 - (1 - q) ** 3;
  return (
    <group position={at}>
      <Ribbon pts={ellipse(0, 0, size * e, size * e, 34)} closed width={0.3 * (1 - q) + 0.02} color={color} seed="aring" />
      <Ribbon pts={ellipse(0, 0, size * e * 0.7, size * e * 0.7, 28)} closed width={0.14 * (1 - q) + 0.01} color={SUN} seed="aring2" />
    </group>
  );
};

export const SupermanSentry: React.FC<{ audio?: boolean; thumb?: string; solid?: boolean }> = ({ audio = true, thumb, solid = false }) => {
  /** `thumb` makes a still for the thumbnail with that text ("LINE|LINE"): the two fists meeting in the air over the Moon, close. */
  const liveFrame = useCurrentFrame();
  const F = thumb ? 2 : liveFrame;
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const stage = { sky: "#01020A", exposure: 1.0, bloom: 0.6, bloomRadius: 0.7 };
  const CAP_Y = 0.75;
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) =>
    solid && has3D(who) ? <Hero3D who={who} frame={f2} fps={fps} name={who} {...p} /> : <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} shadowColor={P.shadow} name={who} {...p} />;
  /** Eye height of a standing hero above his feet. */
  const eyeY = (who: HeroWho) => (solid && has3D(who) ? 2.42 * (who === "superman" ? 1.08 : 1.07) : heroJoints(who, FRONT.hover).head(0, 0.258)[1]);
  // The fight is on the Moon: the Earth hangs behind them, the sun is low behind and to the left.
  const moon = (o: Partial<MoonSetProps> = {}) => <MoonSet frame={F} {...o} />;
  /** A ring of dust thrown out along the ground by a shock overhead. */
  const dustRing = (start: number, size: number, life = 34, cx = 0, cz = 0.6) => {
    const q = (F - start) / life;
    if (q < 0 || q > 1) return null;
    const e = 1 - (1 - q) ** 2.4;
    return Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2 + random(`dr-a-${start}-${i}`) * 0.3;
      const r = size * e * (0.82 + 0.3 * random(`dr-r-${start}-${i}`));
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r * 0.8;
      return <Puff key={`${start}-${i}`} at={[x, moonHeight(x, z) + 0.25 + e * (0.5 + 0.9 * random(`dr-y-${start}-${i}`)), z]} size={(1.1 + 1.6 * random(`dr-s-${start}-${i}`)) * (0.5 + e)} color={i % 3 ? "#CFC6B8" : "#9E968A"} k={0.5 * (1 - q) ** 1.3} />;
    });
  };

  // ============================================================ HOOK
  // A: frame 0 is the two fists meeting in the air over the city. They push, the blast throws them apart.
  const CLASH: V3 = [0, 4.3, 0];
  const SLOPE = 60; // the line they fly along, degrees above the horizontal
  const tApart = C.sentryH;
  const cutB = C.somebody;
  type Fly = { pose: Pose; back: number; up: number; wind: number; glow: number; mood: FaceMood; /** Speed streaks: above 0 he is being thrown back from the clash, below 0 he is flying into it. */ trail?: number };
  const TRAIL: Partial<Record<HeroWho, string[]>> = { superman: ["#2458C8", "#D0202A", "#FFFFFF"], sentry: ["#F2C230", "#FFF6C0", "#2448B0"] };
  /**
   * One flier on the clash line: `sd` -1 comes up from the lower left, +1 dives from the upper right.
   * `back` = how far along the line from the clash the fist is; `up` = how far the body has swung upright.
   */
  const flierAt = (who: HeroWho, sd: 1 | -1, o: Fly) => {
    const fly = sd < 0 ? -(90 - SLOPE) : 90 + SLOPE; // the body's turn while flying
    const turn = lerp(fly, 0, o.up);
    const J = heroJoints(who, o.pose);
    const tip: [number, number] = [sd < 0 ? J.armR.tip[0] : -J.armR.tip[0], J.armR.tip[1]];
    const d: [number, number] = [Math.cos(SLOPE * DEG), Math.sin(SLOPE * DEG)];
    // while they press, the fist sits on the clash point; once thrown back, the body's middle rides the line
    const r = rot(tip, turn);
    const mid = rot([0, 1.5 * J.h], turn);
    const k = clamp01(o.back / 2.2);
    const gx = CLASH[0] - lerp(r[0], mid[0], k) + sd * o.back * d[0];
    const gy = CLASH[1] - lerp(r[1], mid[1], k) + sd * o.back * d[1];
    const tr = o.trail ?? 0;
    // streaks stream out behind him: toward the clash when he is thrown back, away from it when he flies in
    const away = Math.atan2(sd * d[1], sd * d[0]);
    return (
      <React.Fragment key={who}>
        {Math.abs(tr) > 0.03 ? <Trail frame={f2} at={[gx + mid[0], gy + mid[1]]} angle={tr > 0 ? away + Math.PI : away} length={0.6 + 2.6 * Math.min(1, Math.abs(tr))} colors={TRAIL[who] ?? ["#FFFFFF"]} spread={0.95} k={Math.min(1, Math.abs(tr) * 1.4)} z={-0.12} seed={`tr-${who}`} /> : null}
        <Casts>
          <group position={[gx, gy, sd < 0 ? 0.05 : 0]} rotation={[0, 0, turn * DEG]}>
            {HR(who, { pose: o.pose, facing: sd < 0 ? 1 : -1, glow: o.glow, wind: o.wind, mood: o.mood })}
          </group>
        </Casts>
      </React.Fragment>
    );
  };
  const flier = (who: HeroWho, sd: 1 | -1, glow: number) => {
    const pose: Pose = keyed(F, [[-1, FLY.punch], [3, FLY.press, "snap"], [tApart - 5, FLY.press], [tApart - 1, mixPose(FLY.press, FLY.wind, 0.5), "out"], [tApart + 3, FLY.recoil, "snap"], [tApart + 9, FLY.recoil], [cutB + 4, FLY.hover, "io"]]);
    const push = F < tApart ? Math.sin(F * 1.7 + (sd < 0 ? 0 : 2)) * 0.02 : 0;
    const backAt = (f: number) => track(f, [[-1, 0.0], [3, 0.03], [tApart - 1, 0.03], [tApart + 8, 2.3, "out"], [cutB + 10, 2.7]]);
    const back = backAt(F) + push;
    // frame 0: they have only just arrived, the streaks of the flight in are still behind them
    const trail = F < 6 ? -(1 - F / 6) : Math.max(-1, Math.min(1, (backAt(F) - backAt(F - 1)) * 4));
    const up = track(F, [[0, 0], [tApart, 0], [tApart + 12, 1, "out"]]);
    const wind = track(F, [[0, 0.18], [tApart, 0.22], [tApart + 3, 0.0], [tApart + 10, 0.5, "out"], [cutB + 8, 0.15]]) + 0.05 * Math.sin(f2 * 0.6 + sd);
    return flierAt(who, sd, { pose, back, up, wind, glow, trail, mood: F >= tApart && F < tApart + 9 ? "wide" : "angry" });
  };
  const hookA = () => {
    const p = u(0, cutB);
    const R = thumb ? 7.7 : lerp(10.0, 9.5, p);
    const cam = thumb ? orb([CLASH[0] + 0.1, CLASH[1] - 0.45, 0], -6, R, 2.2, 50, -5) : orb([CLASH[0] - 0.3, CLASH[1] - 0.25, 0], lerp(-7, 5, p), R, lerp(2.0, 2.7, p), 50, lerp(-4, 2, p));
    const spark = 5 * Math.floor(F / 5);
    const glare = thumb ? 0.1 : 0.28 * hit(0, 5) + 1.0 * hit(tApart, 6) + (F < tApart ? 0.09 + 0.04 * Math.sin(F * 2.1) : 0);
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: R, blur: 11, k: 1.5, far: 0.36 }} flash={thumb ? 0 : 0.3 * hit(0, 4) + 0.6 * hit(tApart, 5)} flashColor="#FFF0C8" impact={impactAt(tApart)} shake={thumb ? [0, 0] : addShake(shake(F, 0, { amp: 16, dur: 10, seed: "c0" }), shake(F, tApart, { amp: 18, dur: 12, seed: "c1" }), F < tApart ? [(random(`pr-x-${F}`) - 0.5) * 5, (random(`pr-y-${F}`) - 0.5) * 5] : [0, 0])}>
          {moon({ earth: { at: [-11, 70, -160], r: 19 } })}
          <pointLight position={[CLASH[0], CLASH[1], 0.8]} color="#FFD98A" intensity={120 * glare} distance={46} decay={1.7} />
          {flier("superman", -1, 0.5)}
          {flier("sentry", 1, 0.6 + 0.3 * Math.sin(F * 0.5))}
          {F < tApart
            ? [0, 1, 2].map((i) => {
                const a = random(`bz-a-${f2}-${i}`) * Math.PI * 2;
                return <Bolt3D key={i} seed={`${f2}-${i}`} from={[CLASH[0], CLASH[1], 0.2]} to={[CLASH[0] + Math.cos(a) * 1.5, CLASH[1] + Math.sin(a) * 1.5, 0.3]} color={i % 2 ? SUN : "#FFFFFF"} radius={0.035} segments={6} jag={0.16} outlineWidth={0.016} />;
              })
            : null}
          <Impact frame={f2} start={-2} at={[CLASH[0], CLASH[1], -0.5]} size={thumb ? 0.62 : 1.0} color={SUN} life={15} rays={thumb ? 10 : 16} sparks={thumb ? 0 : 12} />
          {!thumb && F >= 2 && F < tApart ? <PressureArcs frame={F} at={[CLASH[0], CLASH[1], -0.25]} angle={SLOPE * DEG} size={1.05} /> : null}
          {F >= 6 && F < tApart ? <Impact frame={f2} start={spark} at={[CLASH[0], CLASH[1], 0.3]} size={0.42} color={SUN} life={6} rays={7} sparks={5} /> : null}
          <Impact frame={f2} start={tApart} at={[CLASH[0], CLASH[1], -0.5]} size={1.35} color={SUN} life={13} rays={20} sparks={18} />
          <Flare at={[CLASH[0], CLASH[1], -0.35]} size={1.6 + 3.2 * glare} color="#FFE2A0" power={3} k={Math.min(0.9, Math.max(0, 2.4 * (glare - 0.07)))} />
          {thumb ? null : <AirRing frame={F} start={-2} at={[CLASH[0], CLASH[1], -0.2]} size={4.2} life={16} />}
          <AirRing frame={F} start={tApart} at={[CLASH[0], CLASH[1], -0.2]} size={5.5} life={18} />
          {dustRing(-4, 7)}
          {dustRing(tApart + 1, 11)}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.44} seed={f2} color="#FFFFFF" inner={470} count={20} thickness={1.3} opacity={0.12 + 0.5 * hit(0, 6) + 0.5 * hit(tApart, 6)} />
        {thumb ? (
          thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * [0.6, 0.66][i % 2]} y={h * [0.79, 0.885][i % 2]} start={-40} size={[190, 250][i % 2]} rotate={-7} color={i % 2 ? SUN : "#FFFFFF"} shadow="#14101E" />)
        ) : (
          <Caption lines={["SUPERMAN", "*VS THE SENTRY*"]} start={-12} end={cutB} y={CAP_Y} size={124} highlight={SUN} />
        )}
      </>
    );
  };
  // B: a split panel, eye to eye. On "lose" both pairs of eyes light up.
  const hookB = () => {
    const p = u(cutB, C.suns);
    const fire = spr(F, fps, C.lose - 2, { damping: 11, stiffness: 200, mass: 0.6 });
    const close = (who: HeroWho, sd: 1 | -1) => {
      const at: V3 = [sd * 0.2, 2.2, -1];
      const eye = at[1] + eyeY(who);
      const cam: CameraShot = solid
        ? { position: [sd * lerp(-0.9, -0.3, p), eye - 0.25, lerp(3.4, 2.9, p)], lookAt: [at[0], eye - 0.12, at[2]], fov: 40, roll: sd * lerp(4, 1.5, p) }
        : { position: [sd * lerp(-0.8, -0.25, p), eye - 0.2, lerp(2.9, 2.45, p)], lookAt: [at[0], eye + (sd < 0 ? 0.1 : -0.05), at[2]], fov: 40, roll: sd * lerp(4, 1.5, p) };
      return (
        <CineStage {...stage} camera={cam} lens={{ focus: cam.position[2] - at[2], blur: 15, k: 2.0, far: 0.8 }} flash={0.3 * hit(C.lose, 5)} flashColor={who === "superman" ? HEAT : SUN} shake={shake(F, C.lose, { amp: 10, dur: 9, seed: `l${sd}` })}>
          {moon(who === "superman" ? { earth: { at: [-5, eye + 13, -150], r: 18 } } : { earth: false, sunDisc: { at: [9, eye + 15, -150], size: 0.6, k: 0.7 } })}
          <group position={at}>{HR(who, { pose: FRONT.hover, head: sd * -3, mood: "angry", glow: 0.5 + 0.5 * fire })}</group>
          <Flare at={[at[0], eye - 0.02, at[2] + 0.3]} size={1.0} color={who === "superman" ? HEAT : SUN} power={2.5} k={0.4 * fire} />
        </CineStage>
      );
    };
    return (
      <>
        {F < cutB + 9 ? hookA() : null}
        <SplitPanel start={cutB} at={F} background="transparent" top={close("superman", -1)} bottom={close("sentry", 1)} topShift={-h * 0.21} bottomShift={h * 0.2} />
        <WordCaptions words={W("hook", 4)} end={C.suns} emphasis={["favorite", "lose"]} y={0.5} highlight={SUN} />
      </>
    );
  };

  const words = (id: string, end: number, emphasis: string[], size = 124, maxWords = 3) => <WordCaptions words={W(id)} end={end} emphasis={emphasis} y={CAP_Y} highlight={SUN} size={size} maxWords={maxWords} />;

  // ============================================================ "the power of a million exploding suns"
  const sunsShot = () => {
    const p = u(C.suns, C.one);
    const at: V3 = [0, 2.1 + 0.7 * u(C.suns, C.million), -0.5];
    const pose = keyed(F, [[C.suns, FRONT.hover], [C.power - 6, FRONT.rise, "io"], [C.million + 2, FRONT.wide, "back"], [C.exploding - 2, mixPose(FRONT.wide, FRONT.rise, 0.3), "io"], [C.exploding + 3, FRONT.wide, "snap"]]);
    const boom = hit(C.exploding, 10);
    const lit = track(F, [[C.power, 0], [C.exploding - 1, 0.45, "in"], [C.exploding + 3, 1, "snap"], [C.one + 10, 0.75]]);
    const cam: CameraShot = { position: [lerp(1.3, -0.6, p), lerp(0.8, 1.1, p), lerp(7.2, 6.0, p)], lookAt: [0, at[1] + 1.95, -0.5], fov: 50, roll: lerp(3, -2, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2] + 0.5), blur: 10, k: 1.6, far: 0.3 }} bloom={0.6 + 0.12 * boom} flash={0.2 * hit(C.exploding, 6)} flashColor="#FFE9B0" shake={shake(F, C.exploding, { amp: 16, dur: 14, seed: "sx" })}>
          {moon({ earth: false, sunPower: 6 - 3 * lit })}
          <directionalLight position={[10, 50, -100]} intensity={8 * lit} color="#FFD9A0" />
          {Array.from({ length: 34 }, (_, i) => {
            const r = (k: string) => random(`sun-${k}-${i}`);
            const on = C.power - 4 + r("t") * (C.exploding - C.power - 2);
            const a = spr(F, fps, on, { damping: 11, stiffness: 190, mass: 0.6 });
            if (a < 0.01) return null;
            const sz = (0.1 + 0.3 * r("s") ** 2) * a * (1 + 0.5 * boom + 0.2 * Math.sin(F * 0.5 + i));
            return <SunDisc key={i} at={[(r("x") - 0.5) * 120, 14 + r("y") * 150, -160 - r("z") * 60]} size={sz} k={0.75} />;
          })}
          <Flare at={[at[0], at[1] + 1.9, at[2] - 0.5]} size={5 + 4 * lit} color="#FFD23C" power={1.5} k={0.32 * lit} />
          <Casts>
            <group position={at}>{HR("sentry", { pose, mood: "angry", glow: 0.55 + 0.45 * u(C.million - 4, C.million + 4) })}</group>
          </Casts>
          {dustRing(C.exploding + 1, 10, 34, 0, 0)}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.4} seed={f2} color="#FFF3C8" inner={520} count={22} thickness={1.4} opacity={0.6 * boom} />
        {words("suns", C.one, ["million", "exploding", "suns"])}
      </>
    );
  };

  // ============================================================ "Superman gets stronger from just one"
  const oneShot = () => {
    const p = u(C.one, C.bench);
    const at: V3 = [0, 1.8 + 0.12 * Math.sin(F * 0.07), 0];
    const up = spr(F, fps, C.stronger - 1, { damping: 10, stiffness: 150, mass: 0.7 });
    const pose = keyed(F, [[C.one, FRONT.proud], [C.stronger - 7, FRONT.proud], [C.stronger - 2, mixPose(FRONT.proud, FRONT.cower, 0.45), "io"], [C.stronger + 4, FRONT.flex, "back"], [C.oneWord - 2, FRONT.flex], [C.oneWord + 6, FRONT.proud, "io"]]);
    const sunAt: V3 = [-25, 44 + 8 * p, -150];
    const cam: CameraShot = { position: [lerp(-1.3, 0.4, p), lerp(1.2, 1.5, p), lerp(7.3, 6.1, p)], lookAt: [0, at[1] + 2.05, 0], fov: 48, roll: lerp(-3, 2, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 10, k: 1.6, far: 0.3 }} flash={0.15 * hit(C.stronger, 5)} flashColor="#FFE9B0" shake={shake(F, C.stronger, { amp: 9, dur: 10, seed: "st" })}>
          {moon({ sun: sunAt, sunPower: 11, sunDisc: { at: sunAt, size: 0.42 + 0.14 * up, k: 0.65 }, earth: { at: [26, 80, -160], r: 10 } })}
          <Flare at={[0, at[1] + 1.7, -0.4]} size={3 + 3 * up} color="#FFD23C" power={0.9} k={0.2 * up} />
          <pointLight position={[0, at[1] + 1.5, 1.2]} color="#FFD98A" intensity={34 * up} distance={30} decay={1.7} />
          <Casts>
            <group position={at}>{HR("superman", { pose, mood: F < C.stronger ? "neutral" : "smirk", glow: 0.5 })}</group>
          </Casts>
          {dustRing(C.stronger + 1, 7, 30, 0, 0)}
        </CineStage>
        {words("one", C.bench, ["stronger", "one"])}
      </>
    );
  };

  // ============================================================ "bench-pressed the weight of the Earth... for five days"
  const benchShot = () => {
    const q = track(F, [[C.bench, 0], [C.pressed + 2, 0.12, "io"], [C.earth + 8, 1, "io"], [C.ares + 10, 1.1]]);
    const ph = ((F - C.bench) / 28) % 1;
    const low = ph < 0.4 ? smooth01(ph / 0.4) : 1 - smooth01((ph - 0.4) / 0.6);
    const pose = mixPose(FRONT.lift, FRONT.liftLow, 0.85 * low);
    const J = heroJoints("superman", pose);
    const ER = 3.2;
    const eAt: V3 = [0, (J.armR.tip[1] + J.armL.tip[1]) / 2 + ER - 0.08, -0.15];
    const cam: CameraShot = { position: [lerp(1.3, 2.4, q), lerp(1.2, 1.5, q), lerp(5.6, 16, q)], lookAt: [0, lerp(2.7, 3.0, q), 0], fov: 50, roll: lerp(-3, 1, q) };
    const d0 = C.earth + 10;
    const dayK = clamp01((F - d0) / (C.days - d0));
    const day = 1 + Math.floor(4 * dayK + 0.001);
    const dayStart = d0 + Math.ceil(((day - 1) / 4) * (C.days - d0));
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 9, k: 1.3, far: 0.3 }} shake={addShake(shake(F, C.earth, { amp: 12, dur: 12, seed: "be" }), shake(F, C.days, { amp: 10, dur: 10, seed: "bd" }))}>
          {moon({ earth: false })}
          <Earth at={eAt} r={ER} sun={[-0.5, 0.35, 0.8]} t={F * 0.0006} spin={(F - C.bench) * 0.035} cast />
          <Casts>
            <group position={[0, 0, 0]}>{HR("superman", { pose, mood: "angry", glow: 0.5 })}</group>
          </Casts>
          {dustRing(C.earth, 6, 30, 0, 0)}
        </CineStage>
        {F >= d0 ? <CaptionBox key={day} text={`DAY ${day}`} x={w * 0.5} y={h * 0.13} start={dayStart} end={C.ares} size={92} /> : null}
        {words("bench", C.ares, ["earth", "five", "days"], 108, 2)}
      </>
    );
  };

  // ============================================================ "ripped Ares in half with his bare hands"
  const aresShot = () => {
    const p = u(C.ares, C.back);
    const S: V3 = [0, 2.0 + 0.5 * u(C.ares, C.ripped), -0.3];
    const pose = keyed(F, [[C.ares, FRONT.grip], [C.ripped, FRONT.grip], [C.half - 4, FRONT.gripIn, "io"], [C.half + 2, FRONT.tear, "snap"], [C.back, mixPose(FRONT.tear, FRONT.grip, 0.12), "io"]]);
    const J0 = heroJoints("sentry", FRONT.grip);
    const J = heroJoints("sentry", pose);
    const torn = F >= C.half;
    const tk = track(F, [[C.half - 1, 0], [C.half + 3, 1, "snap"]]);
    const rip = hit(C.half, 6);
    const leftIsL = J0.armL.tip[0] < 0;
    const hand = (sd: -1 | 1): [number, number] => {
      const a = (sd < 0) === leftIsL ? "armL" : "armR";
      return [J[a].tip[0] - J0[a].tip[0], J[a].tip[1] - J0[a].tip[1]];
    };
    const yA = S[1] + J0.armR.tip[1] + 0.3;
    const live = torn ? 0.15 : 1;
    const aPose: Pose = { view: 0, head: 7 * Math.sin(f2 * 0.5) * live, armR: [72 + 24 * Math.sin(f2 * 0.6) * live, 112], armL: [-80 + 24 * Math.sin(f2 * 0.6 + 2) * live, -122], legR: [14 + 12 * Math.sin(f2 * 0.7) * live, 6], legL: [-14 + 12 * Math.sin(f2 * 0.7 + 2.4) * live, -8] };
    const waist = heroJoints("ares", aPose).hip[1] + 0.2;
    // Ares lies across the Sentry's hands, head to the left; each half is the same figure cut at the waist
    const halfOf = (sd: -1 | 1) => {
      const d = hand(sd);
      const tilt = sd * 13 * tk;
      const at: V3 = [S[0] + d[0], yA + d[1] + 0.25 * tk, 0.25];
      return (
        <Clip key={sd} normal={[sd * Math.cos(tilt * DEG), sd * Math.sin(tilt * DEG), 0]} point={at}>
          <group position={at} rotation={[0, 0, tilt * DEG]}>
            <group position={[waist, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              {HR("ares", { pose: aPose, mood: torn || F >= C.ripped ? "wide" : "angry", name: "ares" })}
            </group>
          </group>
        </Clip>
      );
    };
    const cam = orb([0, S[1] + 2.6, 0], lerp(-9, 7, p), lerp(8.7, 7.7, p), lerp(1.5, 2.1, p), 50, lerp(3, -2, p));
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 10, k: 1.6, far: 0.3 }} flash={0.55 * hit(C.half, 5)} flashColor="#FFE9B0" punch={punchIn(F, fps, C.half, 0.1, 12)} shake={addShake(shake(F, C.half, { amp: 20, dur: 14, seed: "ar" }), F >= C.ripped && F < C.half ? [(random(`ar-x-${F}`) - 0.5) * 6, (random(`ar-y-${F}`) - 0.5) * 6] : [0, 0])}>
          {moon({ earth: { at: [-34, 30, -160], r: 13 } })}
          <pointLight position={[0, yA, 1]} color="#FFD98A" intensity={130 * rip} distance={40} decay={1.7} />
          <Casts>
            <group position={S}>{HR("sentry", { pose, mood: "angry", glow: 0.6 + 0.4 * u(C.ripped, C.half) })}</group>
          </Casts>
          <Flare at={[S[0], yA, -0.6]} size={2 + 5 * rip} color="#FFE2A0" power={3} k={Math.min(0.9, 1.6 * rip)} />
          <Impact frame={f2} start={C.half} at={[S[0], yA, 0.0]} size={1.35} color={SUN} life={13} rays={18} sparks={14} />
          <Casts>
            {halfOf(-1)}
            {halfOf(1)}
          </Casts>
          {torn
            ? Array.from({ length: 16 }, (_, i) => {
                const r = (k: string) => random(`ich-${k}-${i}`);
                const t = (F - C.half) / 30;
                const vx = (r("x") - 0.5) * 3.2;
                return <Flare key={i} at={[S[0] + vx * t, yA + (0.8 + 1.4 * r("y")) * t - 2.6 * t * t, 0.4]} size={0.12 + 0.2 * r("s")} color="#FFD23C" power={4} k={Math.max(0, 1 - t * 0.9)} />;
              })
            : null}
          {dustRing(C.half + 1, 9, 34, 0, 0)}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.36} seed={f2} color="#FFFFFF" inner={500} count={22} thickness={1.4} opacity={0.7 * hit(C.half, 7)} />
        <ActionWord text="RRRIP!" x={w * 0.5} y={h * 0.14} start={C.half} duration={18} size={210} rotate={-6} color={SUN} />
        {words("ares", C.back, ["ripped", "half"])}
      </>
    );
  };

  // ============================================================ "Blow the Sentry apart, and he puts himself back together"
  const backShot = () => {
    const p = u(C.back, C.void);
    const A: V3 = [-2.2, 1.9, 0];
    const B: V3 = [2.2, 2.3, 0];
    const fire0 = C.back + 7;
    const firing = F >= fire0 && F < C.apart + 2;
    const sPose = keyed(F, [[C.back, FLY.hover], [fire0 - 3, mixPose(FLY.hover, FLY.recoil, 0.25), "io"], [fire0 + 2, mixPose(FLY.hover, FLY.wind, 0.3), "snap"], [C.apart + 4, mixPose(FLY.hover, FLY.wind, 0.3)], [C.puts, FLY.hover, "io"], [C.together + 3, mixPose(FLY.hover, FLY.recoil, 0.35), "snap"], [C.void, FLY.hover, "io"]]);
    const eyeL = heroJoints("superman", sPose).head(solid ? EYE3D[0] : HERO_EYE_SIDE[0], solid ? EYE3D[1] : HERO_EYE_SIDE[1]);
    const eye: [number, number] = [A[0] + eyeL[0], A[1] + eyeL[1]];
    const JB = heroJoints("sentry", FLY.hover);
    const chest: [number, number] = [B[0] - JB.chest[0], B[1] + JB.chest[1]];
    const reach = clamp01((F - fire0) / 3);
    const tipB: [number, number] = [lerp(eye[0], chest[0], reach), lerp(eye[1], chest[1], reach)];
    const gone = F >= C.apart && F < C.together;
    const pop = spr(F, fps, C.together, { damping: 9, stiffness: 200, mass: 0.6 });
    const out = F >= C.apart ? 1 - Math.exp(-(F - C.apart) / 4.5) : 0;
    const home = smooth01((F - C.puts) / (C.together - C.puts)) ** 2;
    const bPose = F < C.apart ? mixPose(FLY.hover, FLY.recoil, 0.4 * reach) : FLY.hover;
    const cam = orb([lerp(0, 0.35, u(C.apart, C.together)), 3.5, 0], lerp(-8, 7, p), lerp(12.8, 11.8, p), lerp(1.9, 2.5, p), 50, lerp(-3, 2, p));
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 9, k: 1.4, far: 0.3 }} flash={0.6 * hit(C.apart, 5) + 0.4 * hit(C.together, 5)} flashColor="#FFE9B0" shake={addShake(shake(F, C.apart, { amp: 20, dur: 14, seed: "bk" }), shake(F, C.together, { amp: 9, dur: 9, seed: "bt" }), firing ? [(random(`hv-x-${F}`) - 0.5) * 5, (random(`hv-y-${F}`) - 0.5) * 5] : [0, 0])}>
          {moon({ earth: { at: [-6, 66, -160], r: 16 } })}
          <Casts>
            <group position={A}>{HR("superman", { pose: sPose, mood: F >= C.together ? "wide" : "angry", glow: firing ? 1 : 0.5 + 0.34 * u(fire0 - 6, fire0), wind: 0.15 })}</group>
          </Casts>
          {!gone ? (
            <Casts>
              <group position={[B[0] + (firing ? 0.03 * Math.sin(F * 2.3) : 0), B[1], B[2]]} scale={F >= C.together ? 0.75 + 0.25 * pop : 1}>
                {HR("sentry", { pose: bPose, facing: -1, mood: F >= C.together ? "smirk" : "angry", glow: F >= C.together ? 1 : 0.6, wind: 0.15 })}
              </group>
            </Casts>
          ) : null}
          {firing ? (
            <>
              <HeatBeam frame={F} from={eye} to={tipB} z={0.14} width={0.24} hitting={reach >= 1} />
              <pointLight position={[tipB[0], tipB[1], 1]} color={HEAT} intensity={40} distance={30} decay={1.7} />
            </>
          ) : null}
          {F >= fire0 - 6 && F < fire0 ? <Flare at={[eye[0], eye[1], 0.2]} size={0.3 + 1.1 * u(fire0 - 6, fire0)} color={HEAT} power={4} k={0.8 * u(fire0 - 6, fire0)} /> : null}
          <Impact frame={f2} start={C.apart} at={[B[0], B[1] + 1.6, -0.3]} size={1.45} color={SUN} hot="#FFE27A" life={13} rays={22} sparks={18} ring />
          <AirRing frame={F} start={C.together - 1} at={[B[0], B[1] + 1.6, -0.3]} size={3.4} life={14} />
          {gone ? (
            <>
              <Flare at={[B[0], B[1] + 1.6, -0.4]} size={2.5 + 3 * out * (1 - home) + 3 * home} color="#FFD23C" power={2} k={0.35 + 0.4 * home} />
              {Array.from({ length: 84 }, (_, i) => {
                const r = (k: string) => random(`sh-${k}-${i}`);
                const hx = (r("hx") - 0.5) * 0.9;
                const hy = 0.2 + r("hy") * 2.8;
                const a = r("a") * Math.PI * 2;
                const dist = (1.1 + 3.3 * r("d")) * out;
                const swirl = Math.sin(home * 5 + i) * 0.5 * home * (1 - home) * 4;
                const x = B[0] + lerp(hx + Math.cos(a) * dist, hx, home) + swirl * 0.4;
                const y = B[1] + lerp(hy + Math.sin(a) * dist * 0.9 + 0.3 * out, hy, home) + swirl * 0.25;
                // each piece is a shard of light: long while it flies, short while it hangs, long again on the way home
                const fast = Math.max(1 - out, home * (1 - home) * 4);
                const len = (0.16 + 0.3 * r("s")) * (1 + 2.2 * fast);
                const wd = (0.05 + 0.07 * r("q")) * (1 - 0.3 * home);
                const col = i % 5 === 0 ? "#3A64D8" : i % 3 === 0 ? "#FFE27A" : "#F2C230";
                return (
                  <React.Fragment key={i}>
                    <Shard at={[x, y, 0.05 + 0.3 * (r("z") - 0.5)]} angle={a + 0.25 * Math.sin(F * 0.2 * (r("w") - 0.5) + i) * (1 - fast)} length={len} width={wd} color={col} core={i % 5 === 0 ? "#BFD0FF" : "#FFFFFF"} />
                    {i % 7 === 0 ? <Flare at={[x, y, 0.3]} size={0.5 + 0.5 * r("f")} color="#FFD23C" power={3} k={0.5} /> : null}
                  </React.Fragment>
                );
              })}
            </>
          ) : null}
          <Flare at={[B[0], B[1] + 1.6, 0.4]} size={5} color="#FFE2A0" power={3} k={0.8 * hit(C.together, 5)} />
          {dustRing(C.apart + 1, 9, 34, B[0], 0)}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.42} seed={f2} color="#FFFFFF" inner={520} count={20} thickness={1.3} opacity={0.6 * hit(C.apart, 7)} />
        {words("back", C.void, ["apart", "together"])}
      </>
    );
  };

  // ============================================================ "But Superman doesn't have the Void hiding inside him"
  const voidA = () => {
    const p = u(C.void, C.voidWord);
    const at: V3 = [0, 1.8, 0];
    const eye = at[1] + eyeY("superman");
    const pose = keyed(F, [[C.void, FRONT.proud], [C.doesnt - 4, FRONT.proud], [C.doesnt + 5, FRONT.hover, "io"]]);
    const cam: CameraShot = { position: [lerp(1.3, 0.5, p), eye - 0.9, lerp(6.6, 5.4, p)], lookAt: [0, eye - 0.8, 0], fov: 45, roll: lerp(2, -1, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 13, k: 1.8, far: 0.5 }}>
          {moon({ earth: { at: [-17, eye + 20, -150], r: 17 } })}
          <Casts>
            <group position={at}>{HR("superman", { pose, mood: "neutral", glow: 0.5, head: track(F, [[C.doesnt - 2, 0], [C.doesnt + 6, -5, "io"]]) })}</group>
          </Casts>
        </CineStage>
        {words("void", C.voidWord - 2, ["doesn't"])}
      </>
    );
  };
  const voidB = () => {
    const t0 = C.voidWord - 2;
    const p = u(t0, C.so);
    const at: V3 = [0, 1.7, 0];
    const rise = spr(F, fps, t0, { damping: 13, stiffness: 70, mass: 1 });
    const lash = spr(F, fps, C.inside - 2, { damping: 9, stiffness: 150, mass: 0.7 });
    const pose = keyed(F, [[t0, FRONT.hover], [C.inside - 6, mixPose(FRONT.hover, FRONT.cower, 0.35), "io"], [C.inside + 3, FRONT.cower, "back"]]);
    const cam: CameraShot = { position: [lerp(-1.2, 0.4, p), lerp(1.2, 1.5, p), lerp(10.6, 8.8, p)], lookAt: [0, lerp(4.4, 5.2, p), -0.8], fov: 52, roll: lerp(-4, 2, p) };
    const VS = 2.25;
    return (
      <>
        <CineStage {...stage} exposure={lerp(0.95, 0.66, rise)} saturation={0.92} shadowTint="#3A1A80" camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 9, k: 1.4, far: 0.3 }} flash={0.3 * hit(C.voidWord, 5)} flashColor="#8A5AFF" shake={shake(F, C.voidWord, { amp: 14, dur: 12, seed: "vd" })}>
          {moon({ sunPower: lerp(5, 2.8, rise), fill: lerp(1, 0.5, rise), earth: { at: [22, 36, -160], r: 9 } })}
          <pointLight position={[0, 5, 1]} color="#7A4AE0" intensity={45 * rise} distance={32} decay={1.6} />
          <VoidShadow frame={f2} fps={fps} position={[0, 0, -1.5]} scale={VS} rise={rise} lash={lash} rim="#7A4AE0" />
          {[-1, 1].map((sd) => (
            <Flare key={sd} at={[sd * 0.32 * VS, 3.4 * rise * VS, -1.5 + 0.38 * VS + 0.25]} size={1.5} color="#FF2A3A" power={4} k={0.7 * rise} />
          ))}
          <Casts>
            <group position={at}>{HR("sentry", { pose, mood: F < C.inside ? "wide" : "sad", glow: 0.4 })}</group>
          </Casts>
        </CineStage>
        <WordCaptions words={W("void", 3)} end={C.so} emphasis={["void"]} y={CAP_Y} highlight="#B38CFF" />
      </>
    );
  };

  // ============================================================ "So who wins? Honestly... it's not even close." Then straight back into the opening blow.
  const endShot = () => {
    const t1 = C.close - 17;
    const t2 = C.close;
    const backAt = (f: number) => track(f, [[C.so, 2.7], [t1, 2.7], [t2, 3.0, "io"], [C.end, 0.02, "in"]]);
    const back = backAt(F);
    const trail = F > t2 ? Math.max(-1, Math.min(0, (backAt(F) - backAt(F - 1)) * 4)) : 0;
    const up = track(F, [[t1, 1], [t2 - 2, 0, "io"]]);
    const pose = keyed(F, [[C.so, FLY.hover], [t1, FLY.hover], [t2 - 2, FLY.wind, "io"], [C.end - 3, FLY.punch, "in"]]);
    const wind = track(F, [[C.so, 0.15], [t2, 0.1], [C.end, 0.3]]);
    const p = u(C.so, C.end);
    const q = u(t1 - 8, C.end); // the camera settles into the first frame of the video
    const R = lerp(lerp(12.8, 11.8, p), 10.0, q);
    const cam = orb([CLASH[0] - 0.3, CLASH[1] - 0.25, 0], lerp(lerp(10, 3, p), -7, q), R, lerp(2.7, 2.0, q), 50, lerp(3, -4, q));
    const rush = u(t2, C.end);
    const o = (sd: number) => ({ pose, back: back + (F < t1 ? 0.04 * Math.sin(F * 0.12 + sd) : 0), up, wind: wind + 0.05 * Math.sin(f2 * 0.6 + sd), trail, mood: "angry" as FaceMood });
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: R, blur: 11, k: 1.5, far: 0.36 }} shake={F >= t2 ? [(random(`en-x-${F}`) - 0.5) * 8 * rush, (random(`en-y-${F}`) - 0.5) * 8 * rush] : [0, 0]}>
          {moon({ earth: { at: [-11, 70, -160], r: 19 } })}
          {flierAt("superman", -1, { ...o(-1), glow: 0.5 + 0.5 * u(t1, t2) })}
          {flierAt("sentry", 1, { ...o(1), glow: 0.6 + 0.4 * u(t1, t2) })}
          <Flare at={[CLASH[0], CLASH[1], -0.35]} size={1 + 3 * rush} color="#FFE2A0" power={3} k={0.7 * u(C.end - 6, C.end)} />
          {dustRing(t2, 6, 26, 0, 0.6)}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.44} seed={f2} color="#FFFFFF" inner={470} count={20} thickness={1.3} opacity={0.12 + 0.6 * rush} />
        <Caption lines={["SO *WHO WINS?*"]} start={C.so} end={C.honestly} y={CAP_Y} size={150} highlight={SUN} />
        <WordCaptions words={W("end", 3)} end={C.end + 2} emphasis={["close"]} y={CAP_Y} highlight={SUN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: cutB, render: hookB },
    { from: C.suns, push: "left", render: sunsShot },
    { from: C.one, push: "up", render: oneShot },
    { from: C.bench, push: "left", render: benchShot },
    { from: C.ares, push: "up", render: aresShot },
    { from: C.back, push: "left", render: backShot },
    { from: C.void, push: "up", render: voidA },
    { from: C.voidWord - 2, render: voidB },
    { from: C.so, push: "left", render: endShot },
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
      {audio && !thumb ? <Audio src={staticFile("audio/superman/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
