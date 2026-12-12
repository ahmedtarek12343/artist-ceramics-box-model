import React from "react";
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

// "Spider-Man once woke up with six arms, and he did it to himself" (Amazing Spider-Man #100 to #102, 1971).
// The world (Peter's room, the street outside, morning and night light) is built and rendered in Blender
// (blender/arms/room.py); this file draws the cards from the same camera and logs that camera for Blender.
// Every beat is timed from the voice's cue frames; the timeline is a placeholder until the owner records.
const C = timeline.cues;
export const ARMS_TEST_FRAMES = C.turn;

const FADE = 8;
const GOLD = "#FFD24A";
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const e5 = (t: number) => {
  const c = clamp01(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
};
const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
type Orb = { f: number; at: V3; yaw: number; dist: number; h: number; roll?: number; fov?: number };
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
  return { position: [at[0] + Math.sin(yaw) * dist, at[1] + h, at[2] + Math.cos(yaw) * dist], lookAt: at, roll: lerp(A.roll ?? 0, B.roll ?? 0, t), fov: lerp(A.fov ?? 46, B.fov ?? 46, t) };
};
type Ease = "io" | "out" | "in";
const ez = (t: number, e: Ease = "io") => (e === "io" ? e5(t) : e === "out" ? 1 - (1 - clamp01(t)) ** 3 : clamp01(t) ** 3);
/** One number between keys [frame, value, ease into it]. */
const track = (F: number, keys: [number, number, Ease?][]) => {
  if (F <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (F < keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], ez((F - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]), keys[i][2]));
  return keys[keys.length - 1][1];
};
const m2 = (a: [number, number], b: [number, number], t: number): [number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** A pose between keys (arms, extra arms, head, lean). */
const keyed = (F: number, keys: [number, Pose, Ease?][]): Pose => {
  if (F <= keys[0][0]) return keys[0][1];
  let i = 1;
  while (i < keys.length - 1 && F >= keys[i][0]) i++;
  const [fa, A] = keys[i - 1];
  const [fb, B, e] = keys[i];
  const t = F >= fb ? 1 : ez((F - fa) / (fb - fa), e);
  const n = (a?: number, b?: number) => lerp(a ?? 0, b ?? 0, t);
  return {
    ...A,
    lean: n(A.lean, B.lean),
    head: n(A.head, B.head),
    armR: m2(A.armR!, B.armR!, t),
    armL: m2(A.armL!, B.armL!, t),
    extra: A.extra?.map((x, j) => ({ ...x, armR: m2(x.armR, B.extra![j].armR, t), armL: m2(x.armL, B.extra![j].armL, t) })),
  };
};

// ---- captions (the same look as every Short: one to three words, low and centred, the spoken word lit)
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
  const { fps, height } = useVideoConfig();
  const ch = CHUNKS.find((c) => F >= c.from && F < c.to);
  if (!ch) return null;
  const pop = spring({ frame: F - ch.from, fps, config: { damping: 13, stiffness: 260, mass: 0.5 } });
  const row = (stroke: boolean) => (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, display: "flex", justifyContent: "center", gap: size * 0.26, whiteSpace: "nowrap" }}>
      {ch.words.map((x, i) => {
        const said = F >= x.f;
        const now = said && (i === ch.words.length - 1 || F < ch.words[i + 1].f);
        return (
          <span key={i} style={{ color: stroke ? "#0C0A12" : now ? GOLD : "#FFFFFF", opacity: said ? 1 : 0, WebkitTextStroke: stroke ? `${size * 0.2}px #0C0A12` : undefined, transform: `scale(${now ? 1.06 : 1})`, display: "inline-block" }}>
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

// ---- the set, shared with Blender (three.js units; 1.6 a metre, so a card 2.8 tall is a person)
const SEAT = LAY.seat as V3; // where he sits on the edge of the bed (card feet)
const DESK_AT = LAY.standDesk as V3; // where he stands at the desk at night
const FLASK = LAY.flask as V3; // the flask on the desk (its base)
const PHOTO = LAY.photo as V3; // Gwen's photo on the desk

// six arms: two extra pairs from the ribs, behind the body
const SIX = (r1: [number, number], l1: [number, number], r2: [number, number], l2: [number, number]): Pose["extra"] => [
  { t: 0.66, w: 0.66, armR: r1, armL: l1 },
  { t: 0.44, w: 0.6, armR: r2, armL: l2 },
];
/** Two-bone reach: the arm angles that put the wrist of `side` on a point in card space (from BagMan). */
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
const SIT: Pose = { view: 0, thighK: 0.38, legR: [34, 2], legL: [-34, -2], hipY: LAY.seatH, armR: [20, 40], armL: [-20, -40], head: 0, lean: 0 };

export type ArmsLayer = "cards" | "matte-spidey" | "caps";
export const SpideyArms: React.FC<{ layer?: ArmsLayer; only?: number; capture?: boolean }> = ({ layer, only, capture }) => {
  const F = useCurrentFrame();
  const { fps } = useVideoConfig();
  const boil = boilStep(F);
  const man = (who: HeroWho, at: V3, p: Partial<HeroProps>) => {
    if (capture) console.log(`CAPCARD ${JSON.stringify({ F, who, at, z: at[2] })}`);
    return (
      <Casts key={who}>
        <group position={at} scale={[1, 1, 0.25]}>
          <Hero who={who} frame={onTwos(F)} fps={fps} boil={boil} shadow={false} name={who} glow={0} {...p} />
        </group>
      </Casts>
    );
  };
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
  const stage = (look: "day" | "night", cam: CameraShot, focus: V3, kids: React.ReactNode) => {
    if (capture) console.log(`CAPCAM ${JSON.stringify({ F, look, cam, scroll: 0, focus })}`);
    const light = look === "day" ? { tint: "#FFF4E6", rim: "#FFD9A0", rimDir: [0.4, 0.5, -1] as V3, rimK: 0.8 } : { tint: "#E8E2F4", rim: "#FFC27A", rimDir: [1, 0.2, -0.4] as V3, rimK: 0.7 };
    return (
      <CineStage sky="#000000" look="lit" cardLight={light} exposure={1} bloom={0.25} bloomRadius={0.6} saturation={1.12} contrast={0.25} camera={cam} overscan={1.03} lens={{ focus: dist3(cam.position as V3, focus), blur: 2.5, k: 1.0, far: 0.1 }} vignette={0} grain={0} matte={layer !== undefined && layer !== "cards"}>
        {kids}
      </CineStage>
    );
  };

  // ============================================================ MORNING: he sits on the bed with six arms
  const D = C.want + 30; // the dissolve, on the flask
  const morning = () => {
    const face: V3 = add3(SEAT, [0, 2.25, 0]);
    const chest: V3 = add3(SEAT, [0, 1.6, 0]);
    // the shock is already happening on frame 0; he looks from one new arm to the other; on "himself" it sinks in
    const pose = keyed(F, [
      [0, { ...SIT, lean: -3, head: -4, armR: [70, 120], armL: [-70, -120], extra: SIX([95, 140], [-95, -140], [62, 80], [-62, -80]) }],
      [C.six - 6, { ...SIT, lean: -2, head: -3, armR: [66, 112], armL: [-74, -126], extra: SIX([100, 150], [-90, -132], [58, 74], [-66, -88]) }, "io"],
      [C.six + 2, { ...SIT, lean: -1, head: 6, armR: [62, 104], armL: [-76, -130], extra: SIX([88, 128], [-108, -160], [56, 70], [-70, -96]) }, "out"], // looks down to his left: the lower arm lifts toward the eyes
      [C.arms + 6, { ...SIT, lean: 1, head: 8, armR: [64, 100], armL: [-70, -120], extra: SIX([84, 118], [-112, -168], [52, 64], [-74, -104]) }, "io"],
      [C.arms + 18, { ...SIT, lean: -2, head: -2, armR: [72, 124], armL: [-60, -100], extra: SIX([114, 170], [-88, -124], [78, 104], [-52, -66]) }, "io"], // and to the other side
      [C.himself - 8, { ...SIT, lean: -1, head: -1, armR: [70, 120], armL: [-62, -104], extra: SIX([110, 164], [-90, -128], [74, 98], [-54, -70]) }, "io"],
      [C.himself + 6, { ...SIT, lean: 4, head: 12, armR: [26, 54], armL: [-26, -54], extra: SIX([44, 60], [-44, -60], [30, 40], [-30, -40]) }, "out"], // it sinks in: every arm drops
      [C.himself + 16, { ...SIT, lean: 3, head: 10, armR: [22, 46], armL: [-22, -46], extra: SIX([38, 52], [-38, -52], [26, 34], [-26, -34]) }, "io"],
    ]);
    const cam = orbCam(F, [
      { f: 0, at: add3(chest, [0, 0.05, 0]), yaw: 9, dist: 4.7, h: 0.55, roll: 1, fov: 46 },
      { f: C.arms, at: add3(chest, [0.05, 0.2, 0]), yaw: 5, dist: 3.9, h: 0.35, roll: 0, fov: 46 },
      { f: C.himself + 4, at: add3(face, [0, -0.25, 0]), yaw: 1, dist: 2.7, h: -0.15, fov: 44 },
      { f: C.want + 2, at: add3(face, [0.05, -0.3, 0]), yaw: -1, dist: 2.55, h: -0.15, fov: 44 },
      // across the room to the empty flask by the window: this is what did it
      { f: D, at: add3(FLASK, [0, 0.32, 0]), yaw: -6, dist: 1.25, h: 0.12, fov: 40 },
    ]);
    const focus: V3 = F < C.want + 4 ? face : add3(FLASK, [0, 0.3, 0]);
    return stage(
      "day",
      cam,
      focus,
      man("spidey", SEAT, {
        pose,
        mood: F < C.himself ? "wide" : "sad",
        gaze: gz([[0, [0, 0.2]], [C.six - 2, [-1.2, -0.6]], [C.arms + 10, [1.3, -0.4]], [C.himself - 2, [0, -1.2]]]),
        blink: blinkAt(C.arms + 9, C.himself + 2),
        brow: 0.8 * bump(C.six - 2, 3, 14) + 0.6 * bump(C.arms + 10, 3, 12) - 0.4 * clamp01((F - C.himself) / 8),
      }),
    );
  };

  // ============================================================ THE NIGHT BEFORE: the same flask, full; he picks it up
  const night = () => {
    const STAND: Pose = { view: 0, armR: [12, 18], armL: [-10, -14], legR: [7, 1], legL: [-7, -1], head: 0, lean: 0 };
    const reachK = track(F, [[C.formula - 10, 0], [C.formula + 4, 1, "io"]]); // look, then reach
    const liftK = track(F, [[C.formula + 8, 0], [C.formula + 22, 1, "io"]]); // grip, lift to the light
    const drinkK = track(F, [[C.drank - 8, 0], [C.drank + 10, 1, "io"]]); // to the face, the head goes back
    // the right arm: down at his side, out to the flask (the wrist on its neck), up to look at it, up to the face
    const GRAB = reachArm("spidey", STAND, "armR", [FLASK[0] - DESK_AT[0] - 0.04, FLASK[1] + 0.3 - DESK_AT[1]], "down");
    const armR: [number, number] = reachK < 1 ? m2([12, 18], GRAB, reachK) : liftK < 1 ? m2(GRAB, [64, 150], liftK) : m2([64, 150], [40, 170], drinkK);
    const pose: Pose = {
      ...STAND,
      armR,
      armL: drinkK > 0 ? m2([-10, -14], [-18, -26], drinkK) : [-10 - 4 * Math.sin(F / 23), -14],
      head: lerp(lerp(4, 9, reachK) - 6 * liftK, -12, drinkK),
      lean: 3 * reachK - 2 * liftK,
    };
    const J = heroJoints("spidey", pose);
    const held = F >= C.formula + 6;
    const hand: V3 = [DESK_AT[0] + J.armR.tip[0], DESK_AT[1] + J.armR.tip[1], DESK_AT[2] - 0.06];
    const flaskAt: V3 = held ? add3(hand, [0, -0.16, 0]) : FLASK;
    const tilt = held ? -55 * drinkK : 0;
    if (capture) console.log(`CAPPROP ${JSON.stringify({ F, flask: flaskAt, tilt })}`);
    const cam = orbCam(F, [
      { f: D, at: add3(FLASK, [0, 0.32, 0]), yaw: -6, dist: 1.25, h: 0.12, fov: 40 },
      { f: D + 12, at: add3(FLASK, [-0.02, 0.33, 0]), yaw: -7, dist: 1.4, h: 0.12, fov: 40 },
      { f: C.gwen - 6, at: [DESK_AT[0] + 0.55, 1.95, DESK_AT[2] - 0.2], yaw: -14, dist: 4.4, h: -0.2, fov: 44 },
      { f: C.formula + 10, at: [DESK_AT[0] + 0.45, 2.05, DESK_AT[2] - 0.15], yaw: -10, dist: 3.6, h: -0.2, fov: 44 },
      { f: C.drank, at: [DESK_AT[0] + 0.15, 2.4, DESK_AT[2]], yaw: -6, dist: 2.5, h: -0.15, fov: 44 },
      { f: C.turn, at: [DESK_AT[0] + 0.12, 2.42, DESK_AT[2]], yaw: -4, dist: 2.3, h: -0.15, fov: 44 },
    ]);
    const focus: V3 = F < D + 14 ? add3(FLASK, [0, 0.3, 0]) : add3(DESK_AT, [0.2, 2.1, 0]);
    return stage(
      "night",
      cam,
      focus,
      man("spidey", DESK_AT, {
        pose,
        mood: F < C.formula ? "sad" : "neutral",
        gaze: gz([[0, [0.6, -0.8]], [C.gwen - 4, [1.6, -1.1]], [C.formula - 12, [1.2, -0.9]], [C.formula + 14, [1.0, 0.4]], [C.drank - 6, [0.3, 0.6]]]),
        blink: blinkAt(C.gwen + 10, C.powers - 4),
        brow: 0.5 * bump(C.gwen - 4, 4, 20) + 0.4 * bump(C.powers, 3, 12),
      }),
    );
  };
  void PHOTO;

  const shots: { from: number; via?: "fade"; render: () => React.ReactNode }[] = [
    { from: 0, render: morning },
    { from: D, via: "fade", render: night }, // the empty flask in the morning becomes the full one the night before
  ];
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
  return (
    <AbsoluteFill style={{ background: layer === "caps" ? undefined : "#000000", fontFamily: COMIC_FONT }}>
      {layer === "caps"
        ? null
        : only !== undefined
          ? <AbsoluteFill>{shots[only].render()}</AbsoluteFill>
          : shots.map((s, i) => {
              const next = shots[i + 1];
              const to = next ? next.from + (next.via ? FADE : 0) : C.end + 30;
              if (F < s.from || F >= to) return null;
              const op = s.via && F < s.from + FADE ? ease((F - s.from) / FADE) : 1;
              return <AbsoluteFill key={i} style={{ opacity: op }}>{s.render()}</AbsoluteFill>;
            })}
      {layer && layer !== "caps" ? null : <WordCaps />}
    </AbsoluteFill>
  );
};
