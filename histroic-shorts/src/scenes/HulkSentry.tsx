import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FaceMood } from "../characters/face";
import { mixPose, Pose } from "../characters/Figure";
import { Hero, HeroProps, heroJoints, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare, Puff } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { roadY, WarZone, WarZoneProps } from "../comic3d/env/WarZone";
import { Ribbon } from "../comic3d/InkShape";
import { V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { WordCaptions } from "../comic3d/overlays/WordCaptions";
import { addShake, boilStep, clamp01, lerp, onTwos, shake, smooth01 } from "../comic3d/timing";
import timeline from "../data/hulk.timeline.json";
import { keyed, track } from "./armyPoses";
import { Burst } from "./fx";
import { BRAWL, HULK } from "./hulkPoses";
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
  /** What the storm light points at. */
  const aim = useMemo(() => new THREE.Object3D(), []);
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
  // What happens in World War Hulk #5: the Sentry arrives blazing and pins the Hulk under a storm of power;
  // the Hulk walks into it and hits him; they beat each other until there is nothing left in either.
  // A: frame 0 is the Hulk bent double in the storm, the Sentry pouring it at him. On "fought" the punch lands.
  const tHit = C.fought; // the haymaker lands
  const cutB = C.neither;
  const SX = 1.6; // where the Sentry hovers
  const JC = heroJoints("hulk", BRAWL.cross);
  const JS = heroJoints("sentry", BRAWL.blast);
  // the Sentry hovers with his jaw at the height of the Hulk's straight arm
  const SY = JC.armR.tip[1] * HS - JS.head(0, 0.16)[1];
  const jaw: V3 = [SX - JS.head(0.1, 0.16)[0], JC.armR.tip[1] * HS, 0];
  const hitX = jaw[0] - JC.armR.tip[0] * HS; // where the Hulk stands when it lands
  const hookA = () => {
    const p = u(0, cutB);
    const storm = F < tHit ? 1 : 0;
    const gust = 0.85 + 0.15 * Math.sin(F * 1.3);
    // the Hulk: four heavy steps into the gale, the fist cocked on the last one
    const step = Math.floor(Math.max(0, f2) / 8);
    const sp8 = smooth01(((Math.max(0, f2) % 8) + 1) / 6);
    const walk: Pose = F < tHit - 8 ? mixPose(step % 2 ? BRAWL.braceB : BRAWL.braceA, step % 2 ? BRAWL.braceA : BRAWL.braceB, sp8) : BRAWL.braceA;
    const hPose: Pose = F < tHit - 8 ? walk : keyed(F, [[tHit - 8, walk], [tHit - 3, HULK.wind, "io"], [tHit, BRAWL.cross, "snap"], [tHit + 7, BRAWL.cross], [tHit + 15, BRAWL.roar, "io"]]);
    const hx = track(F, [[0, hitX - 1.75], [tHit - 8, hitX - 0.5], [tHit - 3, hitX - 0.42], [tHit, hitX, "snap"]]);
    // the Sentry: holds the storm, then is knocked spinning out of the air and down the road
    const fly = F - tHit;
    const sPose: Pose = keyed(F, [[0, BRAWL.blast], [tHit - 1, BRAWL.blast], [tHit + 1, BRAWL.rocked, "snap"], [tHit + 5, FLY.recoil, "io"]]);
    const sx = SX + (fly > 0 ? 1.9 * (1 - Math.exp(-fly / 7)) : 0.04 * Math.sin(F * 0.5));
    const sFall = fly > 0 ? Math.min(1, fly / 11) ** 2 : 0;
    const sy = lerp(SY + 0.07 * Math.sin(F * 0.3), 0.45, sFall) + (fly > 0 ? 0.9 * Math.sin(Math.PI * Math.min(1, fly / 11)) : 0);
    const spin = fly > 0 ? Math.min(100, fly * 13) : 0;
    const land = tHit + 11;
    const R = lerp(11.2, 10.2, p);
    const cam = orb([lerp(0.0, 1.0, u(tHit - 2, tHit + 12)), 2.55, 0], lerp(-10, 6, p), R, lerp(1.0, 1.6, p), 50, lerp(-3, 2, p));
    const src: V3 = [SX - 1.05, SY + 2.0, 0.1];
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: R, blur: 10, k: 1.4, far: 0.34 }} flash={0.55 * hit(tHit, 5)} flashColor="#EFFFD0" impact={impactAt(tHit)} shake={addShake(shake(F, tHit, { amp: 22, dur: 13, seed: "hit" }), shake(F, land, { amp: 12, dur: 10, seed: "land" }), storm ? [(random(`st-x-${F}`) - 0.5) * 6, (random(`st-y-${F}`) - 0.5) * 4] : [0, 0])}>
          {zone({ fill: 1 - 0.25 * storm })}
          {/* the storm lights the whole street from where he hangs, and throws the Hulk's shadow down the road */}
          <primitive object={aim} position={[hx, 1.6, 0]} />
          <spotLight position={src} target={aim} color="#FFE2A0" intensity={storm ? 420 * gust : 0} angle={0.95} penumbra={0.6} distance={60} decay={1.6} castShadow={!!storm} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} />
          <pointLight position={[src[0], src[1], 1.2]} color="#FFD98A" intensity={storm ? 22 * gust : 120 * hit(tHit, 6)} distance={40} decay={1.7} />
          <Casts key="hulk">
            <group position={[hx, roadY(hx, 0), 0.05]}>{HR("hulk", { pose: hPose, scale: HS, mood: "angry", glow: 0.5 })}</group>
          </Casts>
          <Casts key="sentry">
            <group position={[sx, sy, 0]} rotation={[0, 0, -spin * DEG]}>
              {HR("sentry", { pose: sPose, facing: -1, glow: storm ? 1 : 0.5, wind: storm ? 0.45 + 0.1 * Math.sin(f2 * 0.7) : 0.2, mood: storm ? "angry" : "wide" })}
            </group>
          </Casts>
          {storm ? (
            <>
              <Flare at={src} size={1.5 * gust} color="#FFE9B0" power={5} k={0.7} />
              <Flare at={[src[0] - 1.2, src[1], -0.6]} size={7} color="#FFC84A" power={0.8} k={0.22 * gust} />
              {/* streaks of light tearing past him, and the grit they carry */}
              {Array.from({ length: 26 }, (_, i) => {
                const r = (k: string) => random(`sk-${k}-${i}`);
                const q = (r("t") + F * (0.07 + 0.05 * r("v"))) % 1;
                const y0 = src[1] + (r("y") - 0.5) * 0.6;
                const y1 = 0.3 + r("y") * 5.2;
                const x0 = src[0] - 0.4 - q * 6.5;
                const len = 0.5 + 1.1 * r("l");
                const yy = (x: number) => lerp(y0, y1, clamp01((src[0] - x) / 6.5) ** 0.8);
                return <Ribbon key={i} pts={[[x0, yy(x0)], [x0 - len, yy(x0 - len)]]} width={(t) => (0.02 + 0.05 * r("w")) * Math.sin(Math.PI * t)} color={i % 3 ? "#FFE9A8" : "#FFFFFF"} z={-0.5 + r("z") * 1.4} seed={`sk${i}`} />;
              })}
              {Array.from({ length: 12 }, (_, i) => {
                const r = (k: string) => random(`sg-${k}-${i}`);
                const q = (r("t") + F * 0.05) % 1;
                return <Puff key={i} at={[src[0] - 1 - q * 7, 0.3 + r("y") * 1.6 + q * 0.6, -1 + r("z") * 2.6]} size={1 + 2.2 * q} color="#9A8A70" k={0.32 * Math.sin(Math.PI * q)} />;
              })}
            </>
          ) : null}
          <Burst frame={f2} fps={fps} start={tHit} at={[jaw[0], jaw[1], 0.3]} size={1.2} color={GAMMA} life={12} />
          <AirRing frame={F} start={tHit} at={[jaw[0], jaw[1], -0.2]} size={5.5} life={18} color={GAMMA} />
          {dustRing(tHit + 1, 9)}
          {dustRing(land, 5, 28, sx, 0)}
        </CineStage>
        <SpeedLines cx={storm ? 0.74 : 0.6} cy={0.36} seed={f2} color={storm ? "#FFF3C8" : "#FFFFFF"} inner={storm ? 300 : 470} count={storm ? 30 : 20} thickness={1.4} opacity={storm ? 0.3 + 0.08 * Math.sin(F) : 0.6 * hit(tHit, 6)} />
        {F < tHit - 1 ? <Caption lines={["THE HULK", "*VS THE SENTRY*"]} start={-12} end={tHit - 1} y={CAP_Y} size={124} highlight={GAMMA} /> : words("hook", cutB, ["fought"], 124, 2, 5)}
      </>
    );
  };

  // B: toe to toe, trading blows that get slower each time. On "standing" both go down on their knees together.
  const hookB = () => {
    const p = u(cutB, C.beaten);
    const tD = C.standing - 3;
    const b1 = cutB + 4; // the Sentry lands one
    const b2 = cutB + 12; // the Hulk answers
    const b3 = cutB + 21; // the Sentry, with less
    const b4 = tD - 5; // the Hulk, with almost nothing
    const hPose: Pose = keyed(F, [[cutB, BRAWL.guard], [b1 - 1, BRAWL.guard], [b1 + 1, BRAWL.rocked, "snap"], [b2 - 4, HULK.wind, "io"], [b2, BRAWL.jab, "snap"], [b2 + 4, BRAWL.jab], [b3 - 1, BRAWL.guard, "io"], [b3 + 2, mixPose(BRAWL.guard, BRAWL.rocked, 0.6), "snap"], [b4 - 3, BRAWL.guard, "io"], [b4 + 2, BRAWL.weak, "io"], [tD, BRAWL.weak], [tD + 7, BRAWL.knees, "in"], [tD + 20, BRAWL.slump, "io"]]);
    const sPose: Pose = keyed(F, [[cutB, HULK.wind], [b1, BRAWL.jabUp, "snap"], [b1 + 4, BRAWL.jabUp], [b2 - 1, BRAWL.guard, "io"], [b2 + 1, BRAWL.rocked, "snap"], [b3 - 5, BRAWL.guard, "io"], [b3, mixPose(BRAWL.jabUp, BRAWL.weak, 0.5), "io"], [b4 + 1, BRAWL.guard, "io"], [b4 + 3, mixPose(BRAWL.guard, BRAWL.rocked, 0.4), "snap"], [tD, BRAWL.weak, "io"], [tD + 7, BRAWL.knees, "in"], [tD + 20, BRAWL.slump, "io"]]);
    const hx = -1.02 + track(F, [[b1, 0], [b1 + 2, -0.16, "snap"], [b2, 0.1, "io"], [b3 + 2, 0, "io"], [tD, 0.1], [tD + 20, 0.3, "io"]]);
    const sx = 0.98 + track(F, [[cutB, 0], [b1, -0.12, "snap"], [b2 + 2, 0.16, "snap"], [b3, -0.06, "io"], [tD, 0], [tD + 20, -0.3, "io"]]);
    const fade = u(cutB, tD);
    const R = lerp(8.4, 7.4, p);
    const cam = orb([0, lerp(2.5, 1.9, u(tD - 4, tD + 14)), 0], lerp(8, -6, p), R, lerp(1.5, 1.2, p), 50, lerp(2, -2, p));
    const pop = (t: number, at: V3, size: number, color: string) => <Burst frame={f2} fps={fps} start={t} at={at} size={size} color={color} life={8} />;
    return (
      <>
        <CineStage {...stage} camera={cam} lens={{ focus: R, blur: 12, k: 1.6, far: 0.4 }} flash={0.4 * hit(cutB, 5) + 0.22 * hit(b1, 3) + 0.22 * hit(b2, 3)} flashColor="#FFF0C8" shake={addShake(shake(F, b1, { amp: 12, dur: 7, seed: "b1" }), shake(F, b2, { amp: 14, dur: 7, seed: "b2" }), shake(F, b3, { amp: 6, dur: 6, seed: "b3" }), shake(F, tD + 7, { amp: 10, dur: 9, seed: "kn" }))}>
          {zone()}
          <pointLight position={[0.6, 3, 1.4]} color="#FFD98A" intensity={26 * (1 - fade)} distance={30} decay={1.7} />
          <Casts key="hulk">
            <group position={[hx, roadY(hx, 0), 0.05]}>{HR("hulk", { pose: hPose, scale: HS, mood: F >= tD ? "sad" : "angry", glow: 0.4 })}</group>
          </Casts>
          <Casts key="sentry">
            <group position={[sx, roadY(sx, 0), 0]}>{HR("sentry", { pose: sPose, facing: -1, glow: 0.8 * (1 - fade), mood: F >= tD ? "sad" : "angry" })}</group>
          </Casts>
          {pop(b1, [-0.5, 3.45, 0.3], 0.6, SUN)}
          {pop(b2, [0.75, 2.75, 0.3], 0.7, GAMMA)}
          {pop(b3, [-0.45, 3.3, 0.3], 0.32, SUN)}
          {dustRing(tD + 7, 3.2, 26, 0, 0.2)}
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
