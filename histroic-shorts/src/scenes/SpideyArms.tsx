import React from "react";
import * as THREE from "three";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Pose } from "../characters/Figure";
import { Hero, heroJoints, HeroProps, HeroWho } from "../characters/Hero";
import { Casts, CineStage } from "../comic3d/CineStage";
import { CameraShot } from "../comic3d/ComicStage";
import { V3 } from "../comic3d/InkTube";
import { COMIC_FONT } from "../comic3d/overlays/fonts";
import { boilStep, lerp, onTwos } from "../comic3d/timing";
import LAY from "../data/arms.layout.json";
import timeline from "../data/arms.timeline.json";

// "Spider-Man once drank a formula to lose his powers, and woke up with six arms" (Amazing Spider-Man #100 to #102, 1971).
// Eleven shots in four places, built and lit in Blender (blender/arms/*.py); this file draws the cards from the same
// camera and logs that camera, the cards and the props each frame for Blender. Every beat is timed from the voice's
// cue frames, and the shot starts come from arms.layout.json (cue + offset), so a new recording re-times it all.
const C: Record<string, number> = { zero: 0, ...timeline.cues };
const FADE = 8;
const GOLD = "#FFD24A";

type ShotDef = { id: string; set: string; look: string; from: [string, number]; via?: string };
const SHOT_DEFS = LAY.shots as ShotDef[];
export const SHOT_FROM = SHOT_DEFS.map((s) => C[s.from[0]] + s.from[1]);
export const ARMS_FRAMES = C.end;

const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const e5 = (t: number) => {
  const c = clamp01(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
};
const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
type Orb = { f: number; at: V3; yaw: number; dist: number; h: number; roll?: number; fov?: number };
/** The camera between keys: orbit a point (yaw degrees round it, distance, height above it). */
const orbCam = (F: number, keys: Orb[]): CameraShot => {
  let i = 0;
  while (i < keys.length - 2 && F >= keys[i + 1].f) i++;
  const A = keys[i];
  const B = keys[Math.min(i + 1, keys.length - 1)];
  const t = B.f === A.f ? 1 : e5((F - A.f) / (B.f - A.f));
  const at: V3 = [lerp(A.at[0], B.at[0], t), lerp(A.at[1], B.at[1], t), lerp(A.at[2], B.at[2], t)];
  const yaw = (lerp(A.yaw, B.yaw, t) * Math.PI) / 180;
  const dist = lerp(A.dist, B.dist, t);
  const h = lerp(A.h, B.h, t);
  return { position: [at[0] + Math.sin(yaw) * dist, at[1] + h, at[2] + Math.cos(yaw) * dist], lookAt: at, roll: lerp(A.roll ?? 0, B.roll ?? 0, t), fov: lerp(A.fov ?? 44, B.fov ?? 44, t) };
};
type Ease = "io" | "out" | "in" | "act";
/** "act": a pose change with anticipation and overshoot (about 7 % back first, 7 % past, then settle), the cutout-acting rule. */
const back = (t: number, c1 = 1.2) => {
  const c = clamp01(t);
  const c2 = c1 * 1.525;
  return c < 0.5 ? ((2 * c) ** 2 * ((c2 + 1) * 2 * c - c2)) / 2 : ((2 * c - 2) ** 2 * ((c2 + 1) * (c * 2 - 2) + c2) + 2) / 2;
};
const ez = (t: number, e: Ease = "io") => (e === "io" ? e5(t) : e === "act" ? back(t) : e === "out" ? 1 - (1 - clamp01(t)) ** 3 : clamp01(t) ** 3);
/** One number between keys [frame, value, ease into it]. */
const track = (F: number, keys: [number, number, Ease?][]) => {
  if (F <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (F < keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], ez((F - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]), keys[i][2]));
  return keys[keys.length - 1][1];
};
const v3k = (F: number, keys: [number, V3, Ease?][]): V3 => [0, 1, 2].map((k) => track(F, keys.map(([f, v, e]) => [f, v[k], e] as [number, number, Ease?]))) as V3;
const m2 = (a: [number, number], b: [number, number], t: number): [number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** A pose between keys (arms, extra arms, legs, head, lean). Arms, head and lean anticipate and overshoot; legs and
 *  hips ease plainly (feet stay planted); the head trails the body's lean by three frames and swings past it. */
const keyed = (F: number, keys: [number, Pose, Ease?][]): Pose => {
  const p = keyedRaw(F, keys);
  const lag = (keyedRaw(F - 3, keys).lean ?? 0) - (p.lean ?? 0);
  return { ...p, head: (p.head ?? 0) + Math.max(-9, Math.min(9, lag * 0.6)) };
};
const keyedRaw = (F: number, keys: [number, Pose, Ease?][]): Pose => {
  if (F <= keys[0][0]) return keys[0][1];
  let i = 1;
  while (i < keys.length - 1 && F >= keys[i][0]) i++;
  const [fa, A] = keys[i - 1];
  const [fb, B, e] = keys[i];
  const u = F >= fb ? 1 : (F - fa) / (fb - fa);
  const t = ez(u, e ?? "act");
  const tl = ez(u, e === "act" || !e ? "io" : e); // legs, hips
  const n = (a?: number, b?: number) => lerp(a ?? 0, b ?? 0, t);
  const ex = A.extra && B.extra ? A.extra.map((x, j) => ({ ...x, w: n(x.w ?? 0.62, B.extra![j].w ?? 0.62), t: n(x.t, B.extra![j].t), armR: m2(x.armR, B.extra![j].armR, t), armL: m2(x.armL, B.extra![j].armL, t) })) : t < 0.5 ? A.extra : B.extra;
  return {
    ...A,
    ...(t >= 0.5 ? { armRFront: B.armRFront, armLFront: B.armLFront } : {}),
    lean: n(A.lean, B.lean),
    head: n(A.head, B.head),
    armR: m2(A.armR!, B.armR!, t),
    armL: m2(A.armL!, B.armL!, t),
    legR: A.legR && B.legR ? m2(A.legR, B.legR, tl) : A.legR,
    legL: A.legL && B.legL ? m2(A.legL, B.legL, tl) : A.legL,
    thighK: lerp(A.thighK ?? 1, B.thighK ?? 1, tl),
    hipY: A.hipY !== undefined && B.hipY !== undefined ? lerp(A.hipY, B.hipY, tl) : tl < 0.5 ? A.hipY : B.hipY,
    extra: ex,
  };
};
/** The face changes on the beat: [from frame, mood, expr?]; the last one started wins. */
type Face = { mood: HeroProps["mood"]; expr?: HeroProps["expr"]; take?: number; next?: number; big?: boolean };
/** The face snaps (never melts) on the beat; `take` counts frames since the change and `next` frames to the coming one,
 *  so the card can squash-pop and blink across the swap (man() does that). */
const faceAt = (F: number, keys: [number, HeroProps["mood"], HeroProps["expr"]?][]): Face => {
  let i = 0;
  for (let j = 0; j < keys.length; j++) if (F >= keys[j][0]) i = j;
  const k = keys[i];
  const nx = keys[i + 1];
  const loud = (x?: [number, HeroProps["mood"], HeroProps["expr"]?]) => !!x && (x[1] === "wide" || x[2] === "shout" || x[2] === "laugh" || x[2] === "grit");
  return { mood: k[1], expr: k[2], take: i > 0 ? F - k[0] : 99, next: nx ? nx[0] - F : 99, big: loud(k) || (nx ? nx[0] - F <= 2 && loud(nx) : false) };
};
/** The accent on a face change: a squash just before (2 f), a stretch pop on the swap, a settle over about 10 f.
 *  Returns [width, height] scale about the feet and an extra blink that hides the swap. */
const takeOf = (f: Face): [number, number, number] => {
  const amp = f.big ? 1 : 0.5;
  let sy = 1;
  if ((f.next ?? 99) <= 2) sy = 1 - 0.05 * amp * (3 - (f.next ?? 3)) / 2;
  else if ((f.take ?? 99) < 12) {
    const t = f.take!;
    sy = t < 3 ? 1 + 0.06 * amp * e5(t / 2) : 1 + 0.06 * amp * Math.cos(((t - 3) / 9) * Math.PI * 1.5) * (1 - (t - 3) / 9);
  }
  const bl = (f.next ?? 99) <= 1 ? 0.6 : (f.take ?? 99) < 3 ? [1, 0.7, 0.3][f.take!] : 0;
  return [1 / Math.sqrt(sy), sy, bl];
};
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

// ---- captions (one to three words, low and centred, the spoken word lit)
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
    L.words.forEach((x) => {
      const f = Math.round(x.t * fps);
      const len = cur.reduce((n, c) => n + c.w.length + 1, 0);
      if (cur.length >= 3 || len + x.w.length > 15) flush(f);
      cur.push({ w: x.w, f });
    });
    flush(Math.round(L.end * fps) + 4);
  }
  return out;
})();
const WordCaps: React.FC<{ y?: number; size?: number }> = ({ y = 0.745, size = 78 }) => {
  const F = useCurrentFrame();
  const { fps, height, width } = useVideoConfig();
  const ch = CHUNKS.find((c) => F >= c.from && F < c.to);
  if (!ch) return null;
  const sz = (size * width) / 1080;
  const pop = spring({ frame: F - ch.from, fps, config: { damping: 13, stiffness: 260, mass: 0.5 } });
  const row = (stroke: boolean) => (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, display: "flex", justifyContent: "center", gap: sz * 0.26, whiteSpace: "nowrap" }}>
      {ch.words.map((x, i) => {
        const said = F >= x.f;
        const now = said && (i === ch.words.length - 1 || F < ch.words[i + 1].f);
        return (
          <span key={i} style={{ color: stroke ? "#0C0A12" : now ? GOLD : "#FFFFFF", opacity: said ? 1 : 0, WebkitTextStroke: stroke ? `${sz * 0.2}px #0C0A12` : undefined, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block" }}>
            {x.w.replace(/["“”,.:;!?]/g, "").toUpperCase()}
          </span>
        );
      })}
    </div>
  );
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y * height, height: sz * 1.2, fontSize: sz, letterSpacing: 1.5, lineHeight: 1.1, transform: `translateY(-50%) scale(${0.86 + 0.14 * pop})`, pointerEvents: "none" }}>
      {row(true)}
      {row(false)}
    </div>
  );
};

// ---- props drawn with the cards (flat, like the cards): a web line, the shirt
const WebLine: React.FC<{ a: V3; b: V3 }> = ({ a, b }) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return (
    <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={q}>
      <cylinderGeometry args={[0.014, 0.014, len, 6]} />
      <meshBasicMaterial color="#F4F6FA" toneMapped={false} />
    </mesh>
  );
};
const SHIRT = (() => {
  const s = new THREE.Shape();
  const P: [number, number][] = [[-0.2, 0.42], [-0.06, 0.46], [0, 0.4], [0.06, 0.46], [0.2, 0.42], [0.46, 0.22], [0.38, 0.08], [0.24, 0.18], [0.24, -0.4], [-0.24, -0.4], [-0.24, 0.18], [-0.38, 0.08], [-0.46, 0.22]];
  s.moveTo(...P[0]);
  P.slice(1).forEach((p) => s.lineTo(...p));
  return new THREE.ShapeGeometry(s);
})();
const Shirt: React.FC<{ at: V3; rot: number; s?: number }> = ({ at, rot, s = 1 }) => (
  <group position={at} rotation={[0, 0, rot]} scale={[s, s, 1]}>
    <mesh geometry={SHIRT}>
      <meshBasicMaterial color="#C24A3A" toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
    {[-0.12, 0.04, 0.2].map((y) => (
      <mesh key={y} position={[0, y, 0.002]}>
        <planeGeometry args={[0.48, 0.035]} />
        <meshBasicMaterial color="#7A2A22" toneMapped={false} />
      </mesh>
    ))}
    {[-0.12, 0.08].map((x) => (
      <mesh key={x} position={[x, -0.05, 0.003]}>
        <planeGeometry args={[0.03, 0.86]} />
        <meshBasicMaterial color="#E8C9A0" toneMapped={false} />
      </mesh>
    ))}
  </group>
);

// ---- the cast's poses
const R = LAY.room;
const B = LAY.beach;
const LB = LAY.lab;
const STAND: Pose = { view: 0, armR: [12, 18], armL: [-12, -18], legR: [7, 1], legL: [-7, -1], head: 0, lean: 0 };
const SIT: Pose = { view: 0, thighK: 0.38, legR: [34, 2], legL: [-34, -2], hipY: LAY.seatH, armR: [20, 40], armL: [-20, -40], head: 0, lean: 0 };
/** The two extra pairs of arms, from the ribs, behind the body. */
const SIX = (r1: [number, number], l1: [number, number], r2: [number, number], l2: [number, number], w = 1): Pose["extra"] => [
  { t: 0.66, w: 0.66 * w, armR: r1, armL: l1 },
  { t: 0.44, w: 0.6 * w, armR: r2, armL: l2 },
];
const TUCK = SIX([4, 4], [-4, -4], [3, 3], [-3, -3], 0.3); // folded away behind him
const SIX_REST = SIX([46, 60], [-46, -60], [32, 44], [-32, -44]);

export type ArmsLayer = "cards" | "caps" | `matte-${string}`;
export const SpideyArms: React.FC<{ layer?: ArmsLayer; only?: number; capture?: boolean }> = ({ layer, only, capture }) => {
  const F = useCurrentFrame();
  const { fps } = useVideoConfig();
  const boil = boilStep(F);
  const matteOf = layer && layer.startsWith("matte-") ? layer.slice(6) : null;
  /** A card. `group` is whose mask it goes in (a shadow belongs to whoever casts it). */
  const man = (who: HeroWho, at: V3, p0: Partial<HeroProps> & Partial<Face>, name: string = who, group: string = who) => {
    if (matteOf && matteOf !== group) return null;
    if (capture) console.log(`CAPCARD ${JSON.stringify({ F, who: group, at, z: at[2] })}`);
    const { take, next, big, ...p } = p0;
    const [sx, sy, bl] = takeOf({ mood: p.mood, take, next, big });
    return (
      <Casts key={name}>
        <group position={at} scale={[sx, sy, 0.25]}>
          <Hero who={who} frame={onTwos(F)} fps={fps} boil={boil} shadow={false} name={name} glow={0} {...p} blink={Math.max(p.blink ?? 0, bl)} />
        </group>
      </Casts>
    );
  };
  const only1 = (group: string, node: React.ReactNode) => (matteOf && matteOf !== group ? null : node);
  const gz = (keys: [number, [number, number]][], dur = 4): [number, number] => {
    let g = keys[0][1];
    for (let i = 1; i < keys.length && F >= keys[i][0]; i++) {
      const k = 1 - (1 - Math.min(1, (F - keys[i][0]) / dur)) ** 3;
      g = [g[0] + (keys[i][1][0] - g[0]) * k, g[1] + (keys[i][1][1] - g[1]) * k];
    }
    return g;
  };
  const blinkAt = (...ts: number[]) => Math.max(0, ...ts.map((t) => (F >= t && F < t + 4 ? [0.5, 1, 1, 0.5][F - t] : 0)));
  const bump = (t: number, up = 3, down = 10) => (F < t ? 0 : F < t + up ? e5((F - t) / up) : 1 - e5((F - t - up) / down));
  const shake = (t: number, k: number, dur = 14): V3 => {
    const a = F < t || F > t + dur ? 0 : k * (1 - (F - t) / dur);
    return [a * Math.sin(F * 2.3), a * Math.cos(F * 3.1), 0];
  };
  const prop = (name: string, at: V3, tilt = 0) => {
    if (capture) console.log(`CAPPROP ${JSON.stringify({ F, [name]: at, tilt })}`);
  };
  /** Where a card's joint is in the world (card at `at`, facing +z). */
  const wj = (at: V3, p: readonly number[]): V3 => [at[0] + p[0], at[1] + p[1], at[2] + 0.02];

  const LOOKS: Record<string, { tint: string; rim: string; rimDir: V3; rimK: number; exposure: number; sat: number }> = {
    night: { tint: "#D6DCF0", rim: "#9FFFB0", rimDir: [0.6, 0.3, -0.5], rimK: 0.6, exposure: 0.92, sat: 1.1 },
    day: { tint: "#FFF2E2", rim: "#FFD9A0", rimDir: [0.4, 0.5, -1], rimK: 0.8, exposure: 1.0, sat: 1.12 },
    dusk: { tint: "#FFD8C8", rim: "#FF8A5A", rimDir: [-0.7, 0.3, -0.6], rimK: 1.0, exposure: 0.98, sat: 1.2 },
    lab: { tint: "#C8D8E8", rim: "#9AC8FF", rimDir: [0.3, 0.4, -1], rimK: 0.8, exposure: 0.95, sat: 1.1 },
    lamp: { tint: "#FFE4C0", rim: "#FF5A4A", rimDir: [-0.5, 0.4, -0.6], rimK: 0.6, exposure: 1.0, sat: 1.15 },
    dawn: { tint: "#FFF0DC", rim: "#FFC27A", rimDir: [-0.8, 0.25, -0.4], rimK: 1.0, exposure: 1.02, sat: 1.15 },
  };
  const stage = (i: number, cam: CameraShot, focus: V3, kids: React.ReactNode, sh: V3 = [0, 0, 0]) => {
    const { id, set, look } = SHOT_DEFS[i];
    if (capture) console.log(`CAPCAM ${JSON.stringify({ F, shot: id, look, cam, focus })}`);
    const L = LOOKS[set === "lab" && look === "night" ? "lab" : look] ?? LOOKS.day;
    const c2: CameraShot = { ...cam, position: add3(cam.position as V3, sh), lookAt: add3(cam.lookAt as V3, sh) };
    return (
      <CineStage sky="#000000" look="lit" cardLight={{ tint: L.tint, rim: L.rim, rimDir: L.rimDir, rimK: L.rimK }} exposure={L.exposure} bloom={0.25} bloomRadius={0.6} saturation={L.sat} contrast={0.25} camera={c2} overscan={1.03} lens={{ focus: dist3(c2.position as V3, focus), blur: 2.5, k: 1.0, far: 0.1 }} vignette={0} grain={0} matte={!!matteOf}>
        {kids}
      </CineStage>
    );
  };
  const S0 = SHOT_FROM;
  const end = (i: number) => (i + 1 < S0.length ? S0[i + 1] + (SHOT_DEFS[i + 1].via ? FADE : 0) : C.end);

  // ============================================================ s01 / s11: the night before, at the desk with the flask
  const DESK = R.standDesk as V3;
  const drinkNight = (i: number, loop: boolean) => {
    const a = S0[i];
    // s01: he is drinking on frame 0, lowers it, stares, a shudder runs through him.
    // s11 (the question): he holds a refilled flask, thinks it over, and lifts it to drink: s01's first frame.
    const DRINK: Pose = { ...STAND, armR: [40, 172], armL: [-14, -26], head: -12, lean: -2 };
    const LOOK_AT: Pose = { ...STAND, armR: [62, 132], armL: [-12, -20], head: 4, lean: 1 };
    const pose = loop
      ? keyed(F, [
          [a, { ...STAND, armR: [58, 110], armL: [-10, -16], head: 6 }],
          [C.again - 4, { ...LOOK_AT, head: 2 }, "io"],
          [C.keep, { ...LOOK_AT, armR: [56, 120], head: 8, lean: 2 }, "io"],
          [C.end - 16, { ...LOOK_AT, head: -2 }, "io"],
          [C.end, DRINK, "io"],
        ])
      : keyed(F, [
          [0, DRINK],
          [C.drank + 6, { ...DRINK, head: -14 }, "io"],
          [C.drank + 22, LOOK_AT, "io"],
          [C.woke - 14, { ...LOOK_AT, lean: -3, head: 8, armL: [-30, -60] }, "out"],
        ]);
    const J = heroJoints("spidey", pose);
    const hand = wj(DESK, J.armR.tip);
    const tilt = pose.head! < -6 ? -60 * clamp01((-pose.head! - 6) / 6) : 0;
    prop("flask", add3(hand, [0, -0.16, 0]), tilt);
    const face = loop
      ? faceAt(F, [[a, "sad"], [C.again - 2, "neutral"], [C.keep, "smirk"], [C.powers + 4, "angry"]])
      : faceAt(F, [[0, "angry"], [C.drank + 20, "neutral"], [C.woke - 16, "wide"]]);
    const cam = loop
      ? orbCam(F, [
          { f: a, at: add3(DESK, [0.25, 2.3, 0]), yaw: -12, dist: 3.4, h: -0.1, fov: 44 },
          { f: C.keep, at: add3(DESK, [0.3, 2.3, 0]), yaw: -4, dist: 2.7, h: -0.15, fov: 44 },
          { f: C.end, at: add3(DESK, [0.25, 2.35, 0]), yaw: -8, dist: 2.3, h: -0.2, fov: 44 },
        ])
      : orbCam(F, [
          { f: 0, at: add3(DESK, [0.25, 2.35, 0]), yaw: -8, dist: 2.3, h: -0.2, fov: 44 },
          { f: C.drank + 20, at: add3(DESK, [0.35, 2.2, 0]), yaw: 6, dist: 2.9, h: 0.1, fov: 44 },
          { f: C.woke, at: add3(hand, [0, -0.05, 0]), yaw: 14, dist: 1.4, h: 0.05, fov: 40, roll: -3 },
        ]);
    const focus = !loop && F > C.drank + 24 ? hand : add3(DESK, [0.1, 2.4, 0]);
    return stage(
      i,
      cam,
      focus,
      man("spidey", DESK, { pose, ...face, gaze: gz([[a, [0.2, 0.6]], [a + 30, [1.2, -0.3]], [loop ? C.keep : C.woke - 16, [0, 0]]]), blink: blinkAt(a + 40, C.keep + 6), brow: loop ? 0 : 0.8 * bump(C.woke - 16, 3, 12) }),
      loop ? [0, 0, 0] : shake(C.woke - 14, 0.03, 12),
    );
  };

  // ============================================================ s02: morning. He sits up, and the arms come out one pair at a time
  const SEAT = R.seat as V3;
  const wake = (i: number) => {
    const a = S0[i];
    const pose = keyed(F, [
      [a, { ...SIT, lean: -4, head: 14, armR: [16, 30], armL: [-16, -30], extra: TUCK }],
      [C.woke + 6, { ...SIT, lean: -6, head: -4, armR: [30, 60], armL: [-30, -60], extra: TUCK }, "out"],
      [C.six - 2, { ...SIT, lean: -2, head: 0, armR: [24, 44], armL: [-24, -44], extra: TUCK }, "io"],
      [C.six + 5, { ...SIT, lean: -3, head: -2, armR: [24, 44], armL: [-24, -44], extra: SIX([110, 150], [-110, -150], [3, 3], [-3, -3], 1) }, "out"], // POP: the first pair
      [C.arms + 4, { ...SIT, lean: -4, head: -4, armR: [70, 120], armL: [-70, -120], extra: SIX([104, 140], [-104, -140], [62, 82], [-62, -82]) }, "out"], // and the second
      [C.arms + 16, { ...SIT, lean: 2, head: 8, armR: [64, 104], armL: [-76, -132], extra: SIX([88, 128], [-112, -168], [56, 70], [-70, -96]) }, "io"],
      [C.gwen0 - 4, { ...SIT, lean: -2, head: -4, armR: [74, 128], armL: [-62, -100], extra: SIX([116, 170], [-90, -126], [80, 106], [-52, -66]) }, "io"],
    ]);
    const face = faceAt(F, [[a, "sad"], [C.woke, "neutral"], [C.six - 2, "wide"], [C.arms + 14, "angry"], [C.gwen0 - 8, "wide"]]);
    const face2 = add3(SEAT, [0, 2.25, 0]);
    const cam = orbCam(F, [
      { f: a, at: add3(face2, [0, -0.15, 0]), yaw: 4, dist: 2.2, h: 0.1, fov: 44 },
      { f: C.six - 2, at: add3(face2, [0, -0.2, 0]), yaw: 2, dist: 2.0, h: 0.05, fov: 44 },
      { f: C.arms + 10, at: add3(SEAT, [0, 1.55, 0]), yaw: 10, dist: 5.0, h: 0.6, fov: 46, roll: 2 },
      { f: C.gwen0 + 12, at: add3(SEAT, [0, 1.6, 0]), yaw: -6, dist: 4.4, h: 0.5, fov: 46 },
    ]);
    return stage(
      i,
      cam,
      add3(SEAT, [0, 2.0, 0]),
      man("spidey", SEAT, { pose, ...face, gaze: gz([[a, [0, -1]], [C.woke, [0, 0.3]], [C.six + 2, [1.3, -0.3]], [C.arms + 4, [-1.3, -0.3]], [C.arms + 16, [1.2, -0.5]]]), blink: blinkAt(C.woke - 2, C.arms + 20), brow: 0.9 * bump(C.six, 2, 16) + 0.7 * bump(C.arms + 2, 2, 14) }),
      add3(shake(C.six + 3, 0.04, 10), shake(C.arms + 2, 0.05, 12)),
    );
  };

  // ============================================================ s03: Gwen's photo. A hand lifts it, he looks at it
  const PHOTO = R.photo as V3;
  const photo = (i: number) => {
    const a = S0[i];
    const at: V3 = [PHOTO[0] - 1.25, 0, PHOTO[2] + 0.85];
    const P0: Pose = { ...STAND, extra: SIX_REST };
    const reach = reachArm("spidey", P0, "armR", [PHOTO[0] - at[0], PHOTO[1] + 0.2 - at[1]], "down");
    const pose = keyed(F, [
      [a, { ...P0, armR: [14, 20], head: 4 }],
      [C.gwen - 14, { ...P0, armR: reach, head: 10, lean: 3 }, "io"],
      [C.gwen + 10, { ...P0, armR: [52, 150], head: 6, lean: 0, extra: SIX([40, 52], [-50, -70], [30, 40], [-36, -50]) }, "io"],
      [C.shirt, { ...P0, armR: [50, 146], head: 12, lean: -1, extra: SIX([36, 46], [-46, -64], [26, 34], [-32, -46]) }, "io"],
    ]);
    const J = heroJoints("spidey", pose);
    const held = F >= C.gwen - 10;
    prop("photo", held ? add3(wj(at, J.armR.tip), [0, 0.1, 0.03]) : PHOTO, held ? 8 : 0);
    const face = faceAt(F, [[a, "neutral"], [C.gwen - 6, "sad"], [C.gwen + 14, "smirk"], [C.shirt - 10, "sad"]]);
    const cam = orbCam(F, [
      { f: a, at: add3(PHOTO, [0, 0.2, 0]), yaw: 12, dist: 2.0, h: 0.25, fov: 38 },
      { f: C.gwen - 6, at: add3(PHOTO, [-0.5, 0.7, 0.3]), yaw: 20, dist: 2.6, h: 0.1, fov: 42 },
      { f: C.shirt + 6, at: add3(at, [0.35, 2.3, 0]), yaw: 6, dist: 2.8, h: -0.1, fov: 42 },
    ]);
    const focus = F < C.gwen - 8 ? PHOTO : add3(at, [0, 2.3, 0]);
    return stage(i, cam, focus, man("spidey", at, { pose, ...face, gaze: gz([[a, [0.6, -0.6]], [C.gwen + 6, [0.7, 0.2]]]), blink: blinkAt(C.gwen + 2, C.shirt - 6) }));
  };

  // ============================================================ s04: the shirt. Six arms, one shirt, no chance
  const DRESS = R.dressAt as V3;
  const shirt = (i: number) => {
    const a = S0[i];
    const t = F - a;
    const flail = (k: number, ph: number) => 26 * Math.sin(t / 3.2 + ph) * k;
    const k = clamp01((F - (C.shirt + 4)) / 6) * (1 - clamp01((F - (C.hide - 16)) / 8));
    const pose: Pose = {
      ...STAND,
      lean: 4 * Math.sin(t / 5) * k,
      head: -4,
      armR: [150 + flail(k, 0), 160 + flail(k, 1)],
      armL: [-150 - flail(k, 2), -160 - flail(k, 3)],
      extra: SIX([110 + flail(k, 4), 150 + flail(k, 1)], [-110 - flail(k, 5), -150 - flail(k, 0)], [70 + flail(k, 2), 100 + flail(k, 3)], [-70 - flail(k, 1), -100 - flail(k, 2)]),
    };
    const give = clamp01((F - (C.hide - 16)) / 10);
    const pose2: Pose = give > 0 ? keyed(F, [[C.hide - 16, pose], [C.hide - 6, { ...STAND, head: 16, lean: 2, armR: [10, 14], armL: [-10, -14], extra: SIX([30, 36], [-30, -36], [20, 26], [-20, -26]) }, "io"]]) : pose;
    const J = heroJoints("spidey", pose2);
    // the shirt: held up overhead, then stuck over his head and arms, then hanging off one hand
    const shirtAt: V3 = give > 0.5 ? add3(wj(DRESS, J.armR.tip), [0.05, -0.35, 0.06]) : add3(wj(DRESS, J.head(0, 0.2)), [0.02 * Math.sin(t / 2.5), 0.62 + 0.3 * (1 - clamp01((F - C.shirt) / 10)), 0.08]);
    const face = faceAt(F, [[a, "neutral"], [C.shirt + 2, "angry", "grit"], [C.shirtW, "wide"], [C.hide - 14, "sad"]]);
    const cam = orbCam(F, [
      { f: a, at: add3(DRESS, [0, 2.0, 0]), yaw: 10, dist: 3.4, h: 0.1, fov: 46, roll: -2 },
      { f: C.shirtW, at: add3(DRESS, [0, 2.1, 0]), yaw: 3, dist: 3.9, h: 0.2, fov: 46, roll: 1 },
      { f: C.hide + 6, at: add3(DRESS, [0, 2.2, 0]), yaw: -2, dist: 2.6, h: 0.0, fov: 44 },
    ]);
    return stage(
      i,
      cam,
      add3(DRESS, [0, 2.1, 0]),
      <>
        {man("spidey", DRESS, { pose: pose2, ...face, gaze: gz([[a, [0, 1]], [C.shirtW, [1.2, 0]], [C.hide - 14, [0, -1]]]), blink: blinkAt(C.hide - 10) })}
        {only1("spidey", <Shirt at={shirtAt} rot={give > 0.5 ? 0.25 : 0.25 * Math.sin(t / 3)} s={give > 0.5 ? 0.9 : 1.1} />)}
      </>,
    );
  };

  // ============================================================ s05: the beach house at dusk. He web-swings in to the porch
  const PORCH = B.porch as V3;
  const ANCHOR = B.anchor as V3;
  const FROM = B.swingFrom as V3;
  const swing = (i: number) => {
    const a = S0[i];
    const land = C.beach + 12;
    const u = clamp01((F - a) / (land - a));
    // an arc from out over the dunes to the porch, dipping under the anchor
    const at: V3 = F < land ? [lerp(FROM[0], PORCH[0], ez(u, "io")), lerp(FROM[1], PORCH[1], u) + 2.4 * Math.sin(Math.PI * u) * (1 - u), lerp(FROM[2], PORCH[2], ez(u, "io"))] : PORCH;
    const pose: Pose =
      F < land
        ? { view: 0, armR: [172, 176], armL: [-60, -100], legR: [30, 70], legL: [-12, 40], head: -6, lean: -10 * (1 - u), extra: SIX([140, 160], [-90, -120], [60, 100], [-50, -80]) }
        : keyed(F, [
            [land, { view: 0, armR: [90, 60], armL: [-110, -80], legR: [50, -30], legL: [-50, 30], hipY: 0.75, head: 6, lean: 6, extra: SIX([80, 50], [-80, -50], [60, 40], [-60, -40]) }],
            [land + 14, { ...STAND, armR: [20, 30], armL: [-20, -30], head: 0, extra: SIX_REST }, "io"],
            [C.connors2 - 2, { ...STAND, armR: [14, 22], armL: [-60, -150], head: -2, extra: SIX([40, 50], [-40, -50], [30, 40], [-30, -40]) }, "io"], // knocks on the door
          ]);
    const J = heroJoints("spidey", pose);
    const face = faceAt(F, [[a, "angry", "grit"], [land, "wide"], [land + 14, "neutral"], [C.connors2 - 12, "sad"]]);
    const ride = orbCam(F, [
      { f: a, at: [0, 1.6, 0], yaw: 34, dist: 7.5, h: 0.2, fov: 50, roll: -4 },
      { f: land - 6, at: [0, 1.8, 0], yaw: 22, dist: 6.2, h: 0.5, fov: 48, roll: 2 },
      { f: C.connors2, at: [-0.9, 2.3, 0], yaw: 10, dist: 4.4, h: 0.2, fov: 46 },
    ]);
    const follow = add3(PORCH, [0, 0, 0], 1 - clamp01((F - (land - 10)) / 14));
    const tgt: V3 = F < land - 10 ? at : v3k(F, [[land - 10, at], [land + 4, PORCH, "out"]]);
    void follow;
    const cam: CameraShot = { ...ride, position: add3(ride.position as V3, tgt), lookAt: add3(ride.lookAt as V3, tgt) };
    return stage(
      i,
      cam,
      add3(at, [0, 2, 0]),
      <>
        {man("spidey", at, { pose, ...face, gaze: gz([[a, [-0.8, 0.4]], [land, [0, -0.6]], [land + 14, [-1.2, 0]]]), blink: blinkAt(land + 16) })}
        {F < land ? only1("spidey", <WebLine a={wj(at, J.armR.tip)} b={ANCHOR} />) : null}
      </>,
    );
  };

  // ============================================================ s06: Connors at the door; on "lizard" his shadow is the Lizard
  const DOOR = B.doorStand as V3;
  const door = (i: number) => {
    const a = S0[i];
    const sp: V3 = PORCH;
    const cPose = keyed(F, [
      [a, { ...STAND, armL: [-60, -150], head: -2 }],
      [a + 12, { ...STAND, armL: [-80, -170], head: -4, lean: -2 }, "io"], // a wave
      [a + 22, { ...STAND, armL: [-70, -150], head: -2 }, "io"],
      [C.lizard - 4, { ...STAND, armL: [-16, -50], head: 2, lean: 2 }, "io"],
      [C.panics, { ...STAND, armL: [-40, -120], head: 4, lean: 0 }, "io"], // a nervous hand at his collar
    ]);
    const sPose = keyed(F, [
      [a, { ...STAND, extra: SIX_REST, armL: [-30, -50] }],
      [a + 14, { ...STAND, armR: [80, 160], armL: [-80, -160], extra: SIX([110, 170], [-110, -170], [70, 150], [-70, -150]), head: -2 }, "out"], // waves back, with all of them
      [a + 30, { ...STAND, extra: SIX_REST, armR: [16, 24], head: 2 }, "io"],
      [C.lizard + 4, { ...STAND, extra: SIX([30, 40], [-30, -40], [20, 30], [-20, -30]), armR: [18, 30], armL: [-18, -30], head: 0, lean: -3 }, "io"],
    ]);
    const lz = clamp01((F - (C.lizard - 2)) / 6) * (1 - clamp01((F - (C.vamp - 12)) / 6));
    const cFace = faceAt(F, [[a, "smirk", "grin"], [a + 30, "neutral"], [C.lizard - 2, "sad"], [C.panics, "wide"]]);
    const sFace = faceAt(F, [[a, "smirk"], [a + 30, "neutral"], [C.lizard, "wide"]]);
    const cam = orbCam(F, [
      { f: a, at: [(DOOR[0] + sp[0]) / 2, 3.6, (DOOR[2] + sp[2]) / 2], yaw: 12, dist: 6.4, h: 0.2, fov: 46 },
      { f: C.lizard - 6, at: add3(DOOR, [0.4, 2.2, 0]), yaw: 6, dist: 4.6, h: 0.1, fov: 46 },
      { f: C.panics + 6, at: add3(DOOR, [0, 2.3, 0]), yaw: -4, dist: 3.0, h: 0, fov: 44 },
    ]);
    return stage(
      i,
      cam,
      add3(DOOR, [0, 2.3, 0]),
      <>
        {lz > 0.01 ? man("lizard", add3(DOOR, [-0.55, 0.05, -0.5]), { mono: "#1C1218", pose: { view: 0, lean: 8, head: 10, armR: [40, 70], armL: [-40, -70], legR: [16, 10], legL: [-16, -10] }, scale: 0.9 + 0.12 * lz }, "lzshadow", "connors") : null}
        {man("connors", DOOR, { pose: cPose, ...cFace, gaze: gz([[a, [1.2, 0]], [C.lizard - 2, [-0.8, 0.2]], [C.panics, [1, 0]]]), blink: blinkAt(a + 26, C.panics + 8) })}
        {man("spidey", sp, { pose: sPose, ...sFace, gaze: gz([[a, [-1.2, 0]], [C.lizard + 2, [-1.6, 0.4]]]), blink: blinkAt(a + 40) })}
      </>,
    );
  };

  // ============================================================ s07: the lab at night. Morbius comes in through the window
  const WIN = LB.window as V3;
  const LS = LB.spidey as V3;
  const LC = LB.connors as V3;
  const LAND = LB.morbiusLand as V3;
  const vamp = (i: number) => {
    const a = S0[i];
    const inAt = C.window + 4;
    // outside he stays inside the window's frame as the camera sees it: far off over the water, then closer
    const out0: V3 = [WIN[0] + 1.2, WIN[1] - 2.2, -22];
    const mAt = v3k(F, [[a, out0], [C.morbius, [WIN[0] + 0.3, WIN[1] - 1.9, -9], "io"], [inAt, [WIN[0], WIN[1] - 1.7, WIN[2] + 0.3], "in"], [inAt + 10, LAND, "out"]]);
    const flying = F < inAt + 8;
    const mPose: Pose = flying ? { view: 0, armR: [100, 110], armL: [-100, -110], legR: [6, 14], legL: [-6, -14], head: -4, lean: 0 } : keyed(F, [[inAt + 8, { view: 0, armR: [90, 60], armL: [-90, -60], legR: [40, -20], legL: [-40, 20], hipY: 0.9, head: 8, lean: 4 }], [inAt + 20, { ...STAND, armR: [70, 110], armL: [-70, -110], head: -4 }, "io"]]);
    const sPose = keyed(F, [
      [a, { ...STAND, extra: SIX([46, 70], [-50, -80], [30, 50], [-30, -50]), armR: [20, 50], head: 4 }],
      [C.window, { ...STAND, extra: SIX_REST, head: 0 }, "io"],
      [inAt + 6, { ...STAND, legR: [24, 4], legL: [-24, -4], armR: [100, 150], armL: [-100, -150], extra: SIX([120, 160], [-120, -160], [80, 120], [-80, -120]), lean: -8, head: -6 }, "out"], // all six up, back a step
    ]);
    const cPose = keyed(F, [
      [a, { ...STAND, armL: [-40, -110], head: 6 }],
      [inAt + 6, { ...STAND, armL: [-30, -40], head: -6, lean: -4 }, "out"],
    ]);
    const mFace = faceAt(F, [[a, "angry"], [inAt + 10, "angry", "shout"], [inAt + 26, "smirk"]]);
    const sFace = faceAt(F, [[a, "neutral"], [C.morbius + 6, "wide"], [inAt + 20, "angry"]]);
    const cFace = faceAt(F, [[a, "neutral"], [inAt + 2, "wide"]]);
    const cam = orbCam(F, [
      { f: a, at: [(LS[0] + LC[0]) / 2, 2.2, -1.5], yaw: 8, dist: 6.2, h: 0.4, fov: 46 },
      { f: C.morbius + 4, at: add3(WIN, [0, -0.2, 0]), yaw: -2, dist: 6.4, h: -0.4, fov: 44 },
      { f: inAt + 12, at: add3(LAND, [0.2, 2.2, 0.6]), yaw: 6, dist: 7.0, h: 0.3, fov: 48, roll: 3 },
      { f: C.panic, at: add3(LAND, [0.1, 2.3, 0.6]), yaw: 0, dist: 6.4, h: 0.2, fov: 48 },
    ]);
    return stage(
      i,
      cam,
      F < inAt ? WIN : add3(LAND, [0, 2.2, 0]),
      <>
        {man("connors", LC, { pose: cPose, ...cFace, gaze: gz([[a, [0.4, -0.6]], [C.morbius + 2, [1.2, 0.6]]]), blink: blinkAt(a + 20) })}
        {man("spidey", LS, { pose: sPose, ...sFace, gaze: gz([[a, [-1, -0.4]], [C.morbius + 4, [-0.6, 0.6]], [inAt + 8, [-1.2, 0]]]), blink: blinkAt(a + 34) })}
        {man("morbius", mAt, { pose: mPose, ...mFace, gaze: gz([[a, [0, -0.4]], [inAt + 10, [1.2, 0]]]) })}
      </>,
      shake(inAt + 8, 0.05, 12),
    );
  };

  // ============================================================ s08: Connors panics, and the Lizard stands up where he was
  const panic = (i: number) => {
    const a = S0[i];
    const swap = C.panicked + 8;
    const isL = F >= swap;
    const cPose = keyed(F, [
      [a, { ...STAND, armL: [-30, -40], head: -4 }],
      [C.panicked - 4, { ...STAND, armL: [-120, -175], head: 10, lean: 6 }, "io"], // hand to his head
      [swap, { ...STAND, armL: [-90, -175], head: 16, lean: 14, legR: [20, -10], legL: [-20, 10] }, "io"], // doubles over
    ]);
    const lPose = keyed(F, [
      [swap, { view: 0, lean: 16, head: 16, armR: [30, 40], armL: [-30, -40], legR: [24, -10], legL: [-24, 10] }],
      [swap + 8, { view: 0, lean: 6, head: -8, armR: [100, 150], armL: [-100, -150], legR: [18, 10], legL: [-18, -10] }, "out"], // rises, arms wide
      [swap + 20, { view: 0, lean: 10, head: 6, armR: [60, 100], armL: [-60, -100], legR: [16, 10], legL: [-16, -10] }, "io"],
    ]);
    const cFace = faceAt(F, [[a, "wide"], [C.panicked - 4, "sad", "pain"], [swap - 4, "angry", "grit"]]);
    const lFace = faceAt(F, [[swap, "angry", "grit"], [swap + 4, "angry", "shout"], [swap + 20, "angry"]]);
    const cam = orbCam(F, [
      { f: a, at: add3(LC, [0, 2.4, 0]), yaw: 6, dist: 2.6, h: 0, fov: 42 },
      { f: swap - 2, at: add3(LC, [0, 2.3, 0]), yaw: 2, dist: 1.9, h: 0, fov: 42, roll: -2 },
      { f: swap + 8, at: add3(LC, [0.9, 2.3, -0.2]), yaw: 6, dist: 5.2, h: 0.5, fov: 48, roll: 2 },
      { f: S0[i + 1] + FADE, at: add3(LC, [1.0, 2.3, -0.2]), yaw: 10, dist: 5.6, h: 0.5, fov: 48 },
    ]);
    const mPose: Pose = { ...STAND, armR: [70, 110], armL: [-70, -110], head: -2 };
    return stage(
      i,
      cam,
      add3(LC, [0, 2.3, 0]),
      <>
        {isL ? man("lizard", LC, { pose: lPose, ...lFace, gaze: gz([[swap, [0, -0.5]], [swap + 8, [1.2, 0]]]) }) : man("connors", LC, { pose: cPose, ...cFace, gaze: gz([[a, [1, 0]], [C.panicked - 4, [0, -1]]]), blink: blinkAt(a + 6) })}
        {man("morbius", LAND, { pose: mPose, mood: isL ? "wide" : "smirk", gaze: gz([[a, [-1.2, 0]], [swap + 4, [-1.4, 0.3]]]) })}
        {man("spidey", LS, { pose: { ...STAND, armR: [60, 110], armL: [-60, -110], extra: SIX([100, 140], [-100, -140], [70, 110], [-70, -110]), lean: -4 }, mood: isL ? "wide" : "neutral", gaze: gz([[a, [-1.4, 0]]]) })}
      </>,
      shake(swap + 2, 0.06, 14),
    );
  };

  // ============================================================ s09: the cure. Connors (himself again) holds up the blood sample
  const TUBE = LB.tube as V3;
  const cure = (i: number) => {
    const a = S0[i];
    const at: V3 = [TUBE[0] - 0.2, 0, TUBE[2] + 0.75];
    const sAt: V3 = [TUBE[0] + 1.35, 0, TUBE[2] + 1.05];
    const P0: Pose = { ...STAND };
    const lift = reachArm("connors", P0, "armL", [-0.25, 2.45], "down");
    const pose = keyed(F, [
      [a, { ...P0, armL: [-30, -60], head: 8 }],
      [C.blood - 8, { ...P0, armL: lift, head: -6 }, "io"],
      [C.peter, { ...P0, armL: lift, head: -8, lean: -2 }, "io"],
    ]);
    const J = heroJoints("connors", pose);
    const tubeAt: V3 = F >= C.blood - 12 ? add3(wj(at, J.armL.tip), [0, 0.12, 0.03]) : TUBE;
    prop("tube", tubeAt, F >= C.blood - 12 ? 10 : 0);
    const sPose: Pose = keyed(F, [
      [a, { ...STAND, armR: [60, 150], armL: [-60, -150], armRFront: true, armLFront: true, extra: SIX([70, 160], [-70, -160], [50, 150], [-50, -150]), lean: 4, head: 4 }], // all six crossed, impatient
      [C.blood, { ...STAND, armR: [20, 40], armL: [-30, -80], extra: SIX_REST, lean: -4, head: -4 }, "io"], // leans in to see
    ]);
    const cFace = faceAt(F, [[a, "neutral"], [C.blood - 4, "smirk", "grin"]]);
    const sFace = faceAt(F, [[a, "angry"], [C.blood, "wide"], [C.blood + 20, "smirk"]]);
    const cam = orbCam(F, [
      { f: a, at: [(at[0] + sAt[0]) / 2, 2.3, at[2]], yaw: 10, dist: 4.6, h: 0.3, fov: 46 },
      { f: C.blood + 6, at: add3(tubeAt, [0.2, 0, 0]), yaw: 2, dist: 1.9, h: 0.05, fov: 40 },
      { f: C.peter + 10, at: add3(tubeAt, [0.3, -0.1, 0]), yaw: -4, dist: 1.6, h: 0.05, fov: 40 },
    ]);
    return stage(
      i,
      cam,
      F < C.blood ? add3(sAt, [0, 2.2, 0]) : tubeAt,
      <>
        {man("connors", at, { pose, ...cFace, gaze: gz([[a, [0, -0.8]], [C.blood - 6, [-0.6, 1.0]]]), blink: blinkAt(a + 10, C.peter - 10) })}
        {man("spidey", sAt, { pose: sPose, ...sFace, gaze: gz([[a, [-1.4, -0.2]], [C.blood, [-1.2, 0.4]]]), blink: blinkAt(a + 24) })}
      </>,
    );
  };

  // ============================================================ s10: dawn on the deck. The extra arms fold away
  const armsBack = (i: number) => {
    const a = S0[i];
    const at: V3 = add3(PORCH, [-1.4, 0, 0.3]);
    const pose = keyed(F, [
      [a, { ...STAND, extra: SIX_REST, head: 6 }],
      [C.back - 12, { ...STAND, extra: SIX([60, 80], [-60, -80], [40, 60], [-40, -60]), armR: [30, 60], armL: [-30, -60], head: 8 }, "io"],
      [C.back + 6, { ...STAND, extra: TUCK, armR: [30, 60], armL: [-30, -60], head: 0 }, "in"], // fold away
      [C.back + 8, { ...STAND, armR: [30, 60], armL: [-30, -60], head: 0 }, "io"],
      [C.back + 22, { ...STAND, armR: [160, 170], armL: [-160, -170], head: -8, lean: 0 }, "out"], // a big stretch with two arms
      [C.ask + 8, { ...STAND, armR: [150, 175], armL: [-150, -175], head: -10 }, "io"],
    ]);
    const face = faceAt(F, [[a, "sad"], [C.back - 10, "wide"], [C.back + 8, "smirk", "grin"], [C.back + 24, "smirk", "laugh"]]);
    const cam = orbCam(F, [
      { f: a, at: add3(at, [0, 2.0, 0]), yaw: -24, dist: 5.4, h: 0.6, fov: 46 },
      { f: C.back, at: add3(at, [0, 2.1, 0]), yaw: -10, dist: 4.2, h: 0.3, fov: 46 },
      { f: C.ask + 8, at: add3(at, [0, 2.3, 0]), yaw: 8, dist: 5.6, h: 0.2, fov: 48 },
    ]);
    return stage(i, cam, add3(at, [0, 2.1, 0]), man("spidey", at, { pose, ...face, gaze: gz([[a, [1.2, -0.6]], [C.back - 10, [-1.2, -0.6]], [C.back + 8, [0, 0.4]]]), blink: blinkAt(C.back + 2, C.ask - 4) }));
  };

  const RENDER: ((i: number) => React.ReactNode)[] = [(i) => drinkNight(i, false), wake, photo, shirt, swing, door, vamp, panic, cure, armsBack, (i) => drinkNight(i, true)];
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
  return (
    <AbsoluteFill style={{ background: layer === "caps" ? undefined : "#000000", fontFamily: COMIC_FONT }}>
      {layer === "caps"
        ? null
        : only !== undefined
          ? <AbsoluteFill>{RENDER[only](only)}</AbsoluteFill>
          : SHOT_DEFS.map((s, i) => {
              if (F < S0[i] || F >= end(i)) return null;
              const op = s.via && F < S0[i] + FADE ? ease((F - S0[i]) / FADE) : 1;
              return <AbsoluteFill key={i} style={{ opacity: op }}>{RENDER[i](i)}</AbsoluteFill>;
            })}
      {layer && layer !== "caps" ? null : <WordCaps />}
    </AbsoluteFill>
  );
};

/** The cast lineup for look tests: Spider-Man, Connors, the Lizard, Morbius. */
export const ArmsCast: React.FC = () => {
  const F = useCurrentFrame();
  const cast: [HeroWho, number, Partial<HeroProps>][] = [
    ["spidey", -2.4, { mood: "wide", pose: { ...STAND, armR: [24, 30], armL: [-24, -30], extra: SIX([60, 80], [-60, -80], [40, 50], [-40, -50]) } }],
    ["connors", -0.8, { mood: "wide" }],
    ["lizard", 0.9, { mood: "angry", expr: "shout", pose: { view: 0, lean: 8, head: 10, armR: [40, 70], armL: [-40, -70], legR: [16, 10], legL: [-16, -10] } }],
    ["morbius", 2.6, { mood: "angry", pose: { view: 0, armR: [70, 100], armL: [-70, -100], legR: [7, 2], legL: [-7, -2] } }],
  ];
  return (
    <AbsoluteFill style={{ background: "#2A3040" }}>
      <CineStage sky="#2A3040" look="lit" camera={{ position: [0, 1.6, 9], lookAt: [0, 1.5, 0], fov: 40 }}>
        {cast.map(([who, x, p]) => (
          <Casts key={who}>
            <group position={[x, 0, 0]} scale={[1, 1, 0.25]}>
              <Hero who={who} frame={F} fps={30} shadow={false} name={who} {...p} />
            </group>
          </Casts>
        ))}
      </CineStage>
    </AbsoluteFill>
  );
};
