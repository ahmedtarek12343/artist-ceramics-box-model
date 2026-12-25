import React from "react";
import { useCurrentFrame } from "remotion";
import { Pose } from "../characters/Figure";
import { Hero, HeroWho, heroJoints } from "../characters/Hero";
import { FaceMood } from "../characters/face";
import { armAt, shoulder, STRIDE, swing, WALK_END, walk } from "../characters/motion";
import { HeroExpr } from "../characters/faceHero";
import { CineStage } from "../comic3d/CineStage";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import L from "../data/spidertake.layout.json";
import T from "../data/spidervariants.timeline.json";

// The card takes of the Spider-Man variants Short (the Scarlet Spider, Spider-Man Noir, Spider-Man 2099), for the Blender sets
// in blender/spider. Like CardTake: a flat drawing, a camera that never moves, two passes ("color", "matte"), cut out by
// scripts/card_cut.py <folder> spidertake. The sheet is 2400 x 2800 (8.8 x 10.27 card units: 5.4 m x 6.3 m), so a whole fight,
// a drop from a lamp post and a glider's dive fit in one take; Blender's camera sees only a part of it.
// The frame is the FILM's frame: every key comes from a cue of the timeline, so a new recording re-times the acting.
// A take is a list of parts; `part` draws one of them alone (its own cut-out, its own plane), for a body that turns to dust,
// a costume that changes on the spot, a card that stands behind another.
type Pt = [number, number];
type PP = Partial<Pose>;
const C = T.cues as Record<string, number>;
/** The frame of a spoken word: the n-th word of a line that starts with `w`. */
const W = (line: string, w: string, n = 0) => Math.round(T.lines.find((l) => l.id === line)!.words.filter((x) => x.w.toLowerCase().startsWith(w))[n].t * T.fps);

type Ease = "io" | "out" | "in" | "back" | "snap" | "lin";
const EZ: Record<Ease, (x: number) => number> = {
  io: (x) => x * x * (3 - 2 * x),
  out: (x) => 1 - (1 - x) ** 3,
  in: (x) => x * x,
  back: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
  snap: (x) => 1 - (1 - x) ** 5,
  lin: (x) => x,
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mixAny = (a: any, b: any, t: number): any =>
  typeof b === "number"
    ? (typeof a === "number" ? a : b) + (b - (typeof a === "number" ? a : b)) * t
    : Array.isArray(b)
      ? b.map((v, i) => mixAny(a?.[i], v, t))
      : b && typeof b === "object"
        ? Object.fromEntries([...new Set([...Object.keys(a ?? {}), ...Object.keys(b)])].map((k) => [k, b[k] === undefined ? a[k] : mixAny(a?.[k], b[k], t)]))
        : t < 0.5 && a !== undefined
          ? a
          : b;
type Key<V> = [frame: number, value: V, ease?: Ease];
/** Key to key: the value at frame f (numbers, points, whole poses). A key's ease shapes the move INTO it; a field a key leaves out holds. */
function key<V>(f: number, keys: Key<V>[], mix: (a: V, b: V, t: number) => V = mixAny): V {
  let acc = keys[0][1];
  if (f <= keys[0][0]) return acc;
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i];
    const [t0] = keys[i - 1];
    if (f < t1) return mix(acc, v1, EZ[e ?? "io"]((f - t0) / (t1 - t0)));
    acc = mix(acc, v1, 1);
  }
  return acc;
}
/** 0 to 1 to 0 round frame t: fast up, slow down (a flinch, a brow, a squash). */
const bump = (f: number, t: number, up = 3, down = 9) => (f < t - up || f > t + down ? 0 : f < t ? EZ.out((f - (t - up)) / up) : 1 - EZ.io((f - t) / down));
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** The arm angles [upper, fore] that put the hand of an arm (shoulder `sh`, bone lengths `l1`, `l2`) on `to`; `bend` 1 or -1 picks the elbow's side. */
const armTo = (sh: Pt, l1: number, l2: number, to: Pt, bend = 1): [number, number] => {
  const dx = to[0] - sh[0];
  const dy = to[1] - sh[1];
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, Math.hypot(dx, dy)));
  const base = Math.atan2(dx, -dy);
  const a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * bend;
  const el: Pt = [sh[0] + Math.sin(base + a) * l1, sh[1] - Math.cos(base + a) * l1];
  return [((base + a) * 180) / Math.PI, (Math.atan2(to[0] - el[0], -(to[1] - el[1])) * 180) / Math.PI];
};
type Who = { who: HeroWho; x: number; y?: number; face?: 1 | -1 };
/** The arm angles that put `a`'s hand on a point of the take (the card's own place and mirror are undone here). */
const reach = (a: Who, pose: PP, k: "armR" | "armL", to: Pt, bend = 1, extra = 0.05): [number, number] => {
  const J = heroJoints(a.who, pose)[k];
  return armTo(J.sh, dist(J.sh, J.el), dist(J.el, J.ha) + extra, [(to[0] - a.x) * (a.face ?? 1), to[1] - (a.y ?? 0)], bend);
};
/** A joint of a card, in the take. */
const at = (a: Who, p: Pt): Pt => [a.x + p[0] * (a.face ?? 1), (a.y ?? 0) + p[1]];

type Act = Who & { F: number; rot?: number; sq?: number; z?: number; pose: PP; mood?: FaceMood; expr?: HeroExpr; gaze?: [number, number]; blink?: number; brow?: number; wind?: number; item?: boolean; glow?: number; talk?: number };
/** A card in a take: placed, mirrored, tipped (`rot` degrees about its feet), squashed from its feet (`sq`). */
const Actor: React.FC<Act> = ({ who, F, x, y = 0, face = 1, rot = 0, sq = 0, z = 0, pose, mood, expr, gaze, blink, brow, wind = 0, item = true, glow = 0, talk }) => (
  <group position={[x, y, z]} rotation={[0, 0, (rot * Math.PI) / 180]} scale={[1 + sq * 0.6, 1 - sq, 1]}>
    <Hero who={who} facing={face} shadow={false} glow={glow} frame={F} fps={30} pose={pose} mood={mood} expr={expr} gaze={gaze} blink={blink} brow={brow} wind={wind} item={item} talk={talk} name={who} />
  </group>
);
const STAND: PP = { armR: [9, 14], armL: [-9, -14], legR: [7, 1], legL: [-7, -1], lean: 0, head: 0, turn: 0, headTurn: 0 };
const ell = (cx: number, cy: number, rx: number, ry: number, n = 14): Pt[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 2 * Math.PI) * rx, cy + Math.sin((i / n) * 2 * Math.PI) * ry] as Pt);
const rotp = (p: Pt, c: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [c[0] + (p[0] - c[0]) * Math.cos(a) - (p[1] - c[1]) * Math.sin(a), c[1] + (p[0] - c[0]) * Math.sin(a) + (p[1] - c[1]) * Math.cos(a)];
};

type Part = { id: string; el: React.ReactNode };

// ---- small drawn things
const Poly: React.FC<{ pts: Pt[]; fill: string; ink?: number; z?: number; k: string }> = ({ pts, fill, ink = 0.012, z = 0, k }) => <InkShape pts={pts} fill={fill} ink={ink} z={z} seed={k} />;
/** A spider: a body, a head, eight legs. `s` is its length in card units, `a` its heading in degrees. */
const Bug: React.FC<{ p: Pt; s: number; a?: number; col?: string; leg?: string; z?: number; k: string; walk?: number }> = ({ p, s, a = 0, col = "#0E0C14", leg, z = 0.06, k, walk = 0 }) => {
  const q = (u: number, v: number): Pt => rotp([p[0] + u * s, p[1] + v * s], p, a);
  return (
    <>
      {[-1, 1].flatMap((sd) =>
        [0.34, 0.14, -0.06, -0.26].map((v, i) => {
          const w = 0.1 * Math.sin(walk * 1.9 + i * 1.7 + sd);
          return <Ribbon key={`${k}l${sd}${i}`} pts={[q(sd * 0.12, v * 0.6), q(sd * 0.5, v + 0.22 + w), q(sd * 0.78, v - 0.18 + w)]} width={0.085 * s} color={leg ?? col} z={z} seed={`${k}l${sd}${i}`} />;
        }),
      )}
      <Poly k={`${k}b`} pts={ell(0, 0, 0.3, 0.4, 10).map(([u, v]) => q(u, v - 0.25))} fill={col} ink={0} z={z + 0.004} />
      <Poly k={`${k}h`} pts={ell(0, 0, 0.2, 0.2, 8).map(([u, v]) => q(u, v + 0.3))} fill={col} ink={0} z={z + 0.004} />
    </>
  );
};
/** Ash coming off a body that turns to dust, at dust-time `t` (frames). The body lies from its feet (u = 0) to its head (u = 1);
 *  a place lets go at t = u * 72 (+ up to 14): Blender eats the card away on the same clock (film.py, `erode`). */
const Ash: React.FC<{ t: number; feet: Pt; head: Pt; n?: number }> = ({ t, feet, head, n = 340 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const u = rnd(i, 1);
      const a = t - (u * 72 + rnd(i, 2) * 14);
      const life = 34 + 44 * rnd(i, 3);
      if (a < 0 || a > life) return null;
      const x = feet[0] + (head[0] - feet[0]) * u + (0.02 + 0.034 * rnd(i, 4)) * a + 0.0007 * a * a;
      const y = feet[1] + (head[1] - feet[1]) * Math.max(0, u - 0.45) * 1.8 + 0.5 * rnd(i, 5) + (0.01 + 0.022 * rnd(i, 6)) * a + 0.05 * Math.sin(a * 0.2 + i);
      const r = (0.018 + 0.04 * rnd(i, 7)) * (1 - a / life) ** 0.6;
      return <Poly key={i} k={`ash${i}`} pts={ell(x, y, r, r * (0.7 + 0.5 * rnd(i, 8)), 6)} fill={["#D8CFC2", "#B4A99C", "#8E8378", "#C8544E", "#5E78C0"][Math.floor(rnd(i, 9) * 4.4)]} ink={0} z={0.02 + 0.0001 * i} />;
    })}
  </>
);

// ------------------------------------------------------------------ the roof: Ben in Peter's arms (the hook, and the end that meets it)
const BX = 0.7;
const PX = BX - 1.6;
const benW: Who = { who: "benspidey", x: BX };
const petW: Who = { who: "peterspidey", x: PX };
// Peter sits back on his heels, knees toward us, feet out to the sides; Ben lies across in front of him, head on Peter's arm,
// one hand up on Peter's chest, and Peter's hand over it
// The owner on the first kneel (shins out to both sides): "as if his legs are broken ... it seems like he doing splits". So he
// kneels turned three-quarter and sits back on his heels: both thighs forward, toward Ben, both shins folded back under them.
const PETER_K: PP = { turn: 34, legR: [66, -93], legL: [52, -97], lean: 8, head: 18, headTurn: 0, fingR: { c: 0.7, s: 0.1, t: 0.6 }, fingL: { c: 0.5, s: 0.2, t: 0.5 } };
const PKJ = heroJoints("peterspidey", PETER_K);
const MEET: Pt = [PX + PKJ.chest[0] + 0.4, PKJ.chest[1] - 0.02]; // where their hands meet: on Peter's chest, on Ben's side
const PIETA = (() => {
  const ben: PP = { lean: -70, legR: [80, 86], legL: [72, 84], head: -10, turn: 0, headTurn: 0, armL: [-84, -70], fingR: { c: 0.5, s: 0.1, t: 0.5 }, fingL: { c: 0.4 } };
  ben.armR = reach(benW, ben, "armR", MEET, 1);
  const pet: PP = { ...PETER_K };
  // (the owner: "this 90 deg arm twist is bad". A hand on a spot right at his own chest folds the arm shut with the elbow up by
  // his head. So his hand lies further out, on Ben's chest, and the elbow hangs DOWN.)
  pet.armR = reach(petW, pet, "armR", [MEET[0] + 0.42, MEET[1] - 0.16], -1);
  pet.armL = reach(petW, pet, "armL", [PX + 0.25, PKJ.chest[1] - 0.5], 1);
  return { ben, pet };
})();
const ASH = { feet: [BX + 1.5, 0.1] as Pt, head: [BX - 1.3, 0.55] as Pt };

const hook = (F: number): Part[] => {
  const d = C.dust;
  const open = { c: 0.12, s: 0.6, t: 0.7 };
  // (his hands in his lap, palms up: upper arms a little out, forearms in toward the middle)
  const empty = (out: number, inw: number): PP => ({ armR: [out, -inw], armL: [-out, inw] });
  const pet = key<PP>(F, [
    [0, PIETA.pet],
    [d - 10, { lean: 12, head: 22 }],
    [d + 4, { lean: 13, head: 23 }],
    [d + 22, { lean: 9, head: 21, ...empty(30, 34), fingR: open, fingL: open }, "io"], // his arms are empty: both hands open in front of him
    [C.clone + 26, { lean: 6, head: 25, ...empty(26, 44) }],
    [C.clone + 44, { lean: 7, head: 26 }],
    [C.clone + 60, { lean: 10, head: 32, ...empty(22, 58), fingR: { c: 1, s: 0, t: 0 }, fingL: { c: 1, s: 0, t: 0 } }], // the fists close on the ash
    [C.three + 20, { lean: 11, head: 34 }],
  ]);
  const ben = key<PP>(F, [[0, PIETA.ben], [22, { head: -18 }], [d, { head: -20 }]]);
  const shake = F > d + 22 ? 0.6 * Math.sin(F * 0.9) * Math.max(0, 1 - (F - d - 22) / 60) : 0;
  return [
    { id: "peter", el: <Actor {...petW} F={F} z={-0.06} pose={{ ...pet, lean: (pet.lean ?? 0) + shake }} mood={F < d + 26 ? "wide" : "sad"} expr={F > d - 4 && F < d + 26 ? "shout" : F > C.clone + 58 ? "pain" : undefined} gaze={F < d + 14 ? [0.6, -1.6] : [0.25, -1.9]} blink={key(F, [[C.clone + 56, 0], [C.clone + 64, 1]])} brow={F < d ? 0.5 : -0.3} /> },
    { id: "ben", el: <Actor {...benW} F={F} pose={ben} mood="sad" expr="pain" /> },
    { id: "ash", el: <><Ash t={F + 19} {...ASH} />{/* the last of it runs out of his hands */}<Ash t={F - C.clone + 30} feet={[PX + 0.5, 0.75]} head={[PX - 0.1, 0.75]} n={70} /></> },
  ];
};

// ------------------------------------------------------------------ the roof: the Scarlet Spider drops in where Peter knelt
const READY: PP = { turn: 26, headTurn: 8, lean: 4, legR: [17, 4], legL: [-13, -4], armR: [24, 118], fingR: { c: 1, t: 0 }, armL: [-24, -46], fingL: { c: 0.8, t: 0.2 }, toeR: 30, toeL: -10, head: 0 };
const AIR: PP = { lean: 12, legR: [56, -44], legL: [-50, 46], armR: [70, 150], armL: [-74, -150], head: 12, turn: 0, headTurn: 0 };
const LANDED: PP = { lean: 16, legR: [66, -60], legL: [-62, 58], armR: [18, 6], armL: [-64, -110], head: 16, turn: 8, headTurn: 0, fingR: { c: 0.1, s: 0.7, t: 0.8 } };
/** A drop from `h` card units up: starts at frame f0, on the ground `n` frames later (it speeds up all the way down). */
const drop = (F: number, f0: number, n: number, h: number) => (F <= f0 ? h : F >= f0 + n ? 0 : h * (1 - ((F - f0) / n) ** 2));
const intro = (F: number): Part[] => {
  const t0 = C.three - 16; // (in the air before the line starts: the camera finds him already coming down)
  const land = t0 + 22;
  const look = W("three", "two") - 6;
  const pose = key<PP>(F, [
    [t0, AIR],
    [land - 3, AIR],
    [land + 1, LANDED, "snap"],
    [land + 10, { ...LANDED, lean: 18 }],
    [land + 26, READY, "back"],
    [look, READY],
    [look + 10, { ...READY, turn: 30, headTurn: 26, head: -10, armR: [18, 96] }],
    [look + 34, { ...READY, turn: 32, headTurn: 30, head: -14, armR: [14, 70], fingR: { c: 0.4, t: 0.4 } }],
  ]);
  return [{ id: "scarlet", el: <Actor who="scarlet" F={F} x={PX} y={drop(F, t0, 22, 7.4)} sq={0.13 * bump(F, land + 1, 2, 7)} pose={pose} mood={F < look ? "angry" : "neutral"} gaze={F > look - 4 ? [1.6, 1.2] : [0, -0.5]} wind={key(F, [[t0, 1], [land + 8, 0.9], [land + 30, 0.35]])} /> }];
};

// ------------------------------------------------------------------ the street: Noir comes down off the lamp
const PERCH: PP = { lean: 14, legR: [74, -66], legL: [-72, 64], armR: [14, -24], armL: [-14, 24], head: 20, turn: 0, headTurn: 0 };
const TALL: PP = { turn: 14, headTurn: 0, lean: 1, legR: [11, 2], legL: [-9, -2], armR: [14, 26], armL: [-14, -30], fingR: { c: 1, t: 0 }, fingL: { c: 1, t: 0 }, head: -2 };
const LAMP_H = 4.6 / L.mPerUnit; // the top of the lamp's arm, in card units (sets.py: street_lamp)
const noir = (F: number): Part[] => {
  const go = C.noir + 6;
  const n = 26;
  const land = go + n;
  const look = C.idol - 22;
  const pose = key<PP>(F, [
    [go - 8, PERCH],
    [go, { ...PERCH, lean: 22, head: 26 }],
    [go + 8, { ...AIR, lean: 6 }, "out"],
    [land - 2, { ...AIR, lean: 2, armR: [84, 160], armL: [-86, -160] }],
    [land + 1, LANDED, "snap"],
    [land + 9, { ...LANDED, lean: 18 }],
    [land + 24, TALL, "back"],
    [look, TALL],
    [look + 9, { ...TALL, turn: 4, headTurn: -30, head: 4 }],
  ]);
  return [{ id: "noir", el: <Actor who="noir" F={F} x={0} y={drop(F, go, n, LAMP_H)} sq={0.13 * bump(F, land + 1, 2, 7)} pose={pose} mood={F < land + 20 ? "angry" : "neutral"} gaze={F > look - 4 ? [-1.6, -0.2] : [0, -0.6]} wind={key(F, [[go, 0.5], [go + 10, 1], [land + 6, 0.9], [land + 28, 0.45]])} /> }];
};

// ------------------------------------------------------------------ the street: the statue, the bite, and the suit
const idolTake = (F: number): Part[] => {
  const st = C.statue;
  const kid: Who = { who: "peternoir", x: key(F, [[st + 4, 0], [st + 20, 0.5, "out"]]) };
  const base: PP = { turn: 10, headTurn: 0, legR: [8, 1], legL: [-8, -1], lean: 0, head: 6 };
  // the bitten hand: up where he can see it, shaken, then held by the wrist
  const hurt: Pt = key<Pt>(F, [[C.idol, [0.62, 2.1]], [C.idol + 5, [0.7, 2.3], "snap"], [C.idol + 26, [0.66, 2.05]], [st - 6, [0.5, 1.7]], [st + 16, [0.3 + 0.5, 1.45]]]);
  const shk = F > C.idol + 4 && F < C.idol + 26 ? 0.13 * Math.sin((F - C.idol) * 1.7) * (1 - (F - C.idol - 4) / 22) : 0;
  const hold: Pt = [-0.42, 1.62];
  const body = key<PP>(F, [[C.idol, base], [C.idol + 4, { ...base, lean: -7, head: -4 }, "snap"], [C.idol + 22, { ...base, lean: -2, head: 4 }], [st - 4, { ...base, lean: 3, head: 14 }], [st + 3, { ...base, lean: -9, head: 2 }, "snap"], [st + 20, { ...base, lean: 12, head: 20, legR: [14, 3], legL: [-10, -3] }]]);
  const p: PP = { ...body, fingR: { c: 0.3, s: 0.6, t: 0.6 }, fingL: { c: 0.6, s: 0.2, t: 0.6 } };
  p.armR = reach(kid, p, "armR", [kid.x + hurt[0] - (F > st ? kid.x : 0) + shk, hurt[1]], -1);
  // the other hand holds the statue until he lets it fall, then goes to the bitten wrist
  const J = heroJoints("peternoir", p);
  const wrist: Pt = at(kid, [J.armR.ha[0] - 0.02, J.armR.ha[1] - 0.06]);
  const grab = key(F, [[st + 4, 0], [st + 16, 1]]);
  p.armL = reach(kid, p, "armL", [hold[0] + (wrist[0] - hold[0]) * grab, hold[1] + (wrist[1] - hold[1]) * grab], 1);
  const J2 = heroJoints("peternoir", p);
  const hand = at(kid, J2.armL.ha);
  const fell = Math.max(0, F - st);
  const idol: Pt = F <= st ? [hand[0] - 0.02, hand[1] + 0.2] : [hold[0] - 0.02 - 0.012 * Math.min(fell, 12), Math.max(0.2, hold[1] + 0.2 - 0.012 * fell * fell)];
  const tip = F <= st ? 0 : Math.min(80, fell * 7);
  const crack = key(F, [[C.idol + 24, 0], [C.idol + 44, 1]]);
  const out = (i: number) => C.idol + 30 + i * 7; // when each spider comes out of it
  const kidEl = (
    <>
      <Actor {...kid} F={F} sq={0.07 * bump(F, C.idol + 4, 2, 6) + 0.05 * bump(F, st + 3, 2, 6)} pose={p} mood="wide" expr={F < C.idol + 22 || F > st ? "pain" : "scared"} gaze={F < C.idol + 26 ? [1.4, 0.6] : F < st ? [-1.4, -1] : [0.6, -1.4]} brow={0.6} />
      {/* the spider that bit him: on the back of his hand, then shaken off */}
      {F < C.idol + 12 ? <Bug k="biter" p={at(kid, [J.armR.ha[0] + 0.02, J.armR.ha[1] + 0.08])} s={0.2} a={20} walk={F} /> : F < C.idol + 30 ? <Bug k="biter" p={[kid.x + 0.7 + 0.09 * (F - C.idol - 12), 2.3 + 0.04 * (F - C.idol - 12) - 0.012 * (F - C.idol - 12) ** 2]} s={0.2} a={(F - C.idol) * 31} walk={F} /> : null}
      {/* the statue: a gold spider on a foot, cracked open */}
      <group position={[idol[0], idol[1], 0.05]} rotation={[0, 0, (-tip * Math.PI) / 180]}>
        <Poly k="idf" pts={[[-0.17, -0.2], [0.17, -0.2], [0.12, -0.08], [-0.12, -0.08]]} fill="#8A6420" />
        <Bug k="idol" p={[0, 0.12]} s={0.46} col="#E0A62E" leg="#B07E1E" z={0.004} />
        {crack > 0 ? <Ribbon pts={[[-0.02, 0.3], [0.03, 0.2], [-0.03, 0.1], [0.02, 0.0 + 0.14 * (1 - crack)]]} width={0.022} color="#1A1208" z={0.02} seed="crk" /> : null}
      </group>
      {/* the others come out of it: over his fingers and down, then away over the pavement */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = F - out(i);
        if (a < 0 || a > 90) return null;
        const onHim = F <= st + 2;
        const q: Pt = onHim ? [idol[0] + 0.05 * Math.sin(i * 2.1) + (i % 2 ? 0.012 : -0.01) * a, idol[1] + 0.05 - 0.02 * a] : [hold[0] + (i - 2) * 0.03 * (F - st) + (i % 2 ? 0.12 : -0.1), Math.max(0.05, hold[1] - 0.4 - 0.02 * (F - st) ** 1.6)];
        return <Bug key={i} k={`sp${i}`} p={q} s={0.11} a={onHim ? 180 + 30 * Math.sin(i) : i % 2 ? -90 : 90} walk={F + i * 3} z={0.09} />;
      })}
    </>
  );
  // Noir, later, on the same spot: he straightens, makes a fist of the bitten hand, pulls the goggles down, and goes
  const nw: Who = { who: "noir", x: key(F, [[C.vulture + 4, 0.5], [C.vulture + 14, 3.4, "in"]]), y: key(F, [[C.vulture + 4, 0], [C.vulture + 14, 7.5, "in"]]) };
  const hunched: PP = { turn: 10, headTurn: 0, lean: 12, head: 20, legR: [14, 3], legL: [-10, -3], armR: [20, 80], armL: [-4, 70], fingR: { c: 0.3, s: 0.5, t: 0.5 }, fingL: { c: 0.8, t: 0.3 } };
  const g = C.suit + 44;
  const snap = C.vulture - 9;
  const N0 = heroJoints("noir", TALL);
  const np = key<PP>(F, [
    [C.suit + 6, hunched],
    [C.suit + 24, { ...TALL, armR: [30, 128], fingR: { c: 0.2, s: 0.6, t: 0.6 }, head: 10 }, "back"],
    [C.suit + 34, { fingR: { c: 1, s: 0, t: 0 }, armR: [34, 134] }],
    [g - 4, { armR: [30, 120], head: 4 }],
    [g + 8, { armR: armTo(N0.armR.sh, dist(N0.armR.sh, N0.armR.el), dist(N0.armR.el, N0.armR.ha), N0.head(0.2, 0.32), -1), armL: armTo(N0.armL.sh, dist(N0.armL.sh, N0.armL.el), dist(N0.armL.el, N0.armL.ha), N0.head(-0.2, 0.32), 1), head: 8, fingR: { c: 0.6, t: 0.5 }, fingL: { c: 0.6, t: 0.5 } }],
    [g + 15, { head: -4 }],
    [g + 21, { armR: [28, 142], armL: [-28, -142], head: -2 }], // the hands come down in front of him, elbows first (out through the sides read as a T)
    [g + 28, { ...TALL, armR: [16, 30], armL: [-16, -34] }],
    [snap, { ...TALL, armR: [16, 30], armL: [-16, -34] }],
    [snap + 5, { ...TALL, turn: 26, headTurn: 30, armR: [16, 30], armL: [-16, -34] }, "snap"],
    [C.vulture + 4, { ...LANDED, turn: 26, headTurn: 30, head: -8, armR: [40, 70], armL: [-30, -60] }],
    [C.vulture + 10, { ...AIR, turn: 26, headTurn: 20, armR: [150, 160], armL: [-40, -70], legR: [20, 30], legL: [-30, -60] }, "out"],
  ]);
  const NJ = heroJoints("noir", np);
  const fist = at(nw, NJ.armR.ha);
  return [
    { id: "kid", el: kidEl },
    {
      id: "noir",
      el: (
        <>
          <Actor {...nw} F={F} pose={np} mood={F < g + 12 ? "wide" : "angry"} gaze={F > snap - 3 ? [2, 0.4] : F < C.suit + 40 ? [0.8, -1] : [0, 0]} wind={key(F, [[g, 0.25], [g + 20, 0.9], [snap, 0.7], [C.vulture + 8, 1]])} />
          {F >= C.vulture + 2 ? <Ribbon pts={[fist, [fist[0] + (4.4 - fist[0]) * Math.min(1, (F - C.vulture - 2) / 3), fist[1] + (10 - fist[1]) * Math.min(1, (F - C.vulture - 2) / 3)]]} width={0.03} color="#D8DCE8" z={0.07} seed="web" /> : null}
        </>
      ),
    },
  ];
};

// ------------------------------------------------------------------ the street: the Vulture, Aunt May, and one punch
const vultureTake = (F: number): Part[] => {
  const hit = C.finished;
  const land = hit - 15;
  const may: Who = { who: "may", x: key(F, [[C.vulture - 10, -1.75], [land, -2.0]]) };
  const mp = key<PP>(F, [
    [C.vulture, { turn: 20, headTurn: 6, lean: -10, legR: [10, 6], legL: [-8, -8], armR: [64, 158], armL: [-36, -150], head: 8, fingR: { c: 0.2, s: 0.7 }, fingL: { c: 0.2, s: 0.7 } }],
    [land, { lean: -13, head: 10 }],
    [land + 5, { armR: [58, 140], armL: [-36, -130], head: 2 }],
    [hit + 2, { lean: -15, armR: [64, 158], armL: [-36, -150], head: 10 }, "snap"],
    [hit + 22, { lean: -3, armR: [30, 150], armL: [-12, -30], head: 0, legR: [8, 1], legL: [-8, -1], fingR: { c: 0.5 }, fingL: { c: 0.4 } }],
  ]);
  const vx = key(F, [[C.vulture - 10, 1.25], [land - 2, 0.35], [land + 5, 0.62, "out"], [hit, 0.62], [hit + 3, 0.92], [hit + 17, 6.2]]); // (the fist stays on his jaw three frames, then he is SEEN going: out in one frame read as a cut)
  const vy = key(F, [[hit + 3, 0], [hit + 9, 0.9, "out"], [hit + 17, 1.5]]);
  const vrot = key(F, [[hit, 0], [hit + 3, -10], [hit + 17, -78, "out"]]);
  const stalk = Math.sin((F - C.vulture) * 0.42);
  const vp = key<PP>(F, [
    [C.vulture - 10, { turn: 22, headTurn: 6, lean: 13, head: -2, armR: [74, 98], armL: [42, 112], legR: [14, 2], legL: [-12, -4], fingR: { c: 0.3, s: 1, t: 1 }, fingL: { c: 0.3, s: 1, t: 1 } }],
    [land - 2, { lean: 18, armR: [86, 92], armL: [58, 104] }],
    [land + 6, { lean: -6, head: -12, armR: [50, 130], armL: [-60, -140] }, "snap"],
    [hit - 1, { lean: -4, head: -10 }],
    [hit + 3, { lean: -30, head: -34, armR: [88, 70], armL: [60, 80], legR: [50, 30], legL: [34, 60] }, "snap"],
  ]);
  if (F < land - 2) vp.legR = [14 + 5 * stalk, 2 + 8 * Math.max(0, stalk)];
  const vult: Who = { who: "vulture", x: vx, y: vy, face: -1 };
  // Noir: down between them, up out of the crouch with the fist already going
  const VJ = heroJoints("vulture", vp);
  const jaw = at(vult, VJ.head(0.1, 0.12));
  const nw: Who = { who: "noir", x: key(F, [[land, -0.78], [hit - 4, -0.74], [hit, -0.5, "in"], [hit + 8, -0.4, "out"]]), y: drop(F, land - 14, 14, 7.6) };
  const swing: PP = { turn: 30, headTurn: 10, lean: 16, legR: [26, 6], legL: [-20, -10], armL: [-30, -80], head: 0, fingR: { c: 1, t: 0 }, fingL: { c: 1, t: 0 } };
  const np = key<PP>(F, [
    [land - 14, { ...AIR, turn: 20 }],
    [land - 2, { ...AIR, turn: 24 }],
    [land + 1, { ...LANDED, turn: 28, armR: [10, 20], armL: [-40, -90] }, "snap"],
    [hit - 6, { ...swing, lean: -8, armR: [-34, 96], legR: [14, 4], legL: [-16, -8] }, "io"],
    [hit, { ...swing, armR: reach(nw, swing, "armR", jaw, -1, 0.1) }, "in"],
    [hit + 3, { ...swing, lean: 19, armR: reach(nw, { ...swing, lean: 19 }, "armR", jaw, -1, 0.1) }],
    [hit + 8, { ...swing, lean: 22, armR: [112, 118] }, "out"],
    [hit + 20, { ...TALL, turn: 16, armR: [20, 60] }],
    [hit + 26, { ...TALL, turn: 8, headTurn: -26 }],
    [C.miguel - 8, { ...TALL, turn: 0, headTurn: 0, head: 0 }],
  ]);
  return [
    {
      id: "mayvult",
      el: (
        <>
          <Actor {...may} F={F} pose={mp} sq={0.06 * bump(F, hit + 1, 2, 6)} mood="wide" expr={F < hit + 12 ? "scared" : undefined} gaze={F < land ? [1.6, 0.6] : [1.2, 0.4]} brow={0.6} />
          <Actor {...vult} F={F} rot={vrot} pose={vp} mood="angry" expr={F < land + 2 ? "grin" : F < hit ? "ooh" : "pain"} gaze={F < land ? [1.6, -0.3] : [1.2, 0.2]} wind={F > hit ? 1 : 0.3} />
        </>
      ),
    },
    { id: "noir", el: <Actor {...nw} F={F} z={0.05} sq={0.12 * bump(F, land + 1, 2, 6)} pose={np} mood={F > hit + 18 ? "neutral" : "angry"} gaze={F > hit + 30 ? [0, 0] : F > hit + 20 ? [-1.5, 0] : [1.4, 0.2]} wind={key(F, [[land - 14, 1], [land + 8, 0.8], [hit + 4, 1], [hit + 26, 0.45]])} /> },
  ];
};

// ------------------------------------------------------------------ the lab: Spider-Man 2099, Miguel, his boss, the tank
const MX = 1.64; // where Miguel stands
const TX = -2.3; // the middle of the tank (sets.py: 2.4 m to his right)
const TY = 0.6 / L.mPerUnit; // its floor
const Q: PP = { turn: 10, headTurn: 0, lean: 0, head: 0, legR: [8, 1], legL: [-8, -1], armR: [17, 32], armL: [-17, -32], fingR: { c: 0.2, s: 0.7, t: 0.7 }, fingL: { c: 0.2, s: 0.7, t: 0.7 } };
const SCI = W("miguel", "scientist");
const HOOKED = C.boss + 62; // it bites AFTER he has drunk it (the word itself comes before the glass is at his lips)
/** The lab coat Miguel: one acting track from the dissolve to the tank (parts "boss" and, with fangs and claws, "m2"). */
const miguelAct = (F: number) => {
  const run0 = C.reset + 4;
  const run1 = C.reset + 36;
  const ph = (F - run0) / 11;
  const x = key(F, [[run0, MX], [run1, TX, "io"]]);
  const along = (MX - x) / (MX - TX);
  // up the two steps of the tank's foot, then (for "fangs") the jump down off it
  const jump = C.fangs + 14;
  const y = F < jump ? key(F, [[run0, 0], [run0 + 1, 0]]) + (along > 0.4 ? TY * Math.min(1, (along - 0.4) / 0.28) : 0) + (F > run0 && F < run1 ? 0.06 * Math.abs(Math.sin(ph * Math.PI)) : 0) : TY * (1 - Math.min(1, (F - jump) / 7) ** 2);
  const brace: PP = { turn: 0, lean: 0, head: 10, legR: [10, 1], legL: [-10, -1], armR: [40, 150], armL: [-40, -150], fingR: { c: 0, s: 0.8, t: 0.9 }, fingL: { c: 0, s: 0.8, t: 0.9 } };
  const curl: PP = { turn: 0, lean: 6, head: 30, legR: [34, -30], legL: [-34, 30], armR: [-14, -118], armL: [14, 118], fingR: { c: 0.9 }, fingL: { c: 0.9 } };
  const claws = { c: 0.25, s: 1, t: 1 };
  const pose = key<PP>(F, [
    [SCI - 6, Q],
    [SCI + 14, { ...Q, armR: [10, 16], armL: [-10, -16], fingR: { c: 0.4, s: 0.1, t: 0.3 }, fingL: { c: 0.4, s: 0.1, t: 0.3 } }],
    [C.boss - 8, { ...Q, armR: [10, 16], armL: [-12, -112], fingL: { c: 0.6, t: 0.4 }, headTurn: 14 }], // a hand to his lapel as the boss comes over
    [C.boss + 24, { headTurn: 18 }],
    [HOOKED + 10, { lean: -5, head: 12, headTurn: 0, armL: [-30, -150], fingL: { c: 0.3, s: 0.6 } }, "snap"], // a hand to his head
    [C.reset - 2, { lean: -8, head: 16 }],
    [run0, { turn: 0, lean: -12, head: 12, armL: [-40, -70], armR: [30, 50], fingR: { c: 0.4 } }],
    [run1, { turn: 0, lean: -10, head: 10 }],
    [run1 + 9, brace, "back"],
    [C.rigged + 40, { ...brace, head: 4 }],
    [C.rigged + 48, { ...brace, lean: -6, head: -16, armR: [70, 96], armL: [-70, -96] }, "snap"], // it starts: thrown back against the glass
    [C.rigged + 62, { ...brace, lean: 4, head: 12 }],
    [C.fangs - 12, curl],
    [C.fangs + 6, curl],
    [jump, { ...curl, lean: 12, legR: [40, -36], legL: [-40, 36] }],
    [jump + 3, { ...AIR, armR: [40, 100], armL: [-40, -100] }, "out"],
    [jump + 8, { ...LANDED, armR: [20, 10], armL: [-20, -10], head: 26 }, "snap"],
    [C.fangs_w - 3, { turn: 0, lean: 3, head: 4, legR: [13, 2], legL: [-13, -2], armR: [48, 148], armL: [-48, -148], fingR: claws, fingL: claws }, "back"], // up, both hands in front of him: claws
    [C.fangs_w + 3, { head: -6 }],
    [C.ben, { head: -4, armR: [44, 142], armL: [-44, -142] }],
  ]);
  if (F > run0 && F < run1) {
    const s = Math.sin(ph * Math.PI * 2);
    pose.legR = [8 - 16 * Math.max(0, -s), 2];
    pose.legL = [-8 - 18 * Math.max(0, s), -2];
  }
  const sq = 0.12 * bump(F, jump + 8, 2, 7) + 0.05 * bump(F, HOOKED + 2, 2, 6);
  const sip = C.boss + 46; // the glass is at his lips
  return { x, y, pose, sq, sip, jump };
};
const Glass: React.FC<{ p: Pt; tilt?: number; full?: number }> = ({ p, tilt = 0, full = 1 }) => (
  <group position={[p[0], p[1], 0.08]} rotation={[0, 0, (tilt * Math.PI) / 180]}>
    <Poly k="gl" pts={[[-0.075, 0.2], [0.075, 0.2], [0.06, 0], [-0.06, 0]]} fill="#DCEFF8" ink={0.01} />
    {full > 0 ? <Poly k="gq" pts={[[-0.066, 0.02 + 0.13 * full], [0.066, 0.02 + 0.13 * full], [0.055, 0.015], [-0.055, 0.015]]} fill="#E48A1E" ink={0} z={0.004} /> : null}
  </group>
);
const labTake = (F: number): Part[] => {
  const M = miguelAct(F);
  const mw: Who = { who: "miguel", x: M.x, y: M.y };
  // Spider-Man 2099, before: he shows the claws, cuts the air, and stands the way Miguel will
  const sp = key<PP>(F, [
    [C.miguel, { ...Q, armR: [30, 60], armL: [-30, -60] }],
    [C.miguel + 20, { ...Q, turn: 16, armR: [72, 152], armL: [-34, -70], head: -4 }, "back"],
    [C.miguel + 30, { ...Q, turn: 16, armR: [78, 156], armL: [-34, -70], head: -4 }],
    [C.miguel + 37, { ...Q, turn: 4, lean: 8, armR: [-10, 30], armL: [-40, -90], head: 6 }, "snap"],
    [SCI - 8, Q, "back"],
  ]);
  // the boss: in from the right with a glass, hands it over, a hand on Miguel's shoulder when it bites
  const give = C.boss + 22;
  const leave = C.reset + 12;
  const sw: Who = { who: "stone", x: key(F, [[C.boss - 22, 5.0], [C.boss + 8, 3.02, "out"], [leave, 3.02], [leave + 34, 5.6, "in"]]), y: 0, face: F > leave + 3 ? 1 : -1 };
  const walk = F < C.boss + 8 || F > leave ? Math.sin((F - C.boss) * 0.5) : 0;
  const MJ0 = heroJoints("miguel", M.pose);
  const offer: Pt = [MX + 0.72, 2.0];
  const sBase: PP = { turn: 22, headTurn: 4, lean: 2, head: 0, legR: [8 + 5 * walk, 1 + 8 * Math.max(0, walk)], legL: [-8 + 5 * walk, -1 - 8 * Math.max(0, -walk)], armL: [-10, -18], fingR: { c: 0.7, s: 0.1, t: 0.7 }, fingL: { c: 0.5 } };
  const shoulder = at(mw, [MJ0.armR.sh[0] + 0.02, MJ0.armR.sh[1] + 0.06]);
  const sHand = key<Pt>(F, [[C.boss - 22, [sw.x - 0.5, 1.75]], [C.boss + 6, [sw.x - 0.6, 1.8]], [give - 4, offer], [give + 6, offer], [give + 18, [sw.x - 0.42, 1.5]], [HOOKED + 4, [sw.x - 0.42, 1.5]], [HOOKED + 16, shoulder], [C.reset, shoulder], [C.reset + 8, [sw.x - 0.5, 1.9], "out"], [C.reset + 30, [sw.x - 0.36, 1.45]]]);
  const stone: PP = { ...sBase, armR: reach(sw, sBase, "armR", sHand, -1) };
  // Miguel's right hand: takes the glass, drinks, lets it fall
  const mp: PP = { ...M.pose };
  const lips = at(mw, MJ0.head(0.03, 0.1));
  const mHand = key<Pt>(F, [[give - 8, at(mw, MJ0.armR.ha)], [give, [offer[0] - 0.02, offer[1]]], [give + 8, [offer[0] - 0.05, offer[1] - 0.05]], [M.sip - 4, [lips[0] + 0.1, lips[1] - 0.12]], [M.sip + 10, [lips[0] + 0.1, lips[1] - 0.1]], [HOOKED - 2, [MX + 0.55, 1.8]], [HOOKED + 12, [MX + 0.5, 1.4]]]);
  const holding = F >= give - 8 && F < C.reset;
  if (holding) mp.armR = reach(mw, mp, "armR", mHand, -1);
  const drink = F > M.sip - 4 && F < M.sip + 12;
  if (drink) mp.head = (mp.head ?? 0) - 12;
  const fall = Math.max(0, F - HOOKED - 6);
  const glass: Pt = F < give ? [sHand[0] - 0.03, sHand[1] + 0.02] : F < HOOKED + 6 ? [mHand[0] + 0.03, mHand[1] + 0.02] : [MX + 0.56 + 0.012 * Math.min(fall, 14), Math.max(0.04, 1.42 - 0.011 * fall * fall)];
  const inTank = F > C.reset + 36;
  const face = { mood: (F < HOOKED ? "neutral" : "wide") as FaceMood, expr: (F > HOOKED && F < HOOKED + 8 ? "ooh" : F >= HOOKED + 8 && F < C.reset + 40 ? "pain" : F > C.rigged + 46 ? "pain" : inTank ? "grit" : undefined) as HeroExpr | undefined, gaze: (F < C.boss - 10 ? [0, 0] : F < HOOKED ? [1.5, 0] : [0, -1]) as [number, number], blink: F > C.rigged + 60 && F < C.fangs + 8 ? 1 : 0 };
  return [
    { id: "spider", el: <Actor who="s2099" F={F} x={MX} pose={sp} mood="angry" wind={key(F, [[C.miguel, 0.9], [SCI, 0.4]])} /> },
    {
      id: "boss",
      el: (
        <>
          <Actor {...sw} F={F} y={0.04 * Math.abs(walk)} pose={stone} mood={F > give ? "smirk" : "neutral"} expr={F > HOOKED + 10 && F < C.reset ? "grin" : undefined} gaze={[1.4, 0]} brow={F > give ? -0.3 : 0} />
          <Actor {...mw} F={F} sq={M.sq} pose={mp} {...face} />
          {F > C.boss - 22 ? <Glass p={glass} tilt={drink ? -55 : F > HOOKED + 6 ? Math.min(90, fall * 9) : 0} full={F > M.sip + 6 ? 0.2 : 1} /> : null}
        </>
      ),
    },
    { id: "m2", el: <Actor who="miguel2" F={F} x={M.x} y={M.y} sq={M.sq} pose={M.pose} mood={F > C.fangs_w - 4 ? "angry" : "wide"} expr={F > C.fangs_w - 4 ? (F > C.fangs_w + 20 ? "shout" : "grit") : F > M.jump ? "pain" : undefined} gaze={F > C.fangs_w - 2 ? [0, 0] : [0.6, -1]} blink={F < C.fangs + 8 ? 1 : 0} /> },
  ];
};
// the supervisor at the screens: three taps on the thing in his hand, a look over his shoulder at the tank
const rigTake = (F: number): Part[] => {
  const tap = (i: number) => C.rigged + 8 + i * 13;
  const dw: Who = { who: "delgato", x: 0 };
  const base: PP = { turn: 18, headTurn: 0, lean: 3, head: 14, legR: [8, 1], legL: [-8, -1], fingL: { c: 0.6, t: 0.6 }, fingR: { c: 0.9, p: 1, t: 0.2 } };
  const dev: Pt = [-0.12, 1.42]; // (at his belt, in front of him: at chest height both arms folded shut and crossed, and the owner sent it back)
  const press = Math.max(...[0, 1, 2].map((i) => bump(F, tap(i), 3, 5)));
  const done = tap(2) + 10;
  const p = key<PP>(F, [[C.rigged, base], [done, base], [done + 12, { ...base, headTurn: 34, head: 0, lean: 0 }], [done + 40, { ...base, headTurn: 30, head: -2 }]]);
  p.armL = reach(dw, p, "armL", dev, -1);
  const J = heroJoints("delgato", p);
  const N0 = J.head(0.0, 0.27);
  p.armR = reach(dw, p, "armR", F < done + 16 ? [dev[0] + 0.2 - 0.06 * press, dev[1] + 0.2 - 0.12 * press] : key<Pt>(F, [[done + 16, [dev[0] + 0.2, dev[1] + 0.2]], [done + 34, [0.42, 1.2], "io"]]), 1); // (elbow out and down; then the hand just drops to his side)
  const J2 = heroJoints("delgato", p);
  const h = at(dw, J2.armL.ha);
  return [
    {
      id: "delgato",
      el: (
        <>
          <Actor {...dw} F={F} pose={p} mood="smirk" expr={F > done + 8 ? "grin" : undefined} gaze={F > done + 6 ? [1.8, 0.2] : [-0.6, -1.4]} brow={-0.4} />
          <group position={[h[0] + 0.02, h[1] + 0.12, 0.07]} rotation={[0, 0, 0.3]}>
            <Poly k="dv" pts={[[-0.17, -0.11], [0.17, -0.11], [0.17, 0.11], [-0.17, 0.11]]} fill="#20242E" />
            <Poly k="dvs" pts={[[-0.14, -0.08], [0.14, -0.08], [0.14, 0.08], [-0.14, 0.08]]} fill={press > 0.5 ? "#FF5A3A" : "#C6FF4A"} ink={0} z={0.004} />
          </group>
        </>
      ),
    },
  ];
};

// ------------------------------------------------------------------ the roof again: two Spider-Men who move as one, and one walks away
const SX = 0.8;
const clones = (F: number): Part[] => {
  const point = W("ben", "ben") - 5;
  const up = C.ben + 30;
  const a: Who = { who: "spidey", x: -SX };
  const b: Who = { who: "scarlet", x: SX, face: -1 };
  const same: PP = { turn: 24, headTurn: 6, lean: 0, head: 0, legR: [9, 1], legL: [-9, -1], armL: [-10, -16], fingR: { c: 0.05, s: 0.8, t: 0.9 }, fingL: { c: 0.5 } };
  const palm = reach(a, same, "armR", [-0.07, 2.12], -1);
  // one track for both: the clone does what Peter does, at the same moment, the other way round
  const both = key<PP>(F, [
    [C.ben, { ...same, armR: [10, 16] }],
    [C.ben + 14, { ...same, armR: [10, 16], head: 9 }],
    [up, { ...same, armR: palm, head: 9 }, "back"],
    [up + 16, { ...same, armR: palm, head: -8 }],
    [point - 8, { ...same, armR: [40, 150], head: -6, lean: -4, fingR: { c: 0.9, p: 1, t: 0.3 } }],
    [point, { ...same, armR: [82, 88], head: 0, lean: 6, fingR: { c: 0.9, p: 1, t: 0.3 } }, "back"],
    [C.exile - 2, { ...same, armR: [80, 86], lean: 5, fingR: { c: 0.9, p: 1, t: 0.3 } }],
  ]);
  // then he is on his own: the arm comes down elbow first, the head goes down, he walks off toward us and looks back once
  const back = W("exile", "worthless") - 12;
  const ph = (F - C.exile - 16) / 26;
  const s = F > C.exile + 16 && F < C.test - 8 ? Math.sin(ph * 2 * Math.PI) : 0;
  const away = key<PP>(F, [
    [C.exile, both],
    [C.exile + 8, { armR: [44, 120], head: 8, lean: 2, fingR: { c: 0.5, p: 0, t: 0.4 } }],
    [C.exile + 18, { turn: 4, headTurn: 0, armR: [10, 18], head: 24, lean: 5 }],
    [back, { turn: 4, headTurn: 0, head: 26 }],
    [back + 8, { turn: 4, headTurn: 34, head: 6 }],
    [back + 22, { headTurn: 34, head: 6 }],
    [back + 32, { headTurn: 0, head: 22 }],
    [C.test, { turn: 2, headTurn: 0, head: 12, lean: 2, armR: [10, 16], armL: [-10, -16] }],
  ]);
  if (s) Object.assign(away, { legR: [9 + 3 * s, 1 + 9 * Math.max(0, s)], legL: [-9 + 3 * s, -1 - 9 * Math.max(0, -s)], footR: 26 * Math.max(0, s), footL: 26 * Math.max(0, -s) });
  const stay = key<PP>(F, [
    [C.exile, both],
    [C.exile + 14, { armR: [60, 96], fingR: { c: 0.2, p: 0, s: 0.5, t: 0.7 }, lean: 8 }],
    [back - 6, { armR: [58, 92], lean: 9, head: 2 }],
    [back + 14, { armR: [30, 70], lean: 3, head: 10 }],
    [back + 30, { armR: [10, 16], lean: 0, head: 18 }],
  ]);
  return [
    { id: "spidey", el: <Actor {...a} F={F} z={-0.05} pose={F < C.exile ? both : stay} mood={F < point - 8 ? "neutral" : F < C.exile ? "wide" : "sad"} gaze={[1.5, 0]} /> },
    { id: "scarlet", el: <Actor {...b} F={F} y={0.04 * Math.abs(s)} pose={F < C.exile ? both : away} mood={F < point - 8 ? "neutral" : F < C.exile ? "wide" : "sad"} gaze={F < C.exile ? [1.5, 0] : [0, -1.2]} wind={0.3} /> },
  ];
};

// ------------------------------------------------------------------ the roof: the test, the suit, the glider, and the end
const Glider: React.FC<{ p: Pt; bank: number; F: number; expr: HeroExpr }> = ({ p, bank, F, expr }) => (
  <group position={[p[0], p[1], 0.1]} rotation={[0, 0, (bank * Math.PI) / 180]}>
    <Poly k="gdr" pts={[[-1.45, 0.02], [-0.5, 0.2], [0.5, 0.26], [1.3, 0.58], [0.84, 0.14], [1.4, 0.02], [0.84, -0.06], [1.1, -0.3], [0.3, -0.14], [-0.5, -0.12]]} fill="#4E4268" ink={0.016} />
    <Poly k="gdl" pts={[[-1.3, 0.04], [-0.5, 0.15], [0.5, 0.2], [0.7, 0.12], [-0.4, 0.05]]} fill="#7A6C9A" ink={0} z={0.004} />
    <Poly k="gde" pts={ell(-1.02, 0.07, 0.07, 0.04, 8)} fill="#F4D21E" ink={0} z={0.006} />
    <Actor who="goblin" F={F} x={0.1} y={0.2} face={-1} z={0.01} pose={{ turn: 24, lean: 16, head: -4, legR: [34, -28], legL: [-30, 26], armR: [84, 90], armL: [-50, -110], fingR: { c: 0.9, p: 1 }, fingL: { c: 1 } }} mood="angry" expr={expr} gaze={[1.6, -0.6]} />
  </group>
);
const finale = (F: number): Part[] => {
  const REAL = W("test", "real") - 3;
  const hit = C.caught;
  const dz = C.quit + 44; // the suit changes on him here (film.py dissolves the two cards)
  // ---- Ben: the Scarlet Spider, then Spider-Man, then down
  const lunge0 = hit - 22;
  const down = hit + 16; // on his back
  const lift0 = C.opinion + 18;
  const bx = key(F, [[lunge0, SX], [hit - 3, SX + 0.55, "out"], [hit + 4, SX + 0.12, "out"], [down, BX]]);
  const by = key(F, [[hit, 0], [hit + 4, 0.32, "out"], [down, 0, "in"]]);
  const bw: Who = { who: F < dz ? "scarlet" : "benspidey", x: bx, y: by };
  const paperAt = key<Pt>(F, [[C.test + 14, [0.0, 2.0]], [C.test + 30, [SX + 0.45, 2.22]], [REAL, [SX + 0.45, 2.22]], [REAL + 6, [SX + 0.5, 1.95]], [C.quit + 6, [SX + 0.5, 1.9]]]);
  const stand: PP = { turn: 6, headTurn: -22, lean: 0, head: 6, legR: [8, 1], legL: [-8, -1], armL: [-10, -16], armR: [10, 16], fingR: { c: 0.6, t: 0.5 }, fingL: { c: 0.5 } };
  const hands: PP = { ...stand, headTurn: 0, head: 20, armR: [36, 128], armL: [-36, -128], fingR: { c: 0.1, s: 0.6, t: 0.7 }, fingL: { c: 0.1, s: 0.6, t: 0.7 } };
  const lying: PP = { ...PIETA.ben, lean: -80, head: 6, armR: [104, 108], armL: [-96, -80] };
  let bp = key<PP>(F, [
    [C.test, { ...stand, head: 12, headTurn: 0 }],
    [C.test + 8, stand],
    [C.quit + 6, stand],
    [C.quit + 18, { ...stand, armR: [14, 30], fingR: { c: 0.2, s: 0.5 } }], // the paper goes
    [C.quit + 34, hands, "back"],
    [dz + 6, hands],
    [dz + 16, { ...hands, fingR: { c: 1, s: 0, t: 0 }, fingL: { c: 1, s: 0, t: 0 }, head: 14 }], // the fists close in the new gloves
    [dz + 30, { ...stand, turn: 14, headTurn: 6, head: -5, armR: [16, 34], armL: [-16, -34], fingR: { c: 1, t: 0 }, fingL: { c: 1, t: 0 }, lean: -1 }, "back"],
    [lunge0 - 12, { turn: 14, headTurn: 6 }],
    [lunge0 - 6, { turn: 24, headTurn: 34, head: -12 }, "snap"], // he sees it first
    [lunge0 + 6, { turn: 22, lean: -8, legR: [26, -20], legL: [-22, 20], armR: [30, 60], armL: [-30, -60], head: -8 }],
    [hit - 3, { turn: 14, headTurn: 20, lean: 12, legR: [30, 6], legL: [-26, -14], armR: [98, 104], armL: [-100, -108], head: -10, fingR: { c: 0.1, s: 0.8 }, fingL: { c: 0.1, s: 0.8 } }, "out"], // in its way, arms wide
    [hit + 3, { turn: 0, headTurn: 0, lean: -26, head: 26, armR: [84, 72], armL: [50, 70], legR: [44, 22], legL: [30, 48] }, "snap"],
    [down, lying, "in"],
    [lift0, lying],
    [lift0 + 16, { ...PIETA.ben, armR: [104, 108] }],
    [C.end - 36, { ...PIETA.ben, armR: [104, 108] }],
    [C.end - 14, PIETA.ben, "io"],
  ]);
  if (F > C.test + 14 && F < C.quit + 8) bp = { ...bp, armR: reach(bw, bp, "armR", [paperAt[0] - 0.04, paperAt[1] - 0.16], -1), head: F > C.test + 24 && F < REAL ? 14 : F >= REAL ? -4 : bp.head };
  // ---- Peter, his mask off: brings the paper, steps back, sees it coming, gets to him
  const run0 = hit + 8;
  const px = key(F, [[C.test - 6, -4.8], [C.test + 12, -1.05, "out"], [C.quit + 6, -1.05], [C.quit + 32, -1.95], [hit - 12, -1.95], [hit - 2, -2.3, "out"], [run0, -2.3], [run0 + 14, PX, "io"]]);
  const stepping = (F > C.test - 6 && F < C.test + 12) || (F > C.quit + 6 && F < C.quit + 32) || (F > run0 && F < run0 + 14);
  const sph = Math.sin(F * 0.55);
  const pw: Who = { who: "peterspidey", x: px, y: stepping ? 0.05 * Math.abs(sph) : 0 };
  const pStand: PP = { turn: 22, headTurn: 4, lean: 0, head: 0, legR: [8, 1], legL: [-8, -1], armR: [10, 16], armL: [-10, -16], fingR: { c: 0.6, t: 0.5 }, fingL: { c: 0.5 } };
  const kneel0 = run0 + 12;
  let pp = key<PP>(F, [
    [C.test, pStand],
    [REAL + 4, pStand],
    [REAL + 16, { ...pStand, head: 20, lean: -2, headTurn: 0 }],
    [C.quit + 30, { ...pStand, head: 12 }],
    [C.quit + 44, { ...pStand, head: 2, armR: [52, 84], fingR: { c: 0.05, s: 0.5, t: 0.8 } }, "back"], // an open hand: it's yours
    [dz + 22, { ...pStand, head: 2, armR: [50, 82], fingR: { c: 0.05, s: 0.5, t: 0.8 } }],
    [dz + 34, pStand],
    [lunge0 - 2, pStand],
    [lunge0 + 6, { ...pStand, headTurn: 30, head: -14 }, "snap"],
    [hit - 2, { ...pStand, headTurn: 30, head: -6, lean: -12, armL: [-60, -150], armR: [70, 150], legR: [14, 6], legL: [-14, -8] }],
    [hit + 6, { ...pStand, headTurn: 24, head: 0, lean: 4, armR: [70, 96], armL: [-20, -40], fingR: { c: 0, s: 0.9 } }],
    [kneel0, { ...pStand, lean: 14, head: 14, armR: [60, 80], armL: [-20, -50] }],
    [kneel0 + 12, { ...PIETA.pet, armR: [50, 60], armL: PIETA.pet.armL }, "io"],
    [lift0 + 16, { ...PIETA.pet, armR: [50, 60] }],
    [C.end - 36, { ...PIETA.pet, armR: [46, 70] }],
    [C.end - 14, PIETA.pet],
  ]);
  if (stepping) pp = { ...pp, legR: [8 + 4 * sph, 1 + 9 * Math.max(0, sph)], legL: [-8 + 4 * sph, -1 - 9 * Math.max(0, -sph)] };
  const give = F < C.test + 18;
  if (give) pp = { ...pp, armR: reach(pw, pp, "armR", [Math.min(0.0, px + 1.05), 2.0 - 0.14], -1) };
  // ---- the paper: in Peter's hand, in Ben's, then let go
  const drop0 = C.quit + 14;
  const pf = Math.max(0, F - drop0);
  const sheet: Pt = F < C.test + 14 ? [Math.min(0.0, px + 1.05), 2.0] : F < drop0 ? paperAt : [SX + 0.5 + 0.25 * Math.sin(pf * 0.3) - 0.012 * Math.min(pf, 30), Math.max(0.03, 1.9 - 0.062 * pf)];
  const flat = F >= drop0 ? Math.min(1, pf / 30) : 0;
  // ---- the Goblin on the glider: down at Peter, into Ben, up and away over Peter's head
  const gp = key<Pt>(F, [[C.glider - 6, [6.4, 4.6]], [hit - 2, [bx + 1.62, 1.92], "lin"], [hit + 4, [SX + 1.5, 1.96], "out"], [hit + 14, [0.4, 3.6], "in"], [hit + 26, [-4.2, 9.5], "lin"]]);
  const bank = key(F, [[C.glider - 6, 20], [hit - 2, 14], [hit + 4, 6], [hit + 14, -30], [hit + 26, -50]]);
  const t = F - C.copy;
  const fear = F > lunge0 && F < hit;
  return [
    { id: "peter", el: <Actor {...pw} F={F} z={-0.06} pose={pp} mood={F < REAL + 4 ? "neutral" : F > hit - 20 && F < kneel0 ? "wide" : "sad"} expr={F > C.quit + 44 && F < dz + 26 ? "happy" : fear ? "scared" : F > hit && F < kneel0 + 12 ? "shout" : undefined} gaze={F < lunge0 ? [1.5, F > REAL + 8 && F < C.quit + 30 ? -1.2 : 0] : F < hit + 6 ? [1.8, 1] : [0.6, -1.6]} brow={F > hit ? 0.5 : 0} /> },
    { id: "scarlet", el: <Actor {...bw} who="scarlet" F={F} pose={bp} mood={F < C.test + 24 ? "sad" : F < REAL ? "neutral" : "wide"} expr={F > C.test + 24 && F < REAL ? "suspicious" : undefined} gaze={F < C.test + 20 ? [-1.5, 0] : [0.8, -1]} wind={0.3} /> },
    { id: "ben", el: <Actor {...bw} who="benspidey" F={F} pose={bp} sq={0.08 * bump(F, hit + 1, 2, 6)} mood={F < lunge0 - 8 ? "neutral" : F < hit ? "angry" : "sad"} expr={F >= hit ? "pain" : undefined} gaze={F < dz + 16 ? [0, -1.2] : [1.4, 0.6]} /> },
    { id: "paper", el: <Poly k="paper" pts={[[-0.17, -0.22 * (1 - 0.86 * flat)], [0.17, -0.22 * (1 - 0.86 * flat)], [0.17, 0.22 * (1 - 0.86 * flat)], [-0.17, 0.22 * (1 - 0.86 * flat)]].map((q) => rotp([sheet[0] + q[0], sheet[1] + q[1]], sheet, F < drop0 ? -8 : 20 * Math.sin(pf * 0.4) * (1 - flat)))} fill="#F4F1E8" ink={0.01} z={0.09} /> },
    { id: "goblin", el: <Glider p={gp} bank={bank} F={F} expr={F > hit ? "laugh" : "grin"} /> },
    { id: "ash", el: <Ash t={t} {...ASH} /> },
  ];
};

const probe = (F: number): Part[] => [
  { id: "a", el: <Actor who="scarlet" F={F} x={-3.2} pose={{ ...STAND, headTurn: -30 }} /> },
  { id: "b", el: <Actor who="scarlet" F={F} x={-1.8} face={-1} pose={{ ...STAND, turn: 25, headTurn: -50 }} /> },
  { id: "c", el: <Actor who="benspidey" F={F} x={1.2} pose={{ lean: -68, legR: [80, 86], legL: [72, 84], armR: [-150, -170], armL: [-80, -60], head: -10 }} mood="sad" /> },
  { id: "d", el: <Actor who="peterspidey" F={F} x={-0.2} z={-0.1} pose={{ turn: 18, legR: [10, 95], legL: [-10, -95], armR: [30, 60], armL: [-20, -40], head: 16, lean: 6 }} mood="sad" gaze={[1, -1.5]} /> },
  { id: "e", el: <Actor who="noir" F={F} x={3.2} y={4} pose={{ lean: 14, legR: [58, -40], legL: [-52, 44], armR: [30, 60], armL: [-30, -60], head: 10 }} wind={0.6} /> },
];

// ------------------------------------------------------------------ the acting test (December 25, 2026): how a card moves now
// Peter walks in sideways, stops, waves and talks; the Scarlet Spider turns round, listens, shrugs and shoves a fist out (Peter
// jumps); they bump fists and walk off. Nothing here is a blend of joint angles: every hand is keyed as a place from its own
// shoulder and swings round it (characters/motion.ts), the walk's feet stay where they land, a touch is found on the other card.
const AT = { stop: 44, hey: 50, hear: 58, turned: 82, talk0: 88, talk1: 148, shrug0: 152, shrug1: 186, thrust: 198, calm: 216, bump0: 226, bump: 240, off: 250 };
const XS = 1.1; // where the Scarlet Spider stands
const OPEN = { c: 0.08, s: 0.65, t: 0.75 };
const FIST = { c: 1, s: 0, t: 0 };
/** A hand keyed from its own shoulder: between two keys it swings round the shoulder. */
const handKey = (F: number, sd: 1 | -1, keys: Key<Pt>[]) => key<Pt>(F, keys, (a, b, t) => swing(sd, a, b, t));
/** The pose with both wrists put where the keys say (card units from each shoulder). */
const withHands = (who: HeroWho, pose: PP, R: Pt, L: Pt): PP => {
  const sR = shoulder(who, pose, "armR");
  const sL = shoulder(who, pose, "armL");
  return { ...pose, ...armAt(who, pose, "armR", [sR[0] + R[0], sR[1] + R[1]]), ...armAt(who, pose, "armL", [sL[0] + L[0], sL[1] + L[1]]) };
};
/** Off from a stand: no speed at first (card units gone after s frames). */
const setOff = (s: number) => (s <= 0 ? 0 : 0.07 * (s - 4 * (1 - Math.exp(-s / 4))));
const SYL = [0.9, 0.5, 0.75, 0.35, 0.85, 0.6, 0.4, 0.9];
/** A mouth for a line nobody recorded: a syllable every sixth of a second, a breath every fifth one, a stress every third. */
const say = (F: number, a: number, b: number) => {
  if (F < a || F > b) return { open: 0, beat: 0 };
  const i = Math.floor((F - a) / 6);
  const u = ((F - a) % 6) / 6;
  const rest = i % 5 === 4;
  return { open: rest ? 0 : SYL[i % SYL.length] * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 0.7, beat: i % 3 === 0 && !rest ? Math.sin(Math.PI * u) : 0 };
};
const changes = (F: number, at: number[]) => Math.max(...at.map((t) => bump(F, t, 2, 3))); // a blink over every change of face

const scarletAct = (F: number): { act: Act; fist: Pt } => {
  const h = heroJoints("scarlet", {}).h;
  const d = setOff(F - AT.off - 12);
  if (d > 0) return { fist: [0, 0], act: { who: "scarlet", F, x: XS + d, face: 1, pose: walk("scarlet", WALK_END + d / (STRIDE * h), Math.min(1, d / 0.25), 26 + 12 * Math.min(1, d / 0.25)), mood: "neutral" } };
  // which way she is turned in the TAKE (+ toward +x): the card is mirrored when that is to the left, at the moment she faces us
  const tS = key<number>(F, [[AT.hear + 8, 28], [AT.turned, -28], [AT.off + 2, -28], [AT.off + 11, 26]]);
  const hS = F < AT.hear + 2 ? 8 + 10 * Math.sin(F * 0.05) : key<number>(F, [[AT.hear + 2, 12], [AT.hear + 9, -50, "out"], [AT.turned, 0], [AT.off, 0], [AT.off + 6, 40, "out"], [AT.off + 11, 0]]);
  const face = tS >= 0 ? 1 : -1;
  const HR: Pt = [0.1 * h, -0.78 * h];
  const HL: Pt = [-0.1 * h, -0.78 * h];
  const out: Pt = [0.56 * h, -0.3 * h];
  const hit = F >= AT.bump ? 0.06 * Math.exp(-(F - AT.bump) / 2.5) : 0; // the bump pushes her fist back a little
  const R0 = handKey(F, 1, [[AT.shrug0, HR], [AT.shrug0 + 11, out, "back"], [AT.shrug0 + 24, out], [AT.shrug1 - 2, HR], [AT.thrust - 11, HR], [AT.thrust - 5, [-0.06 * h, -0.42 * h]], [AT.thrust, [0.8 * h, -0.02 * h], "out"], [AT.thrust + 5, [0.76 * h, -0.04 * h]], [AT.off, [0.76 * h, -0.04 * h]], [AT.off + 5, HR]]);
  const L0 = handKey(F, -1, [[AT.shrug0, HL], [AT.shrug0 + 11, [-out[0], out[1]], "back"], [AT.shrug0 + 24, [-out[0], out[1]]], [AT.shrug1 - 2, HL]]);
  const shr = F > AT.shrug0 + 4 && F < AT.shrug1 - 6;
  const fisted = F >= AT.thrust - 10 && F < AT.off + 3;
  const base: PP = {
    ...STAND,
    turn: Math.abs(tS),
    headTurn: face * hS,
    lean: key<number>(F, [[AT.thrust - 10, 0], [AT.thrust - 5, -4], [AT.thrust, 9, "out"], [AT.thrust + 8, 6], [AT.off, 6], [AT.off + 6, 0]]) + 0.6 * Math.sin(F * 0.06),
    head: key<number>(F, [[AT.talk0 + 20, 0], [AT.talk0 + 34, 6], [AT.shrug0, 3], [AT.shrug0 + 10, -9, "back"], [AT.shrug1, 0], [AT.calm - 4, 0], [AT.calm + 6, -8, "back"], [AT.bump, -2], [AT.off, 0]]),
    fingR: fisted ? FIST : shr ? OPEN : undefined,
    fingL: shr ? OPEN : undefined,
  };
  const pose = withHands("scarlet", base, [R0[0] - hit, R0[1]], L0);
  const tip = heroJoints("scarlet", pose).armR.tip;
  const mood: FaceMood = (F >= AT.hear && F < AT.hear + 16) || (F >= AT.calm - 6 && F < AT.calm + 24) || (F >= AT.bump && F < AT.bump + 10) ? "wide" : F >= AT.thrust - 6 && F < AT.calm - 6 ? "angry" : F >= AT.shrug0 + 6 && F < AT.shrug1 - 6 ? "sad" : "neutral";
  return { fist: [XS + face * tip[0], tip[1]], act: { who: "scarlet", F, x: XS, face, pose, mood, blink: changes(F, [AT.hear, AT.hear + 16, AT.shrug0 + 6, AT.shrug1 - 6, AT.thrust - 6, AT.calm - 6, AT.calm + 24]) } };
};

const peterAct = (F: number, fist: Pt): Act => {
  const h = heroJoints("peter", {}).h;
  const X0 = -3.9;
  const D = XS - 2.04 - X0; // he stops where her fist will end a little short of him
  const dist = D * (1 - (1 - Math.min(1, F / AT.stop)) ** 1.7);
  const hop = Math.min(1, Math.max(0, (F - AT.thrust - 1) / 9));
  const d2 = setOff(F - AT.off - 14);
  const x = X0 + dist - 0.2 * (1 - (1 - hop) ** 3) + d2;
  if (F < AT.stop) return { who: "peter", F, x, face: 1, pose: walk("peter", WALK_END - (D - dist) / (STRIDE * h), Math.min(1, (D - dist) / 0.3), 30 + 12 * Math.min(1, (D - dist) / 0.3)), mood: "neutral", gaze: [1.4, 0] };
  if (d2 > 0) return { who: "peter", F, x, face: 1, pose: walk("peter", WALK_END + d2 / (STRIDE * h), Math.min(1, d2 / 0.25), 30 + 12 * Math.min(1, d2 / 0.25)), mood: "smirk", expr: "happy", gaze: [1.4, 0] };
  const s = say(F, AT.talk0, AT.talk1);
  const hey = bump(F, AT.hey + 3, 3, 9);
  const HR: Pt = [0.1 * h, -0.78 * h];
  const HL: Pt = [-0.1 * h, -0.78 * h];
  const tell: Pt = [(0.5 + 0.06 * s.beat) * h, (-0.28 + 0.1 * s.beat) * h];
  const upR: Pt = [0.52 * h, 0.28 * h];
  const upL: Pt = [-0.56 * h, 0.26 * h];
  const ph = (F - AT.hey) / 9;
  const wv = key<number>(F, [[AT.hey + 2, 0], [AT.hey + 7, 1], [AT.hey + 28, 1], [AT.hey + 34, 0]]);
  const hi: Pt = [(-0.5 + 0.13 * Math.sin(ph * 6.283) * wv) * h, 0.6 * h];
  const base: PP = {
    ...STAND,
    turn: 30,
    headTurn: key<number>(F, [[AT.talk0 + 20, 0], [AT.talk0 + 28, -24], [AT.talk0 + 44, -4], [AT.calm + 12, 0], [AT.calm + 18, 6]]),
    lean: key<number>(F, [[AT.stop, 6], [AT.stop + 6, -2], [AT.stop + 12, 0], [AT.talk0, 0], [AT.talk0 + 12, 3], [AT.thrust + 1, 2], [AT.thrust + 5, -12, "out"], [AT.calm, -8], [AT.calm + 10, 0], [AT.bump0 + 4, -2], [AT.bump, 7, "out"], [AT.off, 5], [AT.off + 8, 0]]) + 2 * s.beat + 0.6 * Math.sin(F * 0.07 + 1),
    head: key<number>(F, [[AT.hey, 0], [AT.hey + 6, -5, "back"], [AT.hey + 34, 0], [AT.talk1 - 12, 0], [AT.talk1 - 3, 8, "back"], [AT.shrug0 + 14, 3], [AT.thrust, 0], [AT.thrust + 5, -6, "out"], [AT.calm + 8, 0]]),
    lift: 0.12 * Math.sin(Math.PI * hop),
    fingR: F >= AT.bump0 && F < AT.off + 4 ? FIST : (F > AT.talk0 + 6 && F < AT.talk1 + 4) || (F > AT.thrust + 2 && F < AT.calm + 6) ? OPEN : undefined,
    fingL: (F > AT.hey && F < AT.hey + 36) || (F > AT.thrust + 2 && F < AT.calm + 6) ? OPEN : undefined,
  };
  // the bump: his knuckles go to hers, found on her own hand
  const sR = shoulder("peter", base, "armR");
  const to: Pt = [fist[0] - 0.04 - 0.13 * h - x - sR[0], fist[1] - sR[1]];
  const R = handKey(F, 1, [[AT.talk0, HR], [AT.talk0 + 12, tell, "back"], [AT.talk1, tell], [AT.talk1 + 10, HR], [AT.thrust + 1, HR], [AT.thrust + 5, upR, "out"], [AT.calm, upR], [AT.calm + 12, HR], [AT.bump0, HR], [AT.bump0 + 5, [-0.02 * h, -0.5 * h]], [AT.bump - 1, to, "out"], [AT.off, to], [AT.off + 9, HR]]);
  const L = handKey(F, -1, [[AT.hey - 8, HL], [AT.hey + 5, hi, "back"], [AT.hey + 30, hi], [AT.hey + 41, HL], [AT.thrust + 1, HL], [AT.thrust + 5, upL, "out"], [AT.calm, upL], [AT.calm + 13, HL]]);
  const pose = withHands("peter", base, R, L);
  const scared = F >= AT.thrust + 2 && F < AT.calm;
  return {
    who: "peter", F, x, face: 1,
    pose: { ...pose, handL: pose.armL![1] + 22 * Math.sin(ph * 6.283 - 0.7) * wv },
    sq: 0.06 * bump(F, AT.thrust + 11, 2, 6),
    mood: scared ? "wide" : F >= AT.calm + 4 || (F >= AT.hey && F < AT.hey + 34) ? "smirk" : "neutral",
    expr: scared ? "scared" : F >= AT.bump ? "laugh" : F >= AT.calm + 4 || (F >= AT.hey && F < AT.hey + 34) ? "happy" : undefined,
    talk: s.open > 0 ? s.open : 0.8 * hey,
    gaze: scared ? [1.2, -0.6] : F >= AT.calm && F < AT.bump0 ? [1.0, -1.0] : F > AT.talk0 + 22 && F < AT.talk0 + 40 ? [-0.8, 0.2] : [1.3, 0.1],
    brow: scared ? 1 : key<number>(F, [[AT.hey, 0], [AT.hey + 3, 0.7, "out"], [AT.hey + 34, 0.1], [AT.talk1 - 10, 0.1], [AT.talk1 - 3, 0.9], [AT.shrug0 + 20, 0], [AT.calm + 4, 0.3]]) + 0.3 * s.beat,
    blink: changes(F, [AT.stop, AT.hey, AT.hey + 34, AT.thrust + 2, AT.calm, AT.calm + 4, AT.bump]),
  };
};
const acting = (F: number): Part[] => {
  const sc = scarletAct(F);
  return [
    { id: "scarlet", el: <Actor {...sc.act} z={-0.06} /> },
    { id: "peter", el: <Actor {...peterAct(F, sc.fist)} /> },
  ];
};

const TAKES: Record<string, (F: number) => Part[]> = { acting, probe, hook, intro, noir, idol: idolTake, vulture: vultureTake, lab: labTake, rig: rigTake, clones, finale };

/** `f0`, `step`: draw film frame f0 + n * step as frame n (a quick sheet of a take: scripts/take_sheet.py). */
export const SpiderTake: React.FC<{ pass?: "color" | "matte"; take?: string; part?: string; f0?: number; step?: number }> = ({ pass, take = "probe", part, f0 = 0, step = 1 }) => {
  const F = f0 + useCurrentFrame() * step;
  const fov = 12;
  const dist0 = L.span / 2 / Math.tan((fov * Math.PI) / 360);
  const parts = TAKES[take](F).filter((p) => !part || p.id === part);
  return (
    <CineStage camera={{ position: [0, L.centerY, dist0], lookAt: [0, L.centerY, 0], fov }} {...(pass ? { sky: "#000000", exposure: 1, bloom: 0, vignette: 0, grain: 0, matte: pass === "matte" } : { sky: "#59627A" })}>
      <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
      <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
      {parts.map((p) => (
        <React.Fragment key={p.id}>{p.el}</React.Fragment>
      ))}
    </CineStage>
  );
};
