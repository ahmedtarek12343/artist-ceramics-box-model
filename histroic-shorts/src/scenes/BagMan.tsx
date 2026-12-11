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
import timeline from "../data/bagman.timeline.json";
import { keyed, track } from "./armyPoses";
import { DustCloud, Motes } from "./batFx";
import { Impact } from "./fightFx";
import { KickSign, SonicGun, SoundRings, Zzz } from "./bagSets";
import { FOUR_AT, Lab, MONITOR_AT, PaperBag, SuitBundle, TUBE_AT } from "./suitsSets";
import { BAX_FOUR, BAX_FOUR_R, NYC, NycProps } from "./nycSets";

// "Spider-Man and the paper bag": one story (Amazing Spider-Man #258). Why he went home in a paper bag, and what the
// suit he left behind turned into. One open question from the first line, answered by the last word.
// Every beat is timed from the voice's cue frames, so a new recording re-times the whole video.
const T = timeline.cues;
/** The camera reaches the 4 on the tower ("...to Reed Richards"): the lab starts here. */
const ARR = T.reed + 7;
/** Beats of draft 3 that the recording no longer has (the night swing, Venom): never reached. */
const LATE = T.end + 400;
// The scene was built on draft 3. These names keep its beats, timed from the recorded draft 4.
const C = {
  ...T,
  waking: T.black + 14, // he stretches while "his new black suit kept leaving him..."
  black: ARR,
  four: ARR + 30, // asleep on his feet for a moment, just before the cut to Reed
  why: T.found + 10,
  taking: T.trying - 4, // the lab ends in close on the spider on his chest
  blast: T.trying - 4,
  wouldnt: T.trying + 6, // he pulls at the mask: "trying to bond with him for good"
  off: T.good - 4, // and it snaps back
  mask: T.home2, // the hand behind the screen beckons
  torch: T.torchW,
  kick: T.little, // the pat on the back: "a little something..."
  sign: T.backW, // "...for his back": the sign
  night: LATE, slept: LATE, venom: LATE, venomW: LATE, locked: LATE, day: LATE, one: LATE,
};
export const BAGMAN_TOTAL_FRAMES = C.end;

type Dir = "left" | "right" | "up" | "down";
const PUSH = 14;
const FADE = 8;
/** Captions sit below the middle of the frame, under the faces. */
const CAP_Y = 0.72;
const GOLD = "#FFD24A";
/** The black of the suit when it fills the frame. */
const INK = "#0E1020";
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
/** A smooth curve through points (Catmull-Rom), t 0..1. */
const spline = (pts: V3[], t: number): V3 => {
  const n = pts.length - 1;
  const x = clamp01(t) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const u = x - i;
  const P = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(n, i + 2)]];
  const c = (k: number) => 0.5 * (2 * P[1][k] + (P[2][k] - P[0][k]) * u + (2 * P[0][k] - 5 * P[1][k] + 4 * P[2][k] - P[3][k]) * u * u + (3 * P[1][k] - P[0][k] - 3 * P[2][k] + P[3][k]) * u * u * u);
  return [c(0), c(1), c(2)];
};
const m2 = (p: readonly number[], q: readonly number[], t: number): [number, number] => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
/** A point of a card (card space) in the world, for a card standing at `at`. */
const wp = (at: V3, p: readonly number[], facing = 1): V3 => [at[0] + facing * p[0], at[1] + p[1], at[2]];

/** A small source tag at the top of the frame (which comic): pops in, stays, goes. */
const Chip: React.FC<{ text: string; start: number; end: number; y?: number }> = ({ text, start, end, y = 0.062 }) => {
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
// legs together, trailing a little: the ordinary way to hang from a web line
const SWING: Pose = { view: 0, armR: [172, 178], armL: [-44, -62], legR: [16, 30], legL: [4, 22], head: 6 };
// tight under him, the lens wide: he fills the frame and the towers lean in behind
const CAM0: Orb = { f: 0, at: [0, 1.75, 0], yaw: 5, dist: 3.5, h: -2.3, roll: -6, fov: 62 };
const SLUMP: Pose = { view: 0, armR: [5, 6], armL: [-5, -6], legR: [6, 1], legL: [-6, -1], head: 12 };
const STANDF: Pose = { view: 0, armR: [9, 12], armL: [-9, -12], legR: [6, 1], legL: [-6, -1], head: 0 };
/** The walk home across the roof: when it starts, and how far he has got by frame f. */
const T_WALK = C.better - 11;
const walkX = (f: number) => {
  const wt = Math.max(0, f - T_WALK);
  return 0.05 * (wt - 9 * (1 - Math.exp(-wt / 9)));
};
/** How far from the 4 on the Baxter Building the camera stops, so it is the size of the 4 on Reed's wall. */
const LOGO_D = 3.7;
const D4 = (BAX_FOUR_R / 0.95) * LOGO_D;

/** Set by the composition: the sets-and-camera pass draws the world only (no cast, no lettering). */
let SETS = false;
let KEYCAPS = false;
const Cap: React.FC<React.ComponentProps<typeof Caption>> = (p) => (SETS || !KEYCAPS ? null : <Caption {...p} />);
// ---- captions that follow the voice: one to three words at a time, low and centred, the spoken word lit
type Chunk = { from: number; to: number; words: { w: string; f: number }[] };
const CHUNKS: Chunk[] = (() => {
  const fps = timeline.fps;
  const out: Chunk[] = [];
  for (const L of timeline.lines as { end: number; words: { w: string; t: number }[] }[]) {
    let cur: { w: string; f: number }[] = [];
    const flush = (to: number) => {
      if (cur.length) out.push({ from: cur[0].f, to, words: cur });
      cur = [];
    };
    L.words.forEach((x, i) => {
      const f = Math.round(x.t * fps);
      const len = cur.reduce((n, c) => n + c.w.length + 1, 0);
      // a new group after three words, when it would get long, or after a pause
      if (cur.length >= 3 || len + x.w.length > 15 || (cur.length && f - cur[cur.length - 1].f > 16)) flush(f);
      cur.push({ w: x.w, f });
      // punctuation closes a group
      if (/[,.:;!?]"?$/.test(x.w)) flush(i + 1 < L.words.length ? Math.round(L.words[i + 1].t * fps) : Math.round(L.end * fps) + 4);
    });
    flush(Math.round(L.end * fps) + 4);
  }
  return out;
})();
const WordCaps: React.FC<{ y?: number; size?: number; mute?: [number, number][] }> = ({ y = 0.745, size = 78, mute = [] }) => {
  const F = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  if (mute.some(([a, b]) => F >= a && F < b)) return null;
  const ch = CHUNKS.find((c) => F >= c.from && F < c.to);
  if (!ch) return null;
  const pop = spring({ frame: F - ch.from, fps, config: { damping: 13, stiffness: 260, mass: 0.5 } });
  const row = (stroke: boolean) => (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, display: "flex", justifyContent: "center", gap: size * 0.26, whiteSpace: "nowrap" }}>
      {ch.words.map((x, i) => {
        const said = F >= x.f;
        const now = said && (i === ch.words.length - 1 || F < ch.words[i + 1].f);
        return (
          <span key={i} style={{ color: stroke ? "#0C0A12" : now ? GOLD : "#FFFFFF", opacity: said ? 1 : 0.0, WebkitTextStroke: stroke ? `${size * 0.2}px #0C0A12` : undefined, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block" }}>
            {x.w.replace(/["“”,.:;!?]/g, "").toUpperCase()}
          </span>
        );
      })}
    </div>
  );
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y * height, height: size * 1.2, fontSize: size, letterSpacing: 1.5, lineHeight: 1.1, transform: `translateY(-50%) scale(${0.86 + 0.14 * pop})`, pointerEvents: "none" }}>
      {row(true)}
      {row(false)}
    </div>
  );
};
const Chp: React.FC<React.ComponentProps<typeof Chip>> = (p) => (SETS ? null : <Chip {...p} />);
/** `caps`: "words" follows the voice word by word; "keys" is the earlier set of key-phrase captions. */
export const BagMan: React.FC<{ audio?: boolean; thumb?: string; check?: "world"; caps?: "words" | "keys" }> = ({ audio = true, thumb, check, caps = "words" }) => {
  /** check "world": sets, light and camera only (a look test; not registered as a composition). */
  const sets = check === "world";
  SETS = !!check;
  KEYCAPS = caps === "keys" || !!thumb;
  /** `thumb` makes a still for the thumbnail: Bag-Man out from behind the screen, Johnny patting his back. */
  const liveFrame = useCurrentFrame();
  const F = thumb ? C.kick + 3 : liveFrame;
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => sets ? null : <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} glow={0} {...p} />;
  /** A card standing in the set (casts a real shadow). `sq` squashes it from the feet (+ squash, - stretch). */
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number; sq?: number; rot?: number; sx?: number } = {}) => {
    const { sc = 1, sq = 0, rot = 0, sx = 1, ...rest } = p;
    return (
      <Casts key={`${who}-${rest.name ?? ""}`}>
        <group position={at} rotation={[0, 0, rot]} scale={[sc * sx * (1 + 0.6 * sq), sc * (1 - sq), sc]}>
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

  // ============================================================ the rooftop (the hook, the night swing, the loop)
  /** The rooftop, by day (the hook), at dawn, or on a blue moonlit night. */
  const ROOF_LOOK = {
    day: { sky: "#8CB8F0", tint: "#FFF8EC", fog: "#C4DAF6", exposure: 1.0, bloom: 0.3 },
    dawn: { sky: "#F0C8A0", tint: "#FFE4CC", fog: "#F2CDB4", exposure: 1.0, bloom: 0.5 },
    night: { sky: "#0A1030", tint: "#C8D8FF", fog: "#1C2A54", exposure: 1.0, bloom: 0.8 },
  } as const;
  const roof = (cam: CameraShot, focus: V3, kids: React.ReactNode, extra: Record<string, unknown> = {}, time: "day" | "dawn" | "night" = "day", nyc: Partial<NycProps> = {}) => {
    const L = ROOF_LOOK[time];
    return (
      <CineStage sky={L.sky} look="lit" cardLight={{ tint: L.tint }} exposure={L.exposure} bloom={L.bloom} bloomRadius={0.75} saturation={1.2} contrast={0.3} camera={cam} overscan={1.03} fog={[90, 620]} fogColor={L.fog} lens={{ focus: dist3(cam.position as V3, focus), blur: 3.5, k: 1.0, far: 0.08 }} {...extra}>
        <NYC frame={F} time={time} {...nyc} />
        {sets ? null : kids}
      </CineStage>
    );
  };
  /** Bag-Man hanging from his web line, the card tipped toward us; `tilt` and `pos` as in the swing. */
  const swinger = (pos: V3, pose: Pose, tilt: number, sq: number, { sx = 1, ...p }: Partial<HeroProps> & { sx?: number }) => (
    <Casts>
      <group position={add3(pos, [0, 1.5, 0])} rotation={[tilt, 0, 0]}>
        <group position={[0, -1.5, 0]} scale={[sx * (1 + 0.6 * sq), 1 - sq, 1]}>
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
  const webLine = (from: V3, to: V3, r = 0.03) => check ? null : <InkTube pts={[from, mix3(from, to, 0.5), to]} radius={r} color="#F4F6FF" outlineWidth={0.012} />;

  /** A walk seen from the side. `ph` is the phase (one stride per pi), `k` blends in from standing, `slump` bows him. */
  const walkSide = (ph: number, k = 1, slump = 1): Pose => {
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const A = 20 * k;
    // the knee bends while that leg swings forward through the air, and is straight while it carries him
    const bR = 4 + 36 * k * Math.max(0, c) ** 1.2;
    const bL = 4 + 36 * k * Math.max(0, -c) ** 1.2;
    return { view: 1, lean: 5 * slump, head: 13 * slump, armR: [-13 * s * k - 2, -13 * s * k + 9], armL: [13 * s * k - 2, 13 * s * k + 9], legR: [A * s, A * s - bR], legL: [-A * s, -A * s - bL] };
  };
  const BL = heroJoints("bagman", { view: 1 }).legR;
  /** How far one step carries him, so his feet never slide. */
  const STEP = 2 * (Math.hypot(BL.knee[0] - BL.hip[0], BL.knee[1] - BL.hip[1]) + Math.hypot(BL.ankle[0] - BL.knee[0], BL.ankle[1] - BL.knee[1])) * Math.sin((20 * Math.PI) / 180);
  /** A turn from facing us to side on: the card narrows through the middle of it. */
  const turnSx = (t: number, half = 4) => 1 - 0.62 * Math.max(0, 1 - Math.abs(F - t) / half) ** 0.8;
  /** The sign on his back while he walks side on (facing right): taped between the shoulders, flapping with each step. */
  const backSign = (at: V3, pose: Pose, ph: number, k = 1) => {
    const ch = heroJoints("bagman", pose).chest;
    if (sets) return null;
    return <KickSign at={[at[0] + ch[0] - 0.3, at[1] + ch[1] + 0.2, at[2] + 0.03]} flap={-0.1 + 0.09 * Math.sin(ph * 2 + 0.6) * k} s={0.95} />;
  };

  // ============================================================ HOOK: Bag-Man swings in, drops onto a roof, straightens the bag, and trudges home
  const hook = () => {
    const tRel = 20; // lets go of the line
    const tLand = 32;
    const tRise = 38;
    const tFix = C.paper - 4; // both hands on the bag
    const tEyes = C.better - 22; // he looks where he's going
    const tTurn = C.better - 14; // the middle of the turn
    const tWalk = tTurn + 3;
    const k = clamp01(F / tLand);
    const walkT = Math.max(0, F - tWalk);
    const wx = 0.05 * (walkT - 9 * (1 - Math.exp(-walkT / 9))); // eases up to walking pace
    const ph = (Math.PI * wx) / STEP;
    const wk = e5(walkT / 10);
    const side = F >= tTurn;
    const pos: V3 = F < tLand ? [lerp(P0[0], LANDP[0], k), P0[1] * (1 - k ** 1.7), lerp(P0[2], LANDP[2], k ** 1.3)] : [LANDP[0] + wx, -0.04 * Math.abs(Math.sin(ph)) * wk, LANDP[2]];
    const FALL: Pose = { view: 0, armR: [128, 152], armL: [-58, -24], legR: [20, 8], legL: [-14, -6], head: 8 }; // one arm still up from the line, knees coming up
    const LANDED: Pose = { view: 0, armR: [44, 72], armL: [-46, -76], legR: [40, -4], legL: [-40, 4], head: 16 }; // feet under him, knees soft
    const base = keyed(F, [[0, SWING], [tRel - 2, SWING], [tRel + 5, FALL, "out"], [tLand - 2, FALL], [tLand + 1, LANDED, "snap"], [tRise, { ...LANDED, legR: [36, -3], legL: [-36, 3] }], [tRise + 11, STANDF, "io"], [tEyes + 2, STANDF], [tTurn, SLUMP, "io"]]);
    // the landing knocks the bag crooked; he puts it straight with both hands
    const askew = track(F, [[tLand, 0], [tLand + 3, 16, "snap"], [tFix + 5, 16], [tFix + 11, -4, "io"], [tFix + 16, 0, "io"]]);
    const pose0: Pose = { ...base, head: (base.head ?? 0) + askew };
    const grab = e5((F - tFix) / 6) * (1 - e5((F - (tFix + 19)) / 8));
    let pose = pose0;
    if (side) pose = walkSide(ph, wk);
    else if (grab > 0.01) {
      const J = heroJoints("bagman", pose0);
      const outR = (v: [number, number]): [number, number] => [v[0] < -20 ? v[0] + 360 : v[0], v[1] < -20 ? v[1] + 360 : v[1]];
      const outL = (v: [number, number]): [number, number] => [v[0] > 20 ? v[0] - 360 : v[0], v[1] > 20 ? v[1] - 360 : v[1]];
      pose = { ...pose0, armR: m2(pose0.armR!, outR(reachArm("bagman", pose0, "armR", J.head(0.29, 0.34), "out")), grab), armL: m2(pose0.armL!, outL(reachArm("bagman", pose0, "armL", J.head(-0.29, 0.34), "out")), grab), armRFront: true, armLFront: true };
    }
    const tilt = TILT0 * (1 - e5(F / tLand));
    const sq = F < tLand ? 0 : F < tRise + 8 ? 0.11 * Math.exp(-(F - tLand) / 2.5) * Math.cos((F - tLand) * 0.7) : 0;
    const c0 = orbCam(F, [
      CAM0,
      { f: tRel, at: [0, 1.5, 0], yaw: 22, dist: 5.6, h: -1.1, roll: 3, fov: 62 }, // rips back and round: the avenue opens behind him
      { f: tLand, at: [0, 1.2, 0], yaw: 15, dist: 5.6, h: -0.55, roll: 1, fov: 58 },
      { f: tLand + 8, at: [0, 1.3, 0], yaw: 10, dist: 5.0, h: -0.4, fov: 55 },
      { f: tFix + 4, at: [0, 2.25, 0], yaw: -6, dist: 3.3, h: -0.3, roll: -1 },
      { f: tEyes, at: [0, 2.3, 0], yaw: -11, dist: 2.9, h: -0.1 },
      { f: tWalk + 12, at: [0.5, 1.6, 0], yaw: -18, dist: 5.6, h: 0.1 },
      { f: C.tired + FADE, at: [0.1, 1.6, 0], yaw: -24, dist: 6.0, h: 0.25 }, // holds on him walking: the light changes round him
    ]);
    const base3: V3 = [pos[0], F < tLand ? pos[1] : 0, pos[2]];
    const cam: CameraShot = { ...c0, position: add3(c0.position as V3, base3), lookAt: add3(c0.lookAt as V3, base3) };
    const hand = webHand(pos, pose, tilt);
    const kr = tRel / tLand;
    const relAt = webHand([lerp(P0[0], LANDP[0], kr), P0[1] * (1 - kr ** 1.7), lerp(P0[2], LANDP[2], kr ** 1.3)], SWING, TILT0 * (1 - e5(kr)));
    return (
      <>
        {roof(
          cam,
          add3(pos, [0, 2.3, 0]),
          <>
            {side ? (
              <>
                {man("bagman", pos, { pose, mood: F >= tWalk + 24 && F < tWalk + 36 ? "angry" : "sad", sx: turnSx(tTurn), gaze: gz([[tTurn, [1.2, -0.4]], [tWalk + 12, [0.5, -1.0]], [tWalk + 24, [1.5, 0.3]], [tWalk + 38, [0.6, -1.1]]], 5), brow: -0.5 * bump(tWalk + 24, 3, 14), blink: blinkAt(tWalk + 9, tWalk + 37, tWalk + 58) })}
                {F >= tTurn + 2 ? backSign(pos, pose, ph, wk) : null}
              </>
            ) : (
              swinger(pos, pose, tilt, sq, {
                mood: F < tLand + 2 ? "wide" : F < tFix + 12 ? "angry" : "sad",
                sx: turnSx(tTurn),
                gaze: gz([[0, [0, -0.6]], [tLand + 4, [0, -0.9]], [tRise + 8, [0, 0]], [tFix - 3, [0.3, 1.2]], [tFix + 14, [0, 0]], [tFix + 24, [0, -0.7]], [tEyes, [1.9, 0]]], 4),
                blink: blinkAt(tLand + 5, tFix + 15, tEyes - 5),
                brow: 0.5 * bump(tFix - 3, 3, 12),
              })
            )}
            {F < tRel ? webLine(hand, ANCHOR) : F < tRel + 3 ? webLine(mix3(relAt, ANCHOR, (F - tRel + 1) / 6), ANCHOR, 0.02) : null}
            <DustCloud frame={F} start={sets ? 99999 : tLand} at={[LANDP[0], 0.0, LANDP[2] - 1.0]} size={0.8} count={8} life={20} color="#D8D4D0" seed="hk" />
          </>,
          { punch: easePunch(F, tLand, 0.025, 3, 3, 12), shake: shake(F, tLand, { amp: 5, dur: 7, seed: "hk" }) },
          "day",
          { scare: tLand - 2 },
        )}
        {thumb ? null : <Cap lines={["*SPIDER-MAN* IN", "A PAPER BAG?!"]} start={-12} end={C.better - 6} y={CAP_Y} size={104} highlight={GOLD} />}
        <Cap lines={["STILL *BETTER* THAN", "HIS LAST SUIT"]} start={C.better - 2} end={C.tired + 2} y={CAP_Y} size={92} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ MORNING: the suit he'd been wearing. Dawn on a roof; he can barely stand up in it
  // The dissolve into the morning is matched on the walk: the same stride, the same spot, the black suit instead of the bag.
  // After the dissolve he slows over a few frames (time runs down for the walk) and stops at MP.
  const T_MATCH = C.tired + FADE;
  const SLOW = 8;
  const walkF = (f: number) => (f <= T_MATCH ? f : T_MATCH + (SLOW / 2) * (1 - (1 - Math.min(1, (f - T_MATCH) / SLOW)) ** 2));
  const MP: V3 = [LANDP[0] + walkX(T_MATCH + SLOW / 2), 0, LANDP[2]]; // where he stops
  const morning = () => {
    const t0 = C.tired;
    const tUp = C.waking - 3; // the stretch starts
    const tTop = C.waking + 7; // arms right up, back arched
    const tDrop = C.exhausted - 3; // and everything falls
    const tStop = T_MATCH + SLOW; // his last step
    const tFront = tStop + 2; // the middle of his turn to face us
    const tFly0 = C.took - 14; // the camera leaves for the Baxter Building
    const tFly1 = C.black - 3; // and arrives at the 4
    const SAG: Pose = { view: 0, armR: [8, 10], armL: [-8, -10], legR: [6, 1], legL: [-6, -1], head: 12 };
    const DIP: Pose = { view: 0, armR: [14, 40], armL: [-14, -40], legR: [7, 0], legL: [-7, 0], head: 16 }; // the breath in
    const STRETCH: Pose = { view: 0, armR: [150, 168], armL: [-144, -176], legR: [7, 1], legL: [-6, -1], head: -12, lean: -3 }; // both fists up over his head, back arched
    const DROP: Pose = { view: 0, armR: [4, -6], armL: [-4, 6], legR: [8, 0], legL: [-8, 0], head: 26 }; // arms swing in past rest
    const HANG: Pose = { view: 0, armR: [7, 9], armL: [-7, -9], legR: [6, 1], legL: [-6, -1], head: 22 };
    const wxM = walkX(walkF(F));
    const phM = (Math.PI * wxM) / STEP;
    const wkM = 1 - e5((F - T_MATCH) / SLOW);
    const sideM = F < tFront;
    const at: V3 = [LANDP[0] + wxM, -0.04 * Math.abs(Math.sin(phM)) * wkM, LANDP[2]];
    const frontPose = keyed(F, [[t0, SAG], [tUp - 5, SAG], [tUp, DIP, "io"], [tUp + 5, { ...DIP, armR: [62, 150], armL: [-60, -152], head: 4 }, "in"], [tTop + 2, STRETCH, "back"], [tDrop - 2, { ...STRETCH, armR: [154, 160], armL: [-150, -168], head: -15 }], [tDrop + 2, { ...STRETCH, armR: [100, 172], armL: [-98, -174], head: -4 }, "in"], [tDrop + 5, { ...SAG, armR: [50, 142], armL: [-48, -144], head: 10 }], [tDrop + 8, { ...SAG, armR: [14, 52], armL: [-14, -54], head: 20 }], [tDrop + 11, DROP, "out"], [tDrop + 16, HANG, "io"], [tFly0 - 6, HANG], [tFly0 + 5, { ...HANG, head: -12 }, "io"], [tFly1 + 20, { ...HANG, head: -12 }]]);
    const pose = sideM ? walkSide(phM, wkM) : frontPose;
    const sway = e5((F - tFront - 2) / 8) * (0.02 * Math.sin((F - t0) * 0.16) + (F >= tDrop + 8 ? 0.035 * Math.sin((F - tDrop - 8) * 0.22) : 0));
    const head: V3 = wp(MP, heroJoints("symbiote", HANG).head(0, 0.3));
    const headRel: V3 = heroJoints("symbiote", HANG).head(0, 0.3) as unknown as V3;
    const orb = (f: number) => {
      const o = orbCam(f, [
        { f: T_WALK + 12, at: [0.5, 1.6, 0], yaw: -18, dist: 5.6, h: 0.1 }, // the hook's own last move: both shots share it through the dissolve
        { f: T_MATCH, at: [0.1, 1.6, 0], yaw: -24, dist: 6.0, h: 0.25 },
        { f: tTop + 2, at: [0, 1.95, 0], yaw: -8, dist: 4.9, h: -0.8, fov: 54 }, // low: he stretches up against the dawn
        { f: tDrop + 6, at: [0, 1.8, 0], yaw: 5, dist: 4.3, h: -0.3 },
        { f: tFly0, at: [headRel[0], headRel[1], 0], yaw: 11, dist: 3.0, h: 0.12 },
      ]);
      const b: V3 = [LANDP[0] + walkX(walkF(f)), 0, LANDP[2]];
      return { ...o, position: add3(o.position as V3, b), lookAt: add3(o.lookAt as V3, b) };
    };
    // "...so he took it to the Fantastic Four": the camera leaves him, goes over his head and down the avenue to the 4
    let cam = orb(F);
    const u = clamp01((F - tFly0) / (tFly1 - tFly0));
    if (F > tFly0) {
      const end: V3 = [BAX_FOUR[0], BAX_FOUR[1], BAX_FOUR[2] + D4 - 0.7 * clamp01((F - tFly1) / 10)];
      const pos = F >= tFly1 ? end : spline([orb(tFly0).position as V3, add3(MP, [-2.4, 4.6, -1.0]), [0, 6.5, -15], [0, 17, -70], [0, 50, -112], end], u * u * (3 - 2 * u));
      cam = { position: pos, lookAt: mix3(head, BAX_FOUR, e5(u / 0.42)), roll: -7 * Math.sin(Math.PI * u), fov: 50 + 16 * Math.sin(Math.PI * u) };
    }
    const smear = F > tFly0 && F < tFly1 ? Math.round(0.006 * w * Math.sin(Math.PI * u) ** 1.5) : 0;
    return (
      <>
        {roof(
          cam,
          head,
          man("symbiote", at, {
            pose,
            rot: sway,
            sx: turnSx(tFront),
            mood: F >= tUp + 3 && F < tDrop ? "angry" : F >= tDrop && F < tDrop + 6 ? "wide" : "sad",
            gaze: sideM ? [0.9, -0.5] : gz([[t0, [0, -0.8]], [tUp, [0, 0.6]], [tDrop + 6, [0, -1.3]], [tFly0 - 8, [0, -0.4]], [tFly0, [-0.5, 1.4]]], 5),
            blink: Math.max(blinkAt(t0 + 6, tDrop + 14), F >= tUp + 3 && F < tDrop + 2 ? 0.9 : 0),
            sq: -0.035 * bump(tTop, 6, 8) + 0.05 * bump(tDrop + 5, 2, 8),
          }),
          { style: smear ? { filter: `blur(${smear}px)` } : undefined, lens: F > tFly0 + 3 ? { focus: 60, blur: 0 } : undefined },
          "dawn",
          { t0: C.tired, shadow: 30 },
        )}
        <Cap lines={["WAKING UP", "*EXHAUSTED*"]} start={C.waking - 2} end={C.took - 10} y={CAP_Y + 0.02} size={100} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ LAB: the black suit on Reed's scanner; he nods off on his feet; the monitor finds two life signs
  const labLight = { tint: "#F4F8FF", key: [-6, 5, 6] as V3, keyK: 0.45, rim: "#9ADCFF", rimDir: [4, 6, -8] as V3, rimK: 0.5 };
  const labStage = (cam: CameraShot, focus: V3, kids: React.ReactNode, set: Partial<React.ComponentProps<typeof Lab>>, extra: Record<string, unknown> = {}) => (
    <CineStage sky="#1A2030" look="lit" cardLight={labLight} exposure={0.92} bloom={0.4} bloomRadius={0.6} saturation={1.2} contrast={0.28} camera={cam} overscan={1.03} fog={false} lens={{ focus: dist3(cam.position as V3, focus), blur: 3.2, k: 1.0, far: 0.2 }} {...extra}>
      <Lab frame={F} rich {...set} {...(check ? { goo: 0 } : {})} />
      {sets ? null : kids}
    </CineStage>
  );
  const SP: V3 = [0, 0.12, 0];
  const REED: V3 = [1.85, 0, -0.2]; // (in front of the scanner's pylons, and no hand of his ever reaches across them)
  const JOHN_SCAN: V3 = [-1.85, 0, -0.2];
  const TIRED: Pose = { view: 0, armR: [7, 9], armL: [-7, -9], legR: [6, 1], legL: [-6, -1], head: 14 };
  const REED_IDLE: Pose = { view: 0, armR: [8, 14], armL: [-16, -72], legR: [4, 0], legL: [-4, 0], head: 0 }; // (armR is the one on the scanner's side: it stays down)
  const tubeMid = add3(TUBE_AT, [0, 1.35, 0]);
  const T_OUT = C.end - 21; // into the sky in the window: twelve frames of dissolve, nine of the first frame's sky
  const lab = () => {
    const t0 = C.black - 1; // a dissolve on the 4: the one on the tower becomes the one on Reed's wall
    const tNod = C.four - 4; // asleep on his feet for a second
    const tR = C.alive + 2; // cut to Reed
    const tW = C.why;
    const tA = C.aliveW - 3; // the monitor turns red
    const cutB = C.aliveW + 8; // the suit bristles
    const JOHN: V3 = JOHN_SCAN;
    const scan = 0.5 - 0.5 * Math.cos((F - t0) * 0.085);
    const alarm = F >= tA ? 1 : 0;
    const wind = F < cutB ? 0 : track(F, [[cutB, 0.2], [cutB + 5, 0.78, "back"], [C.taking, 0.7]]);
    const NOD: Pose = { ...TIRED, head: 32 };
    const JERK: Pose = { ...TIRED, head: -5, armR: [14, 22], armL: [-14, -22] };
    const ALARM: Pose = { view: 0, armR: [58, 132], armL: [-54, -126], legR: [9, 0], legL: [-8, -2], head: 9 };
    const spPose = keyed(F, [[t0, TIRED], [tNod - 9, TIRED], [tNod, NOD, "in"], [tNod + 8, NOD], [tNod + 11, JERK, "snap"], [tNod + 22, TIRED, "io"], [cutB - 1, TIRED], [cutB + 4, ALARM, "back"]]);
    const JR = heroJoints("reed", REED_IDLE);
    const REED_TYPE: Pose = { ...REED_IDLE, armL: [-18, -64 - 8 * Math.sin(F * 0.9 + 2)], head: 6 }; // (only the far hand works: the near one used to reach into the scanner)
    const REED_CHIN: Pose = { ...REED_IDLE, armR: reachArm("reed", REED_IDLE, "armR", JR.head(0.07, -0.13), "down"), armRFront: true, head: 5 };
    const REED_POINT: Pose = { view: 0, armR: [10, 18], armL: [-12, -160], legR: [4, 0], legL: [-4, 0], head: -6 }; // a finger up, on his far side
    const REED_BACK: Pose = { view: 0, armR: [14, 166], armL: [-20, -160], legR: [8, 0], legL: [-6, 0], head: -6, lean: 4 }; // hands up by his shoulders, clear of the pylon
    const reedPose = keyed(F, [[t0, REED_TYPE], [tR - 9, REED_TYPE], [tR - 1, REED_CHIN, "io"], [tA - 6, REED_CHIN], [tA, REED_POINT, "back"], [cutB - 1, REED_POINT], [cutB + 4, REED_BACK, "snap"]]);
    const reedHead: V3 = wp(REED, heroJoints("reed", {}).head(0, 0.26), -1);
    const spHead: V3 = wp(SP, heroJoints("symbiote", TIRED).head(0, 0.3));
    const J_IDLE: Pose = { view: 0, armR: [9, 16], armL: [-16, -30], legR: [9, 0], legL: [-9, 0], head: 0 };
    const J_FLINCH: Pose = { view: 0, armR: [14, 166], armL: [-20, -160], legR: [12, 0], legL: [-8, -3], head: -6, lean: -5 };
    const johnPose = keyed(F, [[t0, J_IDLE], [cutB, J_IDLE], [cutB + 4, J_FLINCH, "snap"]]);
    const cam = orbCam(F, [
      { f: t0, at: FOUR_AT, yaw: 0, dist: LOGO_D, h: 0 },
      { f: t0 + FADE, at: FOUR_AT, yaw: 0, dist: LOGO_D - 0.1, h: 0 },
      { f: t0 + FADE + 22, at: [0, 1.95, -0.4], yaw: 3, dist: 9.2, h: 0.45, fov: 55 }, // down off the wall onto the three of them, with room between them
      { f: C.found - 2, at: [0, 1.95, -0.4], yaw: 2, dist: 8.9, h: 0.3, fov: 55 },
      { f: cutB - 2, at: [0, 2.0, -0.3], yaw: -1, dist: 8.8, h: 0.15, fov: 55 }, // one slow push: the room goes red on "alive"
      { f: C.taking, at: [0, 2.0, -0.1], yaw: 1, dist: 8.4, h: -0.15, roll: -1, fov: 54 }, // a little lower as the suit bristles; the next shot carries on from here
    ]);
    const focus: V3 = [0, 2.1, 0.1];
    const asleep = F >= tNod - 2 && F < tNod + 11;
    return (
      <>
        {labStage(
          cam,
          focus,
          <>
            {man("symbiote", SP, { pose: spPose, wind, mood: F >= cutB || (F >= tNod + 11 && F < tNod + 24) ? "wide" : "sad", gaze: gz([[t0, [0, -0.4]], [tNod + 12, [0.8, 0.3]], [tNod + 20, [-0.8, 0.2]], [tNod + 30, [0, -0.3]], [cutB + 2, [0.4, -1.5]], [cutB + 12, [-0.4, -1.5]]], 4), blink: Math.max(asleep ? e5((F - (tNod - 2)) / 5) : 0, blinkAt(t0 + 14, tNod + 26)), sq: -0.03 * bump(tNod + 11, 2, 8) - 0.03 * bump(cutB, 2, 10) })}
            {man("reed", REED, { facing: -1, pose: reedPose, mood: F >= tA ? "wide" : "neutral", expr: F >= cutB ? "shout" : undefined, gaze: gz([[t0, [-0.2, -0.8]], [tNod + 13, [-1.6, 0.2]], [tNod + 30, [-0.2, -0.8]], [tR - 6, [1.2, 0.7]], [C.found, [-1.2, 0.2]], [tW - 4, [1.3, 0.8]], [cutB, [-1.6, 0.2]]], 4), brow: -0.35 * e5((F - (tR - 2)) / 6) * (1 - e5((F - (tA - 4)) / 4)) + 0.6 * bump(tA, 3, 16), blink: blinkAt(C.black + 12, tR + 9, tW + 8) })}
            {man("johnny", JOHN, { pose: johnPose, mood: F >= cutB ? "wide" : "smirk", expr: F >= cutB ? "shout" : undefined, gaze: gz([[t0, [1.5, 0.1]], [cutB, [1.6, 0.3]]], 4), blink: blinkAt(C.black + 4, C.four + 6), sq: -0.03 * bump(cutB + 1, 2, 8) })}
            {asleep ? <Zzz at={add3(spHead, [0.1, 0.1, 0.1])} frame={F - tNod} /> : null}
          </>,
          { scan, alarm },
          { flash: 0.16 * hit(tA, 4) + 0.18 * hit(cutB, 4), flashColor: "#FF7A6A", punch: easePunch(F, cutB, 0.035, 4, 6, 14), shake: shake(F, cutB + 3, { amp: 3, dur: 6, seed: "lb" }) },
        )}
        <Cap lines={["HIS NEW *BLACK SUIT*"]} start={C.black - 2} end={C.four + 12} y={CAP_Y} size={96} highlight={GOLD} />
        <Cap lines={["THE SUIT WAS *ALIVE*"]} start={tA + 1} end={C.taking} y={CAP_Y + 0.02} size={104} highlight="#FF4A3A" />
      </>
    );
  };

  // ============================================================ NIGHT: the suit takes him out over the city while he sleeps (draft 3 only; not in the recorded cut)
  const CHEST_D = 2.5; // the close-up on the spider on his chest, either side of the dissolve
  const night = () => {
    const t0 = C.taking;
    const t1 = C.blast;
    const LEN = 9;
    const PIV: V3 = [0, 20.5, 0.5];
    const swing = (f: number) => {
      const kk = clamp01((f - t0 + 6) / (t1 - t0 + 12));
      const th = -0.32 * Math.cos(Math.PI * kk); // a pendulum: slow at the ends
      return { th, vel: Math.sin(Math.PI * kk), hang: [PIV[0] + LEN * Math.sin(th), PIV[1] - LEN * Math.cos(th), PIV[2]] as V3 }; // where the suit holds the line, at his shoulders
    };
    const { th, vel, hang } = swing(F);
    const rot = th * 0.85;
    const LIMP: Pose = { view: 0, armR: [4 - 12 * vel, 7 - 22 * vel], armL: [-7 - 12 * vel, -9 - 20 * vel], legR: [5 - 15 * vel, 3 - 27 * vel], legL: [-6 - 15 * vel, 4 - 24 * vel], head: 22 };
    const J = heroJoints("symbiote", LIMP);
    const PY = J.neck[1] - 0.1; // the card hangs from just under the neck
    const inWorld = (p: readonly number[]): V3 => [hang[0] + p[0] * Math.cos(rot) - (p[1] - PY) * Math.sin(rot), hang[1] + p[0] * Math.sin(rot) + (p[1] - PY) * Math.cos(rot), hang[2]];
    const head = inWorld(J.head(0, 0.45));
    const dir: V3 = [Math.sin(-th), Math.cos(th), 0];
    const grip = add3(hang, dir, 1.15);
    // the camera rides along below him, so he hangs against the sky and the moon
    const rig = (f: number) => {
      const c = orbCam(f, [
        { f: t0, at: [0, 0, 0], yaw: 9, dist: 6.2, h: -2.3, roll: 4 },
        { f: t1, at: [0, 0, 0], yaw: -9, dist: 5.3, h: -1.9, roll: -4 },
      ]);
      const hg = swing(f).hang;
      const rd: V3 = [hg[0] * 0.86, hg[1] + 0.35, hg[2]];
      return { c, rd, pos: add3(c.position as V3, rd), look: add3(c.lookAt as V3, rd) };
    };
    const R0 = rig(t0);
    const R = rig(F);
    const ride = R.rd;
    // the moon: where the 4 was, the same size on screen, far behind him
    const MD = 56;
    const az = (-4 * Math.PI) / 180;
    const el = (20 * Math.PI) / 180;
    const MOON: V3 = add3(R0.pos, [Math.sin(az) * Math.cos(el) * MD, Math.sin(el) * MD, -Math.cos(az) * Math.cos(el) * MD]);
    const MOON_R = (MD * 1.08) / 6.2;
    // out of the black of his mask, asleep: the camera backs off him fast and the city is there
    const brow3 = inWorld(J.head(0, 0.42));
    const openK = 1 - (1 - clamp01((F - t0) / 15)) ** 3;
    // at the end: in on the white spider on his chest, levelled, to meet the same spider in the lab
    const chest = inWorld(J.chest);
    const close = e5((F - (t1 - 13)) / 12);
    const cam: CameraShot = {
      ...R.c,
      position: mix3(mix3([brow3[0], brow3[1], brow3[2] + 0.34], R.pos, openK), [chest[0], chest[1], chest[2] + CHEST_D], close),
      lookAt: mix3(mix3(brow3, R.look, openK), chest, close),
      roll: lerp(lerp((rot * 180) / Math.PI, R.c.roll ?? 0, openK), (rot * 180) / Math.PI, close),
    };
    return (
      <>
        {roof(
          cam,
          head,
          <>
            <Stars />
            <mesh position={MOON} scale={MOON_R}>
              <sphereGeometry args={[1, 48, 32]} />
              <meshBasicMaterial color="#EEF0F8" fog={false} toneMapped={false} />
            </mesh>
            <Flare at={MOON} size={MOON_R * 4.2} color="#BCCBFF" power={1.2} k={0.5} />
            <Casts>
              <group position={hang} rotation={[0, 0, rot]}>
                <group position={[0, -PY, 0]}>{HR("symbiote", { pose: LIMP, wind: 0.22, mood: "sad", blink: 0.84 })}</group>
              </group>
            </Casts>
            {/* the suit does the swinging: two arms of it up from his shoulders to the line */}
            {(check ? [] : [-1, 1]).map((sd) => (
              <InkTube key={sd} pts={[inWorld([sd * 0.2, PY + 0.05]), add3(mix3(hang, grip, 0.55), [sd * 0.22, 0, 0]), grip]} radius={(t: number) => 0.075 - 0.04 * t} color="#0E101E" outlineWidth={0.012} outlineColor="#2C3458" />
            ))}
            {webLine(grip, add3(grip, dir, 14))}
            {close < 0.3 ? <Zzz at={head} frame={F} dir={th < 0 ? 1 : -1} /> : null}
          </>,
          {},
          "night",
        )}
        <AbsoluteFill style={{ background: INK, opacity: 1 - e5((F - t0) / 5) }} />
        <Cap lines={["OUT AT *NIGHT*"]} start={C.night - 3} end={C.slept - 2} y={CAP_Y + 0.05} size={112} highlight={GOLD} />
        <Cap lines={["WHILE HE *SLEPT*"]} start={C.slept - 1} end={t1} y={CAP_Y + 0.05} size={104} highlight={GOLD} />
      </>
    );
  };

  // ============================================================ BLAST: he pulls at it and it snaps back; Reed's sonic blaster; the suit goes into the tube
  const blast = () => {
    const t0 = C.blast;
    const tPull = C.wouldnt - 2;
    const tSnap = C.off; // it snaps back
    const cutR = C.blasted - 9; // Reed, raising the blaster
    const tFire = C.blasted;
    const cutW = tFire + 9; // wide: the sound hits him
    const tTear = C.sound - 4; // it lets go: the flash, and the cut to the tube
    const phase = F < cutR ? 0 : F < cutW ? 1 : F < tTear ? 2 : 3;
    // ---- both hands on the mask, pulling up: it stretches, his grip slips, it snaps back
    const HOLD0: Pose = { ...TIRED, head: 2 };
    const J0 = heroJoints("symbiote", HOLD0);
    const pull = track(F, [[tPull, 0], [tPull + 9, 0.75, "out"], [tSnap - 2, 1.0], [tSnap, 1.05]]);
    const rock = F >= tPull + 4 && F < tSnap ? 4 * Math.sin(F * 1.1) * pull : 0;
    const grab = 1;
    const STARTLED: Pose = { view: 0, armR: [58, 132], armL: [-54, -126], legR: [9, 0], legL: [-8, -2], head: 9 }; // how the lab shot left him
    const outR = (v: [number, number]): [number, number] => [v[0] < -20 ? v[0] + 360 : v[0], v[1] < -20 ? v[1] + 360 : v[1]];
    const outL = (v: [number, number]): [number, number] => [v[0] > 20 ? v[0] - 360 : v[0], v[1] > 20 ? v[1] - 360 : v[1]];
    const gripY = 0.3 + 0.13 * pull;
    const GRIP: Pose = { ...HOLD0, head: 2 + rock, armR: m2(HOLD0.armR!, outR(reachArm("symbiote", HOLD0, "armR", J0.head(0.27, gripY), "out")), grab), armL: m2(HOLD0.armL!, outL(reachArm("symbiote", HOLD0, "armL", J0.head(-0.27, gripY), "out")), grab), armRFront: true, armLFront: true };
    const FLUNG: Pose = { view: 0, armR: [124, 152], armL: [-120, -146], legR: [8, 0], legL: [-7, -1], head: 14 };
    const GIVEUP: Pose = { view: 0, armR: [9, 13], armL: [-9, -13], legR: [6, 1], legL: [-6, -1], head: 20 };
    const pose1: Pose = F < tPull ? keyed(F, [[t0, STARTLED], [t0 + 2, STARTLED], [tPull, GRIP, "io"]]) : F < tSnap ? GRIP : keyed(F, [[tSnap, GRIP], [tSnap + 2, FLUNG, "snap"], [tSnap + 6, FLUNG], [tSnap + 10, { ...GIVEUP, armR: [72, 150], armL: [-68, -146], head: 16 }, "in"], [tSnap + 14, { ...GIVEUP, armR: [30, 74], armL: [-28, -70] }], [tSnap + 19, GIVEUP, "out"], [cutR, GIVEUP]]);
    // the two strands that follow his hands off the mask and whip back
    const front: V3 = add3(SP, [0, 0, 0.24]);
    const JP = heroJoints("symbiote", pose1);
    const back = clamp01((F - tSnap - 1) / 5);
    const strands = !check && F >= tSnap && F < tSnap + 6 ? ([-1, 1] as const).map((sd) => {
      const root = wp(front, JP.head(sd * 0.17, 0.4));
      const tip = mix3(wp(front, (sd > 0 ? JP.armR : JP.armL).tip), root, back ** 1.5);
      return <InkTube key={sd} pts={[root, add3(mix3(root, tip, 0.5), [0, -0.05, 0]), tip]} radius={(u: number) => 0.075 * (1 - 0.55 * Math.sin(Math.PI * u)) * (1 - 0.4 * back)} color="#141833" outlineWidth={0.014} outlineColor="#06050E" />;
    }) : null;
    // ---- Reed: looks at the blaster on the console, brings it up in both hands, fires
    const RB: V3 = [2.8, 0, 0.1]; // he has stepped well back to fire
    const jump = Math.sin(Math.PI * clamp01((F - (t0 + 3)) / 9)); // they both jump back from it
    const reedAt: V3 = add3(mix3(REED, RB, e5((F - (t0 + 3)) / 18)), [0, 0.12 * jump, 0]); // (he steps back while the camera is on the suit)
    const JOHN_LAB: V3 = [JOHN_SCAN[0] - 0.6 * e5((F - (t0 + 3)) / 9), 0.14 * jump, JOHN_SCAN[2]];
    const J_COWER: Pose = { view: 0, armR: [14, 166], armL: [-20, -160], legR: [12, 0], legL: [-8, -3], head: -6, lean: -5 };
    const AIM: Pose = { view: 0, armR: [58, 102], armL: [-22, -34], legR: [12, 0], legL: [-9, -2], head: -2, lean: 3, armRFront: true };
    const AIM_UP: Pose = { ...AIM, armR: [24, 96], armL: [-14, -20] };
    const KICKP: Pose = { ...AIM, armR: [66, 114], lean: -3 };
    const REED_STARTLED: Pose = { view: 0, armR: [14, 166], armL: [-20, -160], legR: [8, 0], legL: [-6, 0], head: -6, lean: 4 };
    const reedPose = F < cutR - 8 ? keyed(F, [[t0, REED_STARTLED], [t0 + 16, REED_STARTLED], [t0 + 27, AIM_UP, "io"]]) : F < cutR ? AIM_UP : keyed(F, [[cutR, AIM_UP], [tFire - 3, AIM, "back"], [tFire, AIM], [tFire + 2, KICKP, "snap"], [tFire + 8, AIM, "io"], [tTear, AIM]]);
    const gunAt: V3 = add3(wp(RB, heroJoints("reed", reedPose).armR.tip, -1), [-0.04, 0.06, 0.1]);
    const GS = 1.2;
    const muzzle: V3 = add3(gunAt, [-0.56 * GS, 0.02 * GS, 0]);
    const firing = F >= tFire && F < tTear;
    // ---- the sound on him: braced, the suit coming apart at the edges
    const BRACE: Pose = { view: 0, armR: [48, 122], armL: [-52, -128], legR: [12, 0], legL: [-11, 0], head: -10, lean: -6 };
    const hitK = e5((F - (cutW + 2)) / 6);
    const pose2 = keyed(F, [[cutW, TIRED], [cutW + 5, BRACE, "back"], [tTear, BRACE]]);
    // ---- the tube: it drops in, the ring goes red, it throws itself at the glass
    const drop = clamp01((F - tTear) / 5);
    const gooY = 1.25 + 2.1 * (1 - drop) ** 2;
    const slam = Math.max(bump(tTear + 5, 1, 6) * 0.6, bump(tTear + 13, 2, 8));
    const reedChest: V3 = wp(RB, heroJoints("reed", {}).chest, -1);
    const chestLab: V3 = wp(SP, heroJoints("symbiote", TIRED).chest);
    const cam = orbCam(F, [
      { f: t0, at: [0, 2.0, -0.1], yaw: 1, dist: 8.4, h: -0.15, roll: -1, fov: 54 }, // where the lab shot left it
      { f: tPull + 14, at: [0, 2.15, 0.1], yaw: -6, dist: 4.9, h: -0.1 }, // closes on him as he pulls at the mask
      { f: tSnap, at: [0, 2.2, 0.1], yaw: -4, dist: 4.7, h: -0.15 },
      { f: cutR - 9, at: [0, 2.1, 0.1], yaw: -2, dist: 4.9, h: -0.1 },
      { f: cutR + 3, at: add3(reedChest, [-0.62, 0.3, 0]), yaw: 10, dist: 4.6, h: 0.05, roll: 1 }, // pans across the room to Reed and the blaster
      { f: cutW - 3, at: add3(reedChest, [-0.68, 0.3, 0]), yaw: 8, dist: 4.4, h: 0.05 },
      { f: cutW + 5, at: [1.22, 1.9, 0], yaw: 1, dist: 8.9, h: 0.1, fov: 55 }, // pulls back: the whole width of the room between them, and the sound crossing it
      { f: tTear - 1, at: [1.2, 1.9, 0], yaw: 0, dist: 8.6, h: 0.1, roll: -1, fov: 55 },
      { f: tTear, at: add3(tubeMid, [0, 0.25, 0]), yaw: -8, dist: 3.5, h: 0.2 },
      { f: C.bag, at: tubeMid, yaw: -6, dist: 3.0, h: 0.1 },
    ]);
    const focus: V3 = F < cutR - 2 ? [0, 2.0, 0.2] : F < cutW ? add3(reedChest, [0, 0.3, 0]) : phase === 2 ? [0.5, 2.0, 0.2] : add3(tubeMid, [0, 0, 0.5]);
    return (
      <>
        {labStage(
          cam,
          focus,
          <>
            {phase < 3 ? man("symbiote", SP, { pose: F >= cutW ? pose2 : pose1, wind: F >= cutW ? 0.35 + 0.4 * hitK : Math.max(0.7 * (1 - e5((F - (t0 + 3)) / 10)), 0.45 * bump(tSnap, 2, 14)), mood: F >= cutW || (F >= tSnap && F < tSnap + 12) || F < t0 + 6 ? "wide" : F >= tSnap + 12 ? "sad" : "angry", gaze: gz([[t0, [0, -0.6]], [tPull - 6, [0, 0.9]], [tSnap + 2, [0, 0.2]], [tSnap + 13, [0, -1.2]], [cutW, [1.7, 0.3]]], 4), blink: Math.max(blinkAt(t0 + 5, tSnap + 17), F >= cutW ? hitK : F >= tPull + 6 && F < tSnap ? 0.55 : 0), sq: (F < tSnap ? -0.045 * pull : 0) + 0.08 * bump(tSnap + 1, 2, 7), rot: F >= cutW ? 0.02 * Math.sin(F * 2.8) * hitK : 0 }) : null}
            {phase < 3 ? man("reed", reedAt, { facing: -1, pose: reedPose, mood: "angry", expr: F >= tFire - 2 ? "grit" : undefined, gaze: gz([[t0, [1.6, 0.2]], [cutR - 8, [0.6, -1.0]], [tFire - 5, [1.7, 0.1]]], 4), blink: blinkAt(cutR + 4, tFire + 5), brow: -0.4, sq: 0.02 * bump(tFire, 1, 5) }) : null}
            {phase < 3 ? man("johnny", JOHN_LAB, { pose: J_COWER, mood: "wide", expr: F < t0 + 8 ? "shout" : undefined, gaze: [1.6, 0.2], blink: blinkAt(t0 + 9, tSnap + 4) }) : null}
            {phase === 0 ? strands : null}
            {F >= cutR - 8 && phase < 3 ? <SonicGun at={gunAt} s={GS} fire={firing ? 0.6 + 0.4 * Math.sin(F * 1.6) : 0} /> : null}
            {phase >= 1 && phase < 3 ? <SoundRings from={muzzle} to={[0.1, 1.95, 0.15]} frame={F} start={tFire} end={tTear - 2} /> : null}
          </>,
          { scan: 0.03, alarm: phase < 3 ? 1 : 0, goo: phase === 3 ? 1 : 0, gooY, gooSlam: slam, gooLook: [0.2, -0.2] },
          { flash: 0.85 * hit(tTear, 2.2), flashColor: "#DFF6FF", shake: addShake(F >= tPull + 6 && F < tSnap ? shake(F, Math.floor(F / 2) * 2, { amp: 2.5, dur: 3, seed: `st${Math.floor(F / 2)}` }) : shake(F, tSnap + 1, { amp: 4, dur: 6, seed: "sn" }), F >= cutW + 2 && F < tTear ? shake(F, Math.floor(F / 3) * 3, { amp: 3 + 4 * hitK, dur: 4, seed: `rg${Math.floor(F / 3)}` }) : shake(F, tTear + 5, { amp: 5, dur: 7, seed: "tb" })) },
        )}
        <Cap lines={["IT WOULDN'T", "*COME OFF*"]} start={C.wouldnt - 2} end={cutR} y={CAP_Y + 0.02} size={104} highlight={GOLD} />
        <Cap lines={["BLASTED IT OFF", "WITH *SOUND*"]} start={tFire} end={C.bag} y={CAP_Y + 0.02} size={96} highlight="#8AEAFF" />
      </>
    );
  };

  // ============================================================ BAG: nothing to wear behind the screen; Johnny throws a spare suit, holds up a paper bag, and pats him on the back
  const bag = () => {
    const tN = C.costume;
    const tT = C.torch;
    const tG = C.gave;
    const tCatch = tG + 14;
    const tBlue = Math.max(C.uniform - 6, tCatch + 15); // the blue sleeve comes out (after the bare arm has gone in)
    const tBg = C.bagW;
    const cutJ = tBg - 9; // close on Johnny and the bag
    const cutM = C.kick - 9; // Bag-Man, out from behind the screen
    const tPat = C.kick - 1; // the pat on the back
    const tEyes = C.sign - 9;
    const tTurn = C.sign - 3;
    const tWalk = tTurn + 3;
    const tWhip = T_OUT; // out through the window to the first frame
    const PETER: V3 = [0.32, -0.25, -0.5];
    const JOHN: V3 = [-2.0, 0, 0.25];
    const a = C.face; // Johnny whips the suit up out of reach
    const b = C.masks; // "...don't wear masks": a finger by his own bare face
    const m1 = Math.min(a + 43, b - 29); // the arm gives up jumping for it
    const slam = Math.max(bump(C.bag + 6, 2, 7), bump(tN + 12, 2, 8));
    // ---- the arm that comes out from behind the screen: bare, then in a blue sleeve
    const HID: Pose = { view: 0, armL: [-8, -20], armR: [8, 14], legR: [5, 0], legL: [-5, 0] };
    const OUT: Pose = { ...HID, armL: [-96, -92] };
    const DIP: Pose = { ...HID, armL: [-80, -84] };
    // (keep-away: it stretches for the suit, lunges and misses, jumps for it, shakes a fist, then: come on, give it here)
    const STRETCH: Pose = { ...HID, armL: [-100, -96] };
    const LUNGE: Pose = { ...HID, armL: [-104, -99] };
    const SWIPE: Pose = { ...HID, armL: [-62, -48] };
    const UP: Pose = { ...HID, armL: [-142, -152] };
    const DROOP: Pose = { ...HID, armL: [-52, -30] };
    const FIST: Pose = { ...HID, armL: [-98, -152] };
    const bare = keyed(F, [[tN - 12, HID], [tN - 5, OUT, "back"], [a - 24, OUT], [a - 17, STRETCH, "io"], [a - 2, STRETCH], [a + 1, LUNGE, "snap"], [a + 4, LUNGE], [a + 8, SWIPE, "in"], [a + 14, UP, "back"], [m1 - 2, UP], [m1 + 4, DROOP, "io"], [b - 22, DROOP], [b - 17, FIST, "back"], [b + 6, FIST], [b + 12, OUT, "io"], [tCatch, OUT], [tCatch + 3, DIP, "snap"], [tCatch + 5, OUT, "io"], [tCatch + 11, HID, "in"]]);
    const feel = F >= tN - 4 && F < C.home2 + 8 ? 22 * Math.sin((F - tN) * 0.55) * (1 - e5((F - (C.home2 + 2)) / 6)) : 0; // feels around: nothing there
    const grasp = F >= a - 17 && F < a - 2 ? 5 * Math.sin((F - a) * 1.3) : F >= a + 14 && F < m1 - 2 ? 9 * Math.sin((F - a) * 1.2) : 0; // fingers working at the air
    const fist = F >= b - 15 && F < b + 6 ? 15 * Math.sin((F - b) * 1.5) : 0; // the fist shakes
    const beck = F >= b + 14 && F < tG + 4 ? 38 * Math.max(0, Math.sin((F - b - 14) * 0.5)) * (1 - e5((F - tG) / 4)) : 0; // come on: give it here
    const barePose: Pose = { ...bare, armL: [bare.armL![0] + 0.25 * fist, bare.armL![1] + feel + grasp + fist + beck] };
    const hop = (t: number) => (F >= t && F < t + 8 ? Math.sin((Math.PI * (F - t)) / 8) : 0);
    const peterAt: V3 = [PETER[0] - 0.06 * (e5((F - (a - 22)) / 6) - e5((F - (a + 6)) / 4)) - 0.07 * bump(a - 1, 3, 5), PETER[1] + 0.24 * (hop(a + 17) + hop(a + 28)) - 0.04 * (bump(a + 13, 3, 2) + bump(a + 25, 2, 2)), PETER[2]]; // leans out to reach; jumps for it twice
    const blueK = keyed(F, [[tBlue, HID], [tBlue + 6, OUT, "back"], [cutM - 6, OUT]]);
    const beckon = F >= tBlue + 10 && F < cutJ ? 34 * Math.max(0, Math.sin((F - tBlue - 10) * 0.5)) : 0;
    const bluePose: Pose = { ...blueK, armL: [blueK.armL![0], blueK.armL![1] - beckon] };
    const peterHand: V3 = wp(peterAt, heroJoints("banner", barePose).armL.tip);
    // ---- Johnny: the suit under his arm, the underhand throw, then the bag
    const J_HOLD: Pose = { view: 0, armR: [10, 40], armL: [-14, -22], legR: [9, 0], legL: [-9, 0], head: 0 }; // (the suit down at his side, away from the arm)
    const J_OFFER: Pose = { ...J_HOLD, armR: [14, 116], head: 5, lean: 3 }; // here you go
    const J_DIP: Pose = { ...J_OFFER, armR: [10, 108] };
    const J_HIGH: Pose = { ...J_HOLD, armR: [145, 168], armL: [-12, -20], head: -5, lean: -4, legR: [11, 0], legL: [-11, 0] }; // ...too slow
    const J_WAG: Pose = { ...J_HOLD, armL: [-14, -160], head: 4 }; // a finger wagging: ah-ah
    const J_WIND: Pose = { view: 0, armR: [-22, 16], armL: [-24, -40], legR: [9, 0], legL: [-11, -2], head: 3, lean: -5, armRFront: true };
    const J_THROW: Pose = { view: 0, armR: [66, 128], armL: [-20, -30], legR: [12, 0], legL: [-8, -3], head: -3, lean: 4 }; // a flick up: it drops into the waiting hand
    const J_FOLLOW: Pose = { ...J_THROW, armR: [78, 150], lean: 5 };
    const J_REST: Pose = { view: 0, armR: [14, 26], armL: [-14, -26], legR: [9, 0], legL: [-9, 0], head: 0 };
    const J_LOW: Pose = { ...J_REST, armR: [22, 70] };
    const J_BEHIND: Pose = { ...J_REST, armR: [-2, -38], armRFront: false, head: 3 }; // a hand behind his back
    const J_SHOW: Pose = { ...J_REST, armR: [54, 136], head: -4 };
    const JJH = heroJoints("johnny", J_HOLD);
    const J_FACE: Pose = { ...J_HOLD, armL: [-16, -168], head: -4 }; // a hand up beside his head: "see? no mask" (never over the face)
    const J_SHRUG: Pose = { ...J_HOLD, armL: [-34, -104], head: 5, lean: 2 }; // an open hand: "well?"
    const johnK = keyed(F, [[tN - 8, J_HOLD], [a - 28, J_HOLD], [a - 21, J_OFFER, "back"], [a - 3, J_OFFER], [a - 1, J_DIP, "io"], [a + 4, J_HIGH, "back"], [m1, J_HIGH], [b - 22, J_WAG, "io"], [b - 7, J_WAG], [b - 2, J_FACE, "back"], [tT - 13, J_FACE], [tT - 7, J_HOLD, "io"], [tG - 6, J_HOLD], [tG - 1, J_WIND, "io"], [tG + 2, J_THROW, "snap"], [tG + 6, J_FOLLOW, "out"], [tG + 22, J_REST, "io"], [cutJ - 10, J_REST], [cutJ - 4, J_BEHIND, "io"], [cutJ + 2, J_BEHIND], [tBg + 2, J_SHOW, "back"]]);
    const dangle = F >= a - 21 && F < a - 1 ? 5 * Math.sin((F - a) * 0.8) : 0; // he waggles it, just out of reach
    const up = F >= a + 4 && F < m1 ? 6 * (hop(a + 17) + hop(a + 28)) : 0; // a little higher each time the arm jumps
    const wag = F >= b - 19 && F < b - 7 ? 10 * Math.sin((F - b) * 1.25) : 0;
    const johnPose: Pose = { ...johnK, armR: [johnK.armR![0] + up, johnK.armR![1] + dangle + up], armL: [johnK.armL![0], johnK.armL![1] + wag] };
    const johnHand = (p: Pose): V3 => wp(JOHN, heroJoints("johnny", p).armR.tip);
    const johnHead: V3 = wp(JOHN, heroJoints("johnny", {}).head(0, 0.26));
    // ---- the folded suit: in his hand, through the air, into Peter's hand and away behind the screen
    const u = clamp01((F - (tG + 2)) / (tCatch - (tG + 2)));
    const from = johnHand(J_THROW);
    const bundle: V3 = F < tG + 2 ? add3(johnHand(johnPose), [0.05, 0.02, 0.12]) : F < tCatch ? add3(mix3(from, add3(peterHand, [0, 0, 0.5]), u), [0, 0.8 * 4 * u * (1 - u), 0.12]) : add3(peterHand, [0, 0.02, 0.5 * (1 - e5((F - tCatch) / 6))]);
    // ---- the last beat: he steps out; Johnny pats him on the back (and leaves something there); he walks off
    const BAGM: V3 = [0.55, 0, 0.5];
    const JOHN2: V3 = [-0.5, 0, 0.3];
    const walkT = Math.max(0, F - tWalk);
    const wx = 0.055 * (walkT - 8 * (1 - Math.exp(-walkT / 8)));
    const ph = (Math.PI * wx) / STEP;
    const wk = e5(walkT / 9);
    const sideB = F >= tTurn;
    const bagPos: V3 = [BAGM[0] + wx, -0.04 * Math.abs(Math.sin(ph)) * wk, BAGM[2]];
    const pat = Math.max(bump(tPat, 2, 4), bump(tPat + 7, 2, 4));
    const bagPose: Pose = sideB ? walkSide(ph, wk) : { ...SLUMP, head: 12 - 5 * pat };
    const JJ = heroJoints("johnny", J_REST);
    const J_PAT: Pose = { ...J_REST, armR: reachArm("johnny", J_REST, "armR", [BAGM[0] - JOHN2[0] + 0.02, 2.02 - 0.07 * pat], "up"), head: -3, lean: 4 };
    const J_SNICK: Pose = { ...J_REST, armR: [38, 118], head: 8, lean: -3 }; // a little wave after him, shoulders shaking (hand clear of the face)
    const john2Pose = keyed(F, [[cutM, J_REST], [tPat - 6, J_REST], [tPat - 1, J_PAT, "io"], [tPat + 12, J_PAT], [tPat + 18, J_REST, "io"], [tWalk + 2, J_REST], [tWalk + 9, J_SNICK, "io"]]);
    const snick = F >= tWalk + 9 ? 0.02 * Math.abs(Math.sin((F - tWalk) * 0.8)) : 0;
    const bagHead: V3 = wp(BAGM, heroJoints("bagman", {}).head(0, 0.28));
    const cam = orbCam(F, [
      { f: C.bag, at: tubeMid, yaw: -6, dist: 3.0, h: 0.1 },
      { f: C.bag + 8, at: add3(tubeMid, [0, 0.03, 0]), yaw: -4, dist: 3.1, h: 0.1 },
      { f: tN - 5, at: [0.15, 1.55, -0.3], yaw: 7, dist: 4.4, h: 0.15 },
      { f: C.home2 - 8, at: [0.1, 1.57, -0.3], yaw: 1, dist: 4.1, h: 0.1 },
      { f: a - 20, at: [-1.25, 1.8, 0], yaw: 5, dist: 6.0, h: 0.14 }, // across to the two of them: Johnny holding a spare suit out, the arm stretching for it
      { f: a - 3, at: [-1.25, 1.8, 0], yaw: 3, dist: 5.6, h: 0.1 }, // closes on the reach
      { f: a + 9, at: [-1.27, 2.05, 0], yaw: 1, dist: 5.8, h: -0.14, roll: -1.5 }, // tips up as the suit goes overhead
      { f: m1, at: [-1.27, 2.0, 0], yaw: -2, dist: 5.7, h: -0.06, roll: -0.5 }, // the arm jumping for it
      { f: b - 2, at: [-1.28, 1.82, 0], yaw: -4, dist: 5.8, h: 0.1, roll: 1 }, // settles as he points at his own bare face
      { f: tT - 8, at: [-1.28, 1.82, 0], yaw: -3, dist: 5.9, h: 0.1 },
      { f: tT + 2, at: [-1.26, 1.85, 0], yaw: -2, dist: 6.0, h: 0.15 }, // he flames on
      { f: tG + 16, at: [-1.22, 1.95, 0], yaw: -3, dist: 6.2, h: 0.2 }, // room over them for the toss
      { f: cutJ - 6, at: [-1.24, 1.85, 0], yaw: -4, dist: 6.1, h: 0.2 },
      { f: cutJ + 4, at: add3(johnHead, [0.5, -0.1, 0]), yaw: 12, dist: 3.5, h: 0, roll: 2 }, // pushes in on Johnny: something behind his back
      { f: cutM - 1, at: add3(johnHead, [0.58, -0.1, 0]), yaw: 8, dist: 3.3, h: 0, roll: 1 },
      { f: cutM, at: [0.05, 1.55, 0.4], yaw: -6, dist: 5.2, h: 0.1 },
      { f: tTurn, at: [0.1, 1.6, 0.4], yaw: -3, dist: 4.9, h: 0.1 },
      { f: C.sign + 12, at: [1.1, 1.6, 0.4], yaw: 6, dist: 4.8, h: 0.05, roll: 1 }, // follows him off: the sign on his back
      { f: T_OUT - 10, at: [3.5, 4.95, -2.88], yaw: 8, dist: 5.4, h: 0.08, fov: 37 }, // cranes up, level, to the high window (from its right: the hanging lamp stays out of the way)
      { f: T_OUT + 4, at: [3.5, 5.07, -2.88], yaw: 6, dist: 1.2, h: 0.04, fov: 36 }, // one move, up and into the sky in one pane of the high window // cranes up, level, to the high window (looking up from below leaned his head over in the corner) // lifts off him to the high window and the sky in it
    ]);
    const focus: V3 = F < tN - 8 ? add3(tubeMid, [0, 0, 0.5]) : F < a - 26 ? [-0.3, 1.6, -0.2] : F < cutJ ? [-1.2, 1.8, 0] : F < cutM ? johnHead : bagHead;
    const bagAt = add3(johnHand(johnPose), [0.04, 0.34, lerp(-0.45, 0.2, e5((F - (tBg - 5)) / 5))]); // behind him until it swings out
    return (
      <>
        {labStage(
          cam,
          focus,
          <>
            {F < cutM ? (
              <>
                {F < tCatch + 11 ? man("banner", peterAt, { name: "peter", pose: barePose }) : null}
                {F >= tBlue ? man("bagman", PETER, { name: "sleeve", pose: bluePose }) : null}
                {F < tN - 8 ? null : man("johnny", JOHN, { pose: johnPose, mood: "smirk", expr: F >= cutJ - 4 || (F >= a + 1 && F < tT - 6) ? "grin" : undefined, glow: 0.9 * bump(tT - 3, 4, 18), gaze: gz([[C.bag, [1.6, 0]], [a - 26, [1.6, -0.1]], [a + 3, [1.1, 1.3]], [a + 14, [1.6, 0.3]], [a + 26, [1.2, 1.2]], [m1 + 2, [1.6, -0.1]], [b - 4, [0.15, 0.05]], [tT - 6, [1.6, 0.1]], [tG + 3, [1.7, 0.6]], [tCatch + 2, [1.7, 0]], [cutJ, [0.9, 0.5]], [tBg + 6, [0.2, 0]]], 4), blink: blinkAt(a - 12, a + 21, b + 10, tT + 9, tG + 18, tBg + 9), brow: 0.5 * bump(tBg, 3, 14) + 0.6 * bump(b - 3, 3, 16) + 0.6 * bump(a, 3, 14), sq: 0.03 * bump(tG - 4, 3, 3) - 0.03 * (e5((F - a) / 4) - e5((F - m1) / 6)) + (F >= b - 20 && F < b - 6 ? 0.012 * Math.abs(Math.sin((F - b) * 0.9)) : 0) })}
                {F >= tN - 8 && F < tCatch + 10 ? <SuitBundle at={bundle} rot={[0.5 + (F >= tG + 2 && F < tCatch ? u * 5 : 0), 0.3, 0.2 + 0.012 * dangle]} /> : null}
                {F >= cutJ - 4 ? <PaperBag at={bagAt} rot={[0, -0.2, 0.08 * Math.sin((F - tBg) * 0.7) * (1 - e5((F - tBg - 2) / 12))]} /> : null}
              </>
            ) : (
              <>
                {man("johnny", JOHN2, { name: "j2", pose: john2Pose, mood: "smirk", expr: F >= tPat - 2 ? "grin" : undefined, gaze: gz([[cutM, [1.5, 0.1]], [tPat + 10, [0.2, 0]], [tPat + 16, [1.5, 0.1]], [tWalk + 14, [1.9, 0]]], 4), blink: Math.max(blinkAt(cutM + 6, tPat + 13), F >= tWalk + 10 ? 0.7 : 0), sq: snick })}
                {man("bagman", bagPos, { pose: bagPose, mood: F >= tPat && F < tPat + 5 ? "wide" : F >= tPat + 5 && F < tEyes ? "angry" : "sad", sx: turnSx(tTurn), gaze: sideB ? [0.9, -0.5] : gz([[cutM, [0, -0.7]], [tPat + 2, [-1.9, 0.1]], [tPat + 14, [0, -0.3]], [tEyes, [1.9, 0]]], 4), blink: blinkAt(cutM + 4, tPat + 12, tEyes - 4), sq: 0.03 * pat })}
                {sideB && F >= tTurn + 2 ? backSign(bagPos, bagPose, ph, wk) : null}
              </>
            )}
          </>,
          { goo: 1, gooSlam: slam, gooLook: F < tN ? [1, -0.2] : [1.2, 0], fold: true, scanner: false },
          { flash: 0.08 * hit(C.bag + 6, 3), flashColor: "#FFFFFF", shake: shake(F, C.bag + 6, { amp: 3, dur: 6, seed: "g1" }) },
        )}
        <Cap lines={["*NO COSTUME*"]} start={tN - 2} end={C.mask - 3} y={CAP_Y} size={112} highlight={GOLD} />
        <Cap lines={["AND *NO MASK*"]} start={C.mask - 1} end={tT - 6} y={CAP_Y} size={112} highlight={GOLD} />
        <Cap lines={["A SPARE *UNIFORM*"]} start={C.uniform - 4} end={cutJ} y={CAP_Y} size={96} highlight={GOLD} />
        {thumb ? null : <Cap lines={["A *PAPER BAG*"]} start={tBg - 2} end={cutM} y={CAP_Y + 0.03} size={108} highlight={GOLD} />}
        {thumb ? null : <Cap lines={["AND A *KICK ME* SIGN"]} start={C.kick - 2} end={tWhip + 2} y={CAP_Y + 0.05} size={88} highlight="#FF4A3A" />}
      </>
    );
  };

  // ============================================================ VENOM: the tube; the suit watches him go, turns to us, and grins (draft 3 only; not in the recorded cut)
  const venom = () => {
    const t0 = C.venom;
    const tV = C.venomW - 2;
    const look = gz([[t0, [1.3, -0.1]], [C.day - 2, [0.5, 0]], [C.day + 7, [0, 0.1]]], 9);
    const grow = e5((F - C.one) / 14);
    const g = clamp01((F - tV) / 6);
    const grin = F < tV ? 0 : 1 + 0.25 * Math.sin(Math.PI * g) * (1 - g);
    const slam = Math.max(0.5 * bump(t0 + 6, 2, 10), 0.35 * bump(C.locked, 2, 9), bump(tV, 2, 16));
    const cam = orbCam(F, [
      { f: t0, at: add3(tubeMid, [1.4, 0.1, 0.6]), yaw: 6, dist: 4.6, h: 0.1, roll: 2 },
      { f: t0 + 9, at: add3(tubeMid, [0, 0, 0]), yaw: 9, dist: 3.5, h: 0.1 },
      { f: C.day, at: tubeMid, yaw: 5, dist: 3.2, h: 0.08 },
      { f: tV - 2, at: add3(tubeMid, [0, -0.05, 0]), yaw: -3, dist: 2.7, h: 0.05 },
      { f: tV + 4, at: add3(tubeMid, [0, -0.02, 0]), yaw: -4, dist: 2.25, h: 0.05, roll: -2 },
      { f: C.end, at: add3(tubeMid, [0, 0, 0]), yaw: -5, dist: 2.1, h: 0.05, roll: -2 },
    ]);
    const red = F >= tV ? 0.6 + 0.4 * Math.sin((F - tV) * 0.9) : 0.3 * bump(C.locked, 2, 10);
    return (
      <>
        {labStage(
          cam,
          add3(tubeMid, [0, 0, 0.5]),
          <pointLight position={add3(tubeMid, [0.3, 0.6, 1.4])} color="#FF4030" intensity={34 * red} distance={7} decay={1.6} />,
          { goo: 1, gooSlam: slam, gooLook: look, gooY: 1.25 + 0.1 * grow, gooR: 0.36 + 0.1 * grow, gooGrin: grin, fold: true, scanner: false },
          { flash: 0.2 * hit(tV, 4), flashColor: "#FF5A4A", punch: easePunch(F, tV, 0.05, 3, 8, 14), shake: addShake(shake(F, t0 + 6, { amp: 3, dur: 6, seed: "v0" }), shake(F, tV, { amp: 8, dur: 9, seed: "vn" })) },
        )}
        <Cap lines={["THE SUIT THEY", "*LOCKED UP*"]} start={C.locked - 4} end={C.one - 2} y={CAP_Y + 0.05} size={96} highlight={GOLD} />
        <Cap lines={["*VENOM*"]} start={tV} end={C.end + 30} y={CAP_Y + 0.06} size={190} highlight="#FF4A3A" />
      </>
    );
  };

  // ============================================================ OUT: up and out of the building to Bag-Man on his line: the first frame again
  // (reached through the lab window: sky to sky. Its last frame is the first frame, so the Short loops without a seam)
  const out = () => {
    const d = F - C.end;
    const pos: V3 = [P0[0], P0[1] - 0.008 * d * d, P0[2] - 0.02 * d * d]; // (he and the camera rise together to where frame 0 finds them)
    const c0 = orbCam(0, [CAM0]);
    // (the lens closes on him as the picture comes up: the same push that went into the window. A zoom, not a move:
    // pulling the camera back put a parapet in the corner of the frame)
    const cam: CameraShot = { ...c0, position: add3(c0.position as V3, pos), lookAt: add3(c0.lookAt as V3, pos), fov: (c0.fov ?? 62) + 0.03 * d * d };
    return (
      <>
        {roof(
          cam,
          add3(pos, [0, 2.3, 0]),
          <>
            {swinger(pos, SWING, TILT0, 0, { frame: onTwos(F - C.end), mood: "wide", gaze: [0, -0.6] })}
            {webLine(webHand(pos, SWING, TILT0), ANCHOR)}
          </>,
        )}
      </>
    );
  };

  // every change of scene is a dissolve on something the two shots share: the sky, his mask, a circle, the spider on his chest
  type Via = "fade" | "zoom";
  const shots: { from: number; push?: Dir; via?: Via; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.tired, via: "fade", render: morning }, // the same spot on the roof, another morning: the light changes round him
    { from: C.black - 1, via: "fade", render: lab }, // the camera flies to the 4 on the Baxter Building: it becomes the 4 on Reed's wall
    { from: C.blast, render: blast }, // a cut on the action: the same room, the same moment, closer
    { from: C.bag, render: bag }, // the same framing on the tube: nothing to see
    { from: T_OUT, via: "zoom", render: out }, // in through the window's sky, out over the roofs: he swings in, and it starts again
  ];
  const DUR = { fade: FADE, zoom: 12 } as const;
  const tail = (s?: { push?: Dir; via?: Via }) => (s?.push ? PUSH : s?.via ? DUR[s.via] : 0);
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
  const vec = (d: Dir): [number, number] => (d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1]);
  return (
    <AbsoluteFill style={{ background: "#000000", fontFamily: COMIC_FONT }}>
      {shots.map((s, i) => {
        const next = shots[i + 1];
        const to = next ? next.from + tail(next) : C.end + 30;
        if (F < s.from || F >= to) return null;
        let tx = 0;
        let ty = 0;
        let sc = 1;
        let op = 1;
        let blur = 0;
        if (s.push && F < s.from + PUSH) {
          const u = (F - s.from) / PUSH;
          const e = 1 - ease(u);
          const [dx, dy] = vec(s.push);
          tx = -dx * e * w;
          ty = -dy * e * h;
          blur = Math.sin(Math.PI * u);
        } else if (next?.push && F >= next.from) {
          const u = (F - next.from) / PUSH;
          const e = ease(u);
          const [dx, dy] = vec(next.push);
          tx = dx * e * w;
          ty = dy * e * h;
          blur = Math.sin(Math.PI * u);
        }
        if (s.via && F < s.from + DUR[s.via]) {
          const u = (F - s.from) / DUR[s.via];
          op = ease(u);
        } else if (next?.via === "zoom" && F >= next.from) {
          sc = 1 + 0.3 * ease((F - next.from) / DUR.zoom) ** 1.5; // (the 3D camera does the travelling; this only keeps it moving to the last frame)
        }
        // a push moves fast through its middle: smear it the way a whip pan smears
        const px = Math.round(blur * 0.007 * w);
        return (
          <AbsoluteFill key={i} style={{ transform: tx || ty || sc !== 1 ? `translate(${tx}px, ${ty}px) scale(${sc})` : undefined, opacity: op, filter: px > 0 ? `blur(${px}px)` : undefined, overflow: "hidden" }}>
            {s.render()}
          </AbsoluteFill>
        );
      })}
      {/* a check pass is stamped, so a test render is never taken for the production */}
      {check ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 0.035 * h, textAlign: "center", fontSize: 34, letterSpacing: 2, color: "#FFFFFF", background: "rgba(200,32,42,0.88)", padding: "8px 0" }}>
          TEST PASS: WORLD AND CAMERA ONLY
        </div>
      ) : null}
      {/* the voice, word by word; nothing over the black between the lab and the night */}
      {thumb || caps !== "words" ? null : <WordCaps />}
      {/* which comic: stays put through the cuts */}
      {thumb ? null : <Chp text="AMAZING SPIDER-MAN #258 (1984)" start={C.black + FADE + 16} end={C.taking - 9} />}
      {thumb ? null : <Chp text="AMAZING SPIDER-MAN #258 (1984)" start={C.taking + 14} end={C.blast - 15} />}
      {/* (out of the way while the camera is in close on his chest and mask) */}
      {thumb ? null : <Chp text="AMAZING SPIDER-MAN #258 (1984)" start={C.blast + FADE + 10} end={C.end - 24} />}
      {thumb ? null : <Chp text="AMAZING SPIDER-MAN #300 (1988)" start={C.venomW + 2} end={C.end - FADE + 2} />}
      {thumb && thumb !== "none" ? thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * 0.5} y={h * [0.655, 0.775][i % 2]} start={-40} size={Math.min([150, 260][i % 2], (w * 0.84) / (0.5 * line.length))} rotate={-5} color={i % 2 ? GOLD : "#FFFFFF"} shadow={i % 2 ? "#C8202A" : "#0C0A12"} />) : null}
      {audio && !thumb ? <Audio src={staticFile("audio/bagman/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
