import React from "react";
import { AbsoluteFill, Audio, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { mixPose, Pose, sprint } from "../characters/Figure";
import { Hero, heroJoints, HeroProps, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Bolt3D, InkTube, V3 } from "../comic3d/InkTube";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { addShake, boilStep, lerp, onTwos, shake, smooth01 } from "../comic3d/timing";
import timeline from "../data/batman.timeline.json";
import { keyed, track } from "./armyPoses";
import { Impact } from "./fightFx";
import { DustCloud, FloorRing, Motes, PainMark } from "./batFx";
import { Arkham, Batcave, Bottle, caveMats, Clinic, Gala, GALA_SIGNAL, GATE_Z, getBatarang, GOLD_AT, Gotham, HEAVY_BAG, LEDGE, RACK_AT, ROBIN_CASE, XRAY_JOINT } from "./batSets";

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
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** The bat-signal over Gotham: from the opening low angle it sits just above Batman's head (the end shot matches it, so the Short loops). */
const SIGN: V3 = [-14, 90, -120];
const SIGN_SIZE = 24;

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

export const WhyBatman: React.FC<{ audio?: boolean; thumb?: string }> = ({ audio = true, thumb }) => {
  /** `thumb` makes a still for the thumbnail with that text ("LINE|LINE"): Batman on the ledge under the lightning, on the word "Batman". */
  const liveFrame = useCurrentFrame();
  const F = thumb ? C.batman + 2 : liveFrame;
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const u = (a: number, b: number) => smooth01((F - a) / (b - a));
  // Batman keeps his cape hanging unless a shot asks for the wings (`wings`)
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} wings={0} {...p} />;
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

  const m2 = (p: readonly number[], q: readonly number[], t: number): [number, number] => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];

  /** The top of his jump: the Short ends here (he leaps off the ledge) and begins here (he drops back onto it). */
  const DIVE = { armR: [108, 124], armL: [-108, -124], legR: [44, -34], legL: [-44, 34], head: 8 } as const;
  const H0 = 3.4;
  const TILT0 = 0.42;
  // ============================================================ HOOK: he drops out of the storm in front of the signal, lands on the ledge, stands;
  // then turns, sprints along the parapet and dives off it into the city
  const hook = () => {
    const tB = C.batman;
    const tP = C.powers;
    const tLand = 9; // boots hit the stone
    const tRise = 15; // starts to stand
    const tTurn = tB + 12; // the middle of the turn: the body is half way round
    const tRun = tTurn + 9; // first stride
    const tJump = tP - 2; // leaves the end of the ledge
    const XJ = 6.3;
    // ---- where he is
    const runK = clamp01((F - tRun) / (tJump - tRun));
    const air = Math.max(0, F - tJump);
    const VX = (XJ * 1.6) / (tJump - tRun); // his speed at the end of the run
    const bx = F < tRun ? 0 : F < tJump ? XJ * runK ** 1.6 : XJ + VX * air;
    const by = F < tLand ? H0 * (1 - (F / tLand) ** 2) : F < tJump ? 0 : 0.34 * air - 0.021 * air * air;
    const side = F >= tTurn;
    // the frames his boots hit the stone in the run (the lowest points of the sprint cycle): spray there, and the sound
    const steps = [1, 2, 3, 4, 5].map((n) => Math.round(tRun + (tJump - tRun) * ((n * Math.PI - 1.4) / 2.5 / XJ) ** (1 / 1.6)));
    // ---- the drop and the landing (front view)
    const LANDED = { armR: [24, 12], armL: [-66, -34], legR: [58, -44], legL: [-46, 34], head: 16 } as const;
    const UP = { armR: [15, 34], armL: [-15, -34], legR: [9, 1], legL: [-9, -1], head: 0 } as const;
    const mixF = (A: typeof DIVE | typeof LANDED | typeof UP, B: typeof DIVE | typeof LANDED | typeof UP, t: number) => ({ armR: m2(A.armR, B.armR, t), armL: m2(A.armL, B.armL, t), legR: m2(A.legR, B.legR, t), legL: m2(A.legL, B.legL, t), head: lerp(A.head, B.head, t) });
    const rise = e5((F - tRise) / 13);
    const fists = bump(tB - 2, 4, 26);
    const frontP = F < tLand - 2 ? mixF(DIVE, DIVE, 0) : F < tLand + 1 ? mixF(DIVE, LANDED, e5((F - (tLand - 2)) / 3)) : mixF(LANDED, UP, rise);
    const front = {
      ...frontP,
      armR: [frontP.armR[0] + 5 * fists, frontP.armR[1] + 34 * fists] as [number, number],
      armL: [frontP.armL[0] - 5 * fists, frontP.armL[1] - 34 * fists] as [number, number],
      // the head comes up last, lifts on "Batman", and turns toward the run before the body does
      head: lerp(frontP.head, frontP.head + 10 * (1 - e5((F - (tRise + 6)) / 10)), rise) - 4 * bump(tB, 3, 18),
      // the shoulders come round toward the run (the rig narrows the body), weight going onto the leading leg
      view: 0.46 * e5((F - (tTurn - 6)) / 6),
      lean: 5 * e5((F - (tTurn - 6)) / 6),
    };
    // ---- the run and the dive (side view)
    const SET: Pose = { view: 1, lean: 24, head: -16, armR: [-34, 44], armL: [52, 104], legR: [52, -12], legL: [-12, -54], footL: 34 };
    const TAKE: Pose = { view: 1, lean: 30, head: -22, armR: [118, 150], armL: [-64, -24], legR: [-30, -44], legL: [62, -38], footR: 52, footL: 20 };
    const GLIDE: Pose = { view: 1, lean: 8, head: -34, armR: [150, 166], armL: [138, 158], legR: [-10, -24], legL: [-20, -46], footR: 62, footL: 62 };
    const ph = 0.9 + bx * 2.5;
    const STAND: Pose = { view: 1, lean: 3, head: -2, armR: [10, 34], armL: [-12, 26], legR: [10, 2], legL: [-9, -10] };
    const turned: Pose = { ...mixPose(STAND, SET, e5((F - (tTurn + 2)) / 6)), view: lerp(0.54, 1, e5((F - tTurn) / 6)) };
    const sideP: Pose = F < tRun ? turned : F < tJump - 2 ? mixPose(SET, sprint(ph, lerp(0.75, 1, runK), 26), e5((F - tRun) / 4)) : F < tJump + 2 ? mixPose(sprint(ph, 1, 26), TAKE, e5((F - (tJump - 2)) / 4)) : mixPose(TAKE, GLIDE, e5((F - (tJump + 2)) / 9));
    // the dive: he tips head first as he comes over the top
    const tip = -1.15 * e5((F - (tJump + 3)) / 16);
    const sq = F < tLand ? -0.05 : F < tRise + 4 ? 0.13 * Math.exp(-(F - tLand) / 2.5) * Math.cos((F - tLand) * 0.7) : side && F < tRun + 3 ? 0.045 * e5((F - (tTurn + 3)) / 5) * (1 - e5((F - tRun) / 3)) : 0;
    const tilt = TILT0 * (1 - e5(F / tLand));
    // ---- the camera: under him as he drops, down with the landing, round and up his body as he stands, then racing
    // along the ledge beside him and out over the street after him
    const foll: V3 = [bx, F < tJump ? 0 : by * 0.55, 0];
    const c0 = orbCam(F, [
      { f: 0, at: [0, 4.95, 0], yaw: 5, dist: 4.9, h: -3.7, roll: -3 },
      { f: tLand, at: [0, 1.25, 0], yaw: 11, dist: 5.6, h: -0.45, roll: 1 },
      { f: tLand + 5, at: [0, 1.2, 0], yaw: 13, dist: 5.0, h: -0.35, roll: 0 },
      { f: tB - 3, at: [0, 2.45, 0], yaw: -9, dist: 3.9, h: -1.7, roll: -2 },
      { f: tTurn - 2, at: [0.3, 2.3, 0], yaw: -10, dist: 4.4, h: -1.5, roll: -1 },
      { f: tRun + 7, at: [0.6, 1.75, 0], yaw: 15, dist: 5.8, h: -0.5, roll: 2 },
      { f: tJump, at: [0.8, 1.8, 0], yaw: 22, dist: 6.3, h: -0.2, roll: 3 },
      { f: tJump + 16, at: [0.7, 1.3, 0], yaw: 30, dist: 7.6, h: 0.9, roll: 5 },
      { f: C.gear + PUSH, at: [0.3, 0.9, 0], yaw: 34, dist: 8.6, h: 1.7, roll: 6 },
    ]);
    const cam: CameraShot = { ...c0, position: add3(c0.position as V3, foll), lookAt: add3(c0.lookAt as V3, foll) };
    const pos = cam.position as V3;
    const hero: V3 = [bx, by, 0];
    const flash = 0.7 * hit(0, 3) + 0.4 * hit(4, 2) + 0.95 * hit(tB, 3) + 0.55 * hit(tB + 5, 3);
    const bolt = (from: V3, to: V3, seed: string, r: number) => (
      <>
        <Bolt3D from={from} to={to} seed={seed} color="#F0F4FF" radius={r} jag={0.09} outlineWidth={0.12} />
        {[0.15, 0.45, 0.75, 1].map((t) => (
          <Flare key={t} at={mix3(from, to, t)} size={14} color="#B8C8FF" power={1.4} k={0.5} />
        ))}
      </>
    );
    const gust = F < tLand ? 1.3 : side ? lerp(0.5, 1.1, e5((F - tRun) / 8)) : 0.5 + 0.9 * hit(tLand, 7) + 0.2 * Math.sin(F * 0.05) + 0.6 * hit(tB, 10);
    const glow = 0.45 + 0.55 * hit(tB, 14);
    return (
      <>
        <CineStage sky="#05060C" look="lit" cardLight={{ tint: "#B8C4E8", key: [-6, 4, 10], keyK: 0.35, rim: "#B8CCFF", rimDir: [6, 8, -14], rimK: 0.8 }} exposure={1.05} bloom={0.7} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[60, 330]} fogColor="#120E14" lens={{ focus: dist3(pos, add3(hero, [0, 1.9, 0])), blur: 3.5, k: 1.0, far: 0.08 }} flash={0.12 * hit(tB, 3)} flashColor="#DDE6FF" punch={easePunch(F, tLand - 1, 0.03, 3, 5, 12) + easePunch(F, tB - 1, 0.035, 4, 8, 16) - 1} shake={addShake(shake(F, tLand, { amp: 12, dur: 10, seed: "b0" }), shake(F, tB, { amp: 6, dur: 10, seed: "b1" }), shake(F, tJump, { amp: 4, dur: 8, seed: "b2" }))}>
          <Gotham frame={F} flash={flash} signal={1} sign={SIGN} signSize={SIGN_SIZE} gargoyle={false} />
          <Casts>
            <group position={add3(hero, [0, 1.5, 0])} rotation={[side ? 0 : tilt, 0, side ? tip : 0]}>
              <group position={[0, -1.5, 0]} scale={[1 + 0.6 * sq, 1 - sq, 1]}>
                {side
                  ? HR("batman", { pose: sideP, mood: "angry", expr: F >= tJump - 3 && F < tJump + 8 ? "grit" : undefined, wind: gust, blink: blinkAt(tTurn - 2), glow: 0.45 })
                  : HR("batman", { pose: front, wings: 1, mood: "angry", expr: F >= tLand - 1 && F < tLand + 7 ? "grit" : undefined, wind: gust, gaze: gz([[0, [0, -0.6]], [tRise + 4, [0, -0.2]], [tB - 2, [0, 0.1]], [tTurn - 8, [1.8, 0]]], 4), brow: -0.4 * bump(tB, 3, 14), blink: blinkAt(tRise + 8, tTurn - 2), glow })}
              </group>
            </group>
          </Casts>
          {/* the landing: stone dust and spray kicked off the wet ledge */}
          <DustCloud frame={F} start={tLand} at={[0, 0.05, 0.3]} size={1.2} count={12} life={22} color="#A8B0C8" seed="hk" />
          {Array.from({ length: 10 }, (_, i) => {
            const t = F - tLand;
            if (t < 0 || t > 12) return null;
            const a = (random(`sp-a${i}`) - 0.5) * 2.4;
            const v = 0.1 + 0.12 * random(`sp-v${i}`);
            return <Flare key={`sp${i}`} at={[Math.sin(a) * v * t * 1.6, 0.1 + Math.cos(a) * v * t - 0.012 * t * t, 0.35]} size={0.1 + 0.06 * random(`sp-s${i}`)} color="#DCE6FF" power={1.6} k={0.8 * (1 - t / 12)} />;
          })}
          {/* each stride throws up a little spray */}
          {steps.map((t0, i) => (
            <DustCloud key={`st${i}`} frame={F} start={t0} at={[XJ * clamp01((t0 - tRun) / (tJump - tRun)) ** 1.6 - 0.25, 0.05, 0.2]} size={0.45} count={4} life={9} color="#A8B0C8" seed={`st${i}`} />
          ))}
          {F < 4 ? bolt([-30, 150, -150], [-46, 60, -130], `hb0-${F >> 1}`, 0.8) : null}
          {F >= tB && F < tB + 5 ? bolt([34, 146, -150], [14, 50, -118], `hb1-${f2}`, 0.9) : null}
        </CineStage>
        <Rain seed={f2} k={0.8} />
        {F > tJump + 2 ? <SpeedLines cx={0.5} cy={0.45} count={36} color="#DCE4FF" inner={330} seed={f2} opacity={0.35 * e5((F - tJump - 2) / 5)} thickness={1.6} /> : null}
        {thumb ? null : <Caption lines={["EVERYONE WANTS", "TO BE *BATMAN*"]} start={-12} end={tP - 2} y={CAP_Y + 0.1} size={104} highlight={GOLD} />}
        {thumb ? null : <Caption lines={["*NO* POWERS."]} start={tP - 2} end={C.gear + PUSH} y={CAP_Y + 0.1} size={130} highlight={GOLD} />}
      </>
    );
  };

  // ============================================================ GEAR: the gold; he takes a batarang off the rack and throws it at the lens;
  // side on at the heavy bag, three punches; then he turns to us, sure of himself, and fires off up into the dark
  const caveLight = { tint: "#C0CCEE", key: [-6, 8, 9] as V3, keyK: 0.4, rim: "#7AB8FF", rimDir: [2, 6, -10] as V3, rimK: 0.75 };
  const tT = C.training;
  /** Two-bone reach: the arm angles that put the wrist of `side` on a point in card space. */
  const reachArm = (who: HeroWho, pose: Partial<Pose>, side: "armL" | "armR", to: [number, number], elbow: "up" | "down" = "up"): [number, number] => {
    const A = heroJoints(who, pose)[side];
    const a = Math.hypot(A.el[0] - A.sh[0], A.el[1] - A.sh[1]);
    const b = Math.hypot(A.ha[0] - A.el[0], A.ha[1] - A.el[1]);
    const dx = to[0] - A.sh[0];
    const dy = to[1] - A.sh[1];
    const dl = Math.hypot(dx, dy) || 1;
    const d = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-3, dl));
    const tx = A.sh[0] + (dx / dl) * d;
    const ty = A.sh[1] + (dy / dl) * d;
    const phi = Math.atan2(dx, -dy);
    const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
    let best: [number, number] = [0, 0];
    let top = -Infinity;
    for (const up of [phi + al, phi - al]) {
      const el = [A.sh[0] + a * Math.sin(up), A.sh[1] - a * Math.cos(up)];
      const score = elbow === "up" ? el[1] : -el[1];
      if (score > top) {
        top = score;
        best = [(up * 180) / Math.PI, (Math.atan2(tx - el[0], -(ty - el[1])) * 180) / Math.PI];
      }
    }
    return best;
  };
  // the bag: each hit starts a new swing (the hits land as it comes back through the middle)
  const HITS: [number, number][] = [[tT, 0.2], [tT + 13, 0.13], [tT + 26, 0.34]];
  const bagSwing = () => {
    let sw = 0;
    for (const [t0, a] of HITS) if (F >= t0) sw = a * Math.exp(-(F - t0) / 24) * Math.sin((2 * Math.PI * (F - t0)) / 26);
    return sw;
  };
  const GUARD: Pose = { view: 1, lean: 8, head: -4, armR: [50, 132], armL: [34, 122], legR: [20, 2], legL: [-18, -24] };
  const WIND1: Pose = { view: 1, lean: -5, head: 1, armR: [-46, 66], armL: [46, 112], legR: [22, -4], legL: [-20, -30] };
  const CROSS: Pose = { view: 1, lean: 18, head: -10, armR: [86, 90], armL: [-38, 44], legR: [42, 8], legL: [-32, -50], footL: 30 };
  const JAB: Pose = { view: 1, lean: 13, head: -6, armR: [38, 128], armL: [85, 90], legR: [32, 6], legL: [-24, -36], footL: 18 };
  const WIND3: Pose = { view: 1, lean: -11, head: 4, armR: [-72, 28], armL: [52, 120], legR: [16, -8], legL: [-24, -36] };
  const BIG: Pose = { view: 1, lean: 24, head: -12, armR: [92, 87], armL: [-50, 30], legR: [48, 10], legL: [-36, -56], footL: 36 };
  const EASY: Pose = { view: 1, lean: 2, head: 0, armR: [10, 40], armL: [-14, 20], legR: [10, 2], legL: [-10, -14] };
  const gear = () => {
    const tG = C.gadgets;
    const goldTop: V3 = add3(GOLD_AT, [0, 1.3, 0]);
    // ---- at the rack: eyes on the batarang, reach, take it, wind up, throw it at the lens
    const RK: V3 = [0.42, 0.12, -2.3];
    const slot: V3 = add3(RACK_AT, [0.72, 2.55, 0.12]);
    const tReach = tG + 1;
    const tGrip = tG + 7;
    const tWind = tG + 14;
    const tRel = tG + 18;
    const cutB = tRel + 7; // the batarang fills the lens: cut to the bag
    const rest: [number, number] = [-14, -20];
    const toSlot = reachArm("batman", {}, "armL", [slot[0] - RK[0] + 0.04, slot[1] - RK[1] - 0.02]);
    const wound: [number, number] = [38, 150];
    const flung: [number, number] = [-96, -84];
    const aL: [number, number] =
      F < tReach ? rest : F < tGrip ? m2(rest, toSlot, e5((F - tReach) / 5)) : F < tWind ? m2(toSlot, wound, e5((F - tGrip - 1) / 6)) : F < tRel + 2 ? m2(wound, flung, clamp01((F - tWind) / 4) ** 2) : m2(flung, [-70, -60], e5((F - tRel - 2) / 6));
    const wnd = e5((F - tGrip) / 6) * (1 - e5((F - tWind) / 4));
    const thr = e5((F - tWind) / 4);
    const rackPose = { armL: aL, armR: [16 + 10 * wnd - 14 * thr, 30 + 30 * wnd - 8 * thr] as [number, number], lean: 5 * wnd - 9 * thr, head: -3 * wnd + 4 * thr, legR: [12, 2] as [number, number], legL: [-14, -4] as [number, number] };
    const JR = heroJoints("batman", rackPose);
    const handW: V3 = add3(RK, [JR.armL.tip[0], JR.armL.tip[1], 0.3]);
    // ---- at the bag, side on
    const jx = heroJoints("batman", CROSS).armR.tip[0];
    const BAG_X = HEAVY_BAG[0] - 0.33;
    const B2: V3 = [BAG_X - jx + 0.02, 0.12, HEAVY_BAG[2]];
    const bob = 0.03 * Math.abs(Math.sin(F * 0.5));
    const box = keyed(F, [
      [cutB, GUARD],
      [tT - 7, GUARD],
      [tT - 3, WIND1, "out"],
      [tT, CROSS, "in"],
      [tT + 3, { ...CROSS, lean: 21 }, "out"],
      [tT + 8, GUARD, "io"],
      [tT + 10, { ...GUARD, lean: 4 }, "io"],
      [tT + 13, JAB, "in"],
      [tT + 15, JAB],
      [tT + 19, GUARD, "io"],
      [tT + 23, WIND3, "out"],
      [tT + 26, BIG, "in"],
      [tT + 30, { ...BIG, lean: 28 }, "out"],
      [C.feels + 6, EASY, "io"],
    ]);
    const inGuard = F < tT - 7 || (F >= tT + 8 && F < tT + 10) || (F >= tT + 19 && F < tT + 21);
    const hitNow = HITS.find(([t0]) => F >= t0 && F < t0 + 4);
    const fistOf = (t0: number): V3 => {
      const J = heroJoints("batman", t0 === tT + 13 ? JAB : t0 === tT ? CROSS : BIG);
      const A = t0 === tT + 13 ? J.armL : J.armR;
      return add3(B2, [A.tip[0], A.tip[1], 0.25]);
    };
    // ---- then he turns to us: shakes out the hand, squares up, and fires off up into the dark
    const tFront = C.feels + 6;
    const tSq = C.actually - 8;
    const tCr = C.do + 3;
    const tGo = C.do + 9;
    const shakeOut = (1 - e5((F - (tSq - 4)) / 6)) * e5((F - tFront) / 5);
    const square = e5((F - tSq) / 6);
    const pound = Math.max(bump(tSq + 7, 2, 7), bump(tSq + 17, 2, 9));
    const cr = e5((F - tCr) / 5) * (1 - e5((F - tGo) / 3));
    const up = F > tGo ? F - tGo : 0;
    const gy = 0.5 * up + 0.05 * up * up;
    const aim = e5((F - tCr) / 5);
    const frontPose = {
      // he shakes the hand out, then pounds the fist into his palm, twice
      armR: m2(m2(m2([14, 18], [46, 128 + 14 * Math.sin(F * 1.4)], shakeOut), [40, -70 - 28 * pound], square), [166, 172], aim),
      armL: m2(m2([-14, -18], [-36, 94 + 6 * pound], square), [-20, -30], aim),
      legR: [10 + 22 * cr, 1 - 20 * cr] as [number, number],
      legL: [-10 - 22 * cr, -1 + 20 * cr] as [number, number],
      head: 3 * shakeOut - 4 * bump(tSq + 6, 4, 14) - 8 * aim,
    };
    const JF = heroJoints("batman", frontPose);
    const lineFrom: V3 = add3(B2, [JF.armR.tip[0], JF.armR.tip[1] + gy, 0.1]);
    const side = F >= cutB && F < tFront;
    const wide: V3 = [1.5, 2.2, -1.6];
    const cam = orbCam(F, [
      { f: C.gear - 2, at: add3(goldTop, [0.05, 0.0, 0]), yaw: -16, dist: 3.4, h: 0.85, roll: -3 },
      { f: C.money + 6, at: goldTop, yaw: -10, dist: 2.9, h: 0.7, roll: -1 },
      // the rack and Batman beside it
      { f: tG, at: [-0.15, 2.05, -2.4], yaw: 6, dist: 4.7, h: 0.1, roll: 1 },
      { f: tRel, at: [-0.1, 2.1, -2.4], yaw: 2, dist: 4.2, h: 0.05, roll: 0 },
      { f: cutB - 1, at: [-0.1, 2.1, -2.4], yaw: 1, dist: 4.1, h: 0.05, roll: -1 },
      // cut: side on at the bag
      { f: cutB, at: [1.2, 1.95, -0.5], yaw: 14, dist: 5.5, h: -0.1, roll: -2 },
      { f: tT, at: [1.3, 2.0, -0.5], yaw: 8, dist: 5.0, h: -0.15, roll: -1 },
      { f: tT + 26, at: [1.4, 2.0, -0.5], yaw: -4, dist: 4.8, h: -0.2, roll: 1 },
      { f: tFront + 4, at: [B2[0] + 0.25, 2.15, -0.5], yaw: -6, dist: 4.6, h: -0.1, roll: 0 },
      { f: C.actually, at: wide, yaw: -12, dist: 7.0, h: 0.9, roll: 0 },
      { f: C.body + PUSH, at: add3(wide, [0, 0.6, 0]), yaw: -15, dist: 6.6, h: 0.5, roll: -1 },
    ]);
    const pos = cam.position as V3;
    const focusAt: V3 = F < tG - 6 ? goldTop : F < cutB ? add3(RK, [0, 2.3, 0]) : add3(B2, [0, 2.2, 0]);
    const glint = hit(C.money, 6);
    // the thrown batarang: from his hand to the lens, spinning
    const fly = clamp01((F - tRel) / 7) ** 1.25;
    const camRack = orbCam(cutB - 1, [{ f: 0, at: [-0.1, 2.1, -2.4], yaw: 1, dist: 4.1, h: 0.05 }]).position as V3;
    const relAt: V3 = add3(RK, [-0.75, 2.2, 0.35]);
    const brAt: V3 = F < tRel ? handW : mix3(relAt, add3(camRack, [-0.02, -0.02, -0.35]), fly);
    const held = F >= tGrip && F < cutB;
    return (
      <>
        <CineStage sky="#05060A" look="lit" cardLight={caveLight} exposure={1.08} bloom={0.65} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[9, 40]} fogColor="#080A12" lens={{ focus: dist3(pos, focusAt), blur: 4, k: 1.1, far: 0.15 }} punch={easePunch(F, tT - 1, 0.03, 3, 5, 10) + easePunch(F, tT + 25, 0.045, 3, 6, 12) - 1} shake={addShake(shake(F, tT, { amp: 7, dur: 8, seed: "t1" }), shake(F, tT + 13, { amp: 4, dur: 6, seed: "t2" }), shake(F, tT + 26, { amp: 11, dur: 10, seed: "t3" }))}>
          <Batcave frame={F} swing={bagSwing()} spot={0.35} taken={F >= tGrip} />
          {F < cutB
            ? man("batman", RK, { pose: rackPose, mood: "angry", expr: F >= tWind - 1 && F < tRel + 5 ? "grit" : undefined, wind: 0.15 + 0.5 * hit(tWind, 6), gaze: gz([[0, [-1.4, 0.5]], [tGrip + 2, [0, 0]]], 4), brow: -0.4 * bump(tGrip + 2, 3, 12), glow: 0.4 })
            : side
              ? man("batman", add3(B2, [0, inGuard ? bob : 0, 0]), { pose: box, mood: "angry", expr: hitNow || (F >= tT + 22 && F < tT + 32) ? "grit" : undefined, wind: 0.2 + 0.7 * Math.max(hit(tT, 6), hit(tT + 13, 5), hit(tT + 26, 8)), glow: 0.4, sq: hitNow ? -0.03 : 0 })
              : man("batman", add3(B2, [0, gy, 0]), { pose: frontPose, mood: "angry", wind: 0.15 + (up > 0 ? 1 : 0), gaze: gz([[0, [0.9, -0.3]], [tFront + 8, [0.5, -0.8]], [tSq, [0, 0]], [tCr, [0.3, 1.6]]], 4), blink: blinkAt(tSq + 2), brow: 0.3 * bump(tSq + 6, 4, 14), glow: 0.4, sq: F >= tFront && F < tFront + 3 ? 0.04 : 0.06 * cr - (up > 0 && up < 5 ? 0.08 : 0) })}
          {held ? (
            <mesh geometry={getBatarang()} position={brAt} rotation={[F < tRel ? 0 : 0.5 * fly, F < tRel ? 0 : 0.4 * Math.sin(F), F < tRel ? ((aL[1] + 90) * Math.PI) / 180 : (F - tRel) * 1.9]} scale={0.33} material={caveMats().steel} castShadow />
          ) : null}
          {/* the grapple line he rides up on */}
          {F >= tCr + 3 && F < C.body + PUSH ? <InkTube pts={[lineFrom, add3(lineFrom, [0.5, 7, -0.4]), add3(lineFrom, [1.0, 14, -0.8])]} radius={0.012} color="#C8D4E8" outlineWidth={0.012} /> : null}
          <Flare at={add3(goldTop, [0.25, 0.05, 0.12])} size={0.3 + 0.7 * glint} color="#FFF0C0" power={2.6} k={0.7 * glint} />
          <Flare at={add3(goldTop, [-0.4, -0.1, 0.12])} size={0.25 + 0.6 * hit(C.money + 4, 6)} color="#FFF0C0" power={2.6} k={0.6 * hit(C.money + 4, 6)} />
          <Flare at={slot} size={0.3 + 0.9 * hit(tGrip, 5)} color="#E8F6FF" power={3} k={0.8 * hit(tGrip, 5)} />
          {HITS.map(([t0, a], i) => (
            <React.Fragment key={`ht${i}`}>
              <Impact frame={f2} start={t0} at={fistOf(t0)} size={0.26 + a * 0.9} color="#FFE6B0" hot="#FFB24A" life={8 + Math.round(a * 8)} rays={8 + Math.round(a * 12)} sparks={4 + Math.round(a * 10)} />
              <DustCloud frame={F} start={t0} at={add3(fistOf(t0), [0.3, -0.2, -0.1])} size={0.35 + a * 1.2} count={6 + Math.round(a * 16)} life={16 + Math.round(a * 20)} color="#B8AC98" seed={`bag${i}`} />
            </React.Fragment>
          ))}
        </CineStage>
        <Caption lines={["*MONEY*."]} start={C.money - 2} end={tG - 1} y={CAP_Y} size={130} highlight={GOLD} />
        <Caption lines={["*GADGETS*."]} start={tG - 1} end={cutB} y={CAP_Y + 0.12} size={130} highlight="#7AD0FF" />
        <Caption lines={["*TRAINING*."]} start={tT - 2} end={C.feels} y={CAP_Y + 0.12} size={130} highlight={GOLD} />
        <Caption lines={["FEELS *DOABLE*."]} start={C.actually - 4} end={C.body + PUSH} y={CAP_Y + 0.1} size={118} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ BODY: a hard landing; he tries to stand, the pain hits, and he goes down on the floor
  const PAIN = "#FF4A3A";
  type Limbs = { armR: [number, number]; armL: [number, number]; legR: [number, number]; legL: [number, number] };
  const mixL = (a: Limbs, b: Limbs, t: number): Limbs => ({
    armR: [lerp(a.armR[0], b.armR[0], t), lerp(a.armR[1], b.armR[1], t)],
    armL: [lerp(a.armL[0], b.armL[0], t), lerp(a.armL[1], b.armL[1], t)],
    legR: [lerp(a.legR[0], b.legR[0], t), lerp(a.legR[1], b.legR[1], t)],
    legL: [lerp(a.legL[0], b.legL[0], t), lerp(a.legL[1], b.legL[1], t)],
  });
  const body = () => {
    const tL = C.body + 12; // lands
    const tPay = C.pay; // the pain hits
    const tF = tPay + 8; // he topples
    const tG = tF + 9; // he hits the floor
    const LAND: V3 = [0, 0.12, -0.6];
    const t0 = C.body - PUSH;
    // he drops into the frame (gravity: slow at the top, fast at the bottom) and lands in a crouch
    const k = clamp01((F - t0) / (tL - t0));
    const y = F < tL ? 7.5 * (1 - k * k) : 0;
    const fallP: Limbs = { armR: [46, 18], armL: [-52, -24], legR: [14, -20], legL: [-18, 8] };
    const crouch: Limbs = { armR: [30, 18], armL: [-62, -40], legR: [56, -42], legL: [-40, 30] };
    const halfUp: Limbs = { armR: [22, 8], armL: [-34, -20], legR: [34, -24], legL: [-24, 16] };
    const buckle: Limbs = { armR: [36, 30], armL: [-26, -8], legR: [30, -6], legL: [-34, 28] };
    // on the floor, on his right side: right arm stretched past his head, left arm along his side, top leg bent
    const lying: Limbs = { armR: [174, 178], armL: [-10, -14], legR: [6, 2], legL: [-6, 20] };
    const rise = e5((F - (tL + 6)) / 10);
    const buck = e5((F - tPay) / 6);
    const drop = e5((F - tF) / 8);
    const P = F < tL ? fallP : F < tPay ? mixL(mixL(fallP, crouch, e5((F - tL) / 4)), halfUp, rise * 0.8) : F < tF ? mixL(mixL(crouch, halfUp, 0.8), buckle, buck) : mixL(buckle, lying, drop);
    const lean = F < tPay ? 0 : F < tF ? 12 * buck : lerp(12, 0, drop);
    const head = F < tL ? 0 : F < tPay ? 6 * (1 - rise) : F < tF ? 4 + 10 * bump(tPay, 2, 10) : lerp(6, 12, drop);
    const pose = { ...P, lean, head };
    // the fall: a quarter turn about the floor point under his right side, gravity-fast, a small bounce at the bottom
    const JL = heroJoints("batman", { ...lying, head: 12 });
    const px = Math.max(JL.armR.tip[0], JL.armR.el[0], JL.legR.ankle[0], JL.legR.knee[0]) + 0.02;
    const th = F < tF ? 0 : F < tG ? 90 * ((F - tF) / 9) ** 2 : F < tG + 6 ? 90 - 6 * Math.sin((Math.PI * (F - tG)) / 6) : 90;
    const rad = (th * Math.PI) / 180;
    const base: V3 = add3(LAND, [0, y, 0]);
    const pivot: V3 = add3(base, [px, 0, 0]);
    /** A point on the card (card units, z in front) to the world, through the fall. */
    const toW = (q: [number, number], dz = 0.3): V3 => {
      const dx = q[0] - px;
      const dy = q[1];
      return add3(pivot, [dx * Math.cos(rad) + dy * Math.sin(rad), -dx * Math.sin(rad) + dy * Math.cos(rad), dz]);
    };
    const J = heroJoints("batman", pose);
    /** The same, once he lies on the floor (a quarter turn). */
    const toL = (q: [number, number], dz = 0): V3 => add3(pivot, [q[1], -(q[0] - px), dz]);
    const faceL = toL(JL.head(0, 0.25));
    const bodyL = toL(JL.chest);
    const cam = orbCam(F, [
      { f: t0, at: add3(LAND, [0, 2.0, 0]), yaw: -6, dist: 5.4, h: 0.1, roll: 2 },
      { f: tL, at: add3(LAND, [0, 1.5, 0]), yaw: -3, dist: 5.0, h: 0.2, roll: 0 },
      { f: tPay - 2, at: add3(LAND, [0.1, 1.45, 0]), yaw: 0, dist: 4.5, h: 0.1, roll: -1 },
      { f: tF, at: add3(LAND, [0.35, 1.3, 0]), yaw: 2, dist: 4.4, h: 0.0, roll: -1 },
      { f: tG + 3, at: add3(faceL, [-0.32, 0.12, 0]), yaw: 8, dist: 2.9, h: 0.1, roll: -3 },
      { f: C.knee + PUSH, at: add3(faceL, [-0.22, 0.1, 0]), yaw: 10, dist: 2.45, h: 0.08, roll: -3.5 },
    ]);
    const pos = cam.position as V3;
    const sq = F >= tL && F < tPay ? 0.09 * Math.exp(-(F - tL) / 3) * Math.cos((F - tL) * 0.6) : F < tL ? -0.05 * k : 0;
    const focus = F < tF ? add3(base, [0, 1.6, 0]) : mix3(add3(base, [0.4, 1.2, 0]), faceL, e5((F - tF) / 12));
    return (
      <>
        <CineStage sky="#05060A" look="lit" cardLight={caveLight} exposure={1.08} bloom={0.65} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[9, 40]} fogColor="#080A12" lens={{ focus: dist3(pos, focus), blur: 4, k: 1.1, far: 0.15 }} punch={easePunch(F, tPay - 1, 0.04, 4, 8, 16) + 0.03 * bump(tG, 2, 10)} shake={addShake(shake(F, tL, { amp: 10, dur: 10, seed: "ld" }), shake(F, tPay, { amp: 5, dur: 8, seed: "py" }), shake(F, tG, { amp: 12, dur: 11, seed: "gd" }))}>
          <Batcave frame={F} spot={0.35} bag={false} />
          <Casts>
            <group position={pivot} rotation={[0, 0, -rad]}>
              <group position={[-px, 0, 0]} scale={[1 + 0.6 * sq, 1 - sq, 1]}>
                {HR("batman", { pose, mood: F >= tPay - 1 ? "angry" : "neutral", expr: F >= tPay - 1 ? "pain" : F >= tL && F < tL + 6 ? "grit" : undefined, wind: F < tL ? 1.4 : 0.3 + 0.8 * hit(tL, 8) + 0.6 * hit(tG, 6), blink: F >= tPay && F < tPay + 6 ? 1 : F >= tG ? Math.max(0.55, blinkAt(tG + 1, C.though + 1)) : 0, gaze: F >= tG ? [0.4, -0.6] : undefined, glow: 0.4 })}
              </group>
            </group>
          </Casts>
          {/* the landing: a ring of dust out along the floor and a cloud thrown up */}
          <FloorRing frame={F} start={tL} at={LAND} size={2.4} life={16} />
          <DustCloud frame={F} start={tL} at={add3(LAND, [0, 0, 0.3])} size={1.1} count={10} life={24} seed="ld" />
          {/* where it hurts: both knees, the lower back, the shoulder */}
          <PainMark frame={F} start={tPay} at={toW(J.legR.knee)} size={0.5} />
          <PainMark frame={F} start={tPay + 3} at={toW(J.legL.knee)} size={0.42} life={16} />
          <PainMark frame={F} start={tPay + 6} at={toW(J.hip, 0.32)} size={0.45} life={16} />
          <PainMark frame={F} start={tPay + 9} at={toW(J.armL.sh)} size={0.4} life={14} />
          {/* down: the body hits the floor, dust */}
          <FloorRing frame={F} start={tG} at={[bodyL[0], LAND[1], bodyL[2]]} size={3.0} life={16} />
          <DustCloud frame={F} start={tG} at={[bodyL[0], LAND[1], bodyL[2] + 0.25]} size={1.3} count={12} life={28} seed="gd" />
          {/* and it still hurts */}
          <PainMark frame={F} start={C.though} at={toW(JL.armL.sh)} size={0.42} life={16} />
          <PainMark frame={F} start={C.though + 4} at={toW(JL.chest, 0.32)} size={0.4} life={14} />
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
    // the reaction: Bruce looks from the film down to his own knee
    const cutR = C.kneeW - 6;
    const bFace: V3 = add3(BRUCE_AT, [heroJoints("bruceold", {}).head(0, 0.25)[0], heroJoints("bruceold", {}).head(0, 0.25)[1], 0]);
    const sink = e5((F - (cutR + 5)) / 9);
    const cam = orbCam(F, [
      { f: C.knee - PUSH, at: add3(mid, [0, 0.05, 0]), yaw: 8, dist: 6.6, h: 0.35, roll: 1.5 },
      { f: tD - 2, at: mid, yaw: 3, dist: 6.0, h: 0.3, roll: 0 },
      { f: tC - 8, at: add3(mid, [0, 0.25, -0.6]), yaw: 0, dist: 4.6, h: 0.2, roll: -1 },
      { f: tC + 6, at: film, yaw: -2, dist: 1.75, h: 0.05, roll: -2 },
      { f: cutR - 1, at: film, yaw: -3, dist: 1.6, h: 0.04, roll: -2.5 },
      { f: cutR, at: add3(bFace, [0.12, -0.3, 0]), yaw: 15, dist: 2.75, h: 0.05, roll: 1 },
      { f: C.playboy + PUSH, at: add3(bFace, [0.08, -0.36, 0]), yaw: 11, dist: 2.45, h: 0.02, roll: 0 },
    ]);
    const pos = cam.position;
    const point = e5((F - (tD - 4)) / 7);
    const docPose = { armL: [lerp(-8, -118, point), lerp(-8, -142, point)] as [number, number], armR: [10, 14] as [number, number], armLFront: false };
    const ring = e5((F - (tC - 2)) / 5);
    return (
      <>
        <CineStage sky="#C8D8D8" look="lit" cardLight={{ tint: "#FFF8F0", key: [-6, 5, 6], keyK: 0.5, rim: "#FFFFFF", rimDir: [6, 6, -8], rimK: 0.4 }} exposure={1.0} bloom={0.55} bloomRadius={0.6} camera={cam} overscan={1.03} fog={false} lens={{ focus: dist3(pos, F < tC - 6 ? add3(mid, [0, 0.6, 0.2]) : F < cutR ? film : bFace), blur: 3.5, k: 1.0, far: 0.2 }} punch={easePunch(F, C.kneeW - 1, 0.03, 4, 8, 14)} shake={shake(F, tC, { amp: 4, dur: 7, seed: "kc" })}>
          <Clinic frame={F} ring={ring} />
          {man("bruceold", BRUCE_AT, { mood: F >= tC ? "sad" : "neutral", gaze: gz([[0, [1.4, 0.2]], [tD, [1.8, 0.6]], [tC - 2, [1.4, 0.9]], [cutR + 3, [0.5, -1.5]]], 5), brow: 0.6 * bump(tC, 3, 16) - 0.5 * sink, blink: blinkAt(tD + 9, cutR + 4, cutR + 19), head: -3 * e5((F - tC) / 8) + 12 * sink, glow: 0, item: true, sq: 0.012 * sink })}
          {man("doctor", DOC_AT, { pose: docPose, mood: "neutral", gaze: gz([[0, [-1.6, 0.1]], [tD - 3, [-1.4, 0.8]], [tC + 6, [-1.8, 0.1]]], 4), blink: blinkAt(C.rises + 4, tD + 16), head: 3 * point, glow: 0 })}
          <Flare at={add3(XRAY_JOINT, [0, 0, 0.05])} size={0.5 + 0.25 * Math.sin(F * 0.5)} color="#FF3A2A" power={2.2} k={0.7 * ring} />
        </CineStage>
        <Chip text="THE DARK KNIGHT RISES (2012)" start={C.rises - 3} end={C.playboy + PUSH} />
        <Caption lines={["NO *CARTILAGE*", "LEFT IN HIS KNEE."]} start={tC - 2} end={C.playboy + PUSH} y={CAP_Y + 0.1} size={100} highlight={PAIN} />
      </>
    );
  };

  // ============================================================ PLAYBOY: the careless billionaire at a gala, guests talking and laughing round him, until the signal
  const BRUCE_PARTY: V3 = [0, 0, 0.4];
  type Act = [number, number, "talk" | "laugh"];
  const playboy = () => {
    const tA = C.act;
    const tBn = C.billionaire;
    const tNb = C.nobody;
    const tN = C.night;
    const joke = tA - 10; // the joke lands: everyone laughs
    const cut2 = tBn - 12; // closer: Bruce and the bottle
    const cut3 = tNb; // the guests laughing
    const cut4 = tN - 7; // Bruce and the window
    const sig = e5((F - (cut4 + 2)) / 6);
    const turn = e5((F - (cut4 + 5)) / 8);
    /** A guest who talks, laughs and toasts. acts: [from, to, what]; the eyes follow gaze keys. */
    const guest = (who: HeroWho, at: V3, seed: number, facing: 1 | -1, acts: Act[], gaze: [number, [number, number]][]) => {
      const act = acts.find(([a0, a1]) => F >= a0 && F < a1)?.[2];
      const ph = f2 + seed * 6;
      const talk = act === "talk";
      const laugh = act === "laugh";
      // the mouth flaps on twos in an uneven rhythm, the free hand gestures
      const open = talk && random(`gt-${seed}-${Math.floor(f2 / 4)}`) < 0.62;
      const gest = talk ? 0.5 + 0.5 * Math.sin(ph * 0.23) : 0;
      const toastK = e5((F - (tA - 4 + (seed % 3))) / 6) * (1 - e5((F - (tA + 20 + (seed % 4))) / 10));
      const cheer = e5((F - (tBn + 2)) / 5) * (1 - e5((F - (tBn + 22)) / 10));
      const lift = Math.max(toastK, 0.75 * cheer);
      const pose = {
        armR: [lerp(30, 120, lift), lerp(116, 160, lift)] as [number, number],
        armL: [lerp(-12, -30, gest), lerp(-14, -80, gest)] as [number, number],
        head: laugh ? -7 - 3 * Math.abs(Math.sin(ph * 0.5)) : talk ? 2.5 * Math.sin(ph * 0.31) : 0,
      };
      return man(who, at, {
        name: `g${seed}`,
        frame: f2 + seed * 7,
        facing,
        pose,
        mood: laugh ? "smirk" : talk ? "neutral" : "smirk",
        expr: laugh ? "laugh" : open ? "grin" : undefined,
        brow: talk ? 0.35 * Math.sin(ph * 0.4) : 0,
        gaze: gz(gaze, 5),
        sq: laugh ? 0.012 * Math.sin(ph * 1.1) : 0,
        item: true,
      });
    };
    // Bruce: laughs along, toasts on "act", pops the cork on "billionaire", sees the signal on "night"
    const bruceLaugh = (F >= joke && F < tA - 1) || (F >= tBn + 2 && F < tBn + 16);
    const toast = e5((F - (tA - 4)) / 6) * (1 - e5((F - (tA + 20)) / 10));
    const up = e5((F - (tBn - 10)) / 6) * (1 - e5((F - (tNb - 13)) / 9));
    const armR: [number, number] = [lerp(lerp(30, 128, toast), 18, turn), lerp(lerp(118, 160, toast), 50, turn)];
    const armL: [number, number] = [lerp(-18, -38, up), lerp(-40, -158, up)];
    const pose = { armR, armL, head: lerp(bruceLaugh ? -7 : -2 * toast, 3, turn), lean: 1.5 * Math.sin(F * 0.06) * (1 - turn) };
    const J = heroJoints("bruce", pose);
    const hand: V3 = add3(BRUCE_PARTY, [J.armL.tip[0], J.armL.tip[1], 0.25]);
    const BH: V3 = add3(BRUCE_PARTY, [0, 2.85, 0]);
    const A_AT: V3 = [-1.2, 0, 0.0];
    const cam = orbCam(F, [
      // 1: the room, Bruce in the middle of it
      { f: C.playboy, at: [0.1, 2.1, -0.6], yaw: -12, dist: 8.4, h: 1.5, roll: 1.5 },
      { f: tA + 6, at: [0.0, 2.25, -0.2], yaw: -6, dist: 7.2, h: 1.1, roll: 0.5 },
      // 2: the camera pushes in on Bruce and the bottle (one move, no cut)
      { f: tBn - 2, at: [-0.35, 2.58, 0.4], yaw: -6, dist: 3.5, h: 0.1, roll: -2 },
      { f: cut3 - 1, at: [-0.25, 2.55, 0.4], yaw: -3, dist: 3.15, h: 0.1, roll: -1 },
      // 3: the guests laughing, the camera arcs across them
      { f: cut3, at: [-1.55, 2.1, -0.4], yaw: 18, dist: 2.7, h: 0.25, roll: 2 },
      { f: cut4 - 1, at: [-1.55, 2.1, -0.4], yaw: 4, dist: 2.7, h: 0.25, roll: 0 },
      // 4: Bruce on the left third, the window with the signal on the right third
      { f: cut4, at: [0.575, 2.96, -0.08], yaw: 6.1, dist: 4.0, h: -0.21, roll: -1 },
      { f: C.arkham + PUSH, at: [0.6, 3.0, -0.4], yaw: 5.5, dist: 4.0, h: -0.25, roll: 1 },
    ]);
    const pos = cam.position as V3;
    const focusAt: V3 = F < cut3 ? BH : F < cut4 ? add3(A_AT, [0, 2.6, 0]) : mix3(BH, GALA_SIGNAL, 0.45 * e5((F - (tN + 2)) / 10));
    return (
      <>
        <CineStage sky="#1A100C" look="lit" cardLight={{ tint: "#FFE8CC", key: [-5, 6, 8], keyK: 0.45, rim: "#FFC880", rimDir: [3, 6, -8], rimK: 0.7 }} exposure={1.02} bloom={0.65} bloomRadius={0.7} camera={cam} overscan={1.03} fog={false} lens={{ focus: dist3(pos, focusAt), blur: F < cut4 ? 5 : 3, k: 1.2, far: 0.6 }} punch={easePunch(F, tBn - 1, 0.03, 4, 8, 14)} shake={shake(F, tBn, { amp: 4, dur: 7, seed: "pp" })}>
          <Gala frame={F} signal={sig} />
          {guest("guestA", A_AT, 1, 1, [[C.playboy, joke - 2, "talk"], [joke, tA + 12, "laugh"], [tBn + 1, tBn + 18, "laugh"], [cut3, cut3 + 12, "talk"], [cut3 + 13, cut4, "laugh"]], [[0, [1.2, 0.2]], [joke, [0.4, 0.2]], [tA, [0.8, 0.9]], [tBn - 6, [1.0, 0.8]], [cut3, [-1.0, 0.1]]])}
          {guest("guestB", F < cut4 ? [1.6, 0, -0.3] : [2.6, 0, -0.6], 2, -1, [[C.playboy, joke - 1, "talk"], [joke + 2, tA + 10, "laugh"], [tBn + 2, tBn + 20, "laugh"], [cut3 + 4, cut3 + 20, "talk"]], [[0, [1.0, 0.1]], [tA, [0.6, 0.9]], [tBn - 6, [1.4, 0.8]], [tBn + 20, [1.2, 0]]])}
          {guest("guestC", [-2.2, 0, -0.6], 3, 1, [[joke + 1, tA + 8, "laugh"], [tA + 14, cut2, "talk"], [cut3, cut3 + 14, "laugh"], [cut3 + 15, cut4, "talk"]], [[0, [1.4, 0.1]], [cut3, [1.2, 0.0]]])}
          {guest("guestD", [2.5, 0, -1.1], 4, -1, [[C.playboy + 4, joke, "talk"], [joke + 3, tA + 12, "laugh"], [tBn + 3, tBn + 20, "laugh"], [cut3, cut4, "talk"]], [[0, [1.3, 0.2]], [cut3, [1.0, 0.0]]])}
          {guest("guestE", [-3.3, 0, -2.4], 5, 1, [[C.playboy, joke + 4, "talk"], [joke + 6, tA + 14, "laugh"], [cut3 + 6, cut3 + 24, "laugh"]], [[0, [1.2, 0.1]]])}
          {guest("guestF", [3.5, 0, -2.9], 6, -1, [[joke - 4, tA + 6, "laugh"], [tA + 10, cut2 + 10, "talk"], [cut3 + 2, cut4, "laugh"]], [[0, [1.2, 0.1]]])}
          {man("bruce", BRUCE_PARTY, {
            pose,
            mood: turn > 0.4 ? "neutral" : "smirk",
            expr: turn > 0.4 ? undefined : bruceLaugh ? "laugh" : "grin",
            brow: turn > 0.4 ? -0.5 * turn : 0,
            blink: blinkAt(cut4 + 12),
            sq: bruceLaugh ? 0.012 * Math.sin(f2 * 1.1) : 0,
            gaze: gz([[0, [1.0, 0.1]], [joke, [0, 0.3]], [tA - 2, [0.6, 0.9]], [tBn - 8, [-1.0, 0.8]], [tBn + 16, [-0.8, 0]], [cut4 + 4, [1.7, 1.1]]], 4),
            glow: 0,
          })}
          {/* (left out of the guests' shot: Bruce is off to the side, only his bottle would poke into the frame) */}
          {F < cut3 || F >= cut4 ? <Bottle at={hand} tilt={lerp(-0.5, -0.25, turn)} pop={F - tBn} /> : null}
          {/* the foam that comes out with the cork */}
          {Array.from({ length: 16 }, (_, i) => {
            const t = F - tBn;
            if (t < 0 || t > 18) return null;
            const a = -0.5 + (random(`fm-a${i}`) - 0.5) * 0.7;
            const v = 0.06 + random(`fm-v${i}`) * 0.08;
            const neck = add3(hand, [Math.sin(a) * 0.55, Math.cos(a) * 0.55, 0.05]);
            return <Flare key={`fm${i}`} at={[neck[0] + Math.sin(a) * v * t, neck[1] + Math.cos(a) * v * t - 0.004 * t * t, neck[2]]} size={0.14 + 0.08 * random(`fm-s${i}`)} color="#FFF8E0" power={1.6} k={0.9 * (1 - t / 18)} />;
          })}
        </CineStage>
        <Caption lines={["PLAY THE *CARELESS*", "BILLIONAIRE."]} start={tA - 2} end={tNb} y={CAP_Y + 0.08} size={98} highlight={GOLD} />
        <Caption lines={["SO NOBODY ASKS WHERE", "YOU GO AT *NIGHT*."]} start={tNb} end={C.arkham + PUSH} y={CAP_Y + 0.08} size={88} highlight={GOLD} />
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
    const fl = 1.0 * hit(C.arkham, 3) + 0.6 * hit(C.arkham + 6, 3) + 0.8 * hit(C.comics - 6, 3);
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
          {man("joker", joker, { pose: jPose, mood: "smirk", expr: F >= tE - 1 ? "shout" : undefined, gaze: gz([[0, [0, 0.3]], [tJ, [0, 0]], [tE + 7, [-1.7, 0.1]], [tE + 15, [1.7, 0.1]], [tE + 23, [0, -0.1]]], 4), blink: blinkAt(tE + 13, tE + 22), brow: 0.5 * bump(tE, 3, 14) + 0.4 * bump(tE + 23, 3, 12), glow: 0 })}
          {F >= C.arkham && F < C.arkham + 6 ? <Bolt3D from={[-14, 40, -60]} to={[-8, 4, -40]} seed={`ab-${f2}`} color="#E0E8FF" radius={0.18} jag={0.12} /> : null}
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
    const BAT_M: V3 = add3(ROBIN_CASE, [1.42, 0.12, 0.75]);
    const tK = C.killed;
    // he stands at the glass, lays a hand on it on "killed", and his head goes down; on "Robins" the hand closes and drops
    const LOOKS: Pose = { view: 1, lean: 3, head: 6, armR: [10, 30], armL: [-12, 18], legR: [9, 2], legL: [-9, -12] };
    const TOUCH: Pose = { view: 1, lean: 7, head: 13, armR: [64, 86], armL: [-12, 18], legR: [11, 2], legL: [-9, -12] };
    const BOWED: Pose = { view: 1, lean: 9, head: 24, armR: [58, 80], armL: [-14, 24], legR: [11, 2], legL: [-9, -12] };
    // the head comes up, the hand leaves the glass and draws back into a fist: the next shot picks the fist up
    const LIFTS: Pose = { view: 1, lean: 5, head: 8, armR: [52, 78], armL: [-14, 24], legR: [11, 2], legL: [-9, -12] };
    const LETGO: Pose = { view: 1, lean: -3, head: 0, armR: [-34, 58], armL: [-16, 40], legR: [9, 2], legL: [-9, -12] };
    const mourn = keyed(F, [
      [tK - 12, LOOKS],
      [tK - 2, TOUCH, "io"],
      [tK + 2, TOUCH],
      [C.robins - 2, BOWED, "io"],
      [C.robins + 10, BOWED],
      [C.still - 11, LIFTS, "io"],
      [C.still - 7, LIFTS],
      [C.still - 1, LETGO, "in"],
    ]);
    const headM: V3 = add3(BAT_M, [-0.3, 2.45, 0]);
    const cam = orbCam(F, [
      { f: C.robin - 4, at: add3(caseTop, [0, -0.1, 0]), yaw: -4, dist: 2.7, h: 0.05, roll: 1.5 },
      { f: C.robin + 6, at: add3(caseTop, [0.02, -0.1, 0]), yaw: -3, dist: 2.6, h: 0.05, roll: 1 },
      { f: tK + 5, at: add3(caseTop, [0.85, 0.1, 0]), yaw: 10, dist: 5.4, h: 0.25, roll: -1 },
      { f: C.robins - 2, at: add3(caseTop, [0.82, 0.08, 0]), yaw: 7, dist: 5.1, h: 0.22, roll: -0.5 },
      { f: C.still - 12, at: headM, yaw: 3, dist: 3.1, h: 0.1, roll: 1 },
      { f: C.still, at: add3(headM, [0.03, 0, 0]), yaw: 1, dist: 2.95, h: 0.08, roll: 1.5 },
    ]);
    const pos = cam.position;
    const focusM = mix3(caseTop, add3(BAT_M, [-0.1, 2.6, 0]), e5((F - (C.robins - 2)) / 16));
    return (
      <>
        <CineStage sky="#030406" look="lit" cardLight={{ tint: "#B8C0D8", key: [-3, 7, 6], keyK: 0.3, rim: "#FFE6C0", rimDir: [-2, 8, -6], rimK: 0.7 }} exposure={1.05} bloom={0.6} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[7, 30]} fogColor="#05060A" lens={{ focus: dist3(pos, focusM), blur: 4.5, k: 1.15, far: 0.3 }}>
          <Batcave frame={F} spot={1} lights={0.28} />
          <Motes frame={F} at={add3(caseTop, [0, 1.2, 0.3])} size={[1.6, 2.6, 1.2]} count={30} seed="rb" />
          {man("batman", BAT_M, { pose: mourn, facing: -1, mood: "sad", wind: 0.08, glow: 0.3, blink: F >= C.robins && F < C.robins + 14 ? 1 : F >= C.robins + 14 && F < C.robins + 18 ? 1 - (F - C.robins - 14) / 4 : blinkAt(tK - 6) })}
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
    const tLet = C.let; // he lets go: a shove, and the Joker stumbles back a step, still laughing
    const tUp = C.end - 9; // he leaves the ledge; the last frame is the top of the jump, frame 0 is the drop from it
    // the fist: cocked on "still", shaking on "kill", lowered after; the left hand holds the Joker's lapel, then shoves him off
    const cock = e5((F - (tS - 4)) / 6) * (1 - e5((F - (tE + 2)) / 12));
    const tremble = F >= tK - 4 && F < tE + 4 ? 2.5 * Math.sin(F * 2.1) : 0;
    const grip = e5((F - (tS - 6)) / 6) * (1 - e5((F - (tLet - 1)) / 7));
    const shove = bump(tLet - 4, 3, 6);
    const cr = e5((F - (tUp - 8)) / 6); // the crouch before the jump
    const t = Math.max(0, F - tUp);
    const by = F < tUp ? 0 : H0 * (1 - ((9 - Math.min(9, t)) / 9) ** 2);
    const open = e5(t / 8);
    const ext = e5(t / 3);
    const tuck = e5((t - 3) / 5);
    const legs = (sgn: 1 | -1): [number, number] => {
      const crouch: [number, number] = [sgn * (10 + 32 * cr), sgn * (1 - 28 * cr)];
      const straight: [number, number] = [sgn * 5, 0];
      const dive = sgn > 0 ? DIVE.legR : DIVE.legL;
      return m2(m2(crouch, straight, ext), dive, tuck);
    };
    const bPose = {
      armR: m2([lerp(14, 150, cock) + tremble + 14 * cr, lerp(18, 168, cock) + 6 * cr], DIVE.armR, open),
      armL: m2([lerp(-14, -84, grip) - 8 * shove - 14 * cr, lerp(-18, -96, grip) + 16 * shove - 6 * cr], DIVE.armL, open),
      legR: legs(1),
      legL: legs(-1),
      head: lerp(lerp(0, -3, cock) + 5 * e5((F - (tE + 6)) / 10) - 9 * e5((F - (tLet + 5)) / 8) + 12 * cr, DIVE.head, open),
    };
    const bsq = F < tUp ? 0.07 * cr : lerp(-0.1, -0.05, e5((t - 2) / 6));
    // the Joker: held by the lapel, shoved back a step and a half, then arms wide, laughing up at him
    const back = 1 - (1 - clamp01((F - (tLet - 2)) / 13)) ** 2.5;
    const stag = Math.sin(back * Math.PI * 3) * (1 - back);
    const wide = e5((F - (tLet + 9)) / 8);
    const JOK: V3 = [lerp(JOK_F[0], -1.68, back), 0.04 * Math.abs(stag), JOK_F[2]];
    const jPose = {
      lean: -9 * grip - 9 * bump(tLet - 3, 3, 10),
      head: -6 * grip - 5 * wide,
      armR: [24 + 40 * wide + 22 * bump(tLet - 2, 3, 8), 40 + 62 * wide] as [number, number],
      armL: [-30 - 30 * grip - 36 * wide, -60 - 40 * grip - 22 * wide] as [number, number],
      legR: [8 + 16 * stag, -2 - 8 * Math.max(0, stag)] as [number, number],
      legL: [-8 + 16 * stag, 2 + 8 * Math.max(0, -stag)] as [number, number],
    };
    const face: V3 = add3(BAT_F, [0, 2.6, 0]);
    const two: V3 = [-0.15, 2.3, 0];
    const cam = orbCam(F, [
      { f: tS - PUSH, at: add3(two, [0, 0.1, 0]), yaw: -8, dist: 5.8, h: -1.0, roll: 2 },
      { f: tK, at: two, yaw: -3, dist: 4.9, h: -0.8, roll: 0 },
      { f: tE, at: add3(two, [0.2, 0.15, 0]), yaw: 2, dist: 4.4, h: -0.7, roll: -1 },
      { f: tLet - 4, at: add3(two, [0.15, 0.15, 0]), yaw: 3, dist: 4.4, h: -0.7, roll: -1 },
      // the shove: the camera steps back to keep both of them
      { f: tLet + 9, at: [-0.6, 2.2, 0], yaw: 4, dist: 6.3, h: -0.9, roll: -1.5 },
      { f: tUp - 3, at: [-0.5, 2.1, 0], yaw: 4.5, dist: 6.1, h: -1.3, roll: -2 },
      // up with the jump, to the exact angle the Short opens on: the last frame meets the first
      { f: C.end, at: add3(BAT_F, [0, 4.95, 0]), yaw: 5, dist: 4.9, h: -3.7, roll: -3 },
    ]);
    const pos = cam.position;
    const fl = 0.7 * hit(tS, 3) + 0.5 * hit(tK, 3) + 0.8 * hit(C.live - 1, 3);
    return (
      <>
        <CineStage sky="#05060C" look="lit" cardLight={{ tint: "#B8C4E8", key: [-6, 4, 10], keyK: 0.35, rim: "#B8CCFF", rimDir: [6, 8, -14], rimK: 0.8 }} exposure={1.05} bloom={0.7} bloomRadius={0.7} camera={cam} overscan={1.03} fog={[60, 330]} fogColor="#120E14" lens={{ focus: dist3(pos, add3(face, [0, by, 0])), blur: 3.5, k: 1.0, far: 0.08 }} flash={0.08 * hit(tS, 3) + 0.07 * hit(C.live - 1, 3)} flashColor="#DDE6FF" punch={easePunch(F, tS - 1, 0.035, 4, 8, 14)} shake={addShake(shake(F, tS, { amp: 6, dur: 9, seed: "s1" }), shake(F, tK, { amp: 3, dur: 12, seed: "s2" }))}>
          <Gotham frame={F} flash={fl} signal={1} sign={add3(SIGN, BAT_F)} signSize={SIGN_SIZE} />
          {man("joker", JOK, { pose: jPose, mood: "smirk", expr: (F >= tS && F < tE + 6) || F >= tLet + 3 ? "shout" : "grin", gaze: gz([[0, [1.6, 0.3]], [tK - 3, [1.9, 1.4]], [tE + 2, [1.6, 0.3]], [tUp + 1, [1.5, 1.7]]], 4), blink: blinkAt(tK + 8, tE + 12, tLet + 1), brow: 0.5 * bump(tE + 2, 4, 16) + 0.6 * bump(tLet - 3, 3, 10), glow: 0 })}
          <Casts>
            <group position={add3(BAT_F, [0, by + 1.5, 0])} rotation={[TILT0 * e5(t / 9), 0, 0]}>
              <group position={[0, -1.5, 0]} scale={[1 + 0.6 * bsq, 1 - bsq, 1]}>
                {HR("batman", { frame: f2 - C.end, pose: bPose, wings: F >= tUp ? 1 : 0, mood: F >= tE + 6 && F < tLet + 5 ? "sad" : "angry", expr: (F >= tS && F < tE + 4) || (F >= tUp - 1 && F < tUp + 4) ? "grit" : undefined, wind: lerp(0.5 + 0.25 * Math.sin(F * 0.05), 1.3, e5(t / 5)), gaze: gz([[0, [-1.8, -0.2]], [tE + 8, [-1.4, -0.5]], [tLet + 4, [0.2, 1.6]], [tUp + 2, [0, -0.6]]], 5), blink: blinkAt(tE + 10, tLet + 3), brow: 0.6 * bump(tK, 3, 14), glow: lerp(0.4, 0.45, open) })}
              </group>
            </group>
          </Casts>
          {/* he pushes off the stone */}
          <DustCloud frame={F} start={tUp} at={add3(BAT_F, [0, 0.05, 0.3])} size={0.8} count={8} life={12} color="#A8B0C8" seed="up" />
        </CineStage>
        <Rain seed={f2 + 7} k={lerp(0.7, 0.8, e5((F - (C.end - 9)) / 9))} />
        <Caption lines={["HE STILL", "WOULDN'T *KILL* HIM."]} start={tS - 2} end={tE} y={CAP_Y + 0.1} size={104} highlight={PAIN} />
        <Caption lines={["COULD YOU LET", "THE JOKER *LIVE?*"]} start={tE - 1} end={C.end + 30} y={CAP_Y + 0.1} size={104} highlight="#8ADA6A" />
      </>
    );
  };

  const black = () => <AbsoluteFill style={{ background: "#000" }} />;
  // How each scene arrives, chosen for what happens in it:
  //   push  (panel slide)  hook → gear; gear → body goes down, after him as he rides the line up and drops in; knee → gala
  //   cut                  body → the clinic (dark floor to bright room); the case → the ledge, on his arm drawing back
  //   flash                gala → Arkham: lightning through the window, then the asylum in the storm
  //   dip                  Arkham → Robin's case: through black, into the memory
  const shots: { from: number; push?: Dir; via?: "flash" | "dip"; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.gear, push: "left", render: gear },
    { from: C.body, push: "down", render: body },
    { from: C.knee + 6, render: knee }, // the doctor's line starts over the last of Batman on the floor
    { from: C.playboy, push: "left", render: playboy },
    { from: C.arkham, via: "flash", render: arkham },
    { from: C.robin, via: "dip", render: robin },
    { from: C.still, render: faceoff },
  ];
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
      {shots.map((s, i) => {
        if (s.via === "flash") {
          const k = F < s.from ? [0, 0, 0.3, 0.65][Math.max(0, F - s.from + 4)] ?? 0 : 0.85 * Math.exp(-(F - s.from) / 2.5);
          return k > 0.01 ? <AbsoluteFill key={`v${i}`} style={{ background: "#E6ECFF", opacity: k }} /> : null;
        }
        if (s.via === "dip") {
          const k = F < s.from ? e5((F - (s.from - 6)) / 6) : 1 - e5((F - s.from) / 7);
          return k > 0.01 ? <AbsoluteFill key={`v${i}`} style={{ background: "#000", opacity: k }} /> : null;
        }
        return null;
      })}
      {thumb && thumb !== "none"
        ? thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * 0.5} y={h * [0.655, 0.775][i % 2]} start={-40} size={Math.min([150, 290][i % 2], (w * 0.84) / (0.5 * line.length))} rotate={-5} color={i % 2 ? GOLD : "#FFFFFF"} shadow={i % 2 ? "#C8202A" : "#0C0A12"} />)
        : null}
      {audio && !thumb ? <Audio src={staticFile("audio/batman/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
