import React from "react";
import { AbsoluteFill, Audio, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Pose } from "../characters/Figure";
import { Hero, heroJoints, HeroProps, HeroWho } from "../characters/Hero";
import { Casts, CineStage, Flare } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { V3 } from "../comic3d/InkTube";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { SpeechBubble } from "../comic3d/overlays/SpeechBubble";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { boilStep, lerp, onTwos } from "../comic3d/timing";
import timeline from "../data/race.timeline.json";
import { DustCloud, FloorRing } from "./batFx";
import { GlowBolt, RaceLook, RaceWorld, Streaks } from "./raceSets";
import { FLY } from "./supermanPoses";

// "Those were for charity, Clark": Superman keeps up with the Flash, until five words. One story, one open question
// (which five words?) from the first line, answered in the last three seconds (The Flash: Rebirth #3).
// Every beat is timed from the voice's cue frames, so a new recording re-times the whole video.
const C = timeline.cues;
export const RACE_TOTAL_FRAMES = C.end;

const FADE = 8;
const GOLD = "#FFD24A";
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Smootherstep (quintic): starts and stops with no jolt. */
const e5 = (t: number) => {
  const c = clamp01(t);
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
  return { position: [at[0] + Math.sin(yaw) * dist, at[1] + h, at[2] + Math.cos(yaw) * dist], lookAt: at, roll: lerp(A.roll ?? 0, B.roll ?? 0, t), fov: lerp(A.fov ?? 46, B.fov ?? 46, t) };
};

// ---- running, seen from the side
/** One full cycle (two steps) per 2*pi of `ph`. `k` blends in from standing; `amp` is how far the thighs swing. */
const runSide = (ph: number, o: { lean?: number; amp?: number; arm?: number; head?: number; k?: number } = {}): Pose => {
  const { lean = 17, amp = 46, arm = 50, head = -7, k = 1 } = o;
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  // the knee folds while that leg comes through under him, opens to reach, and is straight to push off
  const kR = 12 + 90 * Math.max(0, c) ** 1.1;
  const kL = 12 + 90 * Math.max(0, -c) ** 1.1;
  const a = amp * k;
  return {
    view: 1,
    lean: lean * k,
    head: head * k,
    legR: [a * s + 6 * k, a * s + 6 * k - kR * k],
    legL: [-a * s + 6 * k, -a * s + 6 * k - kL * k],
    armR: [-arm * s * k, -arm * s * k + 92 * k],
    armL: [arm * s * k, arm * s * k + 92 * k],
    footR: 34 * Math.max(0, c) * k,
    footL: 34 * Math.max(0, -c) * k,
  };
};
/** Running backwards, arms folded: the stride reversed, the body upright. */
const backRun = (f: number): Pose => {
  const r = runSide((-f * 2 * Math.PI) / 6, { lean: -3, amp: 38, arm: 0, head: 0 });
  return { ...r, armR: [22, 104], armL: [30, 112] };
};
/** How far to lift a posed card so its lower foot stands on the ground. */
const plant = (who: HeroWho, pose: Pose) => {
  const J = heroJoints(who, pose);
  const base = heroJoints(who, { view: pose.view ?? 0 }).legR.ankle[1];
  return base - Math.min(J.legR.ankle[1], J.legL.ankle[1]);
};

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
      if (cur.length >= 3 || len + x.w.length > 15 || (cur.length && f - cur[cur.length - 1].f > 16)) flush(f);
      cur.push({ w: x.w, f });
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

/** How fast the world goes by, metres a frame. */
const V_STORM = 2.1;
const V_CITY = 1.7;
/** Sum of a speed over frames a..b (metres run, or run-cycle frames). */
const integ = (a: number, b: number, v: (f: number) => number) => {
  let s = 0;
  if (b >= a) for (let f = a; f < b; f++) s += v(f + 0.5);
  else for (let f = b; f < a; f++) s -= v(f + 0.5);
  return s;
};
/** The frame a word of a line is spoken on. */
const WF = (line: number, word: string) => {
  const x = (timeline.lines[line].words as { w: string; t: number }[]).find((q) => q.w.toLowerCase().replace(/[^a-z']/g, "") === word);
  return x ? Math.round(x.t * timeline.fps) : 0;
};
/** Where a point of the world lands on the screen, in px (the stage is drawn 3% oversize). */
const project = (cam: CameraShot, p: V3, w: number, h: number, ovs = 1.03): [number, number] => {
  const P = cam.position as V3;
  const L = cam.lookAt as V3;
  const fl = dist3(P, L) || 1;
  const f: V3 = [(L[0] - P[0]) / fl, (L[1] - P[1]) / fl, (L[2] - P[2]) / fl];
  const rl = Math.hypot(f[2], f[0]) || 1;
  const r: V3 = [-f[2] / rl, 0, f[0] / rl];
  const u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const a = ((cam.roll ?? 0) * Math.PI) / 180;
  const r2: V3 = [r[0] * Math.cos(a) + u[0] * Math.sin(a), r[1] * Math.cos(a) + u[1] * Math.sin(a), r[2] * Math.cos(a) + u[2] * Math.sin(a)];
  const u2: V3 = [u[0] * Math.cos(a) - r[0] * Math.sin(a), u[1] * Math.cos(a) - r[1] * Math.sin(a), u[2] * Math.cos(a) - r[2] * Math.sin(a)];
  const d: V3 = [p[0] - P[0], p[1] - P[1], p[2] - P[2]];
  const x = d[0] * r2[0] + d[1] * r2[1] + d[2] * r2[2];
  const y = d[0] * u2[0] + d[1] * u2[1] + d[2] * u2[2];
  const z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
  const tv = Math.tan(((cam.fov ?? 46) * Math.PI) / 360);
  return [w * (0.5 + (0.5 * ovs * x) / (z * tv * (w / h))), h * (0.5 - (0.5 * ovs * y) / (z * tv))];
};
const mixP = (a: Pose, b: Pose, u: number): Pose => {
  const m = (x?: number, y?: number) => lerp(x ?? 0, y ?? 0, u);
  const m2 = (x?: [number, number], y?: [number, number]): [number, number] => [m(x?.[0], y?.[0]), m(x?.[1], y?.[1])];
  return { view: 1, lean: m(a.lean, b.lean), head: m(a.head, b.head), armR: m2(a.armR, b.armR), armL: m2(a.armL, b.armL), legR: m2(a.legR, b.legR), legL: m2(a.legL, b.legL), footR: m(a.footR, b.footR), footL: m(a.footL, b.footL) };
};
/** The finish tape: a ribbon through these points (stand, chest, chest, stand). */
const Tape: React.FC<{ pts: V3[]; color?: string; h?: number }> = ({ pts, color = "#ECE8DC", h = 0.07 }) => (
  <>
    {pts.slice(0, -1).map((a, i) => {
      const b = pts[i + 1];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const dz = b[2] - a[2];
      const flat = Math.hypot(dx, dz);
      return (
        <mesh key={i} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} rotation={[0, -Math.atan2(dz, dx), Math.atan2(dy, flat)]} castShadow>
          <boxGeometry args={[Math.hypot(flat, dy) + 0.02, h, 0.012]} />
          <meshStandardMaterial color={color} roughness={0.8} />
        </mesh>
      );
    })}
  </>
);
/** One of the two posts the tape is tied to. */
const Stand: React.FC<{ at: V3; h: number }> = ({ at, h }) => (
  <group position={at}>
    <mesh position={[0, h / 2, 0]} castShadow>
      <cylinderGeometry args={[0.045, 0.045, h, 10]} />
      <meshStandardMaterial color="#D8D8E0" roughness={0.4} metalness={0.5} />
    </mesh>
    <mesh position={[0, 0.04, 0]} castShadow>
      <cylinderGeometry args={[0.24, 0.28, 0.08, 14]} />
      <meshStandardMaterial color="#3A3E4A" roughness={0.6} />
    </mesh>
  </group>
);
/** The camera while the photograph comes back to life and the city turns into the desert (both shots use it). */
const RUN_ON: Orb[] = [
  { f: C.again - 6, at: [0.8, 2.15, -0.5], yaw: -24, dist: 5.8, h: 0.1, fov: 46 },
  { f: C.again + 22, at: [0.25, 2.2, -0.3], yaw: -16, dist: 6.2, h: 0.1, fov: 46 },
];
/** The two of them while Superman counts his wins: the chase glides into it and the line pushes in out of it. */
const REMIND_CAM: Orb[] = [
  { f: C.remind, at: [0.45, 2.68, 0], yaw: 8, dist: 4.4, h: -0.5, roll: 2, fov: 45 },
  { f: C.won, at: [0.45, 2.65, 0], yaw: 13, dist: 4.25, h: -0.45, roll: 2, fov: 45 },
  { f: C.line, at: [0.45, 2.63, 0], yaw: 17, dist: 4.1, h: -0.4, roll: 1, fov: 45 },
];
/** The storm shot the Short opens and closes on. */
const HOOK_CAM: Orb = { f: 0, at: [0.2, 2.95, 0], yaw: -15, dist: 4.3, h: -0.5, roll: -3, fov: 45 };
const FLASH_AT: V3 = [0.25, 0, 0.45];
/** Superman flying beside him: a standing card turned on to its front. */
const SUP_ROT = -1.2;
const supHook = (t: number): V3 => [-2.6 - 0.22 * (Math.sin(t / 9) * 0.5 + 0.5), 2.75 + 0.06 * Math.sin(t / 5), -0.5];
/** The same, once he has drawn level (the chase and after). */
const supDuo = (f: number): V3 => [-2.3 - 0.22 * (Math.sin(f / 9) * 0.5 + 0.5), 2.75 + 0.06 * Math.sin(f / 5), -0.5];
/** A point of a turned card in the world. */
const turned = (at: V3, rot: number, p: readonly number[]): V3 => [at[0] + p[0] * Math.cos(rot) - p[1] * Math.sin(rot), at[1] + p[0] * Math.sin(rot) + p[1] * Math.cos(rot), at[2]];
/** Where Superman flies beside him once he has drawn level (the chase to the end). */
const SUP_OFF: V3 = [-0.45, 0.12, 0];
const READY: Pose = { view: 1, lean: 24, head: -18, armR: [-34, 44], armL: [38, 118], legR: [30, -6], legL: [-26, -50], footL: 30 };
const STAND: Pose = { view: 1, lean: 2, head: 0, armR: [6, 16], armL: [-4, 10], legR: [8, 0], legL: [-8, -12], footL: 0 };

/** Passes for laying the cards over a world rendered in Blender: the cards (and their effects) on black, one card's mask,
 *  or the captions alone. `only` renders one shot at full opacity; `capture` logs the camera and the cards for Blender. */
export type RaceLayer = "cards" | "matte-superman" | "matte-flash" | "caps";
export const FlashRace: React.FC<{ audio?: boolean; thumb?: string; at?: number; tcam?: Omit<Orb, "f">; ty?: number; stage?: Record<string, unknown>; layer?: RaceLayer; only?: number; capture?: boolean }> = ({ audio = true, thumb, at, tcam, ty = 0.655, stage, layer, only, capture }) => {
  const liveFrame = useCurrentFrame();
  const F = at ?? (thumb ? 0 : liveFrame);
  const { fps, width: w, height: h } = useVideoConfig();
  const boil = boilStep(F);
  // a mask pass draws only the cards: the effects beside them stay out of it
  const maskPass = layer?.startsWith("matte-") ?? false;
  const StreaksL: typeof Streaks = maskPass ? () => null : Streaks;
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={onTwos(F)} fps={fps} boil={boil} shadow={false} name={who} glow={0} {...p} />;
  /** A card standing in the set (casts a real shadow). `rot` turns it in its own plane (a flying figure is a standing one turned). */
  // A card stacks its parts in thin layers with the outline behind them all, about 0.18 deep. Seen from the side
  // (the hook's camera is 8 to 26 degrees round) the outline slid out from under the body as a black double edge.
  // A quarter of the depth keeps the same drawing order and keeps the outline under the body.
  const CARD_DEPTH = 0.25;
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps> & { sc?: number; sq?: number; rot?: number; sx?: number } = {}) => {
    const { sc = 1, sq = 0, rot = 0, sx = 1, ...rest } = p;
    if (layer?.startsWith("matte-") && layer !== `matte-${who}`) return null;
    if (capture) console.log(`CAPCARD ${JSON.stringify({ F, who, at, z: at[2] })}`);
    return (
      <Casts key={`${who}-${rest.name ?? ""}`}>
        <group position={at} rotation={[0, 0, rot]} scale={[sc * sx * (1 + 0.6 * sq), sc * (1 - sq), sc * CARD_DEPTH]}>
          {HR(who, rest)}
        </group>
      </Casts>
    );
  };
  /** Gaze keys [frame, target]: the eyes get to each new target in a few frames. */
  const gz = (keys: [number, [number, number]][], dur = 4, f = F): [number, number] => {
    let g = keys[0][1];
    for (let i = 1; i < keys.length && f >= keys[i][0]; i++) {
      const k = 1 - (1 - Math.min(1, (f - keys[i][0]) / dur)) ** 3;
      g = [g[0] + (keys[i][1][0] - g[0]) * k, g[1] + (keys[i][1][1] - g[1]) * k];
    }
    return g;
  };
  const blinkAt = (...ts: number[]) => Math.max(0, ...ts.map((t) => (F >= t && F < t + 4 ? [0.5, 1, 1, 0.5][F - t] : 0)));
  /** 0 → 1 → 0: rises fast, settles slowly. */
  const bump = (t: number, up = 3, down = 10, f = F) => (f < t ? 0 : f < t + up ? e5((f - t) / up) : 1 - e5((f - t - up) / down));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);
  /** The mouth while a line is being said: open for a few frames on each word. */
  const says = (line: number, from: number, to: number) => F >= from && F < to && (timeline.lines[line].words as { t: number }[]).some((x) => F >= Math.round(x.t * fps) && F < Math.round(x.t * fps) + 4);
  /** A turn: the card narrows through the middle of it. */
  const turnSx = (t: number, half = 4) => 1 - 0.62 * Math.max(0, 1 - Math.abs(F - t) / half) ** 0.8;

  const LOOK: Record<RaceLook, { sky: string; tint: string; fog: string; fogD: [number, number]; exposure: number; bloom: number; rim?: string }> = {
    city: { sky: "#8CB8F0", tint: "#FFF8EC", fog: "#CFE0F6", fogD: [120, 620], exposure: 1.0, bloom: 0.3 },
    desert: { sky: "#9CC4F4", tint: "#FFF2DC", fog: "#F2DCC0", fogD: [110, 560], exposure: 1.0, bloom: 0.3 },
    storm: { sky: "#1A1438", tint: "#E6DAF4", fog: "#6A4A78", fogD: [70, 460], exposure: 1.08, bloom: 0.85, rim: "#FFB070" },
  };
  /** One shot on the road: the world at `scroll` metres, the cast and effects in front of it. */
  const road = (look: RaceLook, cam: CameraShot, focus: V3, scroll: number, kids: React.ReactNode, world: Partial<React.ComponentProps<typeof RaceWorld>> = {}, extra: Record<string, unknown> = {}) => {
    const L = LOOK[look];
    if (capture) console.log(`CAPCAM ${JSON.stringify({ F, look, cam, scroll, focus, start: world.start })}`);
    if (layer) {
      // the cards alone on black (or one card's mask): the world comes from Blender
      return (
        <CineStage sky="#000000" look="lit" cardLight={{ tint: L.tint, ...(L.rim ? { rim: L.rim, rimDir: [1, 0.3, 0.2] as V3, rimK: 0.9 } : {}) }} exposure={L.exposure} bloom={L.bloom} bloomRadius={0.75} saturation={1.2} contrast={0.3} camera={cam} overscan={1.03} lens={{ focus: dist3(cam.position as V3, focus), blur: 3.5, k: 1.0, far: 0.1 }} {...extra} vignette={0} grain={0} matte={layer !== "cards"}>
          {kids}
        </CineStage>
      );
    }
    return (
      <CineStage sky={L.sky} look="lit" cardLight={{ tint: L.tint, ...(L.rim ? { rim: L.rim, rimDir: [1, 0.3, 0.2] as V3, rimK: 0.9 } : {}) }} exposure={L.exposure} bloom={L.bloom} bloomRadius={0.75} saturation={1.2} contrast={0.3} camera={cam} overscan={1.03} fog={L.fogD} fogColor={L.fog} lens={{ focus: dist3(cam.position as V3, focus), blur: 3.5, k: 1.0, far: 0.1 }} {...extra}>
        <RaceWorld look={look} scroll={scroll} frame={F} {...world} />
        {kids}
      </CineStage>
    );
  };
  /** The lightning that trails the Flash when he runs flat out: bolts streaming back from his shoulders and heels. */
  const trail = (at: V3, k = 1, seed = "tr", low = false) => {
    const two = Math.floor(F / 2);
    if (k <= 0.05 || maskPass) return null;
    return (
      <>
        {[0, 1, 2, 3].map((i) => {
          const y0 = [2.25, 1.55, 0.95, 0.4][i];
          if (low && i < 2) return null;
          const len = (2.4 + (1.6 * ((two * 7 + i * 3) % 5)) / 5) * k;
          return <GlowBolt key={i} from={add3(at, [-0.25, y0, -0.02 - 0.01 * i])} to={add3(at, [-0.25 - len, y0 + 0.5 * (((two + i) % 3) - 1), -0.02])} seed={`${seed}${two}-${i}`} radius={0.036} color={i % 2 ? "#FFE070" : "#FFC81E"} power={1.8} jag={0.1} segments={7} />;
        })}
      </>
    );
  };
  const flashRun = (f: number) => runSide((f * 2 * Math.PI) / 6);
  /** Superman's head in the world while he flies (for the camera to find). */
  const supHead = (at: V3, rot: number, pose: Pose): V3 => turned(at, rot, heroJoints("superman", pose).head(0.06, 0.26));

  // ---- the way into 1967: after the bubble the camera pushes onto Superman's face as he slows, sits up and thinks back;
  // 1967 opens on the same face, the same size, in the same spot, at the start line, then pulls back to the two of them
  const PUSH0 = C.five + 12;
  /** The hook's Superman: straining and reaching; then it lands and he sags; then he slows and sits up. */
  const supH = (t: number) => {
    const reach = e5((t - (C.keep - 18)) / 12) * (1 - e5((t - (C.until - 6)) / 14));
    const sag = e5((t - (C.shut + 9)) / 14);
    const sit = e5((t - PUSH0) / 22);
    return {
      sAt: add3(supHook(t), [0.3 * reach - 0.55 * sag - 0.3 * sit + 0.012 * Math.sin(t * 2.1) * (1 - sag), -0.22 * sag, 0]),
      sRot: SUP_ROT + 0.16 * sag + 0.55 * sit,
      sPose: mixP(FLY.punch, FLY.hover, 0.35 * sag + 0.5 * sit),
    };
  };
  const supHFace = (t: number) => {
    const s = supH(t);
    return supHead(s.sAt, s.sRot, s.sPose);
  };
  /** Which way a head points, in degrees counter-clockwise from straight up. */
  const headTilt = (who: HeroWho, pose: Pose, rot: number) => {
    const J = heroJoints(who, pose);
    const a = turned([0, 0, 0], rot, J.head(0.06, 0.45));
    const b = turned([0, 0, 0], rot, J.head(0.06, 0.05));
    return (Math.atan2(-(a[0] - b[0]), a[1] - b[1]) * 180) / Math.PI;
  };
  const MEM_DIST = 1.5;
  const MEM_YAW = -6;
  /** Aim a little under the face (along the screen's up), so the face sits high and the captions stay off it. */
  const memAim = (face: V3, roll: number): V3 => {
    const a = (roll * Math.PI) / 180;
    return [face[0] + 0.15 * Math.sin(a), face[1] - 0.15 * Math.cos(a), face[2]];
  };
  const SUP67: V3 = [-1.05, plant("superman", READY), -0.7]; // where he crouches at the 1967 start line
  const FACE67 = supHead(SUP67, 0, READY);
  const TILT67 = headTilt("superman", READY, 0);
  const MEM_ROLL_H = (() => {
    const s = supH(C.first);
    return headTilt("superman", s.sPose, s.sRot) - 0.5 * TILT67;
  })();
  const MEM_ROLL_F = 0.5 * TILT67; // (screen tilt = head tilt - roll, the same on both sides of the dissolve)

  // ============================================================ THE HOOK: Superman flying flat out, and the Flash running backwards in front of him
  const hook = () => {
    const t = F;
    const scroll = V_STORM * t;
    const CUT = C.shut; // to Superman's face
    const D0 = C.five - 6; // back to the two of them
    // --- the Flash: backwards, arms folded; a little wave; one finger up ("hold on"), he says it; a salute
    const run = backRun(t);
    const wave = e5((t - (C.keep - 8)) / 6) * (1 - e5((t - (C.until - 12)) / 6));
    const wag = Math.sin(((t - C.keep) * 2 * Math.PI) / 9);
    const point = e5((t - (C.until - 4)) / 6) * (1 - e5((t - (D0 - 2)) / 6));
    const lift = point;
    const fPose: Pose = { ...run, armR: [lerp(lerp(22, 62, wave), 95, lift), lerp(lerp(104, 150 + 14 * wag, wave), 122, lift)], lean: (run.lean ?? 0) + 9 * point, head: (run.head ?? 0) - 6 * point };
    const fAt = add3(FLASH_AT, [0, plant("flash", run), 0]);
    const base = backRun(0);
    const hd = heroJoints("flash", base).head(0.05, 0.3);
    const fFace: V3 = [FLASH_AT[0] - hd[0], plant("flash", base) + hd[1], FLASH_AT[2]];
    const talking = t >= C.until + 12 && t < CUT + 4 && t % 6 < 3;
    // --- Superman: straining, reaching; then it lands, and he sags; then he slows, sits up and thinks back
    const { sAt, sRot, sPose } = supH(t);
    const memFace = supHFace(C.first);
    const thinks = t >= PUSH0 + 6;
    const sFace = supHead(supHook(0), SUP_ROT, FLY.punch);
    const hitHim = t >= CUT + 8;
    const cam = tcam ? orbCam(0, [{ ...tcam, f: 0 }]) : orbCam(t, [ // (tcam: a still framed for the thumbnail only)
      HOOK_CAM,
      { f: C.keep + 20, at: [0.25, 2.92, 0], yaw: -10, dist: 4.1, h: -0.5, roll: -2, fov: 45 },
      { f: C.until - 6, at: [0.3, 2.9, 0], yaw: -8, dist: 4.0, h: -0.5, roll: -2, fov: 45 },
      { f: CUT - 1, at: add3(fFace, [-0.3, 0.05, 0]), yaw: -3, dist: 2.6, h: -0.2, roll: -1, fov: 45 },
      { f: CUT, at: add3(sFace, [0.15, -0.05, 0]), yaw: -10, dist: 2.3, h: -0.3, roll: -4, fov: 45 },
      { f: D0 - 1, at: add3(sFace, [0.0, -0.14, 0]), yaw: -7, dist: 2.05, h: -0.25, roll: -3, fov: 45 },
      { f: D0, at: [-0.25, 2.95, 0], yaw: -17, dist: 5.1, h: -0.6, roll: -2, fov: 46 },
      { f: PUSH0, at: [-0.35, 2.9, 0], yaw: -14, dist: 4.8, h: -0.55, roll: -2, fov: 46 },
      { f: C.first, at: memAim(memFace, MEM_ROLL_H), yaw: MEM_YAW, dist: MEM_DIST, h: 0, roll: MEM_ROLL_H, fov: 45 },
    ]);
    if (t >= PUSH0 && !tcam) {
      // ride his face in, so it arrives still
      const n = supHFace(t);
      const k = e5((t - PUSH0) / 24);
      const d: V3 = [k * (n[0] - memFace[0]), k * (n[1] - memFace[1]), 0];
      cam.position = add3(cam.position as V3, d);
      cam.lookAt = add3(cam.lookAt as V3, d);
    }
    if (t >= CUT && t < D0 && !tcam) {
      const n = supHead(sAt, sRot, sPose);
      const d: V3 = [0.85 * (n[0] - sFace[0]), 0.85 * (n[1] - sFace[1]), 0];
      cam.position = add3(cam.position as V3, d);
      cam.lookAt = add3(cam.lookAt as V3, d);
    }
    // the five words, kept back: a bubble of question marks from his mouth
    const mj = heroJoints("flash", fPose).head(0.2, 0.09);
    const mouth = project(cam, [fAt[0] - mj[0], fAt[1] + mj[1], fAt[2]], w, h);
    return (
      <>
        {road(
          "storm",
          cam,
          t >= PUSH0 ? supHFace(t) : t >= CUT && t < D0 ? sFace : fFace,
          scroll,
          <>
            {man("superman", sAt, { rot: sRot, pose: sPose, mood: hitHim && !thinks ? "wide" : "angry", expr: hitHim ? (t < D0 + 12 ? "shout" : undefined) : "grit", wind: 0.25, gaze: gz([[0, [1.2, -0.2]], [C.keep - 6, [0.9, -0.9]], [PUSH0 + 8, [1.3, 0]]]), blink: blinkAt(CUT + 15, D0 + 16, PUSH0 + 4), brow: thinks ? -0.5 : hitHim ? 0.9 : -0.5 })}
            {trail(fAt, 1, "tr", true)}
            {man("flash", fAt, { pose: fPose, facing: -1, mood: "smirk", expr: talking || (t >= D0 && t < D0 + 30) ? "grin" : undefined, gaze: gz([[0, [0.9, 0.8]]]), blink: blinkAt(24, C.until - 8, D0 + 8), brow: 0.5 * wave + 0.6 * point })}
            <StreaksL scroll={scroll} v={V_STORM} color="#F4E4FF" k={0.55} />
          </>,
          {},
          stage ?? {},
        )}
        {thumb || layer ? null : <SpeechBubble lines={["? ? ? ? ?"]} x={mouth[0] - 0.06 * w} y={mouth[1] - 0.19 * h} tailTo={[mouth[0] - 0.04 * w, mouth[1] - 0.02 * h]} start={D0} end={PUSH0 + 4} size={76} />}
      </>
    );
  };

  // ============================================================ 1967: the charity race. The start outside the United Nations, flat out down the avenue, the tape
  const first = (photo = false) => {
    const T = C.tie - 2; // both chests on the tape
    const FF = photo ? T + 45 : F; // (`photo`: the finished photograph, for the ending)
    const G = Math.min(FF, T + 1); // the photograph: everything stops one frame later
    const U0 = C.again - 6; // and comes back to life: they run on, and the world turns into the desert round them
    const alive = !photo && F >= U0;
    const live = e5((F - U0) / 6);
    const go = C.race + 8;
    const slowA = C.ended - 8;
    // how fast the avenue goes by: nothing until they go, flat out, then slow motion into the tape
    const v = (f: number) => (f < go ? 0 : V_CITY * (1 - Math.exp(-(f - go) / 9)) * (1 - 0.87 * e5((f - slowA) / 8)));
    const st = (g: number) => {
      const scroll = integ(C.first, g, v);
      const ph = integ(C.first, g, (f) => v(f) / V_CITY);
      const k = clamp01((g - go) / 7);
      // the dip before they go: both sink a little, then drive out
      const dip = bump(go - 6, 5, 4, g);
      const fPose = k > 0 ? mixP(READY, flashRun(ph), e5(k)) : { ...READY, lean: 24 + 8 * dip };
      const sPose = k > 0 ? mixP(READY, runSide((ph * 2 * Math.PI) / 8 + 1.3, { lean: 20, amp: 50 }), e5(k)) : { ...READY, lean: 24 + 8 * dip };
      // (no lightning behind him here: this is the Flash running for charity)
      const lvl = e5((g - C.year) / 44);
      const cF = heroJoints("flash", fPose).chest;
      const cS = heroJoints("superman", sPose).chest;
      const fAt: V3 = [0.4, plant("flash", fPose), 0.6];
      const sAt: V3 = [lerp(-1.05, 0.4 + cF[0] - cS[0], lvl), plant("superman", sPose), lerp(-0.7, -1.6, lvl)];
      return { scroll, k, fPose, sPose, fAt, sAt, chest: [fAt[0] + cF[0] + 0.2, fAt[1] + cF[1]] as [number, number], sChest: [sAt[0] + cS[0] + 0.2, sAt[1] + cS[1]] as [number, number] };
    };
    const S0 = st(G);
    const ST = st(T);
    // back to life: the same stride, place and camera the desert shot starts with
    const S = (() => {
      if (!alive) return S0;
      const fPose = mixP(S0.fPose, flashRun(F), live);
      const sPose = mixP(S0.sPose, runSide((F * 2 * Math.PI) / 8 + 0.7, { lean: 20, amp: 50 }), live);
      const cF = heroJoints("flash", fPose).chest;
      const cS = heroJoints("superman", sPose).chest;
      const fAt: V3 = [0.4, plant("flash", fPose), 0.6];
      const sAt: V3 = [0.4 + cF[0] - cS[0], plant("superman", sPose), -1.6];
      return { ...S0, k: 1, scroll: S0.scroll + integ(U0, F, (f) => V_CITY * e5((f - U0) / 8)), fPose, sPose, fAt, sAt, chest: [fAt[0] + cF[0] + 0.2, fAt[1] + cF[1]] as [number, number], sChest: [sAt[0] + cS[0] + 0.2, sAt[1] + cS[1]] as [number, number] };
    })();
    // the tape: where it is in the runners' frame, and how it bends round two chests arriving together
    const tx = ST.scroll + ST.chest[0] - S.scroll;
    const ty = ST.chest[1];
    const NEAR: V3 = [tx, ty, 2.9];
    const FAR: V3 = [tx, ty, -3.4];
    const push = Math.max(0, S.chest[0] - tx);
    const tape: V3[] = push > 0 ? [NEAR, [tx + push, ty, S.fAt[2]], [tx + push, ty, S.sAt[2]], FAR] : [NEAR, FAR];
    const open1 = C.first + FADE + 2;
    const out = go + 17;
    const cam = alive ? orbCam(F, RUN_ON) : orbCam(G, [
      { f: C.first, at: memAim(FACE67, MEM_ROLL_F), yaw: MEM_YAW, dist: MEM_DIST, h: 0, roll: MEM_ROLL_F, fov: 45 },
      { f: open1, at: memAim(FACE67, MEM_ROLL_F), yaw: MEM_YAW, dist: MEM_DIST * 1.08, h: 0, roll: MEM_ROLL_F, fov: 45 },
      { f: out, at: [-0.45, 2.8, 0], yaw: -12, dist: 10, h: -0.2, fov: 46 },
      { f: C.year, at: [-0.1, 2.25, 0], yaw: -14, dist: 5.8, h: 0.0, fov: 46 },
      { f: C.ended - 6, at: [0.4, 2.1, -0.3], yaw: -20, dist: 6.4, h: 0.1, fov: 46 },
      { f: T, at: [0.8, 2.15, -0.5], yaw: -24, dist: 5.8, h: 0.1, fov: 46 },
    ]);
    const un = alive ? e5((F - U0) / 9) : 0;
    const snap = (FF > T ? spring({ frame: FF - T - 1, fps, config: { damping: 14, stiffness: 190, mass: 0.6 } }) : 0) * (1 - un);
    const creep = 0.0006 * Math.max(0, Math.min(FF, U0) - T) * (1 - un);
    const held = alive ? {} : { frame: onTwos(G), boil: boilStep(G) };
    // once it is running again the tape has gone: a length of it streams from each chest for a moment
    const gone = 1 - clamp01((F - U0) / 12);
    const fl = (c: [number, number], z: number, seed: number): V3[] => [[c[0], c[1], z + 0.02], [c[0] - 0.4 * gone, c[1] + 0.07 * Math.sin(F * 1.9 + seed) - 0.1 * (1 - gone), z + 0.25], [c[0] - 0.85 * gone, c[1] - 0.1 + 0.12 * Math.sin(F * 1.7 + seed + 1) - 0.3 * (1 - gone), z + 0.4]];
    return (
      <AbsoluteFill style={{ background: photo || layer ? undefined : "#2C2632" }}>
        <div style={{ position: "absolute", inset: 0, transform: `scale(${1 - 0.13 * snap - creep}) rotate(${-3 * snap - 33 * creep}deg)`, outline: snap > 0.01 ? `${Math.round(30 * Math.min(1, snap * 1.5))}px solid #F6F2E8` : undefined, boxShadow: snap > 0 ? "0 30px 80px rgba(0,0,0,0.6)" : undefined, overflow: "hidden" }}>
          {road(
            "city",
            cam,
            alive ? [0, 1.8, 0] : mix3(FACE67, [0, 1.8, 0], e5((G - open1) / (out - open1))),
            S.scroll,
            <>
              {man("superman", S.sAt, { ...held, pose: S.sPose, mood: "angry", expr: S.k > 0.5 ? "grit" : undefined, wind: 0.2 + 0.8 * S.k, gaze: gz([[0, [1.3, 0]]]) })}
              {man("flash", S.fAt, { ...held, pose: S.fPose, mood: "smirk", gaze: gz([[0, [1.3, 0]], [C.year + 6, [-1.2, 0.2]], [C.ended - 4, [1.3, 0]]], 4, alive ? F : G) })}
              {Math.abs(tx) < 30 ? (
                <>
                  <Stand at={[tx, 0, 2.9]} h={ty + 0.05} />
                  <Stand at={[tx, 0, -3.4]} h={ty + 0.05} />
                  {alive ? null : <Tape pts={tape} />}
                </>
              ) : null}
              {alive && F < U0 + 13 ? (
                <>
                  <Tape pts={fl(S.chest, S.fAt[2], 0)} h={0.045} color="#B4AEA2" />
                  <Tape pts={fl(S.sChest, S.sAt[2], 2)} h={0.045} color="#B4AEA2" />
                </>
              ) : null}
              <StreaksL scroll={S.scroll} v={alive ? V_CITY * live : v(G)} k={alive ? 0.5 * live : 0.5 * S.k * (v(G) / V_CITY)} seed="c" />
            </>,
            { start: 0.9 },
            { flash: photo ? 0 : 0.5 * hit(T, 3), flashColor: "#FFFFFF" },
          )}
        </div>
      </AbsoluteFill>
    );
  };

  // ============================================================ THE REMATCH: a desert highway, the tape again, the same result
  const again = () => {
    const T = C.tied - 1;
    const stop0 = T + 7;
    // flat out, slow motion through the tape, back up to speed, then they ease to a stop
    const v = (f: number) => V_CITY * (1 - 0.82 * e5((f - (T - 10)) / 6) + 0.82 * e5((f - (T + 2)) / 4)) * (1 - e5((f - stop0) / 15));
    const f0 = C.again - 40;
    const st = (g: number) => {
      const scroll = 300 + integ(f0, g, v);
      const ph = g + integ(C.again, g, (f) => v(f) / V_CITY - 1); // (the same stride as the end of 1967)
      const k = 1 - e5((g - (stop0 + 3)) / 13);
      const fPose = mixP(STAND, flashRun(ph), k);
      const sPose = mixP(STAND, runSide((ph * 2 * Math.PI) / 8 + 0.7, { lean: 20, amp: 50 }), k);
      const cF = heroJoints("flash", fPose).chest;
      const cS = heroJoints("superman", sPose).chest;
      const fAt: V3 = [0.4, plant("flash", fPose), 0.6];
      const sAt: V3 = [0.4 + cF[0] - cS[0] - 1.8 * e5((g - (stop0 + 2)) / 14), plant("superman", sPose), -1.6 + 0.8 * e5((g - (stop0 + 2)) / 14)];
      return { scroll, k, fPose, sPose, fAt, sAt, chest: [fAt[0] + cF[0] + 0.2, fAt[1] + cF[1]] as [number, number], sChest: [sAt[0] + cS[0] + 0.2, sAt[1] + cS[1]] as [number, number] };
    };
    const S = st(F);
    const ST = st(T);
    const tx = ST.scroll + ST.chest[0] - S.scroll;
    const ty = ST.chest[1];
    const NEAR: V3 = [tx, ty, 4.8];
    const FAR: V3 = [tx, ty, -3.4];
    const push = Math.max(0, S.chest[0] - tx);
    const torn = F >= T + 3;
    // once it tears, a length of it streams from each chest for a moment
    const gone = 1 - clamp01((F - T - 3) / 11);
    const fl = (c: [number, number], z: number, seed: number): V3[] => [[c[0], c[1], z + 0.02], [c[0] - 0.4 * gone, c[1] + 0.07 * Math.sin(F * 1.9 + seed) - 0.1 * (1 - gone), z + 0.25], [c[0] - 0.85 * gone, c[1] - 0.1 + 0.12 * Math.sin(F * 1.7 + seed + 1) - 0.3 * (1 - gone), z + 0.4]];
    const tTurn = stop0 + 14;
    const stopped = e5((F - (stop0 + 6)) / 8);
    // the Flash turns to us and shrugs; Superman throws a hand up at the tape, then lets it drop
    const shrug = e5((F - (tTurn + 1)) / 5) * (1 - 0.25 * bump(tTurn + 9, 3, 6));
    const fPose: Pose = F < tTurn ? S.fPose : { view: 0, armR: [lerp(14, 34, shrug), lerp(20, 122, shrug)], armL: [-lerp(14, 34, shrug), -lerp(20, 122, shrug)], legR: [8, 2], legL: [-8, -2], head: -3 * shrug, lean: -2 * shrug };
    const up = e5((F - (stop0 + 8)) / 5);
    const drop = e5((F - (tTurn + 4)) / 6);
    const sPose: Pose = { ...S.sPose, armR: [lerp(lerp(S.sPose.armR?.[0] ?? 0, 150, up), 4, drop), lerp(lerp(S.sPose.armR?.[1] ?? 0, 166, up), 22, drop)], lean: lerp(S.sPose.lean ?? 0, 7, drop), head: lerp(lerp(S.sPose.head ?? 0, -8, up), 10, drop) };
    const cam = orbCam(F, [
      ...RUN_ON,
      { f: C.raced + 8, at: [0.2, 2.25, 0], yaw: -18, dist: 5.6, h: 0, fov: 46 },
      { f: T, at: [0.7, 2.15, -0.4], yaw: -26, dist: 5.6, h: 0.15, fov: 46 },
      { f: T + 12, at: [0.2, 2.2, -0.3], yaw: -20, dist: 6.2, h: 0.1, fov: 46 },
      { f: C.chase - 4, at: [-0.3, 2.3, -0.2], yaw: -8, dist: 6.7, h: 0.05, fov: 46 },
      { f: C.chase + FADE, at: [0.3, 7.2, -0.2], yaw: -14, dist: 6.0, h: -3.2, fov: 46 },
    ]);
    return road(
      "desert",
      cam,
      [0.2, 1.8, 0],
      S.scroll,
      <>
        {man("superman", S.sAt, { pose: sPose, mood: "angry", expr: F < stop0 || F >= stop0 + 9 ? "grit" : undefined, wind: 0.15 + 0.85 * S.k, gaze: gz([[0, [1.3, 0]], [stop0 + 6, [1.4, 0.2]]]), brow: -0.6 * stopped, blink: blinkAt(stop0 + 4) })}
        {man("flash", S.fAt, { pose: fPose, sx: turnSx(tTurn), mood: "smirk", expr: F >= tTurn + 2 ? "grin" : undefined, gaze: gz([[0, [1.3, 0]], [T + 4, [0.6, -0.3]], [tTurn, [1.0, 0.1]]]), brow: 0.7 * shrug, blink: blinkAt(tTurn - 2) })}
        {!torn && Math.abs(tx) < 30 ? <Tape pts={push > 0 ? [NEAR, [tx + push, ty, S.fAt[2]], [tx + push, ty, S.sAt[2]], FAR] : [NEAR, FAR]} /> : null}
        {Math.abs(tx) < 30 ? (
          <>
            <Stand at={[tx, 0, 4.8]} h={ty + 0.05} />
            <Stand at={[tx, 0, -3.4]} h={ty + 0.05} />
          </>
        ) : null}
        {torn && F < T + 13 ? (
          <>
            <Tape pts={fl(S.chest, S.fAt[2], 0)} h={0.045} color="#B4AEA2" />
            <Tape pts={fl(S.sChest, S.sAt[2], 2)} h={0.045} color="#B4AEA2" />
          </>
        ) : null}
        <DustCloud frame={F} start={stop0 + 2} at={[S.fAt[0] + 0.5, 0, 0.7]} size={0.9} life={24} color="#D8BC94" seed="d1" />
        <DustCloud frame={F} start={stop0 + 4} at={[S.sAt[0] + 0.6, 0, S.sAt[2] + 0.1]} size={1.0} life={24} color="#D8BC94" seed="d2" />
        <StreaksL scroll={S.scroll} v={v(F)} k={0.5 * (v(F) / V_CITY)} seed="d" />
      </>,
    );
  };

  // ============================================================ THE CHASE: the storm. He runs at the thing that can kill him; Superman comes after him
  const chase = () => {
    const scroll = 500 + V_STORM * (F - C.chase);
    const fPose = flashRun(F);
    const fAt = add3(FLASH_AT, [0, plant("flash", fPose), 0]);
    // Superman drops in from behind and above, and draws level
    const u = e5((F - (C.chased - 24)) / 36);
    const sAt = mix3([-10, 5.2, -0.5], add3(supDuo(F), SUP_OFF), u);
    const cam = orbCam(F, [
      { f: C.chase, at: [1.8, 7.6, 0], yaw: -26, dist: 6.0, h: -3.2, fov: 46 },
      { f: C.chase + FADE + 2, at: [1.8, 7.3, 0], yaw: -26, dist: 6.0, h: -3.1, fov: 46 },
      { f: C.ran - 4, at: [0.8, 2.45, 0.3], yaw: -28, dist: 5.2, h: -0.4, fov: 46 },
      { f: C.kill - 4, at: [1.7, 3.2, 0], yaw: -34, dist: 8.0, h: -1.2, roll: -3, fov: 40 },
      { f: C.kill + 12, at: [1.8, 3.3, 0], yaw: -35, dist: 8.2, h: -1.3, roll: -3, fov: 38 },
      { f: C.chased - 4, at: [0.2, 3.1, 0], yaw: -24, dist: 6.0, h: -0.9, roll: -4, fov: 46 },
      REMIND_CAM[0],
    ]);
    const far = e5((F - (C.ran - 4)) / 30) * (1 - e5((F - (C.kill + 12)) / 30));
    return road(
      "storm",
      cam,
      mix3(add3(FLASH_AT, [0.4, 2.2, 0]), [40, 10, -60], 0.5 * far),
      scroll,
      <>
        {F >= C.chased - 26 ? man("superman", sAt, { rot: SUP_ROT, pose: FLY.punch, mood: "angry", expr: "grit", wind: 0.25, gaze: gz([[0, [1.2, -0.5]]]) }) : null}
        {trail(fAt)}
        {man("flash", fAt, { pose: fPose, mood: "angry", expr: F >= C.kill - 6 && F < C.chased ? "grit" : undefined, gaze: gz([[0, [1.3, 0.1]]]), brow: -0.4 })}
        <StreaksL scroll={scroll} v={V_STORM} color="#F4E4FF" k={0.55} />
      </>,
      { bolts: far },
      {},
    );
  };

  // ============================================================ THE REMINDER: close on the two of them. Superman, pleased with himself, counts his wins
  const remind = () => {
    const scroll = 500 + V_STORM * (F - C.chase);
    const fPose = flashRun(F);
    const fAt = add3(FLASH_AT, [0, plant("flash", fPose), 0]);
    const tJab = C.won - 2;
    // his free hand comes up, then taps his own chest on "won"
    const up = e5((F - (C.reminded - 3)) / 7);
    const jab = bump(tJab, 3, 5) + 0.7 * bump(tJab + 10, 3, 5);
    const sPose: Pose = { ...FLY.punch, armR: [lerp(171, 150, up), lerp(177, 168, up)], armL: [lerp(-26, 30 - 8 * jab, up), lerp(-38, 136 + 14 * jab, up)], head: lerp(-42, -34, e5((F - C.remind) / 10)) };
    const cam = orbCam(F, [
      ...REMIND_CAM,
    ]);
    return road(
      "storm",
      cam,
      [0.5, 3.1, -0.2],
      scroll,
      <>
        {man("superman", add3(supDuo(F), SUP_OFF), { rot: SUP_ROT, pose: sPose, mood: "smirk", expr: says(4, C.remind, C.line) ? "grin" : undefined, wind: 0.25, gaze: gz([[0, [1.0, -1.0]]]), brow: 0.5 * up, blink: blinkAt(C.reminded + 6, C.won + 14) })}
        {trail(fAt)}
        {man("flash", fAt, { pose: { ...fPose, head: (fPose.head ?? 0) - 10 * e5((F - (C.won + 8)) / 8) }, mood: F < C.won + 10 ? "neutral" : "smirk", gaze: gz([[0, [1.3, 0]], [C.won + 6, [-0.7, 1.2]]]), blink: blinkAt(C.won + 3), brow: 0.4 * e5((F - (C.won + 8)) / 6) })}
        <StreaksL scroll={scroll} v={V_STORM} color="#F4E4FF" k={0.55} />
      </>,
      {},
      {},
    );
  };

  // ============================================================ THE LINE: his face, turned to us. Five words
  const W_THOSE = WF(5, "those");
  const W_FOR = WF(5, "for");
  const W_CLARK = WF(5, "clark");
  const supNear = (f: number): V3 => {
    const d = e5((f - C.line) / 30) * (1 - e5((f - (C.left + 3)) / 14));
    return add3(add3(supDuo(f), SUP_OFF), [-0.7 * d, 0.55 * d, 0]);
  };
  const LINE_FACE: V3 = (() => {
    const b = flashRun(0);
    const q = heroJoints("flash", b).head(0.05, 0.3);
    return [FLASH_AT[0] + q[0], plant("flash", b) + q[1], FLASH_AT[2]];
  })();
  const line = () => {
    const scroll = 500 + V_STORM * (F - C.chase);
    // he keeps running, side on; he looks up at the man over his shoulder to say it, then back at the road
    const run = flashRun(F);
    const lookUp = e5((F - (C.line + 2)) / 8) * (1 - e5((F - (W_CLARK + 10)) / 8));
    const pose = { ...run, head: (run.head ?? 0) - 16 * lookUp };
    const fAt = add3(FLASH_AT, [0, plant("flash", run), 0]);
    const face = LINE_FACE;
    const base = flashRun(0);
    const hd = heroJoints("flash", base).head(0.05, 0.3);
    const cam = orbCam(F, [
      REMIND_CAM[REMIND_CAM.length - 1],
      { f: C.line + 26, at: add3(face, [-0.12, 0.0, 0]), yaw: -16, dist: 2.75, h: -0.15, roll: -2, fov: 44 },
      { f: W_THOSE, at: add3(face, [-0.03, -0.01, 0]), yaw: -11, dist: 2.5, h: -0.12, roll: -1, fov: 44 },
      { f: C.left, at: add3(face, [-0.03, -0.01, 0]), yaw: -7, dist: 2.35, h: -0.1, roll: 0, fov: 44 },
    ]);
    // this close, each stride would throw his head up and down the frame: the camera rides most of it with him
    const now = heroJoints("flash", run).head(0.05, 0.3);
    const rk = 0.8 * e5((F - C.line) / 26);
    const ride: V3 = [rk * (now[0] - hd[0]), rk * (fAt[1] + now[1] - face[1]), 0];
    cam.position = add3(cam.position as V3, ride);
    cam.lookAt = add3(cam.lookAt as V3, ride);
    const mj = heroJoints("flash", pose).head(0.2, 0.09);
    const mouth = project(cam, [fAt[0] + mj[0], fAt[1] + mj[1], fAt[2]], w, h);
    const sp = "\u00A0";
    const hide = (txt: string, from: number) => (F >= from ? txt : sp.repeat(txt.length));
    return (
      <>
        {road(
          "storm",
          cam,
          face,
          scroll,
          <>
            {man("superman", supNear(F), { rot: SUP_ROT, pose: { ...FLY.punch, armR: [150, 168], armL: [30, 136], head: -34 }, mood: F < W_CLARK + 4 ? "smirk" : "wide", wind: 0.25, gaze: gz([[0, [1.0, -1.0]]]), brow: F < W_CLARK + 4 ? 0.5 : 0.9, blink: blinkAt(W_CLARK + 8) })}
            {trail(fAt)}
            {man("flash", fAt, { pose, mood: "smirk", expr: says(5, W_THOSE, C.left - 5) ? "grin" : undefined, gaze: gz([[C.line, [1.3, 0]], [C.line + 2, [-0.6, 1.2]], [W_CLARK + 10, [1.3, 0]]]), blink: blinkAt(C.said - 4, W_CLARK + 8), brow: 0.5 * bump(W_CLARK, 3, 12) })}
            <StreaksL scroll={scroll} v={V_STORM} color="#F4E4FF" k={0.5} seed="l" />
          </>,
          {},
          {},
        )}
        {thumb || layer ? null : <SpeechBubble lines={[hide("THOSE", W_THOSE) + " " + hide("WERE", WF(5, "were")), hide("FOR", W_FOR) + " " + hide("CHARITY,", WF(5, "charity")), hide("CLARK.", W_CLARK)]} x={0.66 * w} y={0.2 * h} tailTo={[mouth[0] + 0.065 * w, mouth[1] - 0.012 * h]} start={W_THOSE - 2} end={C.left} size={76} />}
      </>
    );
  };

  // ============================================================ LEFT BEHIND, the question, and Superman going after him again: the last frame is the first
  const after = () => {
    const tGo = C.left + 3;
    const tSet = C.still - 26; // he sets himself
    const tOff = C.still - 14; // and goes
    // the world: flat out, slowing as Superman gives up, creeping while he wonders, flat out again
    const v = (f: number) => lerp(lerp(V_STORM, 0.22, e5((f - (tGo + 5)) / 34)), V_STORM, e5((f - tOff) / 24));
    const scroll = -integ(F, C.end, v);
    // --- the Flash: he digs in for three frames, and is gone; at the end Superman finds him again
    const gone = F >= tGo;
    const back = e5((F - (C.end - 44)) / 42);
    // the storm's glare drops while he comes back through it (it would wash his face out), and is back for the loop
    const dim = e5((F - (C.end - 32)) / 8) * (1 - e5((F - (C.end - 10)) / 8));
    const waits = F >= C.end - 46; // he has turned round and is running backwards, waiting
    const fPose = waits ? backRun(F - C.end) : F < tGo ? { ...flashRun(F), lean: 17 + 14 * e5((F - C.left) / 3) } : flashRun(F);
    const fx = F < tGo ? 0 : F < C.end - 46 ? 0.55 * (F - tGo + 1) ** 2.1 : 3.4 * (1 - back);
    const fAt: V3 = [FLASH_AT[0] + fx, plant("flash", fPose), FLASH_AT[2]];
    const showFlash = F < tGo + 8 || F >= C.end - 46;
    // --- Superman: knocked back by the blast, slows, hangs in the air upright, then throws himself after him
    const slow = e5((F - (tGo + 6)) / 26);
    const set = bump(tSet, 8, 6);
    const uOff = clamp01((F - tOff) / (C.end - tOff));
    const off = e5(uOff);
    const HOV: V3 = [-1.0, 1.25, -0.5];
    const hovAt: V3 = [HOV[0] - 0.35 * set, HOV[1] + 0.08 * Math.sin(F / 7) - 0.1 * set, HOV[2]];
    const knocked: V3 = add3(supNear(F), [-0.9 * bump(tGo, 4, 14), 0.2 * bump(tGo, 4, 14), 0]);
    // until he goes: where the blast, the slowing and the hover put him
    const poseA = mixP(FLY.punch, FLY.hover, slow);
    const at0 = mix3(knocked, hovAt, slow);
    const rot0 = lerp(SUP_ROT, -0.16 + 0.14 * set, slow);
    // the wake turns him right over, backwards, about his chest
    const tumU = e5((F - (tGo + 1)) / 24);
    const rotA = rot0 + (tumU < 1 ? 2 * Math.PI * tumU : 0);
    const ch = heroJoints("superman", poseA).chest;
    const turn = (r: number): V3 => [ch[0] * Math.cos(r) - ch[1] * Math.sin(r), ch[0] * Math.sin(r) + ch[1] * Math.cos(r), 0];
    const atA: V3 = [at0[0] + turn(rot0)[0] - turn(rotA)[0], at0[1] + turn(rot0)[1] - turn(rotA)[1], at0[2]];
    // the photo finish from 1967, blown past him on the wind: in from ahead, a moment in front of him, away over his head
    const pIn = C.easy - 10;
    const pOut = C.still - 36;
    const pu = e5((F - pIn) / 14);
    const po = e5((F - pOut) / 16);
    const px = lerp(lerp(1.3, 0.71, pu), -0.35, po);
    const py = lerp(0.3, 0.37, pu) - 0.42 * e5(((F - pOut) / 16) * 2.2);
    // going: he tips forward into flight while his head travels straight to where the Short began
    const rot = lerp(rotA, SUP_ROT, off);
    const sPose = mixP(poseA, FLY.punch, off);
    const H = mix3(supHead(atA, rotA, poseA), supHead(supHook(0), SUP_ROT, FLY.punch), off);
    const hl = heroJoints("superman", sPose).head(0.06, 0.26);
    const sAt: V3 = [H[0] - (hl[0] * Math.cos(rot) - hl[1] * Math.sin(rot)), H[1] - (hl[0] * Math.sin(rot) + hl[1] * Math.cos(rot)), H[2]];
    const up = slow * (1 - off);
    const head = supHead(sAt, rot, sPose);
    const hv = supHead([HOV[0], HOV[1], HOV[2]], -0.16, FLY.hover);
    const HOVC: Orb = { f: tSet, at: add3(hv, [0.4, -0.95, 0.5]), yaw: -19, dist: 4.3, h: -0.45, roll: -3, fov: 46 };
    const hA = supHead(atA, rotA, poseA);
    const rideK = 0.85 * e5((F - (C.behind + 4)) / 10) * (1 - off);
    const ride: V3 = [rideK * (hA[0] - hv[0]), rideK * (hA[1] - hv[1]), 0];
    // the last move: he and the camera travel together, on the same curve, back to the first frame
    const cam =
      F >= tOff
        ? orbCam(uOff, [{ ...HOVC, f: 0 }, { ...HOOK_CAM, f: 1 }])
        : orbCam(F, [
            { f: C.left, at: add3(LINE_FACE, [-0.03, -0.01, 0]), yaw: -7, dist: 2.35, h: -0.1, roll: 0, fov: 44 },
            { f: tGo + 16, at: [-1.0, 3.0, 0], yaw: -28, dist: 9.0, h: -0.6, roll: -3, fov: 46 },
            { f: C.ask + 4, at: add3(hv, [0.25, -0.15, 0.5]), yaw: -14, dist: 3.3, h: -0.2, roll: -2, fov: 45 },
            { f: C.ask + 24, at: add3(hv, [0.35, -0.9, 0.5]), yaw: -18, dist: 4.5, h: -0.4, roll: -2, fov: 46 },
            HOVC,
          ]);
    cam.position = add3(cam.position as V3, ride);
    cam.lookAt = add3(cam.lookAt as V3, ride);
    // the streak he leaves: a bolt from where he was to where he is, then a light going away down the road
    const streak = gone && F < tGo + 16;
    const away = Math.min(170, 26 * (F - tGo));
    return (
      <>
        {road(
          "storm",
          cam,
          F < C.behind ? add3(FLASH_AT, [0.4, 2.2, 0]) : head,
          scroll,
          <>
            {man("superman", sAt, { rot, pose: sPose, mood: F < tGo ? "smirk" : F < tSet + 3 ? "wide" : "angry", expr: F >= tSet + 3 ? "grit" : F >= tGo + 2 && F < tGo + 26 ? "shout" : undefined, wind: lerp(0.25, 0.05, up), gaze: gz([[C.left, [1.0, -1.0]], [tGo, [1.6, -0.1]], [pIn + 6, [1.5, 0.5]], [pOut + 3, [0.5, 1.3]], [tSet, [1.6, 0.1]], [C.end - 14, [1.2, -0.2]]]), blink: blinkAt(tGo + 18, C.ask + 10, C.easy + 20, tSet - 2), brow: 0.8 * bump(tGo + 2, 3, 30) - 0.7 * e5((F - tSet) / 5) })}
            {showFlash ? trail(fAt, F < tGo ? 1 + 0.6 * e5((F - C.left) / 3) : back, "tr", waits) : null}
            {showFlash ? man("flash", fAt, { pose: fPose, facing: waits ? -1 : 1, mood: "smirk", gaze: waits ? [0.9, 0.8] : gz([[C.left, [1.3, 0]]]) }) : null}
            {streak ? <GlowBolt from={add3(FLASH_AT, [0, 1.5, 0])} to={add3(FLASH_AT, [Math.max(1, away), 1.5, 0])} seed={`go${Math.floor(F / 2)}`} radius={0.16 * (1 - (F - tGo) / 16)} color="#FFE24A" power={3} jag={0.012} segments={12} taper={false} /> : null}
            {gone && F < C.ask + 20 ? <Flare at={[FLASH_AT[0] + 60 + 3 * (F - tGo), 1.4, FLASH_AT[2]]} size={7 * (1 - e5((F - tGo - 10) / 50)) + 1} color="#FFE880" power={3} k={1 - e5((F - (C.ask - 6)) / 24)} /> : null}
            <FloorRing frame={F} start={tGo} at={[FLASH_AT[0], 0.02, FLASH_AT[2]]} size={6} life={14} color="#FFE8A0" />
            <DustCloud frame={F} start={tGo} at={[FLASH_AT[0], 0, FLASH_AT[2]]} size={1.4} life={26} color="#8A7890" seed="go" />
            <StreaksL scroll={scroll} v={v(F)} color="#F4E4FF" k={0.55 * (v(F) / V_STORM)} seed="a" />
          </>,
          { vortex: 1 - 0.9 * dim },
          { flash: 0.3 * hit(tGo, 4), flashColor: "#FFE9A8" },
        )}
        {!thumb && F >= pIn && F < pOut + 18 ? <AbsoluteFill style={{ transform: `translate(${(px - 0.5) * w}px, ${(py - 0.5) * h}px) rotate(${7 + 4 * Math.sin(F / 5)}deg) scale(0.4)` }}>{first(true)}</AbsoluteFill> : null}
      </>
    );
  };

  // a change of place or time is camera travel into a shape both shots share (his suit, the same run, the sky);
  // inside the same moment the camera moves and never cuts (the storm shots hand one camera on)
  type Via = "fade";
  const shots: { from: number; via?: Via; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.first, via: "fade", render: () => first() }, // Superman's face in the storm becomes his face at the 1967 start line
    { from: C.again + 4, via: "fade", render: again }, // the photograph comes back to life; the city turns into the desert round them
    { from: C.chase, via: "fade", render: chase }, // up into the sky, down out of the storm's sky
    { from: C.remind, render: remind },
    { from: C.line, render: line },
    { from: C.left, render: after },
  ];
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
  return (
    <AbsoluteFill style={{ background: layer === "caps" ? undefined : "#000000", fontFamily: COMIC_FONT }}>
      {layer === "caps" ? null : only !== undefined ? <AbsoluteFill style={{ overflow: "hidden" }}>{shots[only].render()}</AbsoluteFill> : shots.map((s, i) => {
        const next = shots[i + 1];
        const to = next ? next.from + (next.via ? FADE : 0) : C.end + 30;
        if (F < s.from || F >= to) return null;
        const op = s.via && F < s.from + FADE ? ease((F - s.from) / FADE) : 1;
        return (
          <AbsoluteFill key={i} style={{ opacity: op, overflow: "hidden" }}>
            {s.render()}
          </AbsoluteFill>
        );
      })}
      {/* the voice, word by word; not while the bubble is saying the same words */}
      {thumb || (layer && layer !== "caps") ? null : <WordCaps mute={[[C.first - 4, C.first + 6], [W_THOSE - 2, C.left - 5]]} />}
      {thumb && thumb !== "none" ? thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * 0.5} y={h * (ty + [0, 0.12][i % 2])} start={-40} size={Math.min([150, 260][i % 2], (w * 0.84) / (0.5 * line.length))} rotate={-5} color={i % 2 ? GOLD : "#FFFFFF"} shadow={i % 2 ? "#C8202A" : "#0C0A12"} />) : null}
      {audio && !thumb && !layer ? <Audio src={staticFile("audio/race/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
