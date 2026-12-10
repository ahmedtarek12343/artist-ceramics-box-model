import React from "react";
import { AbsoluteFill, Audio, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Pose } from "../characters/Figure";
import { Hero, heroJoints, HeroProps, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { Stars } from "../comic3d/env/MoonSet";
import { Bolt3D, InkTube, V3 } from "../comic3d/InkTube";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { Caption } from "../comic3d/overlays/Caption";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { addShake, boilStep, lerp, onTwos, shake } from "../comic3d/timing";
import timeline from "../data/suits.timeline.json";
import { keyed, track } from "./armyPoses";
import { DustCloud, Motes } from "./batFx";
import { Impact } from "./fightFx";
import { FOLD_AT, FOUR_AT, Lab, labMats, MONITOR_AT, PaperBag, SuitBundle, TUBE_AT, Warehouse } from "./suitsSets";
import { Planet, rbox, SkyCity } from "./surviveSets";

// "Spider-Man's weirdest suits": the paper bag (and the black suit that led to it), the silver armor, Captain Universe.
// Every beat is timed from the voice's cue frames, so a new recording re-times the whole video.
const C = timeline.cues;
export const SUITS_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const PUSH = 14;
/** Captions sit below the middle of the frame, under the faces. */
const CAP_Y = 0.72;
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
/** The camera between orbit keys: every move eases in and out. Two keys on consecutive frames make a cut. */
const orbCam = (F: number, keys: Orb[]): CameraShot => {
  let i = 0;
  while (i < keys.length - 2 && F >= keys[i + 1].f) i++;
  const A = keys[i];
  const B = keys[Math.min(i + 1, keys.length - 1)];
  const t = B.f === A.f ? 1 : e5((F - A.f) / (B.f - A.f));
  const at = mix3(A.at, B.at, t);
  const yaw = (lerp(A.yaw, B.yaw, t) * Math.PI) / 180;
  const dist = lerp(A.dist, B.dist, t);
  const h = lerp(A.h, B.h, t);
  return { position: [at[0] + Math.sin(yaw) * dist, at[1] + h, at[2] + Math.cos(yaw) * dist], lookAt: at, roll: lerp(A.roll ?? 0, B.roll ?? 0, t), fov: lerp(A.fov ?? 50, B.fov ?? 50, t) };
};
/** A punch-in that eases up, holds and eases back. */
const easePunch = (F: number, t0: number, amt: number, rise = 7, hold = 10, fall = 16) => {
  if (F < t0) return 1;
  return 1 + amt * e5((F - t0) / rise) * (1 - e5((F - t0 - rise - hold) / fall));
};
const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const m2 = (p: readonly number[], q: readonly number[], t: number): [number, number] => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
/** A point of a card (card space) in the world, for a card standing at `at`. */
const wp = (at: V3, p: readonly number[], facing = 1): V3 => [at[0] + facing * p[0], at[1] + p[1], at[2]];

/** A small source tag at the top of the frame (which comic): pops in, stays, goes. */
const Chip: React.FC<{ text: string; start: number; end: number; y?: number }> = ({ text, start, end, y = 0.13 }) => {
  const F = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  if (F < start || F >= end) return null;
  const s = spring({ frame: F - start, fps, config: { damping: 14, stiffness: 200, mass: 0.6 } });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y * height, display: "flex", justifyContent: "center", transform: `translateY(${(1 - s) * -40}px)`, opacity: Math.min(1, s * 1.4) }}>
      <div style={{ background: "#0C0A12", border: "5px solid #FFFFFF", borderRadius: 18, padding: "10px 28px", color: "#FFFFFF", fontSize: 44, letterSpacing: 1, boxShadow: "6px 6px 0 #C8202A", transform: "rotate(-2deg)" }}>{text}</div>
    </div>
  );
};

// ---- the swing the Short begins and ends on: Bag-Man at the top of his web line over the rooftop
const P0: V3 = [0, 5.2, -1.0];
const LANDP: V3 = [0.2, 0, 2.2];
const TILT0 = 0.4;
const ANCHOR: V3 = [5, 46, -30];
const SWING: Pose = { view: 0, armR: [172, 178], armL: [-72, -104], legR: [52, -40], legL: [-40, 30], head: 6 };
const CAM0: Orb = { f: 0, at: [0, 1.6, 0], yaw: 6, dist: 4.7, h: -3.2, roll: -4 };
const SLUMP: Pose = { view: 0, armR: [5, 6], armL: [-5, -6], legR: [6, 1], legL: [-6, -1], head: 12 };
const STANDF: Pose = { view: 0, armR: [9, 12], armL: [-9, -12], legR: [6, 1], legL: [-6, -1], head: 0 };

export const SpideySuits: React.FC<{ audio?: boolean; thumb?: string }> = ({ audio = true, thumb }) => {
  /** `thumb` makes a still for the thumbnail: Bag-Man out from behind the screen, Johnny laughing. */
  const liveFrame = useCurrentFrame();
  const F = thumb ? C.mask + 12 : liveFrame;
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} glow={0} {...p} />;
  /** A card standing in the set (casts a real shadow). `sq` squashes it from the feet (+ squash, - stretch). */
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number; sq?: number; rot?: number } = {}) => {
    const { sc = 1, sq = 0, rot = 0, ...rest } = p;
    return (
      <Casts key={`${who}-${rest.name ?? ""}`}>
        <group position={at} rotation={[0, 0, rot]} scale={[sc * (1 + 0.6 * sq), sc * (1 - sq), sc]}>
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
  /** Two-bone reach: the arm angles that put the wrist of `side` on a point in card space. */
  const reachArm = (who: HeroWho, pose: Partial<Pose>, side: "armL" | "armR", to: readonly number[], elbow: "up" | "down" | "out" = "up"): [number, number] => {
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
      const score = elbow === "out" ? (side === "armR" ? el[0] : -el[0]) : elbow === "up" ? el[1] : -el[1];
      if (score > top) {
        top = score;
        best = [(up * 180) / Math.PI, (Math.atan2(tx - el[0], -(ty - el[1])) * 180) / Math.PI];
      }
    }
    return best;
  };

  // ============================================================ the rooftop (hook, Captain Universe, the ending)
  const roof = (cam: CameraShot, focus: V3, kids: React.ReactNode, extra: Record<string, unknown> = {}, eerie = 0) => (
    <CineStage sky="#1A1426" look="lit" cardLight={{ tint: "#F0D8E0" }} exposure={1.05} bloom={0.75} bloomRadius={0.75} camera={cam} overscan={1.03} fog={[40, 200]} fogColor="#B87890" lens={{ focus: dist3(cam.position as V3, focus), blur: 3.5, k: 1.0, far: 0.08 }} {...extra}>
      <SkyCity frame={F} eerie={eerie} />
      {kids}
    </CineStage>
  );
  /** Bag-Man hanging from his web line, the card tipped toward us; `tilt` and `pos` as in the swing. */
  const swinger = (pos: V3, pose: Pose, tilt: number, sq: number, p: Partial<HeroProps>) => (
    <Casts>
      <group position={add3(pos, [0, 1.5, 0])} rotation={[tilt, 0, 0]}>
        <group position={[0, -1.5, 0]} scale={[1 + 0.6 * sq, 1 - sq, 1]}>
          {HR("bagman", { pose, ...p })}
        </group>
      </group>
    </Casts>
  );
  /** His web hand in the world while he hangs tipped by `tilt`. */
  const webHand = (pos: V3, pose: Pose, tilt: number): V3 => {
    const t = heroJoints("bagman", pose).armR.tip;
    return [pos[0] + t[0], pos[1] + 1.5 + (t[1] - 1.5) * Math.cos(tilt), pos[2] + (t[1] - 1.5) * Math.sin(tilt)];
  };
  const webLine = (from: V3, to: V3, r = 0.03) => <InkTube pts={[from, mix3(from, to, 0.5), to]} radius={r} color="#F4F6FF" outlineWidth={0.012} />;

  // ============================================================ HOOK: Bag-Man swings in over the roofs, drops onto one, straightens his bag, checks nobody saw
  const hook = () => {
    const tRel = 24; // lets go of the line
    const tLand = 38;
    const tRise = 44;
    const tFix = C.paper - 6; // both hands on the bag
    const tLook = C.paper + 18; // did anyone see?
    const tSigh = C.head - 3;
    const k = clamp01(F / tLand);
    const pos: V3 = F < tLand ? [lerp(P0[0], LANDP[0], k), P0[1] * (1 - k ** 1.7), lerp(P0[2], LANDP[2], k ** 1.3)] : LANDP;
    const FALL: Pose = { view: 0, armR: [118, 136], armL: [-118, -136], legR: [44, -34], legL: [-44, 34], head: 10 };
    const LANDED: Pose = { view: 0, armR: [24, 12], armL: [-66, -34], legR: [58, -44], legL: [-46, 34], head: 16 };
    const base = keyed(F, [[0, SWING], [tRel - 2, SWING], [tRel + 4, FALL, "out"], [tLand - 2, FALL], [tLand + 1, LANDED, "snap"], [tRise, LANDED], [tRise + 12, STANDF, "io"], [tSigh, STANDF], [tSigh + 9, SLUMP, "io"]]);
    // the landing knocks the bag crooked; he puts it straight with both hands
    const askew = track(F, [[tLand, 0], [tLand + 3, 17, "snap"], [tFix + 5, 17], [tFix + 11, -4, "io"], [tFix + 16, 0, "io"]]);
    const pose0: Pose = { ...base, head: (base.head ?? 0) + askew };
    const grab = e5((F - tFix) / 6) * (1 - e5((F - (tFix + 19)) / 8));
    let pose = pose0;
    if (grab > 0.01) {
      const J = heroJoints("bagman", pose0);
      // keep each arm turning on its own side on the way up (never the short way round, across the chest)
      const outR = (v: [number, number]): [number, number] => [v[0] < -20 ? v[0] + 360 : v[0], v[1] < -20 ? v[1] + 360 : v[1]];
      const outL = (v: [number, number]): [number, number] => [v[0] > 20 ? v[0] - 360 : v[0], v[1] > 20 ? v[1] - 360 : v[1]];
      pose = { ...pose0, armR: m2(pose0.armR!, outR(reachArm("bagman", pose0, "armR", J.head(0.29, 0.34), "out")), grab), armL: m2(pose0.armL!, outL(reachArm("bagman", pose0, "armL", J.head(-0.29, 0.34), "out")), grab), armRFront: true, armLFront: true };
    }
    const tilt = TILT0 * (1 - e5(F / tLand));
    const sq = F < tLand ? 0 : F < tRise + 8 ? 0.13 * Math.exp(-(F - tLand) / 2.5) * Math.cos((F - tLand) * 0.7) : 0.022 * e5((F - tSigh) / 8);
    const c0 = orbCam(F, [
      CAM0,
      { f: tRel, at: [0, 1.5, 0], yaw: 14, dist: 5.6, h: -1.7, roll: 2 },
      { f: tLand, at: [0, 1.2, 0], yaw: 12, dist: 5.6, h: -0.3, roll: 1 },
      { f: tLand + 6, at: [0, 1.2, 0], yaw: 10, dist: 5.2, h: -0.25 },
      { f: tFix + 2, at: [0, 2.2, 0], yaw: -6, dist: 3.5, h: -0.3, roll: -1 },
      { f: tLook - 2, at: [0, 2.35, 0], yaw: -10, dist: 2.8, h: -0.1 },
      { f: tSigh, at: [0, 2.3, 0], yaw: 4, dist: 3.0, h: 0 },
      { f: C.alive + PUSH, at: [0, 2.0, 0], yaw: 8, dist: 3.9, h: 0.1, roll: 1 },
    ]);
    const cam: CameraShot = { ...c0, position: add3(c0.position as V3, pos), lookAt: add3(c0.lookAt as V3, pos) };
    const hand = webHand(pos, pose, tilt);
    const relAt = webHand([lerp(P0[0], LANDP[0], tRel / tLand), P0[1] * (1 - (tRel / tLand) ** 1.7), lerp(P0[2], LANDP[2], (tRel / tLand) ** 1.3)], SWING, TILT0 * (1 - e5(tRel / tLand)));
    const mood = F < tLand + 2 ? "wide" : F >= tLook - 2 && F < tSigh ? "wide" : "sad";
    return (
      <>
        {roof(
          cam,
          add3(pos, [0, 2.3, 0]),
          <>
            {swinger(pos, pose, tilt, sq, {
              mood,
              gaze: gz([[0, [0, -0.6]], [tLand + 4, [0, -0.9]], [tRise + 8, [0, 0]], [tFix - 3, [0.3, 1.2]], [tFix + 14, [0, 0]], [tLook, [-1.9, 0]], [tLook + 9, [1.9, 0.1]], [tSigh - 2, [0, 0]], [tSigh + 6, [0, -1.0]]], 4),
              blink: blinkAt(tLand + 5, tFix + 15, tLook + 7, tSigh + 4),
              brow: 0.5 * bump(tFix - 3, 3, 12) - 0.4 * e5((F - tSigh) / 8),
            })}
            {F < tRel ? webLine(hand, ANCHOR) : F < tRel + 3 ? webLine(mix3(relAt, ANCHOR, (F - tRel + 1) / 6), ANCHOR, 0.02) : null}
            <DustCloud frame={F} start={tLand} at={[LANDP[0], 0.05, LANDP[2] + 0.3]} size={1.1} count={10} life={22} color="#B8A8B0" seed="hk" />
          </>,
          { punch: easePunch(F, tLand, 0.03, 3, 3, 12), shake: shake(F, tLand, { amp: 6, dur: 8, seed: "hk" }) },
        )}
        {thumb ? null : <Caption lines={["*SPIDER-MAN* IN", "A PAPER BAG?!"]} start={-12} end={C.alive + PUSH} y={CAP_Y} size={104} highlight={GOLD} />}
      </>
    );
  };

  // ============================================================ LAB: the black suit on Reed's scanner; it bristles on its own; the monitor finds two life signs; it bursts
  const labLight = { tint: "#F4F8FF", key: [-6, 5, 6] as V3, keyK: 0.45, rim: "#9ADCFF", rimDir: [4, 6, -8] as V3, rimK: 0.5 };
  const labStage = (cam: CameraShot, focus: V3, kids: React.ReactNode, set: Partial<React.ComponentProps<typeof Lab>>, extra: Record<string, unknown> = {}) => (
    <CineStage sky="#1A2030" look="lit" cardLight={labLight} exposure={1.0} bloom={0.6} bloomRadius={0.6} camera={cam} overscan={1.03} fog={false} lens={{ focus: dist3(cam.position as V3, focus), blur: 3.2, k: 1.0, far: 0.2 }} {...extra}>
      <Lab frame={F} {...set} />
      {kids}
    </CineStage>
  );
  const lab = () => {
    const tS = C.strange - 2; // the suit bristles
    const tR = C.reed - 2; // cut to Reed
    const tW = C.worked;
    const tA = C.aliveW - 3; // the monitor turns red
    const cutB = C.aliveW + 4; // the suit bursts open
    const SP: V3 = [0, 0.12, 0];
    const REED: V3 = [1.52, 0, -0.2];
    const JOHN: V3 = [-1.45, 0, -0.6];
    const scan = 0.5 - 0.5 * Math.cos((F - C.alive) * 0.085);
    const ringY = 0.35 + 2.85 * scan;
    const alarm = F >= tA ? 1 : 0;
    const wind = F < cutB ? track(F, [[tS - 2, 0], [tS + 2, 0.55, "snap"], [tS + 16, 0.45], [tS + 26, 0, "io"]]) : track(F, [[cutB, 0.25], [cutB + 5, 1.2, "back"], [C.bag, 1.05]]);
    // ---- Spider-Man in the black suit
    const APOSE: Pose = { view: 0, armR: [38, 28], armL: [-38, -28], legR: [7, 1], legL: [-7, -1], head: 0 };
    const LOOKH: Pose = { view: 0, armR: [34, 118], armL: [-34, -118], legR: [7, 1], legL: [-7, -1], head: 12 };
    const FLINCH: Pose = { view: 0, armR: [70, 140], armL: [-64, -130], legR: [10, 0], legL: [-9, -2], head: -6 };
    const BURST: Pose = { view: 0, armR: [112, 128], armL: [-112, -128], legR: [14, -2], legL: [-14, 2], head: -12 };
    const spPose = keyed(F, [[C.alive, APOSE], [C.black - 8, APOSE], [C.black, LOOKH, "io"], [tS - 1, LOOKH], [tS + 3, FLINCH, "snap"], [tS + 18, FLINCH], [tS + 28, APOSE, "io"], [cutB - 1, APOSE], [cutB + 3, BURST, "snap"]]);
    const spGaze: [number, number] = F < C.black - 8 ? [0, Math.max(-1.6, Math.min(1.6, (ringY - 2.4) * 1.3))] : gz([[C.black - 8, [0, 0]], [C.black - 4, [0.3, -1.4]], [C.black + 16, [-0.3, -1.4]], [tS, [1.4, 0.5]], [tS + 14, [-1.4, 0.5]], [tS + 26, [1.6, 0]], [cutB, [0, -0.6]]], 4);
    // ---- Reed at the console (the card is mirrored: he faces the room)
    const REED_IDLE: Pose = { view: 0, armR: [12, 16], armL: [-16, -72], legR: [4, 0], legL: [-4, 0], head: 0 };
    const JR = heroJoints("reed", REED_IDLE);
    const REED_CHIN: Pose = { ...REED_IDLE, armR: reachArm("reed", REED_IDLE, "armR", JR.head(0.04, -0.07), "down"), armRFront: true, head: 5 };
    const REED_POINT: Pose = { view: 0, armR: [14, 30], armL: [-128, -146], legR: [4, 0], legL: [-4, 0], head: -6 };
    const REED_BACK: Pose = { view: 0, armR: [50, 130], armL: [-60, -120], legR: [8, 0], legL: [-6, 0], head: -8, lean: 5 };
    const reedPose = keyed(F, [[C.alive, REED_IDLE], [tR - 8, REED_IDLE], [tR - 1, REED_CHIN, "io"], [tA - 6, REED_CHIN], [tA, REED_POINT, "back"], [cutB - 1, REED_POINT], [cutB + 4, REED_BACK, "snap"]]);
    const reedHead: V3 = wp(REED, heroJoints("reed", {}).head(0, 0.26), -1);
    // ---- Johnny, off to the side, enjoying this until he isn't
    const J_IDLE: Pose = { view: 0, armR: [16, 30], armL: [-16, -30], legR: [9, 0], legL: [-9, 0], head: 0 };
    const J_FLINCH: Pose = { view: 0, armR: [60, 130], armL: [-50, -120], legR: [12, 0], legL: [-8, -3], head: -6, lean: -5 };
    const johnPose = keyed(F, [[C.alive, J_IDLE], [tS + 1, J_IDLE], [tS + 5, J_FLINCH, "snap"], [tS + 20, J_FLINCH], [tS + 30, J_IDLE, "io"], [cutB, J_IDLE], [cutB + 4, J_FLINCH, "snap"]]);
    const cam = orbCam(F, [
      { f: C.alive, at: FOUR_AT, yaw: 0, dist: 3.4, h: 0.2 },
      { f: C.alive + 6, at: FOUR_AT, yaw: 0, dist: 3.5, h: 0.1 },
      { f: C.four - 6, at: [0, 1.75, -0.4], yaw: 6, dist: 8.1, h: 0.5 },
      { f: C.black - 10, at: [0, 1.8, -0.3], yaw: 4, dist: 7.6, h: 0.4 },
      { f: C.black + 6, at: [0, 2.0, 0], yaw: -8, dist: 4.0, h: 0.1 },
      { f: tS - 2, at: [0, 2.1, 0], yaw: -10, dist: 3.6, h: 0.05 },
      { f: tS + 7, at: [-0.2, 1.9, 0], yaw: -4, dist: 5.7, h: 0.2 },
      { f: tR - 1, at: [-0.2, 1.9, 0], yaw: -2, dist: 6.0, h: 0.2 },
      { f: tR, at: reedHead, yaw: 27, dist: 3.0, h: 0.05, roll: 1 },
      { f: tW, at: add3(reedHead, [0.1, 0, 0]), yaw: 23, dist: 2.7, h: 0.05 },
      { f: tA - 2, at: MONITOR_AT, yaw: 20, dist: 3.2, h: 0 },
      { f: cutB - 1, at: MONITOR_AT, yaw: 18, dist: 2.9, h: 0 },
      { f: cutB, at: [0, 1.8, 0], yaw: 8, dist: 5.6, h: -0.9, roll: -3 },
      { f: C.bag, at: [0, 1.9, 0], yaw: 4, dist: 5.2, h: -0.8, roll: -2 },
    ]);
    const focus: V3 = F < C.four ? FOUR_AT : F < tR ? [0, 2.1, 0.1] : F < tW + 6 ? reedHead : F < cutB ? MONITOR_AT : [0, 2.1, 0.1];
    return (
      <>
        {labStage(
          cam,
          focus,
          <>
            {man("symbiote", SP, { pose: spPose, wind, mood: (F >= tS && F < tS + 26) || F >= cutB ? "wide" : "neutral", gaze: spGaze, blink: blinkAt(C.four + 6, C.black + 10, tS + 20), sq: -0.03 * bump(tS, 2, 8) - 0.04 * bump(cutB, 2, 10) })}
            {man("reed", REED, { facing: -1, pose: reedPose, mood: F >= tA ? "wide" : "neutral", gaze: gz([[C.alive, [-1.5, 0.1]], [tS + 2, [-1.7, 0.3]], [tR - 6, [1.2, 0.7]], [tR + 12, [-1.2, 0.2]], [tW - 4, [1.3, 0.8]], [cutB, [-1.6, 0.2]]], 4), brow: -0.35 * e5((F - (tR - 2)) / 6) * (1 - e5((F - (tA - 4)) / 4)) + 0.6 * bump(tA, 3, 16), blink: blinkAt(C.four + 14, tR + 9, tW + 8) })}
            {man("johnny", JOHN, { pose: johnPose, mood: (F >= tS + 3 && F < tS + 24) || F >= cutB ? "wide" : "smirk", glow: 0.85 * bump(cutB + 2, 4, 30), gaze: gz([[C.alive, [1.5, 0.1]], [tS + 3, [1.7, 0.5]], [cutB, [1.6, 0.3]]], 4), blink: blinkAt(C.four + 2, C.black + 18, tS + 22), sq: -0.03 * bump(tS + 3, 2, 8) })}
          </>,
          { scan, alarm },
          { flash: 0.16 * hit(tA, 4) + 0.2 * hit(cutB, 4), flashColor: "#FF7A6A", punch: easePunch(F, cutB, 0.04, 4, 6, 14), shake: shake(F, cutB, { amp: 8, dur: 9, seed: "lb" }) },
        )}
        <Chip text="AMAZING SPIDER-MAN #258 (1984)" start={C.four} end={C.bag} />
        <Caption lines={["HIS NEW *BLACK SUIT*"]} start={C.black - 2} end={tS - 1} y={CAP_Y} size={96} highlight={GOLD} />
        <Caption lines={["WAS ACTING *STRANGE*"]} start={tS + 1} end={tR} y={CAP_Y} size={92} highlight={GOLD} />
        <Caption lines={["IT WAS *ALIVE.*"]} start={tA + 1} end={C.bag} y={CAP_Y} size={130} highlight="#FF4A3A" />
      </>
    );
  };

  // ============================================================ BAG: the suit locked in the tube; Peter behind a screen with nothing on; Johnny throws him a spare suit, then holds up a paper bag
  const bag = () => {
    const tOff = C.off;
    const tN = C.nothing;
    const tT = C.torch;
    const tG = C.gave;
    const tCatch = tG + 14;
    const tBlue = C.suitW - 8; // the blue sleeve comes out
    const tBg = C.bagW;
    const cutJ = tBg - 7; // close on Johnny and the bag
    const cutM = C.mask - 2; // Bag-Man
    const PETER: V3 = [0.32, -0.25, -0.5];
    const JOHN: V3 = [-2.2, 0, 0.25];
    const tubeMid = add3(TUBE_AT, [0, 1.35, 0]);
    const slam = Math.max(bump(C.bag + 4, 2, 7), bump(C.bag + 15, 2, 7), bump(tOff + 5, 2, 8));
    // ---- the arm that comes out from behind the screen: bare, then in a blue sleeve
    const HID: Pose = { view: 0, armL: [-8, -20], armR: [8, 14], legR: [5, 0], legL: [-5, 0] };
    const OUT: Pose = { ...HID, armL: [-96, -92] };
    const DIP: Pose = { ...HID, armL: [-80, -84] };
    const bare = keyed(F, [[tN - 12, HID], [tN - 5, OUT, "back"], [tCatch, OUT], [tCatch + 3, DIP, "snap"], [tCatch + 6, OUT, "io"], [tCatch + 13, HID, "in"]]);
    const flap = F >= tN - 4 && F < tG + 4 ? 20 * Math.sin((F - tN) * 0.55) * (1 - e5((F - tG) / 4)) : 0;
    const barePose: Pose = { ...bare, armL: [bare.armL![0], bare.armL![1] + flap] };
    const blueK = keyed(F, [[tBlue, HID], [tBlue + 6, OUT, "back"], [tBg - 14, OUT], [cutM - 6, OUT]]);
    const beckon = F >= tBlue + 12 && F < cutJ ? 34 * Math.max(0, Math.sin((F - tBlue - 12) * 0.5)) : 0;
    const bluePose: Pose = { ...blueK, armL: [blueK.armL![0], blueK.armL![1] - beckon] };
    const peterHand: V3 = wp(PETER, heroJoints("banner", barePose).armL.tip);
    // ---- Johnny: the suit under his arm, the underhand throw, then the bag
    const J_HOLD: Pose = { view: 0, armR: [18, 64], armL: [-14, -22], legR: [9, 0], legL: [-9, 0], head: 0 };
    const J_WIND: Pose = { view: 0, armR: [-22, 16], armL: [-24, -40], legR: [9, 0], legL: [-11, -2], head: 3, lean: -5, armRFront: true };
    const J_THROW: Pose = { view: 0, armR: [86, 80], armL: [-20, -30], legR: [12, 0], legL: [-8, -3], head: -3, lean: 6 };
    const J_FOLLOW: Pose = { ...J_THROW, armR: [102, 98], lean: 8 };
    const J_REST: Pose = { view: 0, armR: [14, 26], armL: [-14, -26], legR: [9, 0], legL: [-9, 0], head: 0 };
    const J_LOW: Pose = { ...J_REST, armR: [22, 70] };
    const J_SHOW: Pose = { ...J_REST, armR: [54, 136], head: -4 };
    const johnPose = keyed(F, [[tT - 20, J_HOLD], [tG - 6, J_HOLD], [tG - 1, J_WIND, "io"], [tG + 2, J_THROW, "snap"], [tG + 6, J_FOLLOW, "out"], [tG + 22, J_REST, "io"], [cutJ - 1, J_REST], [cutJ, J_LOW], [tBg + 2, J_SHOW, "back"]]);
    const johnHand = (p: Pose): V3 => wp(JOHN, heroJoints("johnny", p).armR.tip);
    const johnHead: V3 = wp(JOHN, heroJoints("johnny", {}).head(0, 0.26));
    // ---- the folded suit: in his hand, through the air, into Peter's hand and away behind the screen
    const u = clamp01((F - (tG + 2)) / (tCatch - (tG + 2)));
    const from = johnHand(J_THROW);
    const bundle: V3 = F < tG + 2 ? add3(johnHand(johnPose), [0.05, 0.02, 0.12]) : F < tCatch ? add3(mix3(from, add3(peterHand, [0, 0, 0.5]), u), [0, 1.05 * 4 * u * (1 - u), 0.12]) : add3(peterHand, [0, 0.02, 0.5 * (1 - e5((F - tCatch) / 6))]);
    // ---- the last beat: he steps out; Johnny can't breathe
    const BAGM: V3 = [0.9, 0, 0.5];
    const JOHN2: V3 = [-0.8, 0, 0.4];
    const lph = (F - cutM) * 0.75;
    const J_LAUGH: Pose = { view: 0, armR: [74, 86], armL: [-22, -104], legR: [10, 0], legL: [-9, -2], head: -9 - 4 * Math.abs(Math.sin(lph)), lean: 4, armLFront: true };
    const bagHead: V3 = wp(BAGM, heroJoints("bagman", {}).head(0, 0.28));
    const cam = orbCam(F, [
      { f: C.bag, at: tubeMid, yaw: -6, dist: 3.0, h: 0.1 },
      { f: tOff + 4, at: add3(tubeMid, [0, 0.05, 0]), yaw: -2, dist: 3.3, h: 0.1 },
      { f: tN - 6, at: [0.15, 1.55, -0.3], yaw: 6, dist: 4.4, h: 0.15 },
      { f: tT - 14, at: [0.1, 1.55, -0.3], yaw: 4, dist: 4.2, h: 0.15 },
      { f: tT - 2, at: [-0.85, 1.55, 0], yaw: 2, dist: 7.0, h: 0.2 },
      { f: tG + 16, at: [-0.8, 1.6, 0], yaw: -2, dist: 6.8, h: 0.2 },
      { f: cutJ - 1, at: [-0.85, 1.6, 0], yaw: -4, dist: 6.7, h: 0.2 },
      { f: cutJ, at: add3(johnHead, [0.42, -0.1, 0]), yaw: 12, dist: 3.3, h: 0, roll: 2 },
      { f: cutM - 1, at: add3(johnHead, [0.5, -0.1, 0]), yaw: 8, dist: 3.1, h: 0, roll: 1 },
      { f: cutM, at: [0.1, 1.5, 0.4], yaw: -6, dist: 5.6, h: 0.1 },
      { f: C.armor + PUSH, at: [0.5, 1.9, 0.5], yaw: -2, dist: 4.3, h: 0.05 },
    ]);
    const focus: V3 = F < tOff + 6 ? add3(tubeMid, [0, 0, 0.5]) : F < cutJ ? [-0.3, 1.6, -0.2] : F < cutM ? johnHead : bagHead;
    const bagAt = add3(johnHand(johnPose), [0.04, 0.34, 0.2]);
    return (
      <>
        {labStage(
          cam,
          focus,
          <>
            {F < cutM ? (
              <>
                {F < tCatch + 13 ? man("banner", PETER, { name: "peter", pose: barePose }) : null}
                {F >= tBlue ? man("bagman", PETER, { name: "sleeve", pose: bluePose }) : null}
                {F < tN - 8 ? null : man("johnny", JOHN, { pose: johnPose, mood: "smirk", expr: F >= cutJ ? "grin" : undefined, glow: 0.9 * bump(tT - 3, 4, 18), gaze: gz([[C.bag, [1.6, 0]], [tG + 3, [1.7, 0.6]], [tCatch + 2, [1.7, 0]], [cutJ, [0.9, 0.5]], [tBg + 6, [0.2, 0]]], 4), blink: blinkAt(tT + 9, tG + 18, tBg + 9), brow: 0.5 * bump(tBg, 3, 14), sq: 0.03 * bump(tG - 4, 3, 3) })}
                {F >= tT - 20 && F < tCatch + 10 ? <SuitBundle at={bundle} rot={[0.5 + (F >= tG + 2 && F < tCatch ? u * 5 : 0), 0.3, 0.2]} /> : null}
                {F >= cutJ ? <PaperBag at={bagAt} rot={[0, -0.2, 0.08 * Math.sin((F - tBg) * 0.7) * (1 - e5((F - tBg - 2) / 12))]} /> : null}
              </>
            ) : (
              <>
                {man("bagman", BAGM, { pose: SLUMP, mood: F >= cutM + 9 && F < C.armor - 2 ? "angry" : "sad", gaze: gz([[cutM, [0, -0.8]], [cutM + 7, [-1.9, 0]], [C.armor - 3, [0, -0.2]]], 5), blink: blinkAt(cutM + 5, C.armor - 5), sq: 0.02 })}
                {man("johnny", JOHN2, { pose: J_LAUGH, mood: "smirk", expr: "laugh", gaze: [1.6, 0.1], sq: 0.025 * Math.abs(Math.sin(lph)) })}
              </>
            )}
          </>,
          { goo: 1, gooSlam: slam, gooLook: [1, -0.2], fold: true, scanner: false },
          { flash: 0.1 * hit(C.bag + 4, 3), flashColor: "#FFFFFF", shake: addShake(shake(F, C.bag + 4, { amp: 4, dur: 6, seed: "g1" }), shake(F, C.bag + 15, { amp: 3, dur: 6, seed: "g2" })) },
        )}
        <Chip text="AMAZING SPIDER-MAN #258 (1984)" start={C.bag} end={C.armor} />
        <Caption lines={["*NOTHING* TO WEAR"]} start={tN - 2} end={tT - 4} y={CAP_Y} size={100} highlight={GOLD} />
        <Caption lines={["A SPARE", "*FANTASTIC FOUR* SUIT"]} start={C.spare} end={cutJ} y={CAP_Y} size={84} highlight={GOLD} />
        {thumb ? null : <Caption lines={["AND A *PAPER BAG*"]} start={tBg - 2} end={C.armor} y={CAP_Y + 0.03} size={100} highlight={GOLD} />}
      </>
    );
  };

  // ============================================================ ARMOR: proud in the silver suit; he knocks on it; bullets bounce off; one crack; it falls to pieces
  const armor = () => {
    const AR: V3 = [0, 0, 0.3];
    const tK1 = C.silver + 3; // knocks on his chest, twice
    const tK2 = tK1 + 9;
    const tb = [C.bullets - 3, C.bullets + 4, C.bullets + 11, C.bullets + 18]; // bullets that bounce off
    const tCr = C.didnt - 3; // the one that cracks it
    const tSh = C.issue - 3; // it falls apart
    const hits: [number, number][] = [[0.1, 1.95], [-0.14, 1.74], [0.04, 2.06], [0.16, 1.8], [0.1, 1.95]];
    const shots = [...tb, tCr];
    const HEROP: Pose = { view: 0, armR: [42, -28], armL: [-42, 28], legR: [10, 1], legL: [-10, -1], head: -4 };
    const JA = heroJoints("spiderarmor", HEROP);
    const KNOCK: Pose = { ...HEROP, armR: reachArm("spiderarmor", HEROP, "armR", [JA.chest[0] + 0.1, JA.chest[1] - 0.02], "down"), armRFront: true };
    const KBACK: Pose = { ...HEROP, armR: [44, 128], armRFront: true };
    const BRACE: Pose = { view: 0, armR: [30, 18], armL: [-30, -18], legR: [12, 0], legL: [-12, 0], head: -2, lean: -3 };
    const WAG: Pose = { ...BRACE, armL: [-62, -150] };
    const LOOKD: Pose = { view: 0, armR: [34, 96], armL: [-34, -96], legR: [10, 1], legL: [-10, -1], head: 16 };
    const PAT: Pose = { ...LOOKD, armR: reachArm("spiderarmor", LOOKD, "armR", [JA.chest[0] + 0.14, JA.chest[1] - 0.1], "down"), armL: reachArm("spiderarmor", LOOKD, "armL", [JA.chest[0] - 0.14, JA.chest[1] - 0.16], "down"), armRFront: true, armLFront: true };
    const base = keyed(F, [[C.armor, HEROP], [tK1 - 6, HEROP], [tK1 - 3, KBACK, "io"], [tK1, KNOCK, "snap"], [tK1 + 4, KBACK, "out"], [tK2, KNOCK, "snap"], [tK2 + 4, KBACK, "out"], [tK2 + 14, HEROP, "io"], [tb[0] - 9, HEROP], [tb[0] - 2, BRACE, "io"], [tb[2] + 2, BRACE], [tb[2] + 8, WAG, "back"], [tCr - 1, WAG], [tCr + 5, LOOKD, "out"], [C.last - 2, LOOKD], [C.last + 5, PAT, "io"], [tSh, PAT]]);
    const wag = F >= tb[2] + 8 && F < tCr ? 16 * Math.sin((F - tb[2] - 8) * 1.0) : 0;
    const pose: Pose = wag ? { ...base, armL: [base.armL![0], base.armL![1] + wag] } : base;
    const crack = track(F, [[tCr, 0], [tCr + 3, 0.32, "snap"], [C.last - 2, 0.5], [tSh - 1, 1.0, "in"]]);
    const jolt = Math.max(...shots.map((t) => bump(t, 1, 5)));
    // underneath: the red and blue, not quite sure what just happened
    const WHAT: Pose = { view: 0, armR: [40, 112], armL: [-40, -112], legR: [8, 1], legL: [-8, -1], head: 8 };
    const after = keyed(F, [[tSh, WHAT], [C.cosmic - 9, WHAT], [C.cosmic - 1, SLUMP, "io"]]);
    const cam = orbCam(F, [
      { f: C.armor, at: [0, 1.5, 0.3], yaw: -10, dist: 7.2, h: -1.2, roll: -2 },
      { f: C.built + 6, at: [0, 1.6, 0.3], yaw: -6, dist: 6.2, h: -1.0, roll: -1 },
      { f: tK1 - 2, at: [0, 1.95, 0.3], yaw: 6, dist: 3.9, h: -0.2 },
      { f: tK2 + 8, at: [0, 1.95, 0.3], yaw: 9, dist: 3.7, h: -0.15 },
      { f: tb[0] - 3, at: [-0.5, 1.7, 0.3], yaw: 20, dist: 6.4, h: 0.3, roll: 1 },
      { f: tb[3] + 2, at: [-0.4, 1.7, 0.3], yaw: 16, dist: 6.0, h: 0.3 },
      { f: tCr - 1, at: [-0.3, 1.75, 0.3], yaw: 14, dist: 5.9, h: 0.3 },
      { f: tCr, at: [0.05, 2.0, 0.3], yaw: -4, dist: 2.6, h: 0.05, roll: -2 },
      { f: tSh - 5, at: [0.05, 2.0, 0.3], yaw: -7, dist: 2.3, h: 0.05, roll: -3 },
      { f: tSh - 1, at: [0, 1.7, 0.3], yaw: 4, dist: 5.4, h: 0.1 },
      { f: C.cosmic, at: [0, 1.6, 0.3], yaw: 8, dist: 5.9, h: 0.15, roll: 1 },
    ]);
    const gun: V3 = [-7.5, 2.3, 1.4];
    const M = labMats();
    return (
      <>
        <CineStage sky="#0A0C14" look="lit" cardLight={{ tint: "#DADFF2", key: [0, 8, 4], keyK: 0.5, rim: "#FFD9A0", rimDir: [-4, 6, -8], rimK: 0.55 }} exposure={1.05} bloom={0.7} bloomRadius={0.7} camera={cam} overscan={1.03} fog={false} lens={{ focus: dist3(cam.position as V3, [0, 2.0, 0.4]), blur: 3.2, k: 1.0, far: 0.15 }} flash={0.1 * hit(tSh, 3)} flashColor="#FFFFFF" punch={easePunch(F, tSh, 0.03, 3, 5, 12)} shake={addShake(...shots.map((t, i) => shake(F, t, { amp: i === 4 ? 6 : 3, dur: 5, seed: `bl${i}` })), shake(F, tSh, { amp: 10, dur: 10, seed: "sh" }))}>
          <Warehouse frame={F} flash={Math.max(...shots.map((t) => hit(t - 3, 1.6)))} />
          {F < tSh
            ? man("spiderarmor", AR, { pose, wind: crack, mood: F >= tCr ? "wide" : F >= tb[0] - 9 && F < tb[0] ? "neutral" : "smirk", gaze: gz([[C.armor, [0, 0.2]], [tK1 - 4, [0.3, -1.0]], [tK2 + 8, [0, 0.2]], [tb[0] - 9, [-1.9, 0]], [tCr + 2, [0, -1.7]]], 4), blink: blinkAt(C.built + 2, tK2 + 10, tCr + 8, C.last + 8), sq: 0.03 * jolt })
            : man("spidey", AR, { pose: after, mood: F < C.cosmic - 9 ? "wide" : "sad", gaze: gz([[tSh, [0, -1.2]], [tSh + 5, [-1.4, -1.4]], [tSh + 11, [1.4, -1.4]], [C.cosmic - 8, [0, -1.0]]], 4), blink: blinkAt(tSh + 3, tSh + 14), sq: 0.02 * e5((F - (C.cosmic - 9)) / 8) })}
          {/* the bullets: a flash off to the left, a streak, sparks off the chest plate */}
          {shots.map((t, i) => {
            const to = wp(add3(AR, [0, 0, 0.08]), hits[i]);
            return (
              <React.Fragment key={i}>
                {F >= t - 3 && F < t - 1 ? <Flare at={gun} size={2.4} color="#FFC060" power={2.2} k={0.9} /> : null}
                {F >= t - 2 && F < t ? <InkTube pts={[mix3(gun, to, F === t - 2 ? 0.25 : 0.62), mix3(gun, to, F === t - 2 ? 0.6 : 0.98)]} radius={0.022} color="#FFE8A0" outlineWidth={0.008} outlineColor="#FF9A30" /> : null}
                <Impact frame={F} start={t} at={to} size={i === 4 ? 0.3 : 0.4} life={i === 4 ? 6 : 9} rays={8} sparks={9} color="#FFE8A0" hot="#FFB040" />
              </React.Fragment>
            );
          })}
          {/* a glint runs across the steel as he shows it off */}
          {F >= C.silver - 4 && F < C.silver + 14 ? <Flare at={wp(add3(AR, [0, 0, 0.12]), [lerp(-0.3, 0.3, (F - C.silver + 4) / 18), 2.1])} size={0.4} color="#FFFFFF" power={1.6} k={0.8 * Math.sin((Math.PI * (F - C.silver + 4)) / 18)} /> : null}
          {/* the plates, coming off */}
          {F >= tSh
            ? Array.from({ length: 18 }, (_, i) => {
                const t = F - tSh;
                const vx = (random(`sh-x${i}`) - 0.5) * 0.36;
                const vy = 0.06 + random(`sh-y${i}`) * 0.17;
                const vz = -0.02 + random(`sh-z${i}`) * 0.1;
                const y0 = 1.0 + random(`sh-h${i}`) * 1.5;
                // each piece flies until it meets the floor, then lies there
                const tl = (vy + Math.sqrt(vy * vy + 2 * 0.016 * (y0 - 0.04))) / 0.016;
                const tt = Math.min(t, tl);
                const s = 0.7 + random(`sh-s${i}`) * 0.9;
                return (
                  <mesh key={`sh${i}`} position={[AR[0] + (random(`sh-o${i}`) - 0.5) * 0.4 + vx * tt, y0 + vy * tt - 0.008 * tt * tt, AR[2] + 0.1 + vz * tt]} rotation={[tt * (0.2 + random(`sh-a${i}`) * 0.3), tt * 0.21, t >= tl ? Math.PI / 2 : tt * 0.3]} geometry={rbox(0.24 * s, 0.17 * s, 0.035, 0.012)} material={M.steel} castShadow />
                );
              })
            : null}
          <Impact frame={F} start={tSh} at={wp(add3(AR, [0, 0, 0.2]), [0, 1.9])} size={0.75} life={8} rays={12} sparks={14} color="#E8F0FF" hot="#9AA8C8" />
          <DustCloud frame={F} start={tSh + 9} at={[0, 0.05, 0.6]} size={0.9} count={7} life={20} color="#8A8E9C" seed="ar" />
        </CineStage>
        <Chip text="WEB OF SPIDER-MAN #100 (1993)" start={C.built} end={C.cosmic} />
        <Caption lines={["*SILVER* ARMOR"]} start={C.silver - 2} end={tb[0] - 5} y={CAP_Y} size={118} highlight={GOLD} />
        <Caption lines={["TO STOP *BULLETS*"]} start={tb[0] - 1} end={tCr} y={CAP_Y} size={100} highlight={GOLD} />
        <Caption lines={["DIDN'T LAST", "*ONE ISSUE*"]} start={C.last - 2} end={C.cosmic} y={CAP_Y} size={104} highlight="#FF4A3A" />
      </>
    );
  };

  // ============================================================ COSMIC: light finds him on the roof and lifts him; the Captain Universe suit; the fist; the Hulk, gone
  const cosmic = () => {
    const CP: V3 = [0, 0, 0.6];
    const tUp = C.little; // he looks up
    const tC = C.captain - 2; // the suit changes
    const tP = C.power;
    const cut2 = C.punch - 7; // wide, side on: the Hulk charges
    const tHit = C.hulk - 2;
    const side = F >= cut2;
    const CY = "#8FE4FF";
    // ---- front on: the change
    const LOOKUP: Pose = { view: 0, armR: [16, 20], armL: [-16, -20], legR: [6, 1], legL: [-6, -1], head: -16 };
    const SPREAD: Pose = { view: 0, armR: [40, 22], armL: [-44, -30], legR: [5, -14], legL: [-8, 16], head: -22 };
    const POWER: Pose = { view: 0, armR: [58, 150], armL: [-58, -150], legR: [10, -4], legL: [-10, 4], head: -4 };
    const FIST: Pose = { view: 0, armR: [38, 150], armL: [-14, -22], legR: [8, -2], legL: [-8, 2], head: 6 };
    const frontPose = keyed(F, [[C.cosmic, SLUMP], [tUp - 3, SLUMP], [tUp + 5, LOOKUP, "io"], [tUp + 14, LOOKUP], [tC - 3, SPREAD, "io"], [tC + 1, SPREAD], [tC + 6, POWER, "back"], [tP - 30, POWER], [tP - 20, FIST, "io"]]);
    const lift = track(F, [[tUp + 6, 0], [tC - 2, 0.8, "io"], [tC + 10, 1.0, "out"]]) + (F > tUp + 6 ? 0.06 * Math.sin(F * 0.16) : 0);
    const power = e5((F - (tUp + 2)) / (tC - tUp - 2));
    const fistAt: V3 = wp(add3(CP, [0, lift, 0.1]), heroJoints("cosmic", FIST).armR.tip);
    // ---- side on: he flies in, winds up, and the Hulk leaves the planet
    const READY: Pose = { view: 1, lean: 8, head: -4, armR: [-20, 60], armL: [30, 90], legR: [-10, -30], legL: [-24, -44], footR: 40, footL: 40 };
    const WINDP: Pose = { view: 1, lean: -8, head: 2, armR: [-58, 62], armL: [46, 100], legR: [4, -30], legL: [-20, -50], footR: 40, footL: 40 };
    const PUNCHP: Pose = { view: 1, lean: 18, head: -10, armR: [86, 90], armL: [-46, 34], legR: [-18, -30], legL: [-40, -56], footR: 50, footL: 50 };
    const FOLLOWP: Pose = { ...PUNCHP, lean: 24, armR: [100, 102] };
    const WATCH: Pose = { view: 1, lean: -4, head: -30, armR: [16, 40], armL: [-10, 22], legR: [2, -10], legL: [-10, -22], footR: 40, footL: 40 };
    const sidePose = keyed(F, [[cut2, READY], [tHit - 10, READY], [tHit - 4, WINDP, "io"], [tHit - 1, PUNCHP, "snap"], [tHit + 3, FOLLOWP, "out"], [tHit + 9, FOLLOWP], [tHit + 18, WATCH, "io"]]);
    const sx = track(F, [[cut2, -1.5], [tHit - 4, -0.75, "out"], [tHit - 1, -0.3, "snap"], [tHit + 4, 0.05, "out"]]);
    const sAt: V3 = [sx, 0.9 + 0.05 * Math.sin(F * 0.2), 0.6];
    const knuckle: V3 = wp(sAt, heroJoints("cosmic", PUNCHP).armR.tip);
    const CHARGE: Pose = { view: 1, lean: 14, head: -8, armR: [138, 164], armL: [-30, 60], legR: [42, 10], legL: [-34, -50] };
    const HITP: Pose = { view: 1, lean: -24, head: -28, armR: [-64, -20], armL: [-84, -40], legR: [-30, -10], legL: [-50, -20] };
    const hulkPose = keyed(F, [[cut2, CHARGE], [tHit - 1, CHARGE], [tHit + 2, HITP, "snap"]]);
    const ht = Math.max(0, F - tHit);
    const hx0 = track(F, [[cut2, 3.5], [tHit, 1.25, "out"]]);
    const hAt: V3 = [hx0 + 0.1 * ht + 0.014 * ht * ht, (F < tHit ? 0.5 * Math.sin((Math.PI * (F - cut2)) / (tHit - cut2 + 4)) : 0.3) + 0.12 * ht + 0.034 * ht * ht, 0.6 - 0.24 * ht];
    const hSc = 1 / (1 + 0.13 * ht);
    const gone = tHit + 17;
    const starAt: V3 = [6.7, 15, -9];
    const cam = orbCam(F, [
      { f: C.cosmic, at: [0, 1.6, 0.6], yaw: 8, dist: 5.9, h: 0.15, roll: 1 },
      { f: tUp + 8, at: [0, 1.8, 0.6], yaw: 2, dist: 5.4, h: -0.4 },
      { f: tC - 2, at: [0, 2.5, 0.6], yaw: -8, dist: 5.2, h: -1.6, roll: -3 },
      { f: tC + 14, at: [0, 2.8, 0.6], yaw: -16, dist: 4.7, h: -1.5, roll: -2 },
      { f: tP - 26, at: [0, 2.8, 0.6], yaw: -4, dist: 4.5, h: -1.0 },
      { f: tP - 6, at: add3(fistAt, [-0.32, -0.3, 0]), yaw: 10, dist: 3.5, h: -0.2, roll: 2 },
      { f: cut2 - 1, at: add3(fistAt, [-0.32, -0.3, 0]), yaw: 13, dist: 3.2, h: -0.2, roll: 3 },
      { f: cut2, at: [0.4, 2.4, 0.6], yaw: 0, dist: 7.6, h: 0 },
      { f: tHit, at: [0.45, 2.5, 0.6], yaw: -3, dist: 6.8, h: 0 },
      { f: tHit + 6, at: [0.7, 3.0, 0.6], yaw: -5, dist: 7.2, h: -0.9, roll: -3 },
      { f: C.orbit - 2, at: [0.85, 4.3, 0.6], yaw: -7, dist: 7.8, h: -2.9, roll: -5 },
    ]);
    const aura = side ? 0.4 : power;
    const glowAt: V3 = side ? add3(sAt, [0.1, 1.6, -0.3]) : add3(CP, [0, lift + 1.5, -0.3]);
    return (
      <>
        {roof(
          cam,
          side ? [0.4, 2.8, 0.6] : F >= tP - 14 ? fistAt : add3(CP, [0, lift + 2.2, 0]),
          <>
            {/* the light that finds him, and stays on him */}
            <Flare at={glowAt} size={3.2 + 1.2 * aura + 0.3 * Math.sin(F * 0.4)} color={CY} power={1.5} k={0.55 * aura} />
            <pointLight position={add3(glowAt, [0, 0, 1.2])} color={CY} intensity={40 * aura} distance={12} decay={1.6} />
            {aura > 0.05 ? <Motes frame={F} at={add3(glowAt, [0, 0, 0.3])} size={[1.6, 2.6, 1]} count={22} color="#CFF4FF" seed="cs" /> : null}
            {!side ? (
              F < tC ? (
                man("spidey", add3(CP, [0, lift, 0]), { name: "spc", pose: frontPose, mood: F >= tUp ? "wide" : "sad", gaze: gz([[C.cosmic, [0, -1.0]], [tUp, [0, 1.8]], [tC - 6, [0, 0.6]]], 5), blink: blinkAt(tUp + 9), brow: 0.5 * bump(tUp, 3, 16) })
              ) : (
                man("cosmic", add3(CP, [0, lift, 0]), { pose: frontPose, mood: F >= tP - 22 ? "neutral" : "angry", gaze: gz([[tC, [0, 0.2]], [tP - 24, [1.2, 0.9]]], 5), blink: blinkAt(tC + 16, tP - 12), sq: -0.05 * bump(tC, 2, 9) })
              )
            ) : (
              <>
                {man("cosmic", sAt, { pose: sidePose, mood: F < tHit + 10 ? "angry" : "wide", sq: -0.04 * bump(tHit - 1, 2, 6) })}
                {F < gone ? <Casts>
                  <group position={add3(hAt, [0, 1.9, 0])} rotation={[0, 0, -0.16 * ht]} scale={F < tHit ? 1 : [hSc * (1 - 0.12 * bump(tHit, 1, 4)), hSc * (1 + 0.1 * bump(tHit, 1, 4)), 1]}>
                    <group position={[0, -1.9, 0]}>{HR("hulk", { facing: -1, pose: hulkPose, mood: F < tHit ? "angry" : "wide", expr: F < tHit ? "shout" : "pain" })}</group>
                  </group>
                </Casts> : null}
                <Impact frame={F} start={tHit} at={add3(knuckle, [0.15, 0.05, 0.1])} size={0.75} life={7} rays={14} sparks={14} color={CY} hot="#3A9AE8" />
                {F >= tHit && F < gone ? [0.25, 0.5, 0.75].map((q) => <Flare key={q} at={mix3(add3(knuckle, [0.3, 0.2, 0]), add3(hAt, [0, 1.9, 0]), q)} size={0.9} color="#DFF6FF" power={1.2} k={0.4 * (1 - (F - tHit) / (gone - tHit))} />) : null}
                {/* where he went: one glint, high over the city */}
                {F >= gone ? <Flare at={starAt} size={3.4 * bump(gone, 2, 7) + 0.01} color="#FFFFFF" power={2.4} k={bump(gone, 2, 7)} /> : null}
              </>
            )}
            {/* the change: a ring of light off him as the suit turns */}
            {!side ? <Impact frame={F} start={tC} at={add3(CP, [0, lift + 1.6, 0.2])} size={0.8} life={8} rays={14} sparks={12} color={CY} hot="#3A9AE8" /> : null}
            {/* power running over the raised fist */}
            {!side && F >= tP - 16 ? [0, 1, 2].map((i) => <Bolt3D key={i} from={add3(fistAt, [0.3 * Math.cos(i * 2.1 + f2), 0.3 * Math.sin(i * 2.1 + f2), 0.05])} to={add3(fistAt, [-0.25 * Math.cos(i * 1.3 + f2 * 0.7), -0.3 * Math.sin(i * 1.7 + f2), 0.05])} seed={`cf${i}-${f2}`} color="#DFF6FF" radius={0.018} jag={0.05} outlineWidth={0.01} />) : null}
            {!side && F >= tP - 16 ? <Flare at={add3(fistAt, [0, 0, 0.2])} size={1.3 + 0.2 * Math.sin(F * 0.8)} color={CY} power={2} k={0.7 * e5((F - (tP - 16)) / 8)} /> : null}
          </>,
          { flash: 0.22 * hit(tC, 4) + 0.2 * hit(tHit, 3), flashColor: "#DFF6FF", impact: F === tHit, punch: easePunch(F, tC, 0.03, 4, 6, 14) * easePunch(F, tHit, 0.05, 2, 4, 12), shake: addShake(shake(F, tC, { amp: 5, dur: 8, seed: "cc" }), shake(F, tHit, { amp: 14, dur: 11, seed: "ch" })) },
          0.5 * aura,
        )}
        {side && F >= tHit - 2 && F < tHit + 8 ? <SpeedLines cx={0.62} cy={0.42} count={34} color="#DFF6FF" inner={300} seed={f2} opacity={0.4 * (1 - Math.abs(F - tHit - 2) / 8)} thickness={1.8} /> : null}
        {side ? <Chip text="AMAZING SPIDER-MAN #328 (1990)" start={cut2 + 2} end={C.orbit - 1} /> : null}
        <Caption lines={["*CAPTAIN UNIVERSE*"]} start={tC + 1} end={tP - 26} y={CAP_Y + 0.04} size={96} highlight={CY} />
        <Caption lines={["COSMIC *POWER*"]} start={tP - 4} end={cut2} y={CAP_Y + 0.04} size={104} highlight={CY} />
        <Caption lines={["PUNCHED *THE HULK*"]} start={tHit} end={C.orbit - 1} y={CAP_Y + 0.04} size={100} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ ORBIT: the Hulk, not pleased, going past a satellite
  const orbit = () => {
    const t0 = C.orbit - 1;
    const t = F - t0;
    const M = labMats();
    const CROSS: Pose = { view: 0, armR: [24, -100], armL: [-24, 100], legR: [16, -12], legL: [-12, 22], head: 4, armRFront: true, armLFront: true };
    const cam = orbCam(F, [
      { f: t0, at: [0, 1.9, 0], yaw: -4, dist: 7.3, h: 0.3, roll: 4 },
      { f: C.endL + PUSH, at: [0.2, 2.0, 0], yaw: 3, dist: 6.4, h: 0.2, roll: 1 },
    ]);
    const hAt: V3 = [lerp(-1.3, 0.5, t / 36), 0.5 + 0.018 * t, 0];
    return (
      <>
        <CineStage sky="#02030A" look="lit" cardLight={{ tint: "#E4ECFF", key: [-6, 4, 8], keyK: 0.5, rim: "#9AC8FF", rimDir: [6, -6, -6], rimK: 0.7 }} exposure={1.05} bloom={0.8} bloomRadius={0.8} camera={cam} overscan={1.03} fog={false} lens={{ focus: dist3(cam.position as V3, add3(hAt, [0, 1.9, 0])), blur: 2.5, k: 1.0, far: 0.02 }}>
          <Stars />
          <hemisphereLight args={["#C8D8FF", "#203060", 0.8]} />
          <directionalLight position={[-8, 5, 8]} intensity={2.4} color="#FFF4E0" />
          <group position={[2, -71, -34]} rotation={[1.15, 0, 0.4 + t * 0.0012]}>
            <Planet kind="earth" at={[0, 0, 0]} r={60} k={1} frame={F} spin={0.6} />
          </group>
          <Flare at={[-30, 26, -80]} size={26} color="#FFF0D0" power={2.2} k={0.8} />
          {/* a satellite going the other way */}
          <group position={[lerp(2.6, 1.5, t / 36), 4.3 - 0.008 * t, -3.5]} rotation={[0.3, 0.5 + t * 0.01, 0.2]}>
            <mesh geometry={rbox(0.5, 0.5, 0.7, 0.05)} material={M.steel} />
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[sd * 0.95, 0, 0]} geometry={rbox(1.2, 0.03, 0.55, 0.01)} material={M.suitDk} />
            ))}
            <mesh position={[0, 0.4, 0]} material={M.steel}>
              <cylinderGeometry args={[0.02, 0.02, 0.5, 5]} />
            </mesh>
          </group>
          <Casts>
            <group position={add3(hAt, [0, 1.9, 0])} rotation={[0, 0, 0.5 - 0.012 * t]} scale={0.8}>
              <group position={[0, -1.9, 0]}>{HR("hulk", { name: "hulkorb", pose: CROSS, mood: "angry", gaze: gz([[t0, [0.6, -0.6]], [t0 + 9, [0, 0]]], 5), blink: blinkAt(t0 + 13), brow: -0.4 })}</group>
            </group>
          </Casts>
        </CineStage>
        <Chip text="AMAZING SPIDER-MAN #328 (1990)" start={t0} end={C.endL} />
        <Caption lines={["INTO *ORBIT*"]} start={t0 + 1} end={C.endL + 2} y={CAP_Y + 0.06} size={130} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ END: all four on the roof; he looks at the others, shrugs, fires a line and goes: where the Short began
  const end = () => {
    const BAGP: V3 = [P0[0], 0, P0[2]];
    const SYM: V3 = [-1.5, 0, -1.6];
    const ARM: V3 = [1.5, 0, -1.6];
    const COS: V3 = [0, 1.75 + 0.06 * Math.sin(F * 0.16), -2.4];
    const tAct = C.actually;
    const tWear = C.wear;
    const tZip = C.end - 10;
    const SHRUG: Pose = { view: 0, armR: [50, 126], armL: [-50, -126], legR: [6, 1], legL: [-6, -1], head: -4 };
    const AIM: Pose = { view: 0, armR: [172, 178], armL: [-20, -30], legR: [8, 1], legL: [-8, -1], head: -10 };
    const z = Math.max(0, F - tZip);
    const pose = F < tZip ? keyed(F, [[C.endL, SLUMP], [tAct - 4, SLUMP], [tAct + 1, SHRUG, "back"], [tWear - 4, SHRUG], [tWear + 1, AIM, "snap"], [tZip, AIM]]) : keyed(F, [[tZip, AIM], [tZip + 8, SWING, "io"]]);
    const by = F < tZip ? 0 : P0[1] * (1 - ((10 - z) / 10) ** 2);
    const pos: V3 = [BAGP[0], by, BAGP[2]];
    const tilt = TILT0 * e5(z / 10);
    const sq = 0.09 * bump(tZip - 4, 3, 2) - 0.05 * bump(tZip, 2, 5);
    const HIPS: Pose = { view: 0, armR: [42, -28], armL: [-42, 28], legR: [10, 1], legL: [-10, -1], head: -4 };
    const upGaze = (toX: number): [number, [number, number]][] => [[C.endL, [toX, 0]], [tZip + 1, [toX * 0.3, 1.8]]];
    const c0 = orbCam(F, [
      { f: C.endL, at: [0, 2.35, -0.6], yaw: -6, dist: 9.4, h: 0.9 },
      { f: tAct - 4, at: [0, 2.25, -0.5], yaw: 3, dist: 8.4, h: 0.7 },
      { f: tWear, at: [0, 1.7, 0], yaw: 5, dist: 5.8, h: -0.4 },
      { f: tZip, at: [0, 1.6, 0], yaw: 6, dist: 5.0, h: -1.6, roll: -2 },
      { ...CAM0, f: C.end },
    ]);
    // the first keys are set against the roof, the last two ride with him, so the last frame is the first frame's camera
    const base: V3 = [BAGP[0], F < tZip ? 0 : by, BAGP[2]];
    const cam: CameraShot = { ...c0, position: add3(c0.position as V3, base), lookAt: add3(c0.lookAt as V3, base) };
    const hand = webHand(pos, pose, tilt);
    const grow = clamp01((F - (tWear + 1)) / 3);
    return (
      <>
        {roof(
          cam,
          add3(pos, [0, 2.3, 0]),
          <>
            <Flare at={add3(COS, [0, 1.5, -0.3])} size={3.6 + 0.3 * Math.sin(F * 0.4)} color="#8FE4FF" power={1.4} k={0.4} />
            {man("cosmic", COS, { pose: { view: 0, armR: [58, 150], armL: [-58, -150], legR: [10, -4], legL: [-10, 4], head: 2 }, mood: "neutral", gaze: gz(upGaze(0), 5), blink: blinkAt(C.which + 9) })}
            {man("symbiote", SYM, { pose: { view: 0, armR: [26, 40], armL: [-30, -50], legR: [7, 1], legL: [-7, -1], head: -6 }, wind: 0.55, mood: "angry", gaze: gz(upGaze(1.6), 5), blink: blinkAt(C.which + 3) })}
            {man("spiderarmor", ARM, { pose: HIPS, mood: "smirk", gaze: gz(upGaze(-1.6), 5), blink: blinkAt(C.which + 15) })}
            {swinger(pos, pose, tilt, sq, {
              frame: onTwos(F - C.end),
              mood: F >= tWear - 2 ? "wide" : "sad",
              gaze: gz([[C.endL, [0, -0.6]], [C.which + 3, [-1.9, 0.1]], [C.which + 12, [1.9, 0.1]], [C.which + 21, [0, 1.6]], [tAct - 3, [0, 0]], [tWear - 3, [0.3, 1.8]], [tZip + 4, [0, -0.6]]], 4),
              blink: blinkAt(C.which + 10, tAct + 3),
              brow: 0.5 * bump(tAct, 3, 10),
            })}
            {F >= tWear + 1 ? webLine(hand, mix3(hand, ANCHOR, grow)) : null}
            <DustCloud frame={F} start={tZip} at={[BAGP[0], 0.05, BAGP[2] + 0.3]} size={0.7} count={6} life={14} color="#B8A8B0" seed="en" />
          </>,
        )}
        <Caption lines={["WHICH ONE", "WOULD *YOU* WEAR?"]} start={C.which - 2} end={C.end + 40} y={CAP_Y + 0.05} size={100} highlight={GOLD} />
      </>
    );
  };

  const shots: { from: number; push?: Dir; via?: "flash" | "dip"; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.alive, push: "left", render: lab },
    { from: C.bag, via: "flash", render: bag },
    { from: C.armor, push: "up", render: armor },
    { from: C.cosmic, render: cosmic }, // a match cut: the same slumped Spider-Man, on the roof now
    { from: C.orbit - 1, render: orbit },
    { from: C.endL, push: "down", render: end },
  ];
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
          const k = F < s.from ? ([0, 0, 0.3, 0.65][Math.max(0, F - s.from + 4)] ?? 0) : 0.85 * Math.exp(-(F - s.from) / 2.5);
          return k > 0.01 ? <AbsoluteFill key={`v${i}`} style={{ background: "#FFE6E0", opacity: k }} /> : null;
        }
        return null;
      })}
      {thumb && thumb !== "none" ? thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * 0.5} y={h * [0.655, 0.775][i % 2]} start={-40} size={Math.min([150, 260][i % 2], (w * 0.84) / (0.5 * line.length))} rotate={-5} color={i % 2 ? GOLD : "#FFFFFF"} shadow={i % 2 ? "#C8202A" : "#0C0A12"} />) : null}
      {audio && !thumb ? <Audio src={staticFile("audio/suits/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
