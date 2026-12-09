import React from "react";
import { AbsoluteFill, Audio, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Hero, heroJoints, HeroProps, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Bolt3D, V3 } from "../comic3d/InkTube";
import { Caption } from "../comic3d/overlays/Caption";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { addShake, boilStep, lerp, onTwos, shake, smooth01 } from "../comic3d/timing";
import timeline from "../data/batman.timeline.json";
import { track } from "./armyPoses";
import { Impact } from "./fightFx";
import { Arkham, Batcave, Bottle, Clinic, Gala, GATE_Z, GOLD_AT, Gotham, LEDGE, RACK_AT, ROBIN_CASE, XRAY_JOINT } from "./batSets";

// "Why everyone wants to be Batman": no powers, so it feels doable; then what it would really cost you (the body,
// the act, the Joker). Every beat is timed from the voice's cue frames, so a new recording re-times the whole video.
const C = timeline.cues;
export const BATMAN_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
/** Captions sit a little below the middle of the frame. */
const CAP_Y = 0.6;
const GOLD = "#FFD24A";
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Smootherstep (quintic): starts and stops with no jolt. */
const e5 = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
};
/** A camera key in orbit terms: what it looks at, from which side (yaw, degrees from +z), how far, how high above the target. */
type Orb = { f: number; at: V3; yaw: number; dist: number; h: number; roll?: number; fov?: number };
/** The camera between orbit keys: every move eases in and out and arcs like a crane. */
const orbCam = (F: number, keys: Orb[]): CameraShot & { dist: number } => {
  let i = 0;
  while (i < keys.length - 2 && F >= keys[i + 1].f) i++;
  const A = keys[i];
  const B = keys[Math.min(i + 1, keys.length - 1)];
  const t = B.f === A.f ? 1 : e5((F - A.f) / (B.f - A.f));
  const at = mix3(A.at, B.at, t);
  const yaw = (lerp(A.yaw, B.yaw, t) * Math.PI) / 180;
  const dist = lerp(A.dist, B.dist, t);
  const h = lerp(A.h, B.h, t);
  return { position: [at[0] + Math.sin(yaw) * dist, at[1] + h, at[2] + Math.cos(yaw) * dist], lookAt: at, roll: lerp(A.roll ?? 0, B.roll ?? 0, t), fov: lerp(A.fov ?? 50, B.fov ?? 50, t), dist };
};
/** A punch-in that eases up, holds and eases back (no spring pop). */
const easePunch = (F: number, t0: number, amt: number, rise = 7, hold = 10, fall = 16) => {
  if (F < t0) return 1;
  const up = e5((F - t0) / rise);
  const down = e5((F - t0 - rise - hold) / fall);
  return 1 + amt * up * (1 - down);
};
const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Rain over the picture: thin slanted streaks, re-scattered every other frame. */
const Rain: React.FC<{ seed: number; k?: number }> = ({ seed, k = 1 }) => {
  const { width, height } = useVideoConfig();
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {Array.from({ length: 70 }, (_, i) => {
        const x = random(`rn-x${i}-${seed}`) * (width + 200) - 100;
        const y = random(`rn-y${i}-${seed}`) * height;
        const l = 50 + random(`rn-l${i}`) * 90;
        return <line key={i} x1={x} y1={y} x2={x - l * 0.22} y2={y + l} stroke="#C8D8F0" strokeWidth={1.4 + random(`rn-w${i}`) * 1.6} strokeOpacity={(0.18 + 0.25 * random(`rn-o${i}`)) * k} strokeLinecap="round" />;
      })}
    </svg>
  );
};

/** A small source tag at the top of the frame (which film, which comic): pops in, stays, slides out. */
const Chip: React.FC<{ text: string; start: number; end: number; y?: number }> = ({ text, start, end, y = 0.13 }) => {
  const F = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  if (F < start || F >= end) return null;
  const s = spring({ frame: F - start, fps, config: { damping: 14, stiffness: 200, mass: 0.6 } });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y * height, display: "flex", justifyContent: "center", transform: `translateY(${(1 - s) * -40}px)`, opacity: Math.min(1, s * 1.4) }}>
      <div style={{ background: "#0C0A12", border: "5px solid #FFFFFF", borderRadius: 18, padding: "10px 28px", color: "#FFFFFF", fontSize: 46, letterSpacing: 1, boxShadow: "6px 6px 0 #C8202A", transform: "rotate(-2deg)" }}>{text}</div>
    </div>
  );
};

export const WhyBatman: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const F = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} {...p} />;
  /** A card standing in the set (casts a real shadow). `sq` squashes it from the feet (+ squash, - stretch). */
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number; sq?: number } = {}) => {
    const { sc = 1, sq = 0, ...rest } = p;
    return (
      <Casts key={`${who}-${rest.name ?? ""}`}>
        <group position={at} scale={[sc * (1 + 0.6 * sq), sc * (1 - sq), sc]}>
          {HR(who, rest)}
        </group>
      </Casts>
    );
  };
  /** Gaze keys [frame, target]: the eyes get to each new target in a few frames. */
  const gz = (keys: [number, [number, number]][], dur = 4): [number, number] => {
    let g = keys[0][1];
    for (let i = 1; i < keys.length && F >= keys[i][0]; i++) {
      const k = 1 - (1 - Math.min(1, (F - keys[i][0]) / dur)) ** 3;
      g = [g[0] + (keys[i][1][0] - g[0]) * k, g[1] + (keys[i][1][1] - g[1]) * k];
    }
    return g;
  };
  /** A quick blink starting at each frame given. */
  const blinkAt = (...ts: number[]) => Math.max(0, ...ts.map((t) => (F >= t && F < t + 4 ? [0.5, 1, 1, 0.5][F - t] : 0)));
  /** 0 → 1 → 0: rises fast, settles slowly (a flinch, a brow flick). */
  const bump = (t: number, up = 3, down = 10) => (F < t ? 0 : F < t + up ? e5((F - t) / up) : 1 - e5((F - t - up) / down));

  // ============================================================ HOOK: Batman on a Gotham ledge under the signal
  const BAT_EYE = 2.72;
  const hook = () => {
    const tB = C.batman;
    const tP = C.powers;
    const face: V3 = add3(LEDGE, [0, BAT_EYE - 0.15, 0]);
    const body: V3 = add3(LEDGE, [0, 2.0, 0]);
    const cam = orbCam(F, [
      { f: 0, at: body, yaw: 9, dist: 5.9, h: -1.25, roll: -3 },
      { f: tB, at: add3(body, [0, 0.05, 0]), yaw: 4, dist: 5.3, h: -1.15, roll: -1.5 },
      { f: tP - 4, at: add3(face, [0, -0.25, 0]), yaw: 1, dist: 4.4, h: -0.8, roll: 0 },
      { f: tP + 6, at: face, yaw: -3, dist: 2.7, h: -0.45, roll: 1.5 },
      { f: C.gear + PUSH, at: face, yaw: -5, dist: 2.45, h: -0.4, roll: 2 },
    ]);
    const pos = cam.position;
    const flash = 0.9 * hit(tB, 3) + 0.5 * hit(tB + 5, 3);
    const gust = 0.55 + 0.25 * Math.sin(F * 0.05) + 0.6 * hit(tB, 10);
    const mood = F >= tP - 2 ? "angry" : "neutral";
    return (
      <>
        <CineStage sky="#05060C" look="lit" cardLight={{ tint: "#B8C4E8", key: [-6, 4, 10], keyK: 0.35, rim: "#B8CCFF", rimDir: [6, 8, -14], rimK: 0.8 }} exposure={1.05} bloom={0.7} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[60, 330]} fogColor="#120E14" lens={{ focus: dist3(pos, add3(LEDGE, [0, 2.2, 0])), blur: 3.5, k: 1.0, far: 0.08 }} flash={0.12 * hit(tB, 3)} flashColor="#DDE6FF" punch={easePunch(F, tP - 1, 0.03)} shake={addShake(shake(F, tB, { amp: 5, dur: 10, seed: "b1" }), shake(F, tP, { amp: 7, dur: 9, seed: "b2" }))}>
          <Gotham frame={F} flash={flash} signal={1} sign={[-14, 76, -120]} signSize={30} />
          {man("batman", LEDGE, { mood, wind: gust, gaze: gz([[0, [0, -0.3]], [tP - 3, [0, 0]]], 4), brow: 0.6 * bump(tP - 2, 3, 14), glow: 0.4 })}
        </CineStage>
        <Caption lines={["EVERYONE WANTS", "TO BE *BATMAN*"]} start={-12} end={tP - 2} y={CAP_Y} size={104} highlight={GOLD} />
        <Caption lines={["*NO* POWERS."]} start={tP - 2} end={C.gear + PUSH} y={CAP_Y} size={130} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ GEAR: money, gadgets, training, then the whole cave
  const caveLight = { tint: "#C0CCEE", key: [-6, 8, 9] as V3, keyK: 0.4, rim: "#7AB8FF", rimDir: [2, 6, -10] as V3, rimK: 0.75 };
  const BAT_AT: V3 = [1.25, 0.12, -0.05];
  const tT = C.training;
  /** The punch into the bag on "training": cock, drive, hold, come back; a second one after it. */
  const punchArm = (t0: number): [number, number] => {
    const k = track(F, [[t0 - 8, 0], [t0 - 3, 1, "io"], [t0, 2, "out"], [t0 + 9, 2], [t0 + 16, 0, "io"]]);
    // 0 guard, 1 cocked, 2 extended
    const guard: [number, number] = [26, 138];
    const cock: [number, number] = [18, 150];
    const ext: [number, number] = [92, 96];
    return k < 1 ? [lerp(guard[0], cock[0], k), lerp(guard[1], cock[1], k)] : [lerp(cock[0], ext[0], k - 1), lerp(cock[1], ext[1], k - 1)];
  };
  const bagSwing = (t0: number, a: number) => (F < t0 ? 0 : a * Math.exp(-(F - t0) / 22) * Math.sin((2 * Math.PI * (F - t0)) / 30));
  const gear = () => {
    const goldTop: V3 = add3(GOLD_AT, [0, 1.3, 0]);
    const rack: V3 = add3(RACK_AT, [0, 1.85, 0]);
    const trainAt: V3 = [1.95, 2.05, -0.3];
    const wide: V3 = [1.5, 2.2, -1.6];
    const cam = orbCam(F, [
      { f: C.gear - 2, at: add3(goldTop, [0.05, 0.0, 0]), yaw: -16, dist: 3.4, h: 0.85, roll: -3 },
      { f: C.money + 6, at: goldTop, yaw: -10, dist: 2.9, h: 0.7, roll: -1 },
      { f: C.gadgets + 9, at: add3(rack, [0, -0.1, 0]), yaw: 4, dist: 4.3, h: 0.1, roll: 1 },
      { f: tT - 10, at: add3(rack, [0.15, -0.1, 0]), yaw: 6, dist: 4.0, h: 0.05, roll: 1.5 },
      { f: tT - 1, at: trainAt, yaw: 12, dist: 4.6, h: -0.15, roll: -1 },
      { f: C.feels, at: add3(trainAt, [-0.05, 0, 0]), yaw: 8, dist: 4.3, h: -0.1, roll: 0 },
      { f: C.actually, at: wide, yaw: -12, dist: 7.0, h: 0.9, roll: 0 },
      { f: C.body + PUSH, at: wide, yaw: -15, dist: 6.6, h: 0.85, roll: -1 },
    ]);
    const pos = cam.position;
    const p1 = punchArm(tT);
    const p2 = punchArm(tT + 17);
    const armR = F < tT + 13 ? p1 : p2;
    const swing = bagSwing(tT, 0.2) + bagSwing(tT + 17, 0.14);
    const ready = F >= C.feels + 4;
    const pose = { armR: ready ? ([lerp(armR[0], 14, e5((F - C.feels - 4) / 10)), lerp(armR[1], 18, e5((F - C.feels - 4) / 10))] as [number, number]) : armR, armL: [-28, -132] as [number, number], legR: [12, 2] as [number, number], legL: [-14, -4] as [number, number], armRFront: true, armLFront: true };
    const focusAt: V3 = F < C.gadgets + 4 ? goldTop : F < tT - 6 ? rack : add3(BAT_AT, [0, 2.3, 0]);
    const glint = hit(C.money, 6);
    const fist = (t0: number): V3 => {
      const J = heroJoints("batman", { ...pose, armR: punchArm(t0) });
      return add3(BAT_AT, [J.armR.tip[0], J.armR.tip[1], 0.25]);
    };
    return (
      <>
        <CineStage sky="#05060A" look="lit" cardLight={caveLight} exposure={1.08} bloom={0.65} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[9, 40]} fogColor="#080A12" lens={{ focus: dist3(pos, focusAt), blur: 4, k: 1.1, far: 0.15 }} punch={easePunch(F, tT - 1, 0.035, 4, 6, 14)} shake={addShake(shake(F, tT, { amp: 7, dur: 8, seed: "t1" }), shake(F, tT + 17, { amp: 4, dur: 7, seed: "t2" }))}>
          <Batcave frame={F} swing={swing} spot={0.35} />
          {man("batman", BAT_AT, { pose, mood: "angry", expr: F >= tT - 2 && F < tT + 8 ? "grit" : undefined, wind: 0.15 + 0.3 * hit(tT, 8), gaze: gz([[0, [1.6, 0]], [C.feels + 4, [0, 0]]], 5), glow: 0.4, sq: -0.02 * hit(tT, 4) })}
          <Flare at={add3(goldTop, [0.25, 0.05, 0.12])} size={0.3 + 0.7 * glint} color="#FFF0C0" power={2.6} k={0.7 * glint} />
          <Flare at={add3(goldTop, [-0.4, -0.1, 0.12])} size={0.25 + 0.6 * hit(C.money + 4, 6)} color="#FFF0C0" power={2.6} k={0.6 * hit(C.money + 4, 6)} />
          <Impact frame={f2} start={tT} at={fist(tT)} size={0.42} color="#FFE6B0" hot="#FFB24A" life={9} rays={10} sparks={6} />
          <Impact frame={f2} start={tT + 17} at={fist(tT + 17)} size={0.3} color="#FFE6B0" hot="#FFB24A" life={8} rays={8} sparks={4} />
          <Flare at={add3(rack, [0.72, 0.7, 0.2])} size={0.3 + 1.0 * hit(C.gadgets + 2, 6)} color="#E8F6FF" power={3} k={0.8 * hit(C.gadgets + 2, 6)} />
        </CineStage>
        <Caption lines={["*MONEY*."]} start={C.money - 2} end={C.gadgets - 1} y={CAP_Y} size={130} highlight={GOLD} />
        <Caption lines={["*GADGETS*."]} start={C.gadgets - 1} end={tT - 2} y={CAP_Y} size={130} highlight="#7AD0FF" />
        <Caption lines={["*TRAINING*."]} start={tT - 2} end={C.feels} y={CAP_Y} size={130} highlight={GOLD} />
        <Caption lines={["FEELS *DOABLE*."]} start={C.actually - 4} end={C.body + PUSH} y={CAP_Y} size={118} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ BODY: a hard landing, and it costs him
  const PAIN = "#FF4A3A";
  const body = () => {
    const tL = C.body + 12;
    const tPay = C.pay;
    const LAND: V3 = [0, 0.12, -0.6];
    const t0 = C.body - PUSH;
    // he drops into the frame (gravity: slow at the top, fast at the bottom) and lands in a crouch
    const k = Math.max(0, Math.min(1, (F - t0) / (tL - t0)));
    const y = F < tL ? 7.5 * (1 - k * k) : 0;
    const fallPose = { armR: [128, 150] as [number, number], armL: [-128, -150] as [number, number], legR: [10, -14] as [number, number], legL: [-14, 4] as [number, number] };
    const crouch = { armR: [30, 18] as [number, number], armL: [-62, -40] as [number, number], legR: [56, -42] as [number, number], legL: [-40, 30] as [number, number] };
    const rise = e5((F - C.though) / 16);
    const halfUp = { armR: [22, 8] as [number, number], armL: [-34, -20] as [number, number], legR: [34, -24] as [number, number], legL: [-24, 16] as [number, number] };
    const mixP = (a: typeof crouch, b: typeof crouch, t: number) => ({
      armR: [lerp(a.armR[0], b.armR[0], t), lerp(a.armR[1], b.armR[1], t)] as [number, number],
      armL: [lerp(a.armL[0], b.armL[0], t), lerp(a.armL[1], b.armL[1], t)] as [number, number],
      legR: [lerp(a.legR[0], b.legR[0], t), lerp(a.legR[1], b.legR[1], t)] as [number, number],
      legL: [lerp(a.legL[0], b.legL[0], t), lerp(a.legL[1], b.legL[1], t)] as [number, number],
    });
    const settle = e5((F - tL) / 5);
    const P = F < tL ? fallPose : rise > 0 ? mixP(crouch, halfUp, rise) : mixP(fallPose, crouch, settle);
    const flinch = bump(tPay, 2, 12);
    const pose = { ...P, head: 8 * flinch + 4 * (1 - rise) * (F >= tL ? 1 : 0), armRFront: true, armLFront: false };
    const at: V3 = add3(LAND, [0, y, 0]);
    const J = heroJoints("batman", pose);
    const pt = (q: [number, number], dz = 0.3): V3 => add3(at, [q[0], q[1], dz]);
    const cam = orbCam(F, [
      { f: t0, at: add3(LAND, [0, 2.0, 0]), yaw: -6, dist: 5.4, h: 0.1, roll: 2 },
      { f: tL, at: add3(LAND, [0, 1.6, 0]), yaw: -3, dist: 5.0, h: 0.2, roll: 0 },
      { f: tPay - 2, at: add3(LAND, [0.1, 1.55, 0]), yaw: 0, dist: 4.6, h: 0.15, roll: -1 },
      { f: tPay + 6, at: add3(LAND, [0.15, 1.6, 0]), yaw: 4, dist: 3.7, h: 0.1, roll: -2.5 },
      { f: C.knee + PUSH, at: add3(LAND, [0.15, 1.8, 0]), yaw: 6, dist: 3.5, h: 0.1, roll: -3 },
    ]);
    const pos = cam.position;
    const sq = F >= tL ? 0.09 * Math.exp(-(F - tL) / 3) * Math.cos((F - tL) * 0.6) : -0.05 * k;
    return (
      <>
        <CineStage sky="#05060A" look="lit" cardLight={caveLight} exposure={1.08} bloom={0.65} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[9, 40]} fogColor="#080A12" lens={{ focus: dist3(pos, add3(at, [0, 1.6, 0])), blur: 4, k: 1.1, far: 0.15 }} punch={easePunch(F, tPay - 1, 0.04, 4, 8, 16)} shake={addShake(shake(F, tL, { amp: 10, dur: 10, seed: "ld" }), shake(F, tPay, { amp: 6, dur: 8, seed: "py" }))}>
          <Batcave frame={F} swing={0.02 * Math.sin(F * 0.08)} spot={0.35} />
          {man("batman", at, { pose, mood: F >= tPay - 1 ? "angry" : "neutral", expr: F >= tPay - 1 ? "pain" : F >= tL && F < tL + 6 ? "grit" : undefined, wind: F < tL ? 1.4 : 0.3 + 0.8 * hit(tL, 8), blink: F >= tPay && F < tPay + 6 ? 1 : 0, glow: 0.4, sq })}
          {/* the dust thrown up by the landing */}
          <Impact frame={f2} start={tL} at={add3(LAND, [0, 0.15, 0.35])} size={0.9} color="#8A90A8" hot="#C8CEE0" core="#E8ECF8" life={12} rays={0} sparks={10} squashY={0.35} />
          {/* where it hurts: both knees, the lower back, the shoulder */}
          <Impact frame={f2} start={tPay} at={pt(J.legR.knee)} size={0.36} color={PAIN} hot="#FFD0C8" life={12} rays={9} sparks={4} />
          <Impact frame={f2} start={tPay + 2} at={pt(J.legL.knee)} size={0.3} color={PAIN} hot="#FFD0C8" life={11} rays={8} sparks={3} />
          <Impact frame={f2} start={tPay + 4} at={pt(J.hip, 0.32)} size={0.32} color={PAIN} hot="#FFD0C8" life={11} rays={8} sparks={3} />
          <Impact frame={f2} start={tPay + 6} at={pt(J.armL.sh)} size={0.28} color={PAIN} hot="#FFD0C8" life={10} rays={7} sparks={3} />
        </CineStage>
        <Caption lines={["YOUR BODY", "*PAYS* FOR IT."]} start={tPay - 3} end={C.knee + PUSH} y={CAP_Y + 0.08} size={110} highlight={PAIN} />
      </>
    );
  };

  // ============================================================ KNEE: the doctor and the X-ray (The Dark Knight Rises)
  const DOC_AT: V3 = [1.45, 0, 0.15];
  const BRUCE_AT: V3 = [-0.95, 0, 0.3];
  const knee = () => {
    const tD = C.doctor;
    const tC = C.cartilage;
    const mid: V3 = [0.3, 1.9, 0];
    const film: V3 = add3(XRAY_JOINT, [0, 0.05, 0]);
    const cam = orbCam(F, [
      { f: C.knee - PUSH, at: add3(mid, [0, 0.05, 0]), yaw: 8, dist: 6.6, h: 0.35, roll: 1.5 },
      { f: tD - 2, at: mid, yaw: 3, dist: 6.0, h: 0.3, roll: 0 },
      { f: tC - 8, at: add3(mid, [0, 0.25, -0.6]), yaw: 0, dist: 4.6, h: 0.2, roll: -1 },
      { f: tC + 6, at: film, yaw: -2, dist: 1.75, h: 0.05, roll: -2 },
      { f: C.playboy + PUSH, at: film, yaw: -4, dist: 1.5, h: 0.04, roll: -3 },
    ]);
    const pos = cam.position;
    const point = e5((F - (tD - 4)) / 7);
    const docPose = { armL: [lerp(-8, -118, point), lerp(-8, -142, point)] as [number, number], armR: [10, 14] as [number, number], armLFront: false };
    const ring = e5((F - (tC - 2)) / 5);
    return (
      <>
        <CineStage sky="#C8D8D8" look="lit" cardLight={{ tint: "#FFF8F0", key: [-6, 5, 6], keyK: 0.5, rim: "#FFFFFF", rimDir: [6, 6, -8], rimK: 0.4 }} exposure={1.0} bloom={0.55} bloomRadius={0.6} camera={cam} overscan={1.03} fog={false} lens={{ focus: dist3(pos, F < tC - 6 ? add3(mid, [0, 0.6, 0.2]) : film), blur: 3.5, k: 1.0, far: 0.2 }} punch={easePunch(F, C.kneeW - 1, 0.03, 4, 8, 14)} shake={shake(F, tC, { amp: 4, dur: 7, seed: "kc" })}>
          <Clinic frame={F} ring={ring} />
          {man("bruceold", BRUCE_AT, { mood: F >= tC ? "sad" : "neutral", gaze: gz([[0, [1.4, 0.2]], [tD, [1.8, 0.6]], [tC - 2, [1.4, 0.9]]], 5), brow: 0.6 * bump(tC, 3, 16), head: -3 * e5((F - tC) / 8), glow: 0, item: true })}
          {man("doctor", DOC_AT, { pose: docPose, mood: "neutral", gaze: gz([[0, [-1.6, 0.1]], [tD - 3, [-1.4, 0.8]], [tC + 6, [-1.8, 0.1]]], 4), head: 3 * point, glow: 0 })}
          <Flare at={add3(XRAY_JOINT, [0, 0, 0.05])} size={0.5 + 0.25 * Math.sin(F * 0.5)} color="#FF3A2A" power={2.2} k={0.7 * ring} />
        </CineStage>
        <Chip text="THE DARK KNIGHT RISES (2012)" start={C.rises - 3} end={C.playboy + PUSH} />
        <Caption lines={["NO *CARTILAGE*", "LEFT IN HIS KNEE."]} start={tC - 2} end={C.playboy + PUSH} y={CAP_Y + 0.1} size={100} highlight={PAIN} />
      </>
    );
  };

  // ============================================================ PLAYBOY: the careless billionaire at a gala, until the signal
  const BRUCE_PARTY: V3 = [0, 0, 0.4];
  const playboy = () => {
    const tA = C.act;
    const tBn = C.billionaire;
    const tN = C.night;
    const toast = e5((F - (tA - 3)) / 7) * (1 - e5((F - (tBn - 14)) / 8));
    const armR: [number, number] = [lerp(32, 128, toast), lerp(122, 160, toast)];
    // the bottle in the left hand, held out; the cork goes on "billionaire"
    const up = e5((F - (tBn - 10)) / 6) * (1 - e5((F - (C.nobody + 4)) / 10));
    const armL: [number, number] = [lerp(-24, -38, up), lerp(-70, -158, up)];
    const turn = e5((F - (tN - 4)) / 8);
    const laughK = F < tN - 4 ? Math.max(bump(tA, 3, 16), bump(tBn + 2, 3, 16)) : 0;
    const pose = { armR, armL, head: lerp(-4 * toast - 7 * laughK, 4, turn), lean: 2 * Math.sin(F * 0.06) * (1 - turn), armRFront: true, armLFront: false };
    const J = heroJoints("bruce", pose);
    const hand: V3 = add3(BRUCE_PARTY, [J.armL.tip[0], J.armL.tip[1], 0.25]);
    const sig = e5((F - (tN - 6)) / 6);
    const cam = orbCam(F, [
      { f: C.playboy - PUSH, at: [0.15, 2.3, 0.4], yaw: -10, dist: 5.4, h: 0.2, roll: 1.5 },
      { f: tA, at: [0.1, 2.35, 0.4], yaw: -6, dist: 4.8, h: 0.15, roll: 0 },
      { f: tBn - 3, at: [-0.35, 2.55, 0.4], yaw: -4, dist: 3.5, h: 0.1, roll: -2 },
      { f: tBn + 10, at: [-0.3, 2.6, 0.4], yaw: -2, dist: 3.3, h: 0.1, roll: -1.5 },
      { f: C.nobody + 6, at: [0.0, 2.4, 0.2], yaw: 16, dist: 4.9, h: 0.35, roll: 1.5 },
      { f: tN - 4, at: [0.3, 2.5, 0.2], yaw: 6, dist: 4.8, h: 0.2, roll: 0.5 },
      { f: tN + 8, at: [0.55, 2.75, -0.7], yaw: 9, dist: 5.4, h: -0.05, roll: 2 },
      { f: C.arkham + PUSH, at: [0.6, 2.8, -0.8], yaw: 11, dist: 5.1, h: -0.05, roll: 2.5 },
    ]);
    const pos = cam.position;
    const guests: [HeroWho, V3, number][] = [
      ["steveciv", [-2.4, 0, -1.4], 1],
      ["doctor", [2.6, 0, -1.9], -1],
      ["bruce", [-3.6, 0, -3.2], 1],
      ["joker", [3.9, 0, -3.6], -1],
      ["banner", [-1.2, 0, -3.8], 1],
    ];
    return (
      <>
        <CineStage sky="#1A100C" look="lit" cardLight={{ tint: "#FFE8CC", key: [-5, 6, 8], keyK: 0.45, rim: "#FFC880", rimDir: [3, 6, -8], rimK: 0.7 }} exposure={1.02} bloom={0.65} bloomRadius={0.7} camera={cam} overscan={1.03} fog={false} lens={{ focus: dist3(pos, add3(BRUCE_PARTY, [0, 2.5, 0])), blur: 6, k: 1.2, far: 0.6 }} punch={easePunch(F, tBn - 1, 0.03, 4, 8, 14)} shake={shake(F, tBn, { amp: 4, dur: 7, seed: "pp" })}>
          <Gala frame={F} signal={sig} />
          {guests.map(([who, at, fc], i) => (
            <Casts key={`gst${i}`}>
              <group position={at}>
                <Hero who={who} frame={f2 + i * 7} fps={fps} boil={boil} shadow={false} name={`g${i}`} facing={fc as 1 | -1} mono="#3A2A30" armR={i % 2 ? 24 : 10} armL={i % 2 ? 10 : 30} item={false} />
              </group>
            </Casts>
          ))}
          {man("bruce", BRUCE_PARTY, { pose, mood: turn > 0.4 ? "neutral" : "smirk", expr: turn > 0.4 ? undefined : "grin", sq: -0.015 * laughK, gaze: gz([[0, [-0.6, 0.2]], [tA, [0, 0.6]], [tBn + 16, [-0.8, 0]], [tN - 3, [1.7, 1.2]]], 4), brow: 0.6 * bump(tN - 2, 3, 16), glow: 0 })}
          <Bottle at={hand} tilt={-0.5} pop={F - tBn} />
          {/* the foam that comes out with the cork */}
          {Array.from({ length: 14 }, (_, i) => {
            const t = F - tBn;
            if (t < 0 || t > 16) return null;
            const a = -0.5 + (random(`fm-a${i}`) - 0.5) * 0.7;
            const v = 0.06 + random(`fm-v${i}`) * 0.08;
            const neck = add3(hand, [Math.sin(a) * 0.55, Math.cos(a) * 0.55, 0.05]);
            return <Flare key={`fm${i}`} at={[neck[0] + Math.sin(a) * v * t, neck[1] + Math.cos(a) * v * t - 0.004 * t * t, neck[2]]} size={0.14 + 0.08 * random(`fm-s${i}`)} color="#FFF8E0" power={1.6} k={0.9 * (1 - t / 16)} />;
          })}
        </CineStage>
        <Caption lines={["PLAY THE *CARELESS*", "BILLIONAIRE."]} start={tA - 2} end={tN - 6} y={CAP_Y + 0.08} size={98} highlight={GOLD} />
        <Caption lines={["SO NOBODY ASKS WHERE", "YOU GO AT *NIGHT*."]} start={tN - 6} end={C.arkham + PUSH} y={CAP_Y + 0.08} size={88} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ ARKHAM: the Joker walks out of the asylum again (comics)
  const arkham = () => {
    const tJ = C.joker;
    const tE = C.escaping;
    const open = F < tE ? 0 : Math.min(1.08, e5((F - tE) / 5) * 1.08) - 0.08 * e5((F - tE - 5) / 6);
    const walk = e5((F - (tE + 2)) / 22);
    const JZ = lerp(GATE_Z - 0.9, GATE_Z + 2.6, walk);
    const stride = F >= tE + 2 && F < tE + 26 ? Math.sin((F - tE) * 0.42) : 0;
    const jPose = { armR: [lerp(18, 72, e5((F - tE) / 6)), lerp(26, 120, e5((F - tE) / 6))] as [number, number], armL: [lerp(-18, -72, e5((F - tE) / 6)), lerp(-26, -120, e5((F - tE) / 6))] as [number, number], legR: [8 + 10 * stride, -2 + 4 * Math.max(0, stride)] as [number, number], legL: [-8 + 10 * stride, 2 - 4 * Math.max(0, -stride)] as [number, number], head: -3 * e5((F - tE) / 8) };
    const joker: V3 = [0, 0.05 * Math.abs(stride), JZ];
    const fl = 1.0 * hit(C.arkham + 2, 3) + 0.6 * hit(C.arkham + 7, 3) + 0.8 * hit(C.comics - 6, 3);
    const cam = orbCam(F, [
      { f: C.arkham - PUSH, at: [0, 7, -22], yaw: 6, dist: 30, h: 1.5, roll: -1.5 },
      { f: tJ - 2, at: [0, 3.6, GATE_Z - 2], yaw: 2, dist: 14, h: -0.4, roll: 0 },
      { f: tE, at: [0, 2.6, GATE_Z - 0.5], yaw: -2, dist: 8.2, h: -0.6, roll: 0.5 },
      { f: C.arkhamW, at: [0, 3.2, GATE_Z + 1.4], yaw: -4, dist: 6.4, h: -1.4, roll: 2 },
      { f: C.robin + PUSH, at: [0, 3.3, GATE_Z + 1.8], yaw: -6, dist: 6.0, h: -1.5, roll: 3 },
    ]);
    const pos = cam.position;
    return (
      <>
        <CineStage sky="#06080A" look="lit" cardLight={{ tint: "#C8D4E8", key: [-4, 6, 9], keyK: 0.45, rim: "#B8D0FF", rimDir: [-6, 8, -12], rimK: 0.85 }} exposure={1.05} bloom={0.65} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[18, 90]} fogColor="#0C1014" lens={{ focus: dist3(pos, add3(joker, [0, 2.4, 0])), blur: 3, k: 1.0, far: 0.08 }} flash={0.1 * fl} flashColor="#E0E8FF" punch={easePunch(F, tE - 1, 0.035, 4, 8, 14)} shake={addShake(shake(F, tE, { amp: 8, dur: 9, seed: "ge" }), shake(F, C.arkhamW, { amp: 5, dur: 8, seed: "aw" }))}>
          <Arkham frame={F} flash={fl} open={open} />
          {man("joker", joker, { pose: jPose, mood: "smirk", expr: F >= tE - 1 ? "shout" : undefined, gaze: gz([[0, [0, 0.3]], [tJ, [0, 0]]], 4), brow: 0.5 * bump(tE, 3, 14), glow: 0 })}
          {F >= C.arkham + 2 && F < C.arkham + 7 ? <Bolt3D from={[-14, 40, -60]} to={[-8, 4, -40]} seed={`ab-${f2}`} color="#E0E8FF" radius={0.18} jag={0.12} /> : null}
          {F >= C.arkhamW - 1 && F < C.arkhamW + 5 ? <Bolt3D from={[12, 42, -50]} to={[6, 6, -34]} seed={`ab2-${f2}`} color="#E0E8FF" radius={0.16} jag={0.12} /> : null}
        </CineStage>
        <Rain seed={f2} k={1} />
        <Chip text="IN THE COMICS" start={C.comics - 3} end={C.robin + PUSH} />
        <Caption lines={["THE JOKER *KEEPS*", "ESCAPING."]} start={tE - 2} end={C.robin + PUSH} y={CAP_Y + 0.1} size={104} highlight="#8ADA6A" />
      </>
    );
  };

  // ============================================================ ROBIN: the memorial case in the cave
  const robin = () => {
    const caseTop: V3 = add3(ROBIN_CASE, [0, 1.95, 0]);
    const BAT_M: V3 = add3(ROBIN_CASE, [1.35, 0.12, 0.75]);
    const cam = orbCam(F, [
      { f: C.robin - PUSH, at: add3(caseTop, [0.55, 0.15, 0]), yaw: 14, dist: 5.4, h: 0.3, roll: -1.5 },
      { f: C.robins, at: add3(caseTop, [0.35, 0.05, 0]), yaw: 6, dist: 4.4, h: 0.2, roll: 0 },
      { f: C.still + PUSH, at: add3(caseTop, [0.2, 0.0, 0]), yaw: 2, dist: 3.8, h: 0.15, roll: 1 },
    ]);
    const pos = cam.position;
    return (
      <>
        <CineStage sky="#030406" look="lit" cardLight={{ tint: "#B8C0D8", key: [-3, 7, 6], keyK: 0.3, rim: "#FFE6C0", rimDir: [-2, 8, -6], rimK: 0.7 }} exposure={1.05} bloom={0.6} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[7, 30]} fogColor="#05060A" lens={{ focus: dist3(pos, caseTop), blur: 4.5, k: 1.15, far: 0.3 }} punch={easePunch(F, C.killed - 1, 0.025, 5, 10, 18)}>
          <Batcave frame={F} spot={1} lights={0.28} />
          {man("batman", BAT_M, { mood: "sad", head: 10, gaze: [-1.2, -0.8], wind: 0.08, glow: 0.3, blink: blinkAt(C.robins + 4) })}
        </CineStage>
        <Chip text="A DEATH IN THE FAMILY (1988)" start={C.robin - 3} end={C.still + PUSH} />
        <Caption lines={["HE KILLED", "A *ROBIN*."]} start={C.killed - 2} end={C.still + PUSH} y={CAP_Y + 0.12} size={110} highlight={PAIN} />
      </>
    );
  };

  // ============================================================ STILL / END: on the ledge with the Joker, the fist that never lands
  const faceoff = () => {
    const tS = C.still;
    const tK = C.killW;
    const tE = C.endL;
    const BAT_F: V3 = [0.45, 0, 0.05];
    const JOK_F: V3 = [-0.78, 0, -0.12];
    // the fist: cocked on "still", shaking on "kill", lowered after; the left hand holds the Joker's lapel
    const cock = e5((F - (tS - 4)) / 6) * (1 - e5((F - (tE + 2)) / 14));
    const tremble = F >= tK - 4 && F < tE + 4 ? 2.5 * Math.sin(F * 2.1) : 0;
    const armR: [number, number] = [lerp(14, 150, cock) + tremble, lerp(18, 168, cock)];
    const grip = e5((F - (tS - 6)) / 6) * (1 - e5((F - (tE + 10)) / 10));
    const armL: [number, number] = [lerp(-14, -84, grip), lerp(-18, -96, grip)];
    const bPose = { armR, armL, head: lerp(0, -3, cock) + 5 * e5((F - (tE + 6)) / 10), armRFront: false, armLFront: true };
    const jPose = { lean: -9 * grip, head: -6 * grip, armR: [24, 40] as [number, number], armL: [-30 - 30 * grip, -60 - 40 * grip] as [number, number] };
    const face: V3 = add3(BAT_F, [0, 2.6, 0]);
    const two: V3 = [-0.15, 2.3, 0];
    const cam = orbCam(F, [
      { f: tS - PUSH, at: add3(two, [0, 0.1, 0]), yaw: -8, dist: 5.8, h: -1.0, roll: 2 },
      { f: tK, at: two, yaw: -3, dist: 4.9, h: -0.8, roll: 0 },
      { f: tE, at: add3(two, [0.2, 0.15, 0]), yaw: 2, dist: 4.4, h: -0.7, roll: -1 },
      { f: C.live - 2, at: add3(face, [-0.3, -0.25, 0]), yaw: 4, dist: 4.4, h: -0.8, roll: -1.5 },
      { f: C.end, at: add3(BAT_F, [0, 2.0, 0]), yaw: 9, dist: 5.9, h: -1.25, roll: -3 },
    ]);
    const pos = cam.position;
    const fl = 0.7 * hit(tS, 3) + 0.5 * hit(tK, 3);
    return (
      <>
        <CineStage sky="#05060C" look="lit" cardLight={{ tint: "#B8C4E8", key: [-6, 4, 10], keyK: 0.35, rim: "#B8CCFF", rimDir: [6, 8, -14], rimK: 0.8 }} exposure={1.05} bloom={0.7} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[60, 330]} fogColor="#120E14" lens={{ focus: dist3(pos, face), blur: 3.5, k: 1.0, far: 0.08 }} flash={0.08 * hit(tS, 3)} flashColor="#DDE6FF" punch={easePunch(F, tS - 1, 0.035, 4, 8, 14)} shake={addShake(shake(F, tS, { amp: 6, dur: 9, seed: "s1" }), shake(F, tK, { amp: 3, dur: 12, seed: "s2" }))}>
          <Gotham frame={F} flash={fl} signal={1} sign={[-14, 76, -120]} signSize={30} />
          {man("joker", JOK_F, { pose: jPose, mood: "smirk", expr: (F >= tS && F < tE + 6) || (F >= C.jokerE - 2 && F < C.live + 4) ? "shout" : "grin", gaze: gz([[0, [1.6, 0.3]], [C.could, [0.6, 0]]], 4), glow: 0 })}
          {man("batman", BAT_F, { pose: bPose, mood: F >= tE + 6 ? "sad" : "angry", expr: F >= tS && F < tE + 4 ? "grit" : undefined, wind: 0.5 + 0.25 * Math.sin(F * 0.05), gaze: gz([[0, [-1.8, -0.2]], [tE + 8, [-0.6, -1.0]], [C.live, [0, -0.3]]], 5), brow: 0.6 * bump(tK, 3, 14), glow: 0.4 })}
        </CineStage>
        <Caption lines={["HE STILL", "WOULDN'T *KILL* HIM."]} start={tS - 2} end={tE} y={CAP_Y + 0.1} size={104} highlight={PAIN} />
        <Caption lines={["COULD YOU LET", "THE JOKER *LIVE?*"]} start={tE - 1} end={C.end + 30} y={CAP_Y + 0.1} size={104} highlight="#8ADA6A" />
      </>
    );
  };

  const black = () => <AbsoluteFill style={{ background: "#000" }} />;
  const shots: { from: number; push?: Dir; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.gear, push: "left", render: gear },
    { from: C.body, push: "down", render: body },
    { from: C.knee, push: "left", render: knee },
    { from: C.playboy, push: "left", render: playboy },
    { from: C.arkham, push: "left", render: arkham },
    { from: C.robin, push: "left", render: robin },
    { from: C.still, push: "left", render: faceoff },
  ];
  // Panel pushes, no gap between the panels (the house transition): one direction for every change of scene.
  const PUSH = 14;
  const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  return (
    <AbsoluteFill style={{ background: "#000000", fontFamily: COMIC_FONT }}>
      {shots.map((s, i) => {
        const next = shots[i + 1];
        const to = next ? next.from + (next.push ? PUSH : 0) : C.end + 30;
        if (F < s.from || F >= to) return null;
        let tx = 0;
        let ty = 0;
        let sc = 1;
        if (s.push && F < s.from + PUSH) {
          const e = 1 - ease((F - s.from) / PUSH);
          const [dx, dy] = vec(s.push);
          tx = -dx * e * w;
          ty = -dy * e * h;
          sc = 1 + 0.04 * e;
        } else if (next?.push && F >= next.from) {
          const e = ease((F - next.from) / PUSH);
          const [dx, dy] = vec(next.push);
          tx = dx * e * w;
          ty = dy * e * h;
          sc = 1 + 0.04 * e;
        }
        return (
          <AbsoluteFill key={i} style={{ transform: tx || ty ? `translate(${tx}px, ${ty}px) scale(${sc})` : undefined, overflow: "hidden" }}>
            {s.render()}
          </AbsoluteFill>
        );
      })}
      {audio ? <Audio src={staticFile("audio/batman/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
