import React from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { moonHeight, MoonSet, MoonSetProps } from "../comic3d/env/MoonSet";
import { Ribbon } from "../comic3d/InkShape";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { ComicPalette, spideyPalette } from "../comic3d/palette";
import { ellipse } from "../comic3d/shapes";
import { addShake, boilStep, clamp01, lerp, onTwos, shake, smooth01, spr } from "../comic3d/timing";
import timeline from "../data/superman.timeline.json";
import { keyed, track } from "./armyPoses";
import { Burst } from "./fx";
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
const AirRing: React.FC<{ frame: number; start: number; at: V3; size?: number; color?: string; life?: number }> = ({ frame, start, at, size = 3, color = "#FFFFFF", life = 14 }) => {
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

export const SupermanSentry: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  const stage = { sky: "#01020A", exposure: 1.0, bloom: 0.6, bloomRadius: 0.7 };
  const CAP_Y = 0.75;
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} shadowColor={P.shadow} name={who} {...p} />;
  // The fight is on the Moon: the Earth hangs behind them, the sun is low behind and to the left.
  const moon = (o: Partial<MoonSetProps> = {}) => <MoonSet frame={F} {...o} />;
  /** A ring of dust thrown out along the ground by a shock overhead. */
  const dustRing = (start: number, size: number, life = 34) => {
    const q = (F - start) / life;
    if (q < 0 || q > 1) return null;
    const e = 1 - (1 - q) ** 2.4;
    return Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2 + random(`dr-a-${start}-${i}`) * 0.3;
      const r = size * e * (0.82 + 0.3 * random(`dr-r-${start}-${i}`));
      const x = Math.cos(a) * r;
      const z = 0.6 + Math.sin(a) * r * 0.8;
      return <Puff key={`${start}-${i}`} at={[x, moonHeight(x, z) + 0.25 + e * (0.5 + 0.9 * random(`dr-y-${start}-${i}`)), z]} size={(1.1 + 1.6 * random(`dr-s-${start}-${i}`)) * (0.5 + e)} color={i % 3 ? "#CFC6B8" : "#9E968A"} k={0.5 * (1 - q) ** 1.3} />;
    });
  };

  // ============================================================ HOOK
  // A: frame 0 is the two fists meeting in the air over the city. They push, the blast throws them apart.
  const CLASH: V3 = [0, 4.3, 0];
  const SLOPE = 60; // the line they fly along, degrees above the horizontal
  const tApart = C.sentryH;
  const cutB = C.somebody;
  /** One flier: `side` -1 comes up from the lower left, +1 dives from the upper right. */
  const flier = (who: HeroWho, sd: 1 | -1, glow: number) => {
    const pose: Pose = keyed(F, [[-1, FLY.punch], [3, FLY.press, "snap"], [tApart - 5, FLY.press], [tApart - 1, mixPose(FLY.press, FLY.wind, 0.5), "out"], [tApart + 3, FLY.recoil, "snap"], [tApart + 9, FLY.recoil], [cutB + 4, FLY.hover, "io"]]);
    // how far along the line from the clash the fist is, and how far the body has turned upright
    const back = track(F, [[-1, 0.0], [3, 0.03], [tApart - 1, 0.03], [tApart + 8, 2.3, "out"], [cutB + 10, 2.7]]);
    const up = track(F, [[0, 0], [tApart, 0], [tApart + 12, 1, "out"]]);
    const fly = sd < 0 ? -(90 - SLOPE) : 90 + SLOPE; // the body's turn while flying
    const turn = lerp(fly, 0, up); // both swing their feet under them to come upright
    const J = heroJoints(who, pose);
    const tip: [number, number] = [sd < 0 ? J.armR.tip[0] : -J.armR.tip[0], J.armR.tip[1]];
    const push = F < tApart ? Math.sin(F * 1.7 + (sd < 0 ? 0 : 2)) * 0.02 : 0;
    const d: [number, number] = [Math.cos(SLOPE * DEG), Math.sin(SLOPE * DEG)];
    // while they press, the fist sits on the clash point; once thrown back, the body's middle rides the line
    const r = rot(tip, turn);
    const mid = rot([0, 1.5 * J.h], turn);
    const k = clamp01(back / 0.6);
    const gx = CLASH[0] - lerp(r[0], mid[0], k) + sd * (back + push) * d[0];
    const gy = CLASH[1] - lerp(r[1], mid[1], k) + sd * (back + push) * d[1];
    const wind = track(F, [[0, 0.18], [tApart, 0.22], [tApart + 3, 0.0], [tApart + 10, 0.5, "out"], [cutB + 8, 0.15]]);
    return (
      <Casts key={who}>
        <group position={[gx, gy, sd < 0 ? 0.05 : 0]} rotation={[0, 0, turn * DEG]}>
          {HR(who, { pose, facing: sd < 0 ? 1 : -1, glow, wind: wind + 0.05 * Math.sin(f2 * 0.6 + sd), mood: F >= tApart && F < tApart + 9 ? "wide" : "angry" })}
        </group>
      </Casts>
    );
  };
  const hookA = () => {
    const p = u(0, cutB);
    const R = lerp(10.0, 9.5, p);
    const cam = orb([CLASH[0] - 0.3, CLASH[1] - 0.25, 0], lerp(-7, 5, p), R, lerp(2.0, 2.7, p), 50, lerp(-4, 2, p));
    const spark = 5 * Math.floor(F / 5);
    const glare = 0.28 * hit(0, 5) + 1.0 * hit(tApart, 6) + (F < tApart ? 0.09 + 0.04 * Math.sin(F * 2.1) : 0);
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: R, blur: 11, k: 1.5, far: 0.36 }} flash={0.3 * hit(0, 4) + 0.6 * hit(tApart, 5)} flashColor="#FFF0C8" impact={impactAt(tApart)} shake={addShake(shake(F, 0, { amp: 16, dur: 10, seed: "c0" }), shake(F, tApart, { amp: 18, dur: 12, seed: "c1" }), F < tApart ? [(random(`pr-x-${F}`) - 0.5) * 5, (random(`pr-y-${F}`) - 0.5) * 5] : [0, 0])}>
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
          <Burst frame={f2} fps={fps} start={-3} at={[CLASH[0], CLASH[1], -0.5]} size={0.95} color={SUN} life={14} />
          {F >= 6 && F < tApart ? <Burst frame={f2} fps={fps} start={spark} at={[CLASH[0], CLASH[1], 0.3]} size={0.5} color={SUN} life={6} /> : null}
          <Burst frame={f2} fps={fps} start={tApart} at={[CLASH[0], CLASH[1], -0.5]} size={1.25} color={SUN} life={12} />
          <Flare at={[CLASH[0], CLASH[1], -0.35]} size={1.6 + 3.2 * glare} color="#FFE2A0" power={3} k={Math.min(0.9, Math.max(0, 2.4 * (glare - 0.07)))} />
          <AirRing frame={F} start={-2} at={[CLASH[0], CLASH[1], -0.2]} size={4.2} life={16} />
          <AirRing frame={F} start={tApart} at={[CLASH[0], CLASH[1], -0.2]} size={5.5} life={18} />
          {dustRing(-4, 7)}
          {dustRing(tApart + 1, 11)}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.44} seed={f2} color="#FFFFFF" inner={470} count={20} thickness={1.3} opacity={0.12 + 0.5 * hit(0, 6) + 0.5 * hit(tApart, 6)} />
        <Caption lines={["SUPERMAN", "*VS THE SENTRY*"]} start={-12} end={cutB} y={CAP_Y} size={124} highlight={SUN} />
      </>
    );
  };
  // B: a split panel, eye to eye. On "lose" both pairs of eyes light up.
  const hookB = () => {
    const p = u(cutB, C.suns);
    const fire = spr(F, fps, C.lose - 2, { damping: 11, stiffness: 200, mass: 0.6 });
    const close = (who: HeroWho, sd: 1 | -1) => {
      const at: V3 = [sd * 0.2, 2.2, -1];
      const eye = at[1] + 2.42 * (who === "superman" ? 1.08 : 1.07);
      const cam: CameraShot = { position: [sd * lerp(-0.9, -0.3, p), eye - 0.25, lerp(3.4, 2.9, p)], lookAt: [at[0], eye - 0.12, at[2]], fov: 40, roll: sd * lerp(4, 1.5, p) };
      return (
        <CineStage {...stage} camera={cam} lens={{ focus: cam.position[2] - at[2], blur: 15, k: 2.0, far: 0.8 }} flash={0.3 * hit(C.lose, 5)} flashColor={who === "superman" ? HEAT : SUN} shake={shake(F, C.lose, { amp: 10, dur: 9, seed: `l${sd}` })}>
          {moon(who === "superman" ? { earth: { at: [-5, eye + 13, -150], r: 18 } } : { earth: false, sunDisc: { at: [9, eye + 15, -150], size: 0.8 } })}
          <group position={at}>{HR(who, { pose: FRONT.hover, head: sd * -3, mood: "angry", glow: 0.5 + 0.5 * fire })}</group>
          <Flare at={[at[0], eye - 0.02, at[2] + 0.3]} size={1.0} color={who === "superman" ? HEAT : SUN} power={2.5} k={0.4 * fire} />
        </CineStage>
      );
    };
    return (
      <>
        {F < cutB + 9 ? hookA() : null}
        <SplitPanel start={cutB} background="transparent" top={close("superman", -1)} bottom={close("sentry", 1)} topShift={-h * 0.21} bottomShift={h * 0.2} />
        <WordCaptions words={W("hook", 4)} end={C.suns} emphasis={["favorite", "lose"]} y={0.5} highlight={SUN} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hookA },
    { from: cutB, render: hookB },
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
      {audio ? <Audio src={staticFile("audio/superman/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
