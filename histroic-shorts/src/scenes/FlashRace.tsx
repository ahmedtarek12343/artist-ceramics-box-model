import React from "react";
import { AbsoluteFill, Audio, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Pose } from "../characters/Figure";
import { Hero, heroJoints, HeroProps, HeroWho } from "../characters/Hero";
import { Casts, CineStage } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { V3 } from "../comic3d/InkTube";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { boilStep, lerp, onTwos } from "../comic3d/timing";
import timeline from "../data/race.timeline.json";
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
/** Where the start line is on the avenue, in metres run. */
const START_X = 0;

export const FlashRace: React.FC<{ audio?: boolean; thumb?: string; at?: number }> = ({ audio = true, thumb, at }) => {
  const liveFrame = useCurrentFrame();
  const F = at ?? (thumb ? 0 : liveFrame);
  const { fps, width: w, height: h } = useVideoConfig();
  const f2 = onTwos(F);
  const boil = boilStep(F);
  const HR = (who: HeroWho, p: Partial<HeroProps> = {}) => <Hero who={who} frame={f2} fps={fps} boil={boil} shadow={false} name={who} glow={0} {...p} />;
  /** A card standing in the set (casts a real shadow). `rot` turns it in its own plane (a flying figure is a standing one turned). */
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
  const blinkAt = (...ts: number[]) => Math.max(0, ...ts.map((t) => (F >= t && F < t + 4 ? [0.5, 1, 1, 0.5][F - t] : 0)));
  /** 0 → 1 → 0: rises fast, settles slowly. */
  const bump = (t: number, up = 3, down = 10) => (F < t ? 0 : F < t + up ? e5((F - t) / up) : 1 - e5((F - t - up) / down));
  const hit = (t: number, tau = 4) => (F >= t ? Math.exp(-(F - t) / tau) : 0);

  const LOOK: Record<RaceLook, { sky: string; tint: string; fog: string; fogD: [number, number]; exposure: number; bloom: number; rim?: string }> = {
    city: { sky: "#8CB8F0", tint: "#FFF8EC", fog: "#CFE0F6", fogD: [120, 620], exposure: 1.0, bloom: 0.3 },
    desert: { sky: "#9CC4F4", tint: "#FFF2DC", fog: "#F2DCC0", fogD: [110, 560], exposure: 1.0, bloom: 0.3 },
    storm: { sky: "#1A1438", tint: "#E6DAF4", fog: "#6A4A78", fogD: [70, 460], exposure: 1.08, bloom: 0.85, rim: "#FFB070" },
  };
  /** One shot on the road: the world at `scroll` metres, the cast and effects in front of it. */
  const road = (look: RaceLook, cam: CameraShot, focus: V3, scroll: number, kids: React.ReactNode, world: Partial<React.ComponentProps<typeof RaceWorld>> = {}, extra: Record<string, unknown> = {}) => {
    const L = LOOK[look];
    return (
      <CineStage sky={L.sky} look="lit" cardLight={{ tint: L.tint, ...(L.rim ? { rim: L.rim, rimDir: [1, 0.3, 0.2] as V3, rimK: 0.9 } : {}) }} exposure={L.exposure} bloom={L.bloom} bloomRadius={0.75} saturation={1.2} contrast={0.3} camera={cam} overscan={1.03} fog={L.fogD} fogColor={L.fog} lens={{ focus: dist3(cam.position as V3, focus), blur: 3.5, k: 1.0, far: 0.1 }} {...extra}>
        <RaceWorld look={look} scroll={scroll} frame={F} {...world} />
        {kids}
      </CineStage>
    );
  };
  /** The lightning that trails the Flash when he runs flat out: bolts streaming back from his shoulders and heels. */
  const trail = (at: V3, k = 1, seed = "tr") => {
    const two = Math.floor(F / 2);
    return (
      <>
        {[0, 1, 2, 3].map((i) => {
          const y0 = [2.25, 1.55, 0.95, 0.4][i];
          const len = (2.4 + 1.6 * ((two * 7 + i * 3) % 5) / 5) * k;
          return <GlowBolt key={i} from={add3(at, [-0.25, y0, -0.02 - 0.01 * i])} to={add3(at, [-0.25 - len, y0 + 0.5 * (((two + i) % 3) - 1), -0.02])} seed={`${seed}${two}-${i}`} radius={0.045} color={i % 2 ? "#FFF2A0" : "#FFD21E"} power={2.6} jag={0.1} segments={7} />;
        })}
      </>
    );
  };

  // ============================================================ THE HOOK: the storm. Superman flying flat out to stay with him
  const FLASH_AT: V3 = [0.25, 0, 0.45];
  const hook = () => {
    const t = F;
    const scroll = V_STORM * t;
    // the Flash: an easy six-frame stride, eyes ahead; at "until" he looks up at the man over his shoulder
    const fPose = runSide((t * 2 * Math.PI) / 6);
    const fy = plant("flash", fPose);
    const look = e5((t - (C.until - 4)) / 8);
    // Superman: flying, one fist ahead, falling a little behind and clawing it back
    const strain = Math.sin(t / 9) * 0.5 + 0.5;
    const sAt: V3 = [-2.6 - 0.22 * strain + 0.3 * e5((t - C.keep) / 20), 2.75 + 0.06 * Math.sin(t / 5), -0.5];
    const cam = orbCam(t, [
      { f: 0, at: [0.45, 3.0, 0], yaw: -20, dist: 5.0, h: -0.8, roll: -4, fov: 46 },
      { f: C.until - 6, at: [0.5, 2.95, 0], yaw: -18, dist: 4.6, h: -0.7, roll: -3, fov: 46 },
      { f: C.shut + 6, at: [0.6, 2.72, 0], yaw: -16, dist: 3.9, h: -0.55, roll: -2, fov: 45 },
      { f: C.first + FADE, at: [0.6, 2.7, 0], yaw: -15, dist: 3.7, h: -0.5, roll: -2, fov: 45 },
    ]);
    const bolt = hit(18, 5) + hit(C.five + 4, 6);
    return road(
      "storm",
      cam,
      add3(FLASH_AT, [0.4, 2.7, 0]),
      scroll,
      <>
        {man("superman", sAt, { rot: -1.2, pose: FLY.punch, mood: t < C.shut ? "angry" : "wide", expr: t < C.shut ? "grit" : undefined, wind: 0.25, gaze: gz([[0, [1.2, -0.2]], [C.until, [0.9, -0.9]]]), blink: blinkAt(C.shut + 3) })}
        {trail(add3(FLASH_AT, [0, fy, 0]))}
        {man("flash", add3(FLASH_AT, [0, fy, 0]), { pose: { ...fPose, head: (fPose.head ?? 0) - 16 * look }, mood: t < C.until ? "neutral" : "smirk", expr: t >= C.shut + 2 && t < C.five + 10 ? "grin" : undefined, gaze: gz([[0, [1.3, 0]], [C.until - 2, [-0.6, 1.2]]]), blink: blinkAt(C.until - 5) })}
        <Streaks scroll={scroll} v={V_STORM} color="#F4E4FF" k={0.55} />
      </>,
      {},
      { flash: 0.5 * bolt, flashColor: "#E8DCFF" },
    );
  };

  // ============================================================ 1967: the charity race. The start outside the United Nations, then flat out down the avenue
  const first = () => {
    const t = F - C.first;
    const go = C.race + 8 - C.first;
    // metres run: nothing until the gun, then up to speed in half a second
    const run = Math.max(0, t - go);
    const scroll = V_CITY * (run - 9 * (1 - Math.exp(-run / 9)));
    const k = clamp01(run / 7);
    const READY: Pose = { view: 1, lean: 24, head: -18, armR: [-34, 44], armL: [38, 118], legR: [30, -6], legL: [-26, -50], footL: 30 };
    const mixP = (a: Pose, b: Pose, u: number): Pose => {
      const m = (x?: number, y?: number) => lerp(x ?? 0, y ?? 0, u);
      const m2 = (x?: [number, number], y?: [number, number]): [number, number] => [m(x?.[0], y?.[0]), m(x?.[1], y?.[1])];
      return { view: 1, lean: m(a.lean, b.lean), head: m(a.head, b.head), armR: m2(a.armR, b.armR), armL: m2(a.armL, b.armL), legR: m2(a.legR, b.legR), legL: m2(a.legL, b.legL), footR: m(a.footR, b.footR), footL: m(a.footL, b.footL) };
    };
    // the dip before the gun: both sink a little, then drive out
    const dip = bump(C.first + go - 6, 5, 4);
    const fPose = k > 0 ? mixP(READY, runSide((run * 2 * Math.PI) / 6), e5(k)) : { ...READY, lean: 24 + 8 * dip };
    const sPose = k > 0 ? mixP(READY, runSide((run * 2 * Math.PI) / 8 + 1.3, { lean: 20, amp: 50 }), e5(k)) : { ...READY, lean: 24 + 8 * dip };
    // (no lightning behind him here: this is the Flash running for charity)
    const fAt: V3 = [0.4, plant("flash", fPose), 0.6];
    const sAt: V3 = [-1.05, plant("superman", sPose), -0.7];
    const cam = orbCam(F, [
      { f: C.first, at: [-0.45, 3.2, 0], yaw: -14, dist: 11.5, h: -0.4, fov: 46 },
      { f: C.first + go - 2, at: [-0.45, 2.2, 0], yaw: -8, dist: 8.6, h: 0.1, fov: 46 },
      { f: C.year, at: [-0.1, 1.9, 0], yaw: 8, dist: 7.4, h: 0.1, fov: 46 },
      { f: C.again, at: [-0.05, 1.9, 0], yaw: 16, dist: 7.0, h: 0.1, fov: 46 },
    ]);
    return road(
      "city",
      cam,
      [0, 1.8, 0],
      scroll,
      <>
        {man("superman", sAt, { pose: sPose, mood: "angry", expr: k > 0.5 ? "grit" : undefined, wind: 0.2 + 0.8 * k, gaze: gz([[0, [1.3, 0]]]) })}
        {man("flash", fAt, { pose: fPose, mood: "smirk", gaze: gz([[0, [1.3, 0]], [C.year + 10, [-1.2, 0.2]]]) })}
        <Streaks scroll={scroll} v={V_CITY * k} k={0.5 * k} seed="c" />
      </>,
      { start: START_X + 0.9 },
    );
  };

  type Via = "fade";
  const shots: { from: number; via?: Via; render: () => React.ReactNode }[] = [
    { from: 0, render: hook },
    { from: C.first, via: "fade", render: first },
  ];
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
  return (
    <AbsoluteFill style={{ background: "#000000", fontFamily: COMIC_FONT }}>
      {shots.map((s, i) => {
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
      {thumb ? null : <WordCaps />}
      {thumb && thumb !== "none" ? thumb.split("|").map((line, i) => <ActionWord key={i} text={line} x={w * 0.5} y={h * [0.655, 0.775][i % 2]} start={-40} size={Math.min([150, 260][i % 2], (w * 0.84) / (0.5 * line.length))} rotate={-5} color={i % 2 ? GOLD : "#FFFFFF"} shadow={i % 2 ? "#C8202A" : "#0C0A12"} />) : null}
      {audio && !thumb ? <Audio src={staticFile("audio/race/mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
