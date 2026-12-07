import React, { useMemo } from "react";
import { AbsoluteFill, Audio, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { FaceMood } from "../characters/face";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { EYE3D, has3D, Hero3D } from "../characters/Hero3D";
import { Casts, CineStage, Clip, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Earth, moonHeight, MoonSet, MoonSetProps, SunDisc } from "../comic3d/env/MoonSet";
import { getFlatMaterial } from "../comic3d/materials";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { InkShape, Ribbon } from "../comic3d/InkShape";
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
import { CHASE, FIGHT, Fighter, fighters, fightCam, HITS, LOCK, lockAt, MEET } from "./supermanFight";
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

/**
 * The day count over the bench press, in Superman's colours: a slanted red plate with a navy ink edge, "DAY" in
 * yellow, the number big in white, and five little worlds that fill in one by one. Each new day knocks it in.
 */
const NAVY = "#0E1440";
export const DayCounter: React.FC<{ day: number; dayStart: number; start: number; end: number; x: number; y: number; total?: number }> = ({ day, dayStart, start, end, x, y, total = 5 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < start || frame >= end) return null;
  const inS = spring({ frame: frame - start, fps, config: { damping: 11, stiffness: 200, mass: 0.7 } });
  const hitS = spring({ frame: frame - dayStart, fps, config: { damping: 8, stiffness: 320, mass: 0.5 } });
  const kick = frame >= dayStart ? 1 - hitS : 0;
  const out = frame >= end - 5 ? (frame - (end - 5)) / 5 : 0;
  const stroke = (wd: number) => `${wd}px ${NAVY}`;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, opacity: 1 - out }}>
      <div style={{ position: "absolute", transform: `translate(-50%, -50%) rotate(-5deg) scale(${inS * (1 + 0.16 * kick)}, ${inS * (1 - 0.1 * kick)})`, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
        <div style={{ position: "relative", padding: "6px 54px 2px 54px" }}>
          {/* the plate: shadow, ink edge, red face, yellow stripe */}
          <div style={{ position: "absolute", inset: 0, transform: "translate(14px, 14px) skewX(-12deg)", background: NAVY }} />
          <div style={{ position: "absolute", inset: 0, transform: "skewX(-12deg)", background: "#D0202A", border: `9px solid ${NAVY}` }} />
          <div style={{ position: "absolute", left: 9, right: 9, top: 9, height: 22, transform: "skewX(-12deg)", background: "#F05A4A" }} />
          <div style={{ position: "absolute", left: 9, right: 9, bottom: 9, height: 12, transform: "skewX(-12deg)", background: "#F5C518" }} />
          <div style={{ position: "relative", display: "flex", alignItems: "baseline", gap: 22, fontFamily: COMIC_FONT }}>
            <span style={{ fontSize: 74, color: "#F5C518", WebkitTextStroke: stroke(5), paintOrder: "stroke fill", letterSpacing: 3 }}>DAY</span>
            <span style={{ fontSize: 168, lineHeight: 1, color: "#FFFFFF", WebkitTextStroke: stroke(8), paintOrder: "stroke fill", display: "inline-block", transform: `scale(${1 + 0.35 * kick}) rotate(${-8 * kick}deg)` }}>{day}</span>
          </div>
        </div>
        {/* five worlds: the days gone by filled in */}
        <div style={{ display: "flex", gap: 16 }}>
          {Array.from({ length: total }, (_, i) => {
            const on = i < day;
            const now = i === day - 1;
            return (
              <div key={i} style={{ width: 38, height: 38, borderRadius: "50%", border: `6px solid ${NAVY}`, background: on ? "radial-gradient(circle at 35% 35%, #8FD0FF 0%, #2F7FE6 45%, #1B3A8A 100%)" : "#1A2050", transform: `scale(${now ? 1 + 0.5 * kick : 1})`, boxShadow: on ? "0 0 14px rgba(120,190,255,0.8)" : "none" }} />
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const SupermanSentry: React.FC<{ audio?: boolean; thumb?: string; solid?: boolean }> = ({ audio = true, thumb, solid = false }) => {
  /** `thumb` makes a still for the thumbnail with that text ("LINE|LINE", or "none" for no text): the two of them close, eye beams locked. */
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

  // ============================================================ THE FIGHT
  // One piece of choreography on its own clock (see supermanFight.ts). The opening plays t = 0..124, the ending
  // plays t = -89..0, so the last frame runs straight back into the first: the two beams locked on each other.
  const TRAIL: Record<string, string[]> = { superman: ["#2458C8", "#D0202A", "#FFFFFF"], sentry: ["#F2C230", "#FFF6C0", "#2448B0"] };
  const GOLD = { edge: "#8A5A0A", color: "#FFC81E", hot: "#FFE27A", core: "#FFFFFF" };
  const fightShot = (ending: boolean) => () => {
    const T0 = ending ? C.end : 0;
    const t = thumb ? 2 : F - T0;
    const t2 = Math.floor(t / 2) * 2;
    const { S, N } = fighters(t);
    const c0 = fightCam(t);
    const hh = c0.R * Math.tan(25 * DEG);
    const low = 0;
    const lookY = lerp(c0.y - 0.09 * c0.R, 0.32 * hh, low);
    const cam = orb([c0.x, lookY, 0], 5 * Math.sin(t * 0.045), c0.R, Math.max(0.9, lookY - 2.2), 50, 2.5 * Math.sin(t * 0.06 + 1));
    const speedOf = (who: "S" | "N", tt: number) => {
      const a = fighters(tt)[who].at;
      const b = fighters(tt - 1)[who].at;
      return [a[0] - b[0], a[1] - b[1]] as [number, number];
    };
    const draw = (f: Fighter, id: "S" | "N") => {
      const v = speedOf(id, t);
      const sp = Math.hypot(v[0], v[1]);
      const v1 = speedOf(id, t - 1);
      const v2 = speedOf(id, t - 2);
      const wind = 0.14 + 0.7 * Math.min(1, (sp + Math.hypot(v1[0], v1[1]) + Math.hypot(v2[0], v2[1])) / 1.2) + 0.05 * Math.sin(t2 * 0.6 + (id === "S" ? 0 : 2));
      const z = id === "S" ? 0.05 : 0;
      return (
        <React.Fragment key={id}>
          {sp > 0.2 ? <Trail frame={t2} at={f.at} angle={Math.atan2(-v[1], -v[0])} length={0.6 + 2.6 * Math.min(1, sp / 0.9)} colors={TRAIL[f.who]} spread={0.95} k={Math.min(1, sp * 1.6)} z={-0.12} seed={`tr-${f.who}`} /> : null}
          <Casts>
            <group position={[f.pos[0], f.pos[1], z]} rotation={[0, 0, f.turn * DEG]}>
              {HR(f.who, { pose: f.pose, facing: f.face, glow: f.glow, mood: f.mood, expr: f.expr, wind })}
            </group>
          </Casts>
        </React.Fragment>
      );
    };
    const at2 = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
    // --- the beams
    const fx: React.ReactNode[] = [];
    let glare = 0;
    let glareAt: [number, number] = [0, 5];
    let rumble = 0;
    const shakes0: [number, number][] = [];
    if (t >= LOCK.from && t < LOCK.to) {
      const r = clamp01((t - LOCK.from) / LOCK.reach);
      const M = at2(S.eye, N.eye, lockAt(t));
      const ang = Math.atan2(N.eye[1] - S.eye[1], N.eye[0] - S.eye[0]);
      fx.push(<HeatBeam key="bs" eye={0.4} frame={t} from={S.eye} to={at2(S.eye, M, r)} z={0.14} width={0.24} hitting={false} seed="hb-s" />);
      fx.push(<HeatBeam key="bn" eye={0.4} frame={t} from={N.eye} to={at2(N.eye, M, r)} z={0.13} width={0.24} hitting={false} seed="hb-n" {...GOLD} />);
      if (r >= 1) {
        glare = 0.3 + 0.08 * Math.sin(t * 2.1);
        glareAt = M;
        rumble = 5;
        const sparkT = 4 * Math.floor(t / 4);
        fx.push(<Impact key="lk-sp" frame={t} start={sparkT} at={[M[0], M[1], 0.3]} size={0.4} color={sparkT % 8 ? SUN : "#FF7A3A"} life={6} rays={8} sparks={7} />);
        fx.push(<PressureArcs key="lk-pa" frame={t + 400} at={[M[0], M[1], -0.25]} angle={ang} size={1.0} />);
        [0, 1, 2].forEach((i) => {
          const a = random(`bz-a-${t2}-${i}`) * Math.PI * 2;
          fx.push(<Bolt3D key={`bz${i}`} seed={`${t2}-${i}`} from={[M[0], M[1], 0.2]} to={[M[0] + Math.cos(a) * 1.3, M[1] + Math.sin(a) * 1.3, 0.3]} color={i % 2 ? SUN : "#FF9A6A"} radius={0.03} segments={6} jag={0.16} outlineWidth={0.014} />);
        });
      }
      // the moment they first meet, and the burst the video opens on
      fx.push(<Impact key="lk-0" frame={t} start={LOCK.from + LOCK.reach} at={[M[0], M[1], -0.3]} size={0.6} color={SUN} hot="#FF5A2A" life={10} rays={14} sparks={10} />);
      fx.push(<Impact key="lk-1" frame={t} start={-2} at={[M[0], M[1], -0.3]} size={0.66} color={SUN} hot="#FF5A2A" life={11} rays={16} sparks={12} />);
      fx.push(<AirRing key="lk-r" frame={t} start={-2} at={[M[0], M[1], -0.2]} size={2.6} life={13} />);
    }
    if (t >= LOCK.to && t < LOCK.to + 22) {
      // the lock breaks: one burst where the beams met
      const sn = fighters(LOCK.to - 1);
      const M = at2(sn.S.eye, sn.N.eye, lockAt(LOCK.to - 1));
      fx.push(<Impact key="lk-b" frame={t} start={LOCK.to} at={[M[0], M[1], -0.3]} size={1.0} color={SUN} hot="#FF5A2A" life={12} rays={18} sparks={16} />);
      fx.push(<AirRing key="lk-br" frame={t} start={LOCK.to} at={[M[0], M[1], -0.2]} size={3.4} life={14} />);
      shakes0.push(shake(F, LOCK.to + T0, { amp: 14, dur: 10, seed: "lkb" }));
      if (t < LOCK.to + 8) {
        glare = 0.5 * Math.exp(-(t - LOCK.to) / 3);
        glareAt = M;
      }
    }
    if (t >= CHASE.from && t < CHASE.to) {
      const tg = fighters(t - 2.5).S.at;
      const d: [number, number] = [tg[0] - N.eye[0], tg[1] - N.eye[1]];
      const k = (N.eye[1] - 0.12) / Math.max(0.5, -d[1]);
      const end: [number, number] = [N.eye[0] + d[0] * k, 0.12];
      fx.push(<HeatBeam key="bc" eye={0.4} frame={t} from={N.eye} to={end} z={0.13} width={0.24} hitting seed="hb-n" {...GOLD} />);
      fx.push(<Impact key="bc-i" frame={t} start={2 * Math.floor(t / 2)} at={[end[0], 0.2, 0.3]} size={0.55} color={SUN} life={6} rays={7} sparks={8} squashY={0.6} />);
      glare = 0.3;
      glareAt = end;
      rumble = 4;
    }
    // --- the blows
    let flash = 0;
    let lines = 0;
    const shakes: [number, number][] = [...shakes0, rumble ? [(random(`fr-x-${t}`) - 0.5) * 2 * rumble, (random(`fr-y-${t}`) - 0.5) * 2 * rumble] : [0, 0]];
    for (const hx of HITS) {
      const d = t - hx.t;
      if (d < -1 || d > 40) continue;
      const key = `h${hx.t}`;
      const amp = hx.kind === "big" ? 22 : hx.kind === "ground" ? 18 : hx.kind === "block" ? 7 : 13;
      shakes.push(shake(F, hx.t + T0, { amp, dur: hx.kind === "block" ? 6 : 11, seed: key }));
      const e = d >= 0 ? Math.exp(-d / 5) : 0;
      lines = Math.max(lines, e * (hx.kind === "block" ? 0.3 : 0.7));
      if (hx.kind === "big") flash = Math.max(flash, 0.45 * e);
      if (hx.kind === "block") {
        fx.push(<Impact key={key} frame={t} start={hx.t} at={[hx.at[0], hx.at[1], 0.3]} size={hx.size * 0.75} color="#DCEBFF" hot="#7FB0FF" life={5} rays={9} sparks={6} />);
      } else if (hx.kind === "ground") {
        fx.push(<Impact key={key} frame={t} start={hx.t} at={[hx.at[0], hx.at[1], 0.3]} size={hx.size} color={SUN} life={13} rays={16} sparks={16} squashY={0.6} />);
        fx.push(<React.Fragment key={`${key}d`}>{dustRing(hx.t + T0, 6.5, 30, hx.at[0], 0.2)}</React.Fragment>);
      } else {
        const big = hx.kind === "big";
        fx.push(<Impact key={key} frame={t} start={hx.t} at={[hx.at[0], hx.at[1], -0.3]} size={big ? hx.size * 0.6 : hx.size * 0.66} color={SUN} life={big ? 10 : 9} rays={big ? 16 : 14} sparks={big ? 16 : 10} />);
        if (!big && d >= 0 && d < 4) fx.push(<Impact key={`${key}f`} frame={t} start={hx.t} at={[hx.at[0], hx.at[1], 0.3]} size={hx.size * 0.26} color="#FFFFFF" hot={SUN} life={4} rays={8} sparks={0} />);
        fx.push(<AirRing key={`${key}r`} frame={t} start={hx.t} at={[hx.at[0], hx.at[1], -0.2]} size={big ? 3.2 : 1.9} life={big ? 14 : 9} />);
        if (big) fx.push(<React.Fragment key={`${key}d`}>{dustRing(hx.t + T0 + 1, 11)}</React.Fragment>);
        if (d >= 0 && d < 8) {
          glare = Math.max(glare, (big ? 0.5 : 0.4) * Math.exp(-d / 3));
          glareAt = hx.at;
        }
      }
    }
    // the clash: fist against fist, both pushing; the air shakes and sparks spit out where the fists meet
    if (t >= 115 && t < 140) {
      const sparkT = 113 + 3 * Math.floor((t - 113) / 3);
      const k = Math.min(1, (t - 113) / 4);
      fx.push(<Impact key="cl-sp" frame={t} start={sparkT} at={[MEET[0], MEET[1], 0.3]} size={0.34} color={sparkT % 2 ? SUN : "#FFFFFF"} hot="#FF7A3A" life={4} rays={8} sparks={6} />);
      [0, 1].forEach((i) => {
        const a = random(`cl-a-${t2}-${i}`) * Math.PI * 2;
        fx.push(<Bolt3D key={`cl${i}`} seed={`cl-${t2}-${i}`} from={[MEET[0], MEET[1], 0.2]} to={[MEET[0] + Math.cos(a) * 1.1, MEET[1] + Math.sin(a) * 1.1, 0.3]} color={i ? SUN : "#BFE0FF"} radius={0.028} segments={6} jag={0.16} outlineWidth={0.012} />);
      });
      shakes.push([(random(`cl-x-${t}`) - 0.5) * 8 * k, (random(`cl-y-${t}`) - 0.5) * 8 * k]);
      glare = Math.max(glare, 0.3 * k + 0.06 * Math.sin(t * 2.2));
      glareAt = MEET;
    }
    const bigT = 113 + T0;
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: c0.R, blur: 10, k: 1.4, far: 0.36 }} flash={thumb ? 0 : flash} flashColor="#FFF0C8" punch={ending ? 1 : punchIn(F, fps, bigT, 0.08, 10)} shake={thumb ? [0, 0] : addShake(...shakes)}>
          {moon({ earth: { at: [-11, 70, -160], r: 19 } })}
          <pointLight position={[glareAt[0], glareAt[1], 0.9]} color="#FFD98A" intensity={110 * glare} distance={46} decay={1.7} />
          {draw(N, "N")}
          {draw(S, "S")}
          {fx}
          <Flare at={[glareAt[0], glareAt[1], -0.35]} size={1.4 + 3 * glare} color="#FFE2A0" power={3} k={Math.min(0.85, 1.5 * glare)} />
        </CineStage>
        <SpeedLines cx={0.5} cy={0.42} seed={f2} color="#FFFFFF" inner={480} count={20} thickness={1.3} opacity={0.1 + 0.6 * lines} />
        {thumb ? (
          thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * [0.6, 0.66][i % 2]} y={h * [0.79, 0.885][i % 2]} start={-40} size={[190, 250][i % 2]} rotate={-7} color={i % 2 ? SUN : "#FFFFFF"} shadow="#14101E" />)
        ) : ending ? (
          <>
            <Caption lines={["SO *WHO WINS?*"]} start={C.so} end={C.honestly} y={CAP_Y} size={150} highlight={SUN} />
            <WordCaptions words={W("end", 3)} end={C.end + 2} emphasis={["close"]} y={CAP_Y} highlight={SUN} />
          </>
        ) : (
          <>
            <Caption lines={["SUPERMAN", "*VS THE SENTRY*"]} start={-12} end={C.sentryH + 3} y={CAP_Y} size={124} highlight={SUN} />
            <WordCaptions words={W("hook", 4)} end={C.suns} emphasis={["favorite", "lose"]} y={CAP_Y} highlight={SUN} />
          </>
        )}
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
            <group position={at}>{HR("sentry", { pose, mood: "angry", expr: F >= C.exploding - 1 && F < C.exploding + 16 ? "shout" : F >= C.million - 4 ? "grit" : undefined, wind: 0.1 + 0.08 * Math.sin(F * 0.09) + 0.6 * boom, head: -6 * boom, glow: 0.55 + 0.45 * u(C.million - 4, C.million + 4) })}</group>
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
            <group position={at}>{HR("superman", { pose, mood: F < C.stronger ? "neutral" : "smirk", expr: F >= C.stronger - 4 && F < C.stronger + 9 ? "grit" : F >= C.oneWord - 2 ? "grin" : undefined, wind: 0.1 + 0.08 * Math.sin(F * 0.08) + 0.35 * hit(C.stronger, 9), head: track(F, [[C.one, 0], [C.one + 14, -5, "io"], [C.stronger - 6, 3, "io"], [C.stronger + 3, -7, "out"], [C.oneWord + 6, -2, "io"]]), glow: 0.5 })}</group>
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
            <group position={[0, 0, 0]}>{HR("superman", { pose, mood: "angry", expr: low > 0.45 || F < C.pressed ? "grit" : "shout", wind: 0.08 + 0.1 * low, head: -4 - 5 * low, glow: 0.5 })}</group>
          </Casts>
          {dustRing(C.earth, 6, 30, 0, 0)}
        </CineStage>
        {F >= d0 ? <DayCounter day={day} dayStart={dayStart} start={d0} end={C.ares + 4} x={w * 0.5} y={h * 0.115} /> : null}
        {words("bench", C.ares, ["earth", "five", "days"], 108, 2)}
      </>
    );
  };

  // ============================================================ "The Sentry took down Ares with his bare hands"
  // Shown without gore: the Sentry lifts Ares overhead and hurls him off the moon toward the Earth, until he is a twinkle.
  const aresShot = () => {
    const p = u(C.ares, C.back);
    const S: V3 = [0, 2.0 + 0.5 * u(C.ares, C.ripped), -0.3];
    const THROWN = mixPose(FRONT.lift, FRONT.wide, 0.45);
    const pose = keyed(F, [[C.ares, FRONT.grip], [C.ripped, FRONT.grip], [C.half - 5, FRONT.liftLow, "io"], [C.half + 1, FRONT.lift, "snap"], [C.half + 12, THROWN, "io"], [C.back, mixPose(THROWN, FRONT.hover, 0.3), "io"]]);
    const J0 = heroJoints("sentry", FRONT.grip);
    const J = heroJoints("sentry", pose);
    const gone = F >= C.half;
    const rip = hit(C.half, 6);
    const yA = S[1] + J0.armR.tip[1] + 0.3;
    const live = gone ? 0.4 : 1;
    const aPose: Pose = { view: 0, head: 7 * Math.sin(f2 * 0.5) * live, armR: [72 + 24 * Math.sin(f2 * 0.6) * live, 112], armL: [-80 + 24 * Math.sin(f2 * 0.6 + 2) * live, -122], legR: [14 + 12 * Math.sin(f2 * 0.7) * live, 6], legL: [-14 + 12 * Math.sin(f2 * 0.7 + 2.4) * live, -8] };
    const waist = heroJoints("ares", aPose).hip[1] + 0.2;
    // Ares lies across the Sentry's hands and goes up and back with them, then flies off whole
    const held: V3 = [S[0] + (J.armR.tip[0] + J.armL.tip[0] - J0.armR.tip[0] - J0.armL.tip[0]) / 2, yA + (J.armR.tip[1] + J.armL.tip[1] - J0.armR.tip[1] - J0.armL.tip[1]) / 2, 0.25];
    const release: V3 = [S[0], yA + (heroJoints("sentry", FRONT.lift).armR.tip[1] - J0.armR.tip[1]), 0.25];
    const FAR: V3 = [-22, 21, -105];
    const mixV = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const q = gone ? clamp01((F - C.half) / 26) : 0;
    const e = q ** 1.15;
    const at: V3 = gone ? [lerp(release[0], FAR[0], e), lerp(release[1], FAR[1], e) + Math.sin(q * Math.PI) * 3, lerp(release[2], FAR[2], e)] : held;
    const spin = gone ? q * Math.PI * 5 : 0;
    const twinkle = F >= C.half + 26 ? hit(C.half + 26, 6) : 0;
    const cam = orb([0, S[1] + 2.6, 0], lerp(-9, 7, p), lerp(8.7, 7.7, p), lerp(1.5, 2.1, p), 50, lerp(3, -2, p));
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 10, k: 1.6, far: 0.3 }} flash={0.35 * hit(C.half, 5)} flashColor="#FFE9B0" punch={punchIn(F, fps, C.half, 0.08, 12)} shake={addShake(shake(F, C.half, { amp: 16, dur: 12, seed: "ar" }), F >= C.ripped && F < C.half ? [(random(`ar-x-${F}`) - 0.5) * 6, (random(`ar-y-${F}`) - 0.5) * 6] : [0, 0])}>
          {moon({ earth: { at: [-34, 30, -160], r: 13 } })}
          <pointLight position={[0, yA, 1]} color="#FFD98A" intensity={110 * rip} distance={40} decay={1.7} />
          <Casts>
            <group position={S}>{HR("sentry", { pose, mood: "angry", expr: F >= C.half - 2 && F < C.half + 14 ? "shout" : F >= C.half + 14 ? "grin" : F >= C.ripped - 2 ? "grit" : undefined, wind: 0.1 + 0.08 * Math.sin(F * 0.1) + 0.5 * rip, glow: 0.6 + 0.4 * u(C.ripped, C.half) })}</group>
          </Casts>
          <Flare at={[S[0], release[1], -0.6]} size={2 + 3 * rip} color="#FFE2A0" power={3} k={Math.min(0.8, 1.4 * rip)} />
          <Impact frame={f2} start={C.half} at={[S[0], release[1], 0.0]} size={1.1} color={SUN} life={12} rays={16} sparks={12} />
          {q < 1 ? (
            <Casts>
              <group position={at} rotation={[0, 0, spin]}>
                <group position={[waist, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  {HR("ares", { pose: aPose, mood: gone || F >= C.ripped ? "wide" : "angry", name: "ares" })}
                </group>
              </group>
            </Casts>
          ) : null}
          {/* a gold streak behind him as he goes */}
          {gone && q < 1 ? <Flare at={at} size={2.2 * (1 - q) + 1.2} color="#FFE2A0" power={2} k={0.6} /> : null}
          {gone && q > 0.04 && q < 1 ? <Bolt3D from={mixV(release, at, Math.max(0, 1 - 0.5 / Math.max(q, 0.05)))} to={at} seed="atr" color="#FFD23C" radius={0.1 + 0.25 * q} jag={0.004} segments={3} outlineWidth={0} /> : null}
          {/* gone: a twinkle out by the Earth */}
          {twinkle > 0.02 ? <Flare at={FAR} size={2 + 6 * twinkle} color="#FFFFFF" power={4} k={twinkle} /> : null}
          {twinkle > 0.02 ? <Impact frame={f2} start={C.half + 26} at={FAR} size={3} color="#FFFFFF" hot={SUN} life={8} rays={8} sparks={0} /> : null}
          {dustRing(C.half + 1, 9, 34, 0, 0)}
        </CineStage>
        <SpeedLines cx={0.5} cy={0.36} seed={f2} color="#FFFFFF" inner={500} count={22} thickness={1.4} opacity={0.6 * hit(C.half, 7)} />
        <ActionWord text="WHAM!" x={w * 0.5} y={h * 0.14} start={C.half} duration={18} size={210} rotate={-6} color={SUN} />
        {words("ares", C.back, ["took", "down"])}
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
            <group position={A}>{HR("superman", { pose: sPose, mood: F >= C.together ? "wide" : "angry", expr: firing ? "shout" : F < fire0 ? "grit" : undefined, glow: firing ? 1 : 0.5 + 0.46 * u(fire0 - 6, fire0), wind: 0.15 + 0.06 * Math.sin(f2 * 0.5) + (firing ? 0.15 : 0) })}</group>
          </Casts>
          {!gone ? (
            <Casts>
              <group position={[B[0] + (firing ? 0.03 * Math.sin(F * 2.3) : 0), B[1], B[2]]} scale={F >= C.together ? 0.75 + 0.25 * pop : 1}>
                {HR("sentry", { pose: bPose, facing: -1, mood: F >= C.together ? "smirk" : "angry", expr: F >= C.together + 4 ? "grin" : firing && reach >= 1 ? "pain" : undefined, glow: F >= C.together && F < C.together + 12 ? 1 : 0.6, wind: 0.15 + 0.06 * Math.sin(f2 * 0.5 + 2) + (firing ? 0.4 * reach : 0) })}
              </group>
            </Casts>
          ) : null}
          {firing ? (
            <>
              <HeatBeam frame={F} from={eye} to={tipB} z={0.14} width={0.24} hitting={reach >= 1} eye={0.45} />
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
            <group position={at}>{HR("superman", { pose, mood: "neutral", glow: 0.5, wind: 0.14 + 0.1 * Math.sin(F * 0.07), head: track(F, [[C.doesnt - 2, 0], [C.doesnt + 6, -5, "io"]]) })}</group>
          </Casts>
        </CineStage>
        {words("void", C.voidWord - 2, ["doesn't"])}
      </>
    );
  };
  // The Void is not something beside him: the dark climbs up his own body, he swells into a shadow of himself
  // with the cape spread like wings, and on "inside" two eyes open in it.
  const voidB = () => {
    const t0 = C.voidWord - 2;
    const p = u(t0, C.so);
    const creep = track(F, [[t0 + 1, 0], [t0 + 15, 1, "io"]]);
    const grow = spr(F, fps, t0 + 11, { damping: 15, stiffness: 55, mass: 1 });
    const wake = spr(F, fps, C.inside - 1, { damping: 10, stiffness: 170, mass: 0.6 });
    const DARK = "#05030C";
    const RIM = "#5A2CD0";
    const sc = 1 + 0.34 * grow;
    const at: V3 = [0, 1.7 + 0.45 * grow + 0.05 * Math.sin(F * 0.11), 0];
    const LOOM: Pose = { view: 0, lean: 0, head: 13, armR: [46, 24], armL: [-46, -24], legR: [8, 4], legL: [-9, -6] };
    const pose = keyed(F, [[t0, FRONT.hover], [t0 + 9, mixPose(FRONT.hover, FRONT.cower, 0.55), "io"], [C.inside - 5, mixPose(FRONT.cower, LOOM, 0.45), "io"], [C.inside + 4, LOOM, "back"]]);
    const J = heroJoints("sentry", pose);
    const top = J.head(0, 0.56)[1];
    const cut = at[1] - 0.1 + sc * (top + 0.25) * creep;
    const wind = 0.12 + 0.75 * grow + 0.06 * Math.sin(f2 * 0.4);
    const mid = 1.5 * J.h;
    const cam: CameraShot = { position: [lerp(-1.0, 0.35, p), lerp(1.5, 1.2, p), lerp(8.9, 7.3, p)], lookAt: [0, lerp(3.3, 3.95, p), 0], fov: 50, roll: lerp(-4, 2, p) };
    const eyeAt = (sd: number) => {
      const e = J.head(sd * 0.086, 0.262);
      return [at[0] + sc * e[0], at[1] + sc * e[1]] as [number, number];
    };
    // the shadow that burns off him: a ragged flame of darkness, taller and wider as he swells
    const flame = (k: number, ph: number) =>
      Array.from({ length: 44 }, (_, i) => {
        const a = (i / 44) * Math.PI * 2;
        const up = Math.max(0, Math.sin(a));
        const r = 1 + (0.1 + 0.3 * up) * Math.sin(a * 7 + f2 * 0.33 + ph) + (0.06 + 0.2 * up) * Math.sin(a * 11 - f2 * 0.47 + ph * 2);
        return [Math.cos(a) * 1.15 * k * r, mid + Math.sin(a) * (1.9 + 0.9 * up) * k * r] as [number, number];
      });
    const dark = creep > 0.02;
    return (
      <>
        <CineStage {...stage} exposure={lerp(0.95, 0.6, grow)} saturation={lerp(0.95, 0.8, grow)} shadowTint="#2A1470" camera={cam} lens={{ focus: Math.hypot(cam.position[0], cam.position[2]), blur: 9, k: 1.4, far: 0.3 }} flash={0.22 * hit(C.inside, 5)} flashColor="#8A5AFF" shake={addShake(shake(F, C.inside, { amp: 12, dur: 12, seed: "vd" }), creep > 0 && creep < 1 ? [(random(`vc-x-${F}`) - 0.5) * 3, (random(`vc-y-${F}`) - 0.5) * 3] : [0, 0])}>
          {moon({ sunPower: lerp(5, 1.8, grow), fill: lerp(1, 0.4, grow), earth: { at: [22, 36, -160], r: 9 } })}
          <pointLight position={[0, at[1] + 2, 1.4]} color="#7A4AE0" intensity={30 * grow} distance={30} decay={1.6} />
          {/* a cold glow behind, so the black shape reads against the black sky */}
          <Flare at={[0, at[1] + sc * mid, -1.2]} size={5 + 4 * grow} color="#6A3AFF" power={1.6} k={0.5 * creep + 0.2 * wake} />
          {dark ? (
            <group position={[at[0], at[1], -0.4]} scale={sc * (0.35 + 0.65 * grow)}>
              <InkShape pts={flame(1.07, 0.7)} fill="#24125C" ink={0} seed="vfl-r" />
              <InkShape pts={flame(1.0, 0)} fill={DARK} ink={0} z={0.01} seed="vfl-d" />
            </group>
          ) : null}
          {/* tendrils of it reaching out from his back */}
          {grow > 0.03
            ? Array.from({ length: 6 }, (_, i) => {
                const sd = i % 2 ? 1 : -1;
                const r = (k: string) => random(`vt-${k}-${i}`);
                const len = (1.3 + 1.2 * r("l")) * grow * sc;
                const a0 = (0.25 + 1.0 * r("a")) * sd;
                const base: [number, number] = [at[0] + sd * 0.25 * sc, at[1] + sc * (1.3 + 1.4 * r("y"))];
                const pts = Array.from({ length: 9 }, (_, j) => {
                  const q = j / 8;
                  const a = Math.PI / 2 - a0 - sd * 0.9 * q + 0.35 * Math.sin(f2 * 0.24 + i * 1.7 + q * 4) * q;
                  return [base[0] + Math.cos(a) * len * q + sd * 0.5 * q * q * grow, base[1] + Math.sin(a) * len * q * 0.9] as [number, number];
                });
                const wd = 0.5 + 0.3 * r("w");
                return (
                  <React.Fragment key={i}>
                    <Ribbon pts={pts} width={(q) => (wd + 0.08) * (1 - q) ** 0.7 + 0.03} color="#3A1C8A" z={-0.32} seed={`vt-r${i}`} />
                    <Ribbon pts={pts} width={(q) => wd * (1 - q) ** 0.7 + 0.008} color={DARK} z={-0.3} seed={`vt-d${i}`} />
                  </React.Fragment>
                );
              })
            : null}
          {/* the man, above the line the dark has reached */}
          {creep < 0.995 ? (
            <Casts>
              <Clip normal={[0, 1, 0]} point={[0, cut, 0]}>
                <group position={at} scale={sc}>{HR("sentry", { pose, mood: creep > 0.25 ? "sad" : "wide", expr: creep > 0.25 ? "pain" : undefined, wind, head: track(F, [[t0, 0], [t0 + 7, -9, "out"], [t0 + 14, 6, "io"]]), glow: 0.4 })}</group>
              </Clip>
            </Casts>
          ) : null}
          {/* ...and the shadow of him below it, edged in violet */}
          {dark ? (
            <Clip normal={[0, -1, 0]} point={[0, cut, 0]}>
              <group position={[at[0], at[1] - 0.045 * sc * mid, at[2] - 0.05]} scale={sc * 1.045}>
                <Hero who="sentry" pose={pose} mono={RIM} ink={0} wind={wind} glow={0} frame={f2} fps={fps} shadow={false} name="void-rim" />
              </group>
              <group position={at} scale={sc}>
                <Hero who="sentry" pose={pose} mono={DARK} ink={0} wind={wind} glow={0} frame={f2} fps={fps} shadow={false} name="void-dark" />
              </group>
            </Clip>
          ) : null}
          {creep > 0.02 && creep < 0.99 ? <Flare at={[0, cut, 0.3]} size={2.2} color="#8A5AFF" power={3} k={0.55} /> : null}
          {/* wisps of it lifting off him */}
          {dark
            ? Array.from({ length: 16 }, (_, i) => {
                const r = (k: string) => random(`vw-${k}-${i}`);
                const life = 26 + 20 * r("l");
                const q = ((F + r("o") * life) % life) / life;
                const x = at[0] + (r("x") - 0.5) * 2.6 * sc + 0.2 * Math.sin(q * 6 + i);
                const y = at[1] + sc * (0.2 + 2.6 * r("y")) + q * 2.2;
                if (y > cut + 2.4) return null;
                return <Ribbon key={i} pts={[[x, y], [x + 0.08 * Math.sin(q * 9 + i), y + 0.22], [x - 0.05, y + 0.46]]} width={(tt) => (0.05 + 0.05 * r("w")) * Math.sin(Math.PI * tt) * (1 - q) + 0.004} color={i % 3 ? DARK : RIM} z={0.12} seed={`vw${i}`} />;
              })
            : null}
          {/* two eyes open in the dark */}
          {wake > 0.02
            ? [-1, 1].map((sd) => {
                const e = eyeAt(sd);
                const fl = 0.85 + 0.15 * Math.sin(F * 0.9 + sd);
                return (
                  <group key={sd}>
                    <group position={[e[0], e[1], 0.2]} scale={[sc * sd, sc * Math.min(1, wake), 1]} rotation={[0, 0, sd * -0.2]}>
                      <InkShape pts={[[-0.085, 0.014], [-0.01, 0.036], [0.08, 0.004], [0.0, -0.02]]} fill="#FFFFFF" ink={0} seed={`veye${sd}`} />
                    </group>
                    <Flare at={[e[0], e[1], 0.26]} size={0.26 * sc * fl} color="#C8A8FF" power={4} k={0.6 * Math.min(1, wake)} />
                  </group>
                );
              })
            : null}
        </CineStage>
        <WordCaptions words={W("void", 3)} end={C.so} emphasis={["void"]} y={CAP_Y} highlight="#B38CFF" />
      </>
    );
  };

  // ============================================================ the thumbnail: the two of them close, eye beams locked between them
  const thumbShot = (text: string) => {
    const sPose = FIGHT.beamUpPush;
    const nPose = FIGHT.beamDown;
    const eS: [number, number] = [-0.92, 3.75];
    const eN: [number, number] = [0.78, 6.8];
    const a = heroJoints("superman", sPose).head(HERO_EYE_SIDE[0], HERO_EYE_SIDE[1]);
    const b = heroJoints("sentry", nPose).head(HERO_EYE_SIDE[0], HERO_EYE_SIDE[1]);
    const M: [number, number] = [lerp(eS[0], eN[0], 0.5), lerp(eS[1], eN[1], 0.5)];
    const cam: CameraShot = { position: [-0.5, 3.3, 7.5], lookAt: [0, 4.35, 0], fov: 50, roll: -3 };
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: 7.6, blur: 11, k: 1.5, far: 0.36 }}>
          {moon({ earth: { at: [-30, 74, -160], r: 20 } })}
          <pointLight position={[M[0], M[1], 1.0]} color="#FFD98A" intensity={46} distance={40} decay={1.7} />
          <group position={[eN[0] + b[0], eN[1] - b[1], 0]}>{HR("sentry", { pose: nPose, facing: -1, glow: 0.9, mood: "angry", expr: "shout", wind: 0.55 })}</group>
          <group position={[eS[0] - a[0], eS[1] - a[1], 0.05]}>{HR("superman", { pose: sPose, glow: 0.9, mood: "angry", expr: "shout", wind: 0.5 })}</group>
          <HeatBeam frame={6} from={eS} to={M} z={0.14} width={0.3} hitting={false} eye={0.22} seed="hb-s" />
          <HeatBeam frame={6} from={eN} to={M} z={0.13} width={0.3} hitting={false} eye={0.22} seed="hb-n" {...GOLD} />
          {/* no burst: the two beams simply meet in a hot point */}
          <Flare at={[M[0], M[1], 0.3]} size={1.5} color="#FFE2A0" power={3} k={0.55} />
          <Flare at={[M[0], M[1], 0.32]} size={0.55} color="#FFFFFF" power={4} k={0.8} />
        </CineStage>
        <SpeedLines cx={0.5} cy={0.42} seed={3} color="#FFFFFF" inner={520} count={22} thickness={1.4} opacity={0.3} />
        {(text === "none" ? [] : text.split("|")).map((line, i) => (
          <ActionWord key={i} text={line} x={w * [0.52, 0.56][i % 2]} y={h * [0.8, 0.895][i % 2]} start={-40} size={[210, 270][i % 2]} rotate={-6} color={i % 2 ? SUN : "#FFFFFF"} shadow="#14101E" />
        ))}
      </>
    );
  };

  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: fightShot(false) },
    { from: C.suns, push: "left", render: sunsShot },
    { from: C.one, push: "up", render: oneShot },
    { from: C.bench, push: "left", render: benchShot },
    { from: C.ares, push: "up", render: aresShot },
    { from: C.back, push: "left", render: backShot },
    { from: C.void, push: "up", render: voidA },
    { from: C.voidWord - 2, render: voidB },
    { from: C.so, push: "left", render: fightShot(true) },
  ];
  const PUSH = 10;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  const GUT = 26;

  if (thumb) return <AbsoluteFill style={{ background: "#000000", fontFamily: COMIC_FONT }}>{thumbShot(thumb)}</AbsoluteFill>;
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
