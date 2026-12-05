import React from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FaceMood } from "../characters/face";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { roadY, WarZone, WarZoneProps } from "../comic3d/env/WarZone";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { addShake, boilStep, clamp01, lerp, onTwos, shake, smooth01 } from "../comic3d/timing";
import timeline from "../data/hulk.timeline.json";
import { keyed, track } from "./armyPoses";
import { Burst } from "./fx";
import { HULK } from "./hulkPoses";
import { AirRing } from "./SupermanSentry";
import { FLY } from "./supermanPoses";

// ------------------------------------------------------------------ timing (all from the voiceover)
type Line = (typeof timeline.lines)[number];
const L = Object.fromEntries(timeline.lines.map((l) => [l.id, l])) as Record<string, Line>;
const W = (id: string, a = 0, b?: number) => L[id].words.slice(a, b);
const C = timeline.cues;
export const HULK_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const DEG = Math.PI / 180;
const SUN = "#FFD23C";
const GAMMA = "#9BF04A";
/** The Hulk is drawn bigger than everyone else. */
const HS = 1.14;

/** Camera on a circle round a point. */
const orb = (c: V3, deg: number, R: number, y: number, fov = 50, roll = 0): CameraShot => ({ position: [c[0] + Math.sin(deg * DEG) * R, y, c[2] + Math.cos(deg * DEG) * R], lookAt: c, fov, roll });
const rot = (q: [number, number], deg: number): [number, number] => [q[0] * Math.cos(deg * DEG) - q[1] * Math.sin(deg * DEG), q[0] * Math.sin(deg * DEG) + q[1] * Math.cos(deg * DEG)];

export const HulkSentry: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const impactAt = (t: number) => F >= t && F < t + 2;
  // Manhattan at night, burning: cool moonlight from the front left, fire behind.
  const stage = { sky: "#060A18", fog: [46, 230] as [number, number], fogColor: "#241824", exposure: 1.05, bloom: 0.62, bloomRadius: 0.7, shadowTint: "#20306E" };
  const CAP_Y = 0.76;
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} {...p} />;
  const zone = (o: Partial<WarZoneProps> = {}) => <WarZone frame={F} {...o} />;
  /** A ring of dust thrown out along the road by a blow. */
  const dustRing = (start: number, size: number, life = 34, cx = 0, cz = 0.4) => {
    const q = (F - start) / life;
    if (q < 0 || q > 1) return null;
    const e = 1 - (1 - q) ** 2.4;
    return Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * Math.PI * 2 + random(`dr-a-${start}-${i}`) * 0.3;
      const r = size * e * (0.82 + 0.3 * random(`dr-r-${start}-${i}`));
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r * 0.8;
      return <Puff key={`${start}-${i}`} at={[x, roadY(x, z) + 0.25 + e * (0.5 + 0.9 * random(`dr-y-${start}-${i}`)), z]} size={(1.1 + 1.6 * random(`dr-s-${start}-${i}`)) * (0.5 + e)} color={i % 3 ? "#8A8078" : "#5E5650"} k={0.5 * (1 - q) ** 1.3} />;
    });
  };
  const words = (id: string, end: number, emphasis: string[], size = 124, maxWords = 3, from = 0) => <WordCaptions words={W(id, from)} end={end} emphasis={emphasis} y={CAP_Y} highlight={GAMMA} size={size} maxWords={maxWords} />;

  // ============================================================ HOOK
  // A: frame 0 is the Hulk's fist meeting the Sentry's, the Hulk planted in the broken road, the Sentry diving in.
  const SLOPE = 48; // the line the Sentry dives along, degrees above the horizontal
  const HX = -1.25;
  const JP = heroJoints("hulk", HULK.press);
  const CLASH: V3 = [HX + JP.armR.tip[0] * HS, roadY(HX, 0) + JP.armR.tip[1] * HS, 0];
  const t1 = C.sentryH; // thrown apart
  const t2 = C.fought + 8; // they meet again
  const cutB = C.neither;
  const hulkA = () => {
    const pose: Pose = keyed(F, [[-1, HULK.upper], [3, HULK.press, "snap"], [t1 - 3, HULK.press], [t1 + 1, HULK.recoil, "snap"], [C.fought - 5, HULK.recoil], [C.fought + 2, HULK.wind, "io"], [t2, HULK.upper, "snap"], [t2 + 4, HULK.press, "out"]]);
    const skid = track(F, [[t1, 0], [t1 + 8, 1.25, "out"], [C.fought, 1.3], [t2, 0, "in"]]);
    const J = heroJoints("hulk", pose);
    const lock = F < t1 || F >= t2 ? 1 : 0; // while the fists are together the fist stays on the clash point
    const x = lock ? CLASH[0] - J.armR.tip[0] * HS + (F < t1 ? Math.sin(F * 1.7) * 0.02 : 0) : HX - skid;
    return (
      <Casts key="hulk">
        <group position={[x, roadY(x, 0), 0.05]}>{HR("hulk", { pose, scale: HS, mood: "angry", glow: 0.5 })}</group>
      </Casts>
    );
  };
  const sentryA = () => {
    const pose: Pose = keyed(F, [[-1, FLY.punch], [3, FLY.press, "snap"], [t1 - 3, FLY.press], [t1 + 2, FLY.recoil, "snap"], [C.fought - 4, FLY.hover, "io"], [C.fought + 2, FLY.wind, "io"], [t2 - 1, FLY.punch, "in"], [t2 + 4, FLY.press, "out"]]);
    const back = track(F, [[-1, 0], [3, 0.03], [t1 - 1, 0.03], [t1 + 8, 2.5, "out"], [C.fought + 1, 2.8], [t2, 0.03, "in"]]) + (F < t1 ? Math.sin(F * 1.7 + 2) * 0.02 : 0);
    const up = track(F, [[t1, 0], [t1 + 9, 0.7, "out"], [C.fought, 0.6], [t2 - 3, 0, "io"]]);
    const wind = track(F, [[0, 0.2], [t1, 0.22], [t1 + 3, 0], [t1 + 10, 0.5, "out"], [C.fought, 0.15], [t2, 0.35]]) + 0.05 * Math.sin(f2 * 0.6);
    const turn = lerp(90 + SLOPE, 0, up);
    const J = heroJoints("sentry", pose);
    const tip: [number, number] = [-J.armR.tip[0], J.armR.tip[1]];
    const d: [number, number] = [Math.cos(SLOPE * DEG), Math.sin(SLOPE * DEG)];
    const r = rot(tip, turn);
    const mid = rot([0, 1.5 * J.h], turn);
    const k = clamp01(back / 2.2);
    const gx = CLASH[0] - lerp(r[0], mid[0], k) + back * d[0];
    const gy = CLASH[1] - lerp(r[1], mid[1], k) + back * d[1];
    return (
      <Casts key="sentry">
        <group position={[gx, gy, 0]} rotation={[0, 0, turn * DEG]}>
          {HR("sentry", { pose, facing: -1, glow: 0.7 + 0.3 * Math.sin(F * 0.5), wind, mood: F >= t1 && F < t1 + 9 ? "wide" : ("angry" as FaceMood) })}
        </group>
      </Casts>
    );
  };
  const hookA = () => {
    const p = u(0, cutB);
    const R = lerp(12.2, 11.2, p);
    const cam = orb([CLASH[0] - 0.75, CLASH[1] - 1.15, 0], lerp(-11, 7, p), R, lerp(1.0, 1.7, p), 50, lerp(-4, 2, p));
    const spark = 5 * Math.floor(F / 5);
    const glare = 0.2 * hit(0, 4) + 0.9 * hit(t1, 6) + 1.0 * hit(t2, 6) + (F < t1 ? 0.09 + 0.04 * Math.sin(F * 2.1) : 0);
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: R, blur: 10, k: 1.4, far: 0.34 }} flash={0.25 * hit(0, 4) + 0.5 * hit(t1, 5) + 0.6 * hit(t2, 5)} flashColor="#FFF0C8" impact={impactAt(t2)} shake={addShake(shake(F, 0, { amp: 16, dur: 10, seed: "h0" }), shake(F, t1, { amp: 18, dur: 12, seed: "h1" }), shake(F, t2, { amp: 20, dur: 12, seed: "h2" }), F < t1 ? [(random(`pr-x-${F}`) - 0.5) * 5, (random(`pr-y-${F}`) - 0.5) * 5] : [0, 0])}>
          {zone()}
          <pointLight position={[CLASH[0], CLASH[1], 1.0]} color="#FFD98A" intensity={110 * glare} distance={46} decay={1.7} />
          {hulkA()}
          {sentryA()}
          {F < t1
            ? [0, 1, 2].map((i) => {
                const a = random(`bz-a-${f2}-${i}`) * Math.PI * 2;
                return <Bolt3D key={i} seed={`${f2}-${i}`} from={[CLASH[0], CLASH[1], 0.2]} to={[CLASH[0] + Math.cos(a) * 1.5, CLASH[1] + Math.sin(a) * 1.5, 0.3]} color={i % 2 ? SUN : "#FFFFFF"} radius={0.035} segments={6} jag={0.16} outlineWidth={0.016} />;
              })
            : null}
          <Burst frame={f2} fps={fps} start={-3} at={[CLASH[0], CLASH[1], -0.5]} size={0.7} color={SUN} life={14} />
          {F >= 6 && F < t1 ? <Burst frame={f2} fps={fps} start={spark} at={[CLASH[0], CLASH[1], 0.3]} size={0.5} color={SUN} life={6} /> : null}
          <Burst frame={f2} fps={fps} start={t1} at={[CLASH[0], CLASH[1], -0.5]} size={1.2} color={SUN} life={12} />
          <Burst frame={f2} fps={fps} start={t2} at={[CLASH[0], CLASH[1], -0.5]} size={1.35} color={GAMMA} life={12} />
          <Flare at={[CLASH[0], CLASH[1], -0.35]} size={1.6 + 3.2 * glare} color="#FFE2A0" power={3} k={Math.min(0.9, Math.max(0, 2.4 * (glare - 0.07)))} />
          <AirRing frame={F} start={t1} at={[CLASH[0], CLASH[1], -0.2]} size={5.5} life={18} />
          <AirRing frame={F} start={t2} at={[CLASH[0], CLASH[1], -0.2]} size={6} life={18} color={GAMMA} />
          {dustRing(-4, 7)}
          {dustRing(t1 + 1, 10)}
          {dustRing(t2 + 1, 12)}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.42} seed={f2} color="#FFFFFF" inner={470} count={20} thickness={1.3} opacity={0.12 + 0.5 * hit(0, 6) + 0.5 * hit(t1, 6) + 0.5 * hit(t2, 6)} />
        {F < C.fought - 1 ? <Caption lines={["THE HULK", "*VS THE SENTRY*"]} start={-12} end={C.fought - 1} y={CAP_Y} size={124} highlight={GAMMA} /> : words("hook", cutB, ["fought"], 124, 2, 5)}
      </>
    );
  };

  // B: the dust settles on the two of them, spent. On "standing" they both go down.
  const hookB = () => {
    const p = u(cutB, C.beaten);
    const tF = C.standing - 2;
    const down = (who: HeroWho, at: V3, sd: 1 | -1, sc: number, late = 0) => {
      const k = track(F, [[tF + late, 0], [tF + late + 9, 1, "in"]]);
      const pose: Pose = keyed(F, [[cutB, HULK.stagger], [cutB + 14, mixPose(HULK.stagger, HULK.kneel, 0.25), "io"], [tF + late - 6, mixPose(HULK.stagger, HULK.kneel, 0.4), "io"], [tF + late + 8, HULK.prone, "in"]]);
      const sway = 2.5 * Math.sin(F * 0.16 + sd);
      const J = heroJoints(who, pose);
      return (
        <Casts key={who}>
          <group position={[at[0], roadY(at[0], at[2]) + k * 0.34 * J.h * sc, at[2]]} rotation={[0, 0, -sd * (k * 86 + (1 - k) * sway) * DEG]}>
            {HR(who, { pose, facing: sd, scale: sc, mood: "sad", glow: who === "sentry" ? 0.5 * (1 - u(cutB, tF)) : 0.3 })}
          </group>
        </Casts>
      );
    };
    const cam: CameraShot = { position: [lerp(-0.3, 0.4, p), lerp(4.0, 3.5, p), lerp(10.8, 9.6, p)], lookAt: [0.1, lerp(1.9, 1.2, p), -1.5], fov: 50, roll: lerp(2, -2, p) };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 10, blur: 9, k: 1.3, far: 0.34 }} flash={0.5 * hit(cutB, 6)} flashColor="#FFF0C8" shake={addShake(shake(F, tF + 8, { amp: 12, dur: 10, seed: "f1" }), shake(F, tF + 13, { amp: 9, dur: 10, seed: "f2" }))}>
          {zone()}
          {down("hulk", [-1.7, 0, 1.2], 1, HS)}
          {down("sentry", [2.3, 0, -4.2], -1, 1, 5)}
          {/* the dust of the last blow still hanging, and what they kick up going down */}
          {Array.from({ length: 16 }, (_, i) => {
            const a = random(`hd-a-${i}`);
            const q = clamp01((F - cutB) / 60);
            return <Puff key={i} at={[(a - 0.5) * 11, 0.6 + 2.6 * random(`hd-y-${i}`) + q * 0.8, 3 - random(`hd-z-${i}`) * 9]} size={2.6 + 3 * random(`hd-s-${i}`) + q * 2} color="#7A7068" k={0.26 * (1 - q) ** 1.2} />;
          })}
          {dustRing(tF + 8, 4.5, 30, 0.4, 1.2)}
          {dustRing(tF + 13, 4, 30, 0.6, -4.2)}
        </CineStage>
        {words("hook", C.beaten, ["neither", "standing"], 124, 2, 5)}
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
      {audio ? <Audio src={staticFile("audio/hulk/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
