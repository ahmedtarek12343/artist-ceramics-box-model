import { useThree } from "@react-three/fiber";
import React from "react";
import { LAMPS } from "../characters/faceHero";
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
import { MOUNTAIN_TAKES } from "./MountainTakes";
import { BRIDGE_TAKES } from "./BridgeTakes";
import { DOOM_TAKES } from "./DoomTakes";
import { VERSUS_TAKES } from "./VersusTakes";
import { FIGHT_TAKES } from "./FightTakes";
import { IRON_TAKES } from "./IronTakes";

// The card takes of the Spider-Man variants Short (the Scarlet Spider, Spider-Man Noir, Spider-Man 2099), for the Blender sets
// in blender/spider. Like CardTake: a flat drawing, a camera that never moves, two passes ("color", "matte"), cut out by
// scripts/card_cut.py <folder> spidertake. The sheet is 2400 x 2800 (8.8 x 10.27 card units: 5.4 m x 6.3 m), so a whole fight,
// a drop from a lamp post and a glider's dive fit in one take; Blender's camera sees only a part of it.
// The frame is the FILM's frame: every key comes from a cue of the timeline, so a new recording re-times the acting.
// A take is a list of parts; `part` draws one of them alone (its own cut-out, its own plane), for a body that turns to dust,
// a costume that changes on the spot, a card that stands behind another.
type Pt = [number, number];
export type PP = Partial<Pose>;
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
export type Key<V> = [frame: number, value: V, ease?: Ease];
/** Key to key: the value at frame f (numbers, points, whole poses). A key's ease shapes the move INTO it; a field a key leaves out holds. */
export function key<V>(f: number, keys: Key<V>[], mix: (a: V, b: V, t: number) => V = mixAny): V {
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
export const bump = (f: number, t: number, up = 3, down = 9) => (f < t - up || f > t + down ? 0 : f < t ? EZ.out((f - (t - up)) / up) : 1 - EZ.io((f - t) / down));
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
type Who = { who: HeroWho; x: number; y?: number; face?: 1 | -1 };
/** The arm that puts `a`'s hand on a point of the take (the card's own place and mirror are undone here): solved by the motion layer,
 *  so the elbow hangs down and out and the arm is drawn shorter instead of folding shut. `extra`: how far past the wrist the point is. */
export const reach = (a: Who, pose: PP, k: "armR" | "armL", to: Pt, extra = 0.05): PP => {
  const sh = shoulder(a.who, pose, k);
  const p: Pt = [(to[0] - a.x) * (a.face ?? 1), to[1] - (a.y ?? 0)];
  const d = dist(sh, p) || 1;
  return armAt(a.who, pose, k, [p[0] - ((p[0] - sh[0]) / d) * extra, p[1] - ((p[1] - sh[1]) / d) * extra]);
};
/** A pose with both arms solved again to where its own wrists are (so a pose written in angles and one that was keyed look the same). */
const fit = (who: HeroWho, pose: PP): PP => {
  const m = { ...pose };
  for (const k of ["armR", "armL"] as const) {
    const J = heroJoints(who, pose)[k];
    delete m[k];
    delete m[`${k}K`];
    Object.assign(m, armAt(who, m, k, J.ha));
  }
  return m;
};
/** key() for the poses of a card (the owner, December 25, 2026: "natural and smooth so no twisting no overlapping no snapping").
 *  Everything but the arms blends as before. Each HAND goes from where it is in one key to where it is in the next ROUND ITS OWN
 *  SHOULDER, and the arm is solved to it (characters/motion.ts): no hand cuts through a body between two keys, no elbow flips. */
export const poseKey = (who: HeroWho, F: number, keys: Key<PP>[]): PP =>
  F <= keys[0][0]
    ? fit(who, keys[0][1])
    : key<PP>(F, keys, (a0, b0, t) => {
        // A wrist turns from where the hand IS (along its forearm, when no key has said yet) and the short way round: it snapped in one frame, and 196 to -168 was a full circle.
        const a = { ...a0 }, b = { ...b0 };
        for (const [h, k] of [["handR", "armR"], ["handL", "armL"]] as const) {
          const x = a[h] ?? a[k]?.[1], y = b[h];
          if (x !== undefined && y !== undefined) [a[h], b[h]] = [x, y + 360 * Math.round((x - y) / 360)];
        }
        // A finger that points folds back in: a FIST does not name `p`, so the index stayed out for the rest of the take.
        for (const f of ["fingR", "fingL"] as const) if (a[f] && b[f] && (a[f]!.p || b[f]!.p)) [a[f], b[f]] = [{ p: 0, ...a[f] }, { p: 0, ...b[f] }];
        const end = mixAny(a, b, 1) as PP;
        for (const k of ["armR", "armL"] as const) if (b[k] && !b[`${k}K`]) end[`${k}K`] = [1, 1];
        const m = mixAny(a, end, t) as PP;
        for (const k of ["armR", "armL"] as const) {
          const ja = heroJoints(who, a)[k];
          const jb = heroJoints(who, end)[k];
          const p = swing(k === "armR" ? 1 : -1, [ja.ha[0] - ja.sh[0], ja.ha[1] - ja.sh[1]], [jb.ha[0] - jb.sh[0], jb.ha[1] - jb.sh[1]], t);
          delete m[k];
          delete m[`${k}K`];
          const sh = shoulder(who, m, k);
          Object.assign(m, armAt(who, m, k, [sh[0] + p[0], sh[1] + p[1]]));
        }
        return m;
      });
/** A pose with one wrist put at a place measured from its own shoulder, in the card's own heights. A pose is written this way when the
 *  elbow must be SEEN bent: two angles close to each other are a straight arm, and a straight arm out to the side is half a T-pose. */
export const handAt = (who: HeroWho, pose: PP, k: "armR" | "armL", p: Pt): PP => {
  const h = heroJoints(who, {}).h;
  const s = shoulder(who, pose, k);
  return { ...pose, ...armAt(who, pose, k, [s[0] + p[0] * h, s[1] + p[1] * h]) };
};
const hands2 = (who: HeroWho, pose: PP, R: Pt, L: Pt): PP => handAt(who, handAt(who, pose, "armR", R), "armL", L);
/** A card that walks along the take from x0 to x1 (characters/motion.ts, `walk`): its pose where it is now. The phase comes from
 *  the distance left, so the feet stay where they land and it ends standing; `face` is given for a walk backwards. */
/** `front`: it starts and ends facing us (turn 0), for a card that turns round to go. */
const stroll = (who: HeroWho, x: number, x0: number, x1: number, face: 1 | -1 = x1 >= x0 ? 1 : -1, turn = 30, front = false): PP => {
  const w = Math.min(1, Math.abs(x1 - x) / 0.3, Math.abs(x - x0) / 0.25);
  const tw = front ? Math.min(1, Math.abs(x1 - x) / 0.5, Math.abs(x - x0) / 0.4) : 1;
  return walk(who, WALK_END + (face * (x - x1)) / (STRIDE * heroJoints(who, {}).h), w, turn * tw + 12 * w);
};
const neg = (v?: [number, number]) => v && ([-v[0], -v[1]] as [number, number]);
/** A pose seen in a mirror: on the frame a card that faces us is mirrored to go the other way, its pose is mirrored back and nothing jumps. */
export const flip = (p: PP): PP => ({ ...p, armR: neg(p.armL), armL: neg(p.armR), armRK: p.armLK, armLK: p.armRK, legR: neg(p.legL), legL: neg(p.legR), fingR: p.fingL, fingL: p.fingR, armRFront: p.armLFront, armLFront: p.armRFront });
/** How a card stands when a walk has stopped (a key a walk can run into and out of with no jump). */
const rest = (who: HeroWho, turn = 30): PP => walk(who, WALK_END, 0, turn);
type Face = { mood?: FaceMood; expr?: HeroExpr; gaze?: [number, number]; brow?: number; talk?: number };
/** A face that changes on the beats: [from this frame, the face]. A blink covers every change; in a film cut fast that shuts the eyes half the time, so with
 *  `apart` two blinks are at least that many frames apart, and eyes that go wide never blink first. */
export const faces = (F: number, tr: [number, Face][], apart = 0) => {
  let cur = tr[0][1], last = -999, blink = 0;
  for (const [f, v] of tr) if (F >= f) cur = v;
  for (const [f, v] of tr.slice(1)) {
    if (f - last < apart || (apart && v.mood === "wide")) continue;
    last = f;
    blink = Math.max(blink, bump(F, f, 2, 3));
  }
  return { ...cur, blink };
};
const SYL = [0.9, 0.5, 0.75, 0.35, 0.85, 0.6, 0.4, 0.9];
/** A mouth for a line nobody recorded: a syllable every sixth of a second, a breath every fifth one, a stress every third. */
export const say = (F: number, a: number, b: number) => {
  if (F < a || F > b) return { open: 0, beat: 0 };
  const i = Math.floor((F - a) / 6);
  const u = ((F - a) % 6) / 6;
  const rest = i % 5 === 4;
  return { open: rest ? 0 : SYL[i % SYL.length] * Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 0.7, beat: i % 3 === 0 && !rest ? Math.sin(Math.PI * u) : 0 };
};
const OPEN = { c: 0.08, s: 0.65, t: 0.75 };
const FIST = { c: 1, s: 0, t: 0 };
/** A joint of a card, in the take. */
const at = (a: Who, p: Pt): Pt => [a.x + p[0] * (a.face ?? 1), (a.y ?? 0) + p[1]];

type Act = Who & { F: number; rot?: number; sq?: number; z?: number; pose: PP; mood?: FaceMood; expr?: HeroExpr; gaze?: [number, number]; blink?: number; brow?: number; wind?: number; item?: boolean; glow?: number; talk?: number; hold?: number };
/** A card in a take: placed, mirrored, tipped (`rot` degrees about its feet), squashed from its feet (`sq`). */
export const Actor: React.FC<Act> = ({ who, F, x, y = 0, face = 1, rot = 0, sq = 0, z = 0, pose, mood, expr, gaze, blink, brow, wind = 0, item = true, glow = 0, talk, hold }) => (
  <group position={[x, y, z]} rotation={[0, 0, (rot * Math.PI) / 180]} scale={[1 + sq * 0.6, 1 - sq, 1]}>
    <Hero who={who} facing={face} shadow={false} glow={glow} frame={F} fps={30} pose={pose} mood={mood} expr={expr} gaze={gaze} blink={blink} brow={brow} wind={wind} item={item} hold={hold} talk={talk} name={who} />
  </group>
);
const STAND: PP = { armR: [9, 14], armL: [-9, -14], legR: [7, 1], legL: [-7, -1], lean: 0, head: 0, turn: 0, headTurn: 0 };
const ell = (cx: number, cy: number, rx: number, ry: number, n = 14): Pt[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 2 * Math.PI) * rx, cy + Math.sin((i / n) * 2 * Math.PI) * ry] as Pt);
const rotp = (p: Pt, c: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [c[0] + (p[0] - c[0]) * Math.cos(a) - (p[1] - c[1]) * Math.sin(a), c[1] + (p[0] - c[0]) * Math.sin(a) + (p[1] - c[1]) * Math.cos(a)];
};

export type Part = { id: string; el: React.ReactNode };

// ---- small drawn things
const Poly: React.FC<{ pts: Pt[]; fill: string; ink?: number; z?: number; k: string }> = ({ pts, fill, ink = 0.012, z = 0, k }) => <InkShape pts={pts} fill={fill} ink={ink} z={z} seed={k} />;
/** A spider: a body, a head, eight legs. `s` is its length in card units, `a` its heading in degrees. */
const Bug: React.FC<{ p: Pt; s: number; a?: number; col?: string; leg?: string; z?: number; k: string; walk?: number; mark?: string; shine?: string }> = ({ p, s, a = 0, col = "#0E0C14", leg, z = 0.06, k, walk = 0, mark, shine }) => {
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
      {shine ? <Poly k={`${k}s`} pts={ell(0, 0, 0.1, 0.2, 9).map(([u, v]) => q(u - 0.12, v - 0.2))} fill={shine} ink={0} z={z + 0.008} /> : null}
      {mark ? <Poly k={`${k}m`} pts={[q(-0.12, -0.12), q(0.12, -0.12), q(0.02, -0.27), q(0.12, -0.44), q(-0.12, -0.44), q(-0.02, -0.27)]} fill={mark} ink={0} z={z + 0.01} /> : null}
      {mark ? [-0.07, 0.07].map((u) => <Poly key={u} k={`${k}e${u}`} pts={ell(0, 0, 0.045, 0.045, 7).map(([x, y]) => q(u + x, y + 0.4))} fill={mark} ink={0} z={z + 0.01} />) : null}
    </>
  );
};
/** Ash coming off a body that turns to dust, at dust-time `t` (frames). The body lies from its feet (u = 0) to its head (u = 1);
 *  a place lets go at t = u * 72 (+ up to 14): Blender eats the card away on the same clock (film.py, `erode`). */
const Ash: React.FC<{ t: number; feet: Pt; head: Pt; n?: number; u0?: number; u1?: number; k?: number; r0?: number }> = ({ t, feet, head, n = 620, u0 = 0, u1 = 1, k = 0, r0 = 1 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const u = u0 + (u1 - u0) * rnd(i + k, 1);
      const a = t - (u * 72 + rnd(i, 2) * 14);
      const life = 34 + 44 * rnd(i, 3);
      if (a < 0 || a > life) return null;
      const x = feet[0] + (head[0] - feet[0]) * u + (0.02 + 0.034 * rnd(i, 4)) * a + 0.0007 * a * a;
      const y = feet[1] + (head[1] - feet[1]) * Math.max(0, u - 0.45) * 1.8 + 0.5 * rnd(i, 5) + (0.01 + 0.022 * rnd(i, 6)) * a + 0.05 * Math.sin(a * 0.2 + i);
      // (a flake: torn, thin, turning over as it flies; ash-grey with a little of the suit still in it. Round even bits were confetti)
      const r = r0 * (0.007 + 0.03 * rnd(i, 7) ** 2.6) * (1 - a / life) ** 0.6;
      const sp = a * (0.1 + 0.25 * rnd(i, 10)) + 6 * rnd(i, 11);
      const thin = 0.25 + 0.75 * Math.abs(Math.sin(a * 0.13 + i));
      const pts = [0, 1, 2, 3, 4].map((v) => {
        const q = (v / 5) * 6.283 + 0.7 * rnd(i, 20 + v);
        const m = r * (0.45 + 0.9 * rnd(i, 30 + v));
        const [px, py] = [Math.cos(q) * m, Math.sin(q) * m * thin];
        return [x + px * Math.cos(sp) - py * Math.sin(sp), y + px * Math.sin(sp) + py * Math.cos(sp)] as Pt;
      });
      const c = rnd(i, 9) * 10;
      return <Poly key={i} k={`ash${k}-${i}`} pts={pts} fill={c < 3 ? "#CFC6BA" : c < 6 ? "#9A8F84" : c < 8 ? "#5E5650" : c < 9.2 ? "#A5544C" : "#5A6A94"} ink={0} z={0.02 + 0.0001 * i} />;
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
  Object.assign(ben, reach(benW, ben, "armR", MEET));
  const pet: PP = { ...PETER_K };
  // (the owner: "this 90 deg arm twist is bad". A hand on a spot right at his own chest folds the arm shut with the elbow up by
  // his head. So his hand lies further out, on Ben's chest, and the elbow hangs DOWN.)
  Object.assign(pet, reach(petW, pet, "armR", [MEET[0] + 0.42, MEET[1] - 0.16]), reach(petW, pet, "armL", [PX + 0.25, PKJ.chest[1] - 0.5]));
  return { ben, pet };
})();
const ASH = { feet: [BX + 1.5, 0.1] as Pt, head: [BX - 1.3, 0.55] as Pt };
/** The dust-time of the hook's frame 0: his body has gone, the mask is going (blender/spider/shotlist.py: h1 and w2 use the same). */
const T0 = 62;
const HeadAsh: React.FC<{ t: number }> = ({ t }) => <Ash t={t} {...ASH} n={900} u0={0.8} u1={1.14} k={1000} r0={0.8} />;

/** The hook's dust clock (blender/spider/shotlist.py, `DUST`: the same numbers). Slow while he holds on, and all at once on the word
 *  "dust": the owner on v4, "make the hook a little bit stronger". In v4 it was over in a second and Peter knelt alone for three. */
const DUST: Key<number>[] = [[0, T0], [22, 70], [C.dust - 1, 79.5], [C.dust + 5, 95], [C.dust + 13, 106], [C.three, 106 + C.three - C.dust - 13]];
const hook = (F: number): Part[] => {
  const d = C.dust;
  const P = "peterspidey";
  const dt = key(F, DUST.map(([f, v]) => [f, v, "lin"] as Key<number>));
  const pet = poseKey(P, F, [
    [0, PIETA.pet],
    [22, { lean: 12, head: 22 }],
    [d - 4, { lean: 15, head: 25 }], // closer and closer over him
    [d + 5, hands2(P, { ...PETER_K, lean: 13, head: 14, fingR: FIST, fingL: FIST }, [0.4, -0.5], [-0.2, -0.56]), "snap"], // both hands shut on what is left of him: ash
    [d + 13, { lean: 12, head: 17 }],
    [d + 25, hands2(P, { ...PETER_K, lean: 6, head: 9, fingR: OPEN, fingL: OPEN }, [0.4, -0.36], [-0.2, -0.54]), "back"], // he opens them: nothing in them
    [C.three - 8, { lean: 0, head: -15 }], // his head goes back
    [C.three + 6, { lean: -2, head: -19 }],
  ]);
  const ben = poseKey("benspidey", F, [[0, PIETA.ben], [22, { head: -14 }], [d, { head: -20 }]]);
  const shake = 0.7 * Math.sin(F * 0.9) * Math.min(1, F / 20);
  const plead = say(F, 0, d - 6);
  const face = faces(F, [
    [0, { mood: "sad", expr: "scared", gaze: [0.6, -1.6], brow: 0.9 }], // (frame 0: he sees it start)
    [20, { mood: "sad", expr: "scared", gaze: [0.6, -1.4], brow: 0.9, talk: 0.7 * plead.open }],
    [d, { mood: "sad", expr: "scared", gaze: [0.9, -0.9], brow: 0.9, talk: 0.9 + 0.1 * Math.sin(F * 0.8) }],
    [d + 17, { mood: "sad", expr: "scared", gaze: [0.5, -1.6], brow: 0.8 }], // his hands
    [C.three - 14, { mood: "sad", expr: "scared", gaze: [0.4, 0.8], brow: 0.9, talk: 0.85 + 0.15 * Math.sin(F * 0.8) }],
  ]);
  return [
    { id: "peter", el: <Actor {...petW} F={F} z={-0.06} pose={{ ...pet, lean: (pet.lean ?? 0) + shake + 1.5 * plead.beat }} {...face} /> },
    { id: "ben", el: <Actor {...benW} F={F} pose={ben} mood="sad" expr="pain" /> },
    { id: "ash", el: <><Ash t={dt} {...ASH} /><HeadAsh t={dt} />{/* the last of it runs out of his hands */}<Ash t={F - d - 18} feet={[PX + 0.5, 0.75]} head={[PX - 0.1, 0.75]} n={70} /></> },
  ];
};

// ------------------------------------------------------------------ the roof: the Scarlet Spider drops in where Peter knelt
const READY: PP = { turn: 26, headTurn: 8, lean: 4, legR: [17, 4], legL: [-13, -4], armR: [22, 50], fingR: { c: 1, t: 0 }, armL: [-24, -46], fingL: { c: 0.8, t: 0.2 }, toeR: 30, toeL: -10, head: 0 };
// (three-quarter, one knee up and one leg trailing; then down on one knee, a fist by the ground. Both legs thrown wide was a frog.)
const AIR: PP = { turn: 28, lean: 10, legR: [64, -18], legL: [-12, -58], armR: [74, 128], armL: [-62, -112], head: 8, headTurn: -10, toeR: 10, footL: 40, fingR: { c: 0.1, s: 0.8, t: 0.9 }, fingL: { c: 0.2, s: 0.6, t: 0.8 } };
const LANDED: PP = { turn: 30, lean: 22, legR: [82, -4], legL: [16, -86], armR: [30, 14], armL: [-58, -104], head: 4, headTurn: -8, fingR: { c: 1, t: 0 }, fingL: { c: 0.1, s: 0.8, t: 0.9 } };
const THWIP = { c: 0.55, s: 0.7, t: 0.9 };
/** A drop from `h` card units up: starts at frame f0, on the ground `n` frames later (it speeds up all the way down). */
const drop = (F: number, f0: number, n: number, h: number) => (F <= f0 ? h : F >= f0 + n ? 0 : h * (1 - ((F - f0) / n) ** 2));
const intro = (F: number): Part[] => {
  const t0 = C.three - 16; // (in the air before the line starts: the camera finds him already coming down)
  const land = t0 + 22;
  const look = W("three", "two") - 6;
  const zip = look + 30; // "two more": he looks up, a web goes up, and it takes him off the roof (the camera goes up after him)
  const UP: PP = { ...READY, turn: 30, headTurn: 26, head: -12, armR: [150, 172], fingR: THWIP };
  const pose = poseKey("scarlet", F, [
    [t0, AIR],
    [land - 3, AIR],
    [land + 1, LANDED, "snap"],
    [land + 10, { ...LANDED, lean: 18 }],
    [land + 26, READY, "back"],
    [look, READY],
    [look + 8, { ...READY, turn: 30, headTurn: 26, head: -10, armR: [18, 96] }],
    [look + 15, UP, "out"],
    [zip - 12, UP],
    [zip - 4, { ...UP, lean: 9, legR: [34, -22], legL: [-28, 20], head: -16 }], // he sinks before the web pulls
    [zip + 4, { ...AIR, turn: 20, armR: [166, 176], armL: [-30, -50], legR: [20, 30], legL: [-30, -60], head: -8, fingR: FIST }, "out"],
  ]);
  const y = drop(F, t0, 22, 7.4) + key(F, [[zip, 0], [zip + 12, 9.5, "in"]]);
  const me: Who = { who: "scarlet", x: PX, y };
  const tip = at(me, heroJoints("scarlet", pose).armR.tip);
  const shot = Math.min(1, (F - look - 13) / 3);
  return [
    {
      id: "scarlet",
      el: (
        <>
          <Actor {...me} F={F} sq={0.13 * bump(F, land + 1, 2, 7)} pose={pose} mood={F < look ? "angry" : F < look + 13 ? "wide" : "angry"} gaze={F > look - 4 ? [1.6, 1.2] : [0, -0.5]} wind={key(F, [[t0, 1], [land + 8, 0.9], [land + 30, 0.35], [zip, 0.4], [zip + 4, 1]])} />
          {shot > 0 ? <Ribbon pts={[tip, [tip[0] + (PX + 0.5 - tip[0]) * shot, tip[1] + (y + 12 - tip[1]) * shot]]} width={0.03} color="#D8DCE8" z={0.07} seed="web" /> : null}
        </>
      ),
    },
  ];
};

// ------------------------------------------------------------------ the street: Noir comes down off the lamp
const TALL: PP = { turn: 14, headTurn: 0, lean: 1, legR: [11, 2], legL: [-9, -2], armR: [14, 26], armL: [-14, -30], fingR: { c: 1, t: 0 }, fingL: { c: 1, t: 0 }, head: -2 };
/** He comes down the street on a web (the owner on v3: "u can make him like swinging down"). The swing itself, its place in the street
 *  and its depth, is the card's own way through the set (blender/spider/shotlist.py, `swing`, on these same frames); here his hand
 *  stays at one point of the sheet, he hangs from it along the web, and lets go at the bottom. */
export const SWING = { a0: -60, w: 1.66, hand: [0, 5] as Pt };
const noir = (F: number): Part[] => {
  const go = C.noir - 4; // (already on the way when the picture comes on)
  const rel = C.noir + 20;
  const land = C.noir + 32;
  const look = C.idol - 22;
  const u = Math.min(1, Math.max(0, (F - go) / (rel - go)));
  const a = SWING.a0 * Math.cos(u * SWING.w);
  const HANG: PP = { turn: 28, headTurn: -6, lean: 2, armR: [172, 178], armL: [-46, -84], fingR: FIST, fingL: { c: 0.2, s: 0.6, t: 0.8 }, toeR: 10, footL: 40 };
  const pose = poseKey("noir", F, [
    [go, { ...HANG, legR: [6, -34], legL: [-14, -62], head: 10 }], // legs trailing
    [go + 12, { ...HANG, legR: [34, -40], legL: [2, -66], head: 6 }],
    [rel - 2, { ...HANG, legR: [74, 20], legL: [40, -18], lean: -4, head: 4 }], // they swing through ahead of him
    [rel + 5, { ...AIR, lean: 4, armR: [96, 150], armL: [-66, -116], legR: [60, -24], legL: [10, -50] }], // he lets go and turns upright
    [land - 2, { ...AIR, lean: 4, armR: [84, 140], armL: [-70, -124], legR: [52, -4], legL: [-4, -40] }],
    [land + 1, LANDED, "snap"],
    [land + 9, { ...LANDED, lean: 18 }],
    [land + 24, TALL, "back"],
    [look, TALL],
    [look + 9, { ...TALL, turn: 4, headTurn: -30, head: 4 }],
  ]);
  // the body turned to the web's own angle about his feet, and the feet put where that brings the hand to its point
  const hang = (ang: number, p: PP): Pt => {
    const t = rotp(heroJoints("noir", p).armR.tip, [0, 0], ang);
    return [SWING.hand[0] - t[0], SWING.hand[1] - t[1]];
  };
  const v = Math.min(1, Math.max(0, (F - rel) / (land - rel)));
  const rot = F <= rel ? a : a * (1 - v) ** 2;
  const free = hang(SWING.a0 * Math.cos(SWING.w), { ...HANG, legR: [74, 20], legL: [40, -18], lean: -4, head: 4 }); // (where his feet are as he lets go)
  const [x, y] = F <= rel ? hang(rot, pose) : [free[0] * (1 - v), free[1] * (1 - v * v)];
  const web = Math.max(0, F - rel) * 1.3; // (the end he let go of runs up out of the picture)
  const dir: Pt = [-Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
  const H = SWING.hand;
  return [
    {
      id: "noir",
      el: (
        <>
          <Actor who="noir" F={F} x={x} y={y} rot={rot} sq={0.13 * bump(F, land + 1, 2, 7)} pose={pose} mood={F < land + 20 ? "angry" : "neutral"} gaze={F > look - 4 ? [-1.6, -0.2] : [0, -0.6]} wind={key(F, [[go, 1], [land + 6, 0.9], [land + 28, 0.45]])} />
          {web < 6 ? <Ribbon pts={[[H[0] + dir[0] * web, H[1] + dir[1] * web], [H[0] + dir[0] * 7, H[1] + dir[1] * 7]]} width={0.03} color="#D8DCE8" z={-0.02} seed="noirweb" /> : null}
        </>
      ),
    },
  ];
};

// ------------------------------------------------------------------ the street: the statue, the bite, and the suit
const idolTake = (F: number): Part[] => {
  const st = C.statue;
  const K = "peternoir";
  const kid: Who = { who: K, x: key(F, [[st + 4, 0], [st + 20, 0.5, "out"]]) };
  const base: PP = { turn: 10, headTurn: 0, legR: [8, 1], legL: [-8, -1], lean: 0, head: 6 };
  // the hand the spider is on: he lifts it to look, it bites, he shakes it, then holds it out away from him
  const hurt: Pt = key<Pt>(F, [[C.idol - 16, [0.5, 1.5]], [C.idol - 3, [0.62, 2.1], "io"], [C.idol, [0.62, 2.1]], [C.idol + 5, [0.74, 2.3], "snap"], [C.idol + 26, [0.66, 2.05]], [st - 6, [0.56, 1.75]], [st + 16, [0.36 + 0.5, 1.5]]]);
  const shk = F > C.idol + 4 && F < C.idol + 26 ? 0.13 * Math.sin((F - C.idol) * 1.7) * (1 - (F - C.idol - 4) / 22) : 0;
  const hold: Pt = [-0.42, 1.62];
  const body = key<PP>(F, [[C.idol - 16, { ...base, head: 10, headTurn: -14 }], [C.idol - 4, { ...base, head: 2, headTurn: 12 }], [C.idol, { ...base, head: 2, headTurn: 12 }], [C.idol + 4, { ...base, lean: -7, head: -4 }, "snap"], [C.idol + 22, { ...base, lean: -2, head: 4 }], [C.idol + 30, { ...base, lean: 2, head: 12, headTurn: -16 }], [st - 4, { ...base, lean: 3, head: 14, headTurn: -16 }], [st + 3, { ...base, lean: -9, head: 2 }, "snap"], [st + 20, { ...base, lean: -12, head: 8, legR: [14, 3], legL: [-16, -6] }]]);
  const p: PP = { ...body, fingR: { c: 0.3, s: 0.6, t: 0.6 }, fingL: { c: 0.6, s: 0.2, t: 0.6 } };
  Object.assign(p, reach(kid, p, "armR", [kid.x + hurt[0] - (F > st ? kid.x : 0) + shk, hurt[1]]));
  // the other hand holds the statue until he lets it fall, then goes out to his side (he is on his heels)
  const J = heroJoints(K, p);
  const off = key(F, [[st + 2, 0], [st + 14, 1, "out"]]);
  Object.assign(p, reach(kid, p, "armL", [hold[0] + (kid.x - 0.66 - hold[0]) * off, hold[1] + (1.3 - hold[1]) * off]));
  if (off > 0.3) p.fingL = OPEN;
  const J2 = heroJoints(K, p);
  const hand = at(kid, J2.armL.ha);
  const fell = Math.max(0, F - st);
  const idol: Pt = F <= st ? [hand[0] - 0.02, hand[1] + 0.2] : [hold[0] - 0.02 - 0.012 * Math.min(fell, 12), Math.max(0.2, hold[1] + 0.2 - 0.012 * fell * fell)];
  const tip = F <= st ? 0 : Math.min(80, fell * 7);
  const crack = key(F, [[C.idol + 24, 0], [C.idol + 44, 1]]);
  const out = (i: number) => C.idol + 30 + i * 7; // when each spider comes out of it
  const kface = faces(F, [
    [C.idol - 30, { mood: "neutral", expr: "ooh", gaze: [-1.2, -0.8], brow: 0.3 }], // the statue in his hand
    [C.idol - 8, { mood: "wide", expr: "suspicious", gaze: [1.4, 0.6], brow: 0.2 }], // what is that on his hand
    [C.idol, { mood: "wide", expr: "pain", gaze: [1.4, 0.6], brow: 0.8, talk: bump(F, C.idol + 3, 3, 14) }],
    [C.idol + 28, { mood: "wide", expr: "scared", gaze: [-1.4, -1], brow: 0.7 }], // the statue: there are more
    [st, { mood: "wide", expr: "shout", gaze: [-0.8, -1.6], brow: 0.9, talk: 0.9 * bump(F, st + 3, 3, 16) }],
    [st + 18, { mood: "wide", expr: "pain", gaze: [1.2, -0.4], brow: 0.7 }],
  ]);
  const kidEl = (
    <>
      <Actor {...kid} F={F} sq={0.07 * bump(F, C.idol + 4, 2, 6) + 0.05 * bump(F, st + 3, 2, 6)} pose={p} {...kface} />
      {/* the spider that bit him: on the back of his hand, then shaken off */}
      {F < C.idol + 12 ? <Bug k="biter" p={at(kid, [J.armR.ha[0] + 0.05, J.armR.ha[1] + 0.1])} s={0.2} a={158} walk={F < C.idol - 3 ? F : 0} z={0.2} col="#1A1620" leg="#0E0C14" shine="#5A5470" mark="#FF3A2A" /> : F < C.idol + 30 ? <Bug k="biter" p={[kid.x + 0.7 + 0.09 * (F - C.idol - 12), 2.3 + 0.04 * (F - C.idol - 12) - 0.012 * (F - C.idol - 12) ** 2]} s={0.2} col="#1A1620" leg="#0E0C14" shine="#5A5470" mark="#FF3A2A" z={0.2} a={(F - C.idol) * 31} walk={F} /> : null}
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
        return <Bug key={i} k={`sp${i}`} p={q} s={0.14} shine="#4A4458" mark="#E0301E" a={onHim ? 180 + 30 * Math.sin(i) : i % 2 ? -90 : 90} walk={F + i * 3} z={0.09} />;
      })}
    </>
  );
  // Noir, later, on the same spot: he straightens, looks at the hand that was bitten, makes a fist of it, hears her, and goes
  const nw: Who = { who: "noir", x: key(F, [[C.vulture + 4, 0.5], [C.vulture + 14, 3.4, "in"]]), y: key(F, [[C.vulture + 4, 0], [C.vulture + 14, 7.5, "in"]]) };
  const hunched: PP = { turn: 10, headTurn: 0, lean: 12, head: 9, legR: [14, 3], legL: [-10, -3], armR: [20, 80], armL: [-12, -26], fingR: { c: 0.3, s: 0.5, t: 0.5 }, fingL: { c: 0.8, t: 0.3 } };
  const g = C.suit + 44;
  const snap = C.vulture - 14;
  const np = poseKey("noir", F, [
    [C.suit + 6, hunched],
    [C.suit + 24, handAt("noir", { ...TALL, fingR: { c: 0.2, s: 0.6, t: 0.6 }, head: 8, headTurn: 16 }, "armR", [0.4, -0.2]), "back"], // up, and the hand comes up where he can see it
    [C.suit + 34, handAt("noir", { ...TALL, fingR: FIST, head: 8, headTurn: 16 }, "armR", [0.43, -0.12])], // a fist
    [g, { head: 6, headTurn: 18 }],
    [g + 10, handAt("noir", { ...TALL, fingR: { c: 0.1, s: 0.8, t: 0.8 }, head: 2, headTurn: 18 }, "armR", [0.46, -0.2]), "back"], // it opens: every finger
    [Math.min(g + 18, snap - 3), { fingR: FIST, head: 4 }],
    [snap, { ...TALL, headTurn: 14, armR: [16, 30], armL: [-16, -34] }],
    [snap + 5, { ...TALL, turn: 26, headTurn: 30, head: -6, armR: [16, 30], armL: [-16, -34] }, "snap"], // he hears her
    [C.vulture - 2, { ...TALL, turn: 26, headTurn: 30, head: -6, armR: [16, 30], armL: [-16, -34] }],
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
          <Actor {...nw} F={F} pose={np} mood={F < C.suit + 30 ? "wide" : F < snap ? "neutral" : "angry"} gaze={F > snap - 3 ? [2, 0.4] : [1.1, 0.5]} wind={key(F, [[g, 0.25], [g + 20, 0.9], [snap, 0.7], [C.vulture + 8, 1]])} />
          {F >= C.vulture + 2 ? <Ribbon pts={[fist, [fist[0] + (4.4 - fist[0]) * Math.min(1, (F - C.vulture - 2) / 3), fist[1] + (10 - fist[1]) * Math.min(1, (F - C.vulture - 2) / 3)]]} width={0.03} color="#D8DCE8" z={0.07} seed="web" /> : null}
        </>
      ),
    },
  ];
};

// ------------------------------------------------------------------ the street: the Vulture, Aunt May, and one kick
/** The owner on v4: "it showed the punch, then a cut ... I didn't fully get what even happened". So the whole chain is in the picture:
 *  he comes at her, he has her by the wrist, Noir comes down a web feet first into his chest, the kick stays on him three frames, he
 *  goes back into the crates (blender/spider/cut.py, `crates`) and slides down them, out cold; Noir stands between him and her. */
const vultureTake = (F0: number): Part[] => {
  const hit = C.finished;
  const V = C.vulture;
  const grab = W("vulture", "after"); // he has her
  const F = F0 <= hit ? F0 : Math.max(hit, F0 - 3); // (the kick stays on him three frames: a hit that is over in one is not seen)
  const crash = hit + 9;
  const G = key<Pt>(F, [[grab, [-1.34, 1.72]], [grab + 9, [-1.12, 1.84], "out"], [hit - 9, [-1.3, 1.76]], [hit - 4, [-1.1, 1.86], "out"], [hit, [-1.14, 1.82]]]); // her wrist, in his claw: he pulls, she pulls back
  const hold = key(F, [[grab - 5, 0], [grab, 1, "in"], [hit, 1], [hit + 2, 0]]);
  const mixPt = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  // ---- Aunt May backs away from him, is caught, is let go
  const mx = key(F, [[V - 10, -1.7], [grab - 4, -2.0, "io"], [grab, -2.0], [grab + 9, -1.86, "out"], [hit - 6, -1.94], [hit, -1.9], [hit + 7, -2.2, "out"], [hit + 28, -2.2], [hit + 29, -1.84]]); // (over the cut to the two of them she has come up to him)
  const may: Who = { who: "may", x: mx };
  const up: PP = { armR: [64, 158], armRK: [1, 1], armL: [-36, -150], armLK: [1, 1], fingR: { c: 0.2, s: 0.7 }, fingL: { c: 0.2, s: 0.7 } };
  let mp =
    F < grab - 4
      ? fit("may", { ...stroll("may", mx, -1.7, -2.0, 1, 20), ...up, lean: -10, head: 8, headTurn: 6 })
      : poseKey("may", F, [
          [grab - 4, { ...rest("may", 20), ...up, lean: -10, head: 8, headTurn: 6 }],
          [grab + 9, { lean: 4, head: 4, armL: [-40, -120] }, "out"], // pulled toward him
          [hit - 6, { lean: -13, head: 10, armL: [-44, -140] }], // she leans her whole weight away
          [hit, { lean: -11 }],
          [hit + 5, { lean: -17, armR: [58, 150], armL: [-36, -150], head: 12 }, "snap"],
          [hit + 20, { lean: -5, armR: [40, 140], armL: [-24, -90], head: 2 }],
          [hit + 34, { lean: 1, armR: [24, 118], armL: [-12, -30], head: -4, headTurn: 16, fingR: { c: 0.4 }, fingL: { c: 0.4 } }], // she looks at who it was
        ]);
  if (hold > 0) mp = { ...mp, ...reach(may, mp, "armR", mixPt(at(may, heroJoints("may", mp).armR.ha), G, hold), 0) };
  // ---- the Vulture: at a walk, claws out; the grab; and what the kick does to him
  const vx = key(F, [[V - 10, 1.35], [grab - 4, -0.1, "io"], [grab, -0.3, "out"], [grab + 9, -0.14, "out"], [hit, -0.16], [hit + 1, -0.1], [crash, 1.72, "lin"], [crash + 6, 1.6, "out"]]);
  const vy = key(F, [[hit, 0], [hit + 4, 0.5, "out"], [crash, 0.42], [crash + 6, 0, "in"], [crash + 8, 0.05, "out"], [crash + 10, 0, "in"]]);
  const vrot = key(F, [[hit, 0], [hit + 2, -8], [crash, -34, "lin"], [crash + 6, 0]]);
  const CL = { c: 0.3, s: 1, t: 1 };
  const claw = (p: PP): PP => hands2("vulture", { ...p, lean: 13, head: -2, fingR: CL, fingL: CL }, [0.5, -0.2], [-0.4, -0.5]);
  const vult: Who = { who: "vulture", x: vx, y: vy, face: -1 };
  const DOWN: PP = { turn: 16, headTurn: 0, lean: -30, head: 70, legR: [80, 88], legL: [66, 92], armR: [30, 50], armRK: [1, 1], armL: [34, 66], armLK: [1, 1], fingR: { c: 0.4 }, fingL: { c: 0.4 } };
  let vp =
    F < grab - 4
      ? claw(stroll("vulture", vx, 1.35, -0.1))
      : poseKey("vulture", F, [
          [grab - 4, claw(rest("vulture"))],
          [grab, { ...claw(rest("vulture")), lean: 17 }, "in"],
          [grab + 9, { ...claw(rest("vulture")), lean: -3, head: 6 }, "out"], // he pulls her in
          [hit - 8, { lean: 9, head: 0 }],
          [hit - 5, { lean: 2, head: 6 }], // he tugs again
          [hit - 2, { lean: -3, head: -14 }, "snap"], // he hears him: his head comes up, too late
          [hit, { lean: -5, head: -12 }],
          [hit + 2, { turn: 16, lean: -24, head: 34, armR: [84, 74], armRK: [1, 1], armL: [62, 84], armLK: [1, 1], legR: [44, 18], legL: [30, 48] }, "snap"], // folded round the boot
          [crash, { lean: -30, head: 28, armR: [96, 84], armL: [70, 90], legR: [66, 40], legL: [48, 66] }],
          [crash + 2, { lean: -20, head: -26, armR: [70, 120], armL: [-70, -100], legR: [50, 30], legL: [30, 50] }, "snap"], // his back is in the crates: everything flies open
          [crash + 8, DOWN, "in"],
          [crash + 12, { head: 62 }],
          [crash + 17, { head: 72 }],
        ]);
  if (hold > 0) vp = { ...vp, ...reach(vult, vp, "armR", mixPt(at(vult, heroJoints("vulture", vp).armR.ha), [G[0] + 0.03, G[1] + 0.02], hold), 0.02), fingR: { c: 0.25 + 0.5 * hold, s: 1 - hold, t: 1 - 0.4 * hold } };
  // ---- Noir: down a web over her head, both feet first, one of them all the way out into the middle of his chest
  const KICK: PP = { turn: 26, headTurn: 8, lean: -2, legR: [4, 1], legL: [58, -66], armR: [170, 178], armL: [-52, -96], head: 16, fingR: FIST, fingL: { c: 0.2, s: 0.6, t: 0.8 }, footL: 20 };
  const TUCK: PP = { ...KICK, legR: [74, -52], legL: [44, -84], head: 10 };
  const np = poseKey("noir", F, [
    [hit - 12, TUCK],
    [hit - 6, TUCK],
    [hit - 1, KICK, "out"],
    [hit + 1, KICK],
    [hit + 6, { ...AIR, turn: 26, lean: 6, armR: [120, 150], armL: [-70, -120], legR: [46, -20], legL: [-4, -44] }],
    [hit + 10, { ...LANDED, turn: 30 }, "snap"],
    [hit + 15, { ...LANDED, lean: 18 }],
    [hit + 25, { ...TALL, turn: 30, headTurn: 24, lean: 5, armR: [16, 74], armL: [-12, -22], legR: [17, 3], legL: [-13, -4], head: 6 }, "back"], // up, between him and her, a fist still ready
    [hit + 29, { armR: [12, 40], lean: 2 }],
    [hit + 36, { turn: 12, headTurn: -28, head: 2, armR: [11, 20] }], // he looks round at her
    [hit + 40, { head: 11 }], // a nod
    [hit + 46, { head: 0 }],
  ]);
  const sole = (p: PP, rot: number): Pt => rotp([heroJoints("noir", p).legR.ankle[0] + 0.06, 0], [0, 0], rot);
  const RK = 40; // the way he is tipped as it lands
  const s0 = sole(KICK, RK);
  const P0: Pt = [-0.16 - 0.06 - s0[0], 1.96 - s0[1]]; // his feet's own place on the frame the boot is on the Vulture's chest
  const n = Math.max(0, hit - F);
  const nrot = key(F, [[hit - 12, 24], [hit, RK], [hit + 2, RK - 6], [hit + 9, 0, "io"]]);
  const nw: Who = F <= hit ? { who: "noir", x: P0[0] - 0.36 * n, y: P0[1] + 0.44 * n + 0.004 * n * n } : { who: "noir", x: key(F, [[hit, P0[0]], [hit + 9, -0.5, "out"]]), y: key(F, [[hit, P0[1]], [hit + 3, P0[1] + 0.06, "out"], [hit + 9, 0, "in"]]) };
  const tip0 = rotp(heroJoints("noir", np).armR.tip, [0, 0], nrot);
  const hand: Pt = [nw.x + tip0[0], (nw.y ?? 0) + tip0[1]];
  const snarl = say(F, V - 10, hit - 8);
  const thanks = say(F, hit + 34, hit + 50);
  const mface = faces(F, [
    [V - 12, { mood: "wide", expr: "scared", gaze: [1.6, 0.6], brow: 0.7, talk: 0.5 + 0.4 * Math.abs(Math.sin(F * 0.5)) }], // she is screaming
    [grab, { mood: "wide", expr: "shout", gaze: [1.6, 0.8], brow: 0.9, talk: 0.8 + 0.2 * Math.sin(F * 0.7) }],
    [hit + 1, { mood: "wide", expr: "ooh", gaze: [1.6, 0.4], brow: 0.9 }],
    [hit + 28, { mood: "neutral", expr: "happy", gaze: [1.5, 0.4], brow: 0.4, talk: thanks.open }],
  ]);
  const vface = faces(F, [
    [V - 12, { mood: "angry", expr: "grin", gaze: [1.6, -0.3], talk: snarl.open * 0.8 }],
    [hit - 4, { mood: "wide", expr: "ooh", gaze: [1.4, 1.2] }],
    [hit, { mood: "wide", expr: "pain", gaze: [1.2, 0.2] }],
    [crash + 7, { mood: "sad", expr: "pain", gaze: [0.4, -1] }],
  ]);
  return [
    {
      id: "mayvult",
      el: (
        <>
          <Actor {...may} F={F} pose={mp} {...mface} />
          <Actor {...vult} F={F} rot={vrot} z={0.03} pose={vp} {...vface} blink={Math.max(vface.blink, key(F, [[crash + 7, 0], [crash + 10, 1]]))} wind={key(F, [[hit, 0.3], [hit + 2, 1], [crash + 4, 0.8], [crash + 14, 0.2]])} />
        </>
      ),
    },
    {
      id: "noir",
      el: (
        <>
          <Actor {...nw} F={F} rot={nrot} z={0.05} sq={0.12 * bump(F, hit + 10, 2, 6)} pose={np} mood={F > hit + 28 ? "neutral" : "angry"} gaze={F > hit + 30 ? [-1.5, 0] : [1.4, F < hit + 8 ? -0.6 : -0.3]} wind={key(F, [[hit - 12, 1], [hit + 10, 0.9], [hit + 26, 0.45]])} />
          {F <= hit + 3 ? <Ribbon pts={[[hand[0] - 0.02 * n, hand[1]], [hand[0] - 3.6, hand[1] + 5.4]]} width={0.03} color="#D8DCE8" z={-0.02} seed="noirkick" /> : null}
        </>
      ),
    },
  ];
};

// ------------------------------------------------------------------ the lab: Spider-Man 2099, Miguel, his boss, the tank
const MX = 1.64; // where Miguel stands
const TX = -2.3; // the middle of the tank (sets.py: 2.4 m to his right)
const TY = 0.6 / L.mPerUnit; // its floor
const Q: PP = { turn: 10, headTurn: 0, lean: 0, head: 0, legR: [8, 1], legL: [-8, -1], armR: [17, 32], armL: [-17, -32], fingR: { c: 0.2, s: 0.7, t: 0.7 }, fingL: { c: 0.2, s: 0.7, t: 0.7 } };
const SCI = W("miguel", "scientist");
const HOOKED = C.boss + 62; // it bites AFTER he has drunk it (the word itself comes before the glass is at his lips)
const RUN0 = C.reset + 2; // he runs for the tank
const RUN1 = C.reset + 44; // and is in it (film.py shuts the glass on him two frames later)
/** The test result: the two of them side by side, a cross under the one, a tick under the other (drawn, so that it reads in half a second). */
const Result: React.FC<{ c: Pt; k: number; a: number }> = ({ c, k, a }) => {
  const q = (x: number, y: number): Pt => rotp([c[0] + x, c[1] + y * k], c, a);
  const P = (id: string, pts: Pt[], fill: string, z: number, ink = 0) => <Poly key={id} k={`paper-${id}`} pts={pts.map(([x, y]) => q(x, y))} fill={fill} ink={ink} z={z} />;
  const bar = (id: string, x0: number, y0: number, x1: number, y1: number, w: number, fill: string) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    const [nx, ny] = [(-(y1 - y0) / l) * w, ((x1 - x0) / l) * w];
    return P(id, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], fill, 0.1);
  };
  return (
    <group>
      {P("sheet", [[-0.17, -0.22], [0.17, -0.22], [0.17, 0.22], [-0.17, 0.22]], "#F4F1E8", 0.09, 0.01)}
      {P("head", [[-0.14, 0.165], [0.14, 0.165], [0.14, 0.195], [-0.14, 0.195]], "#3A4660", 0.1)}
      {[-1, 1].map((d) => (
        <group key={d}>
          {P(`box${d}`, [[d * 0.078 - 0.066, -0.02], [d * 0.078 + 0.066, -0.02], [d * 0.078 + 0.066, 0.145], [d * 0.078 - 0.066, 0.145]], "#C9D2E0", 0.1)}
          {d > 0 ? P("hood", ell(d * 0.078, 0.035, 0.058, 0.055), "#2A5FC0", 0.105) : null}
          {P(`mask${d}`, ell(d * 0.078, 0.068, 0.044, 0.062), "#C8202A", 0.11)}
          {[-1, 1].map((e) => P(`eye${d}${e}`, [[d * 0.078 + e * 0.008, 0.062], [d * 0.078 + e * 0.034, 0.088], [d * 0.078 + e * 0.032, 0.06], [d * 0.078 + e * 0.018, 0.05]], "#FFFFFF", 0.115))}
        </group>
      ))}
      {bar("x1", -0.115, -0.13, -0.045, -0.06, 0.011, "#D02A2A")}
      {bar("x2", -0.115, -0.06, -0.045, -0.13, 0.011, "#D02A2A")}
      {bar("t1", 0.035, -0.095, 0.065, -0.13, 0.011, "#1E9A48")}
      {bar("t2", 0.058, -0.13, 0.125, -0.05, 0.011, "#1E9A48")}
      {[0, 1].map((n) => bar(`l${n}`, -0.13, -0.165 - 0.027 * n, 0.13 - 0.07 * n, -0.165 - 0.027 * n, 0.005, "#9AA3B4"))}
    </group>
  );
};

/** The lab coat Miguel: one acting track from the dissolve to the tank (parts "boss" and, with fangs and claws, "m2"). */
const miguelAct = (F: number) => {
  const M = "miguel";
  const x = key(F, [[RUN0, MX], [RUN1, TX, "io"]]);
  const along = (MX - x) / (MX - TX);
  // up the two steps of the tank's foot, then (for "fangs") the jump down off it
  const jump = C.fangs + 14;
  const y = F < jump ? (along > 0.4 ? TY * Math.min(1, (along - 0.4) / 0.28) : 0) : TY * (1 - Math.min(1, (F - jump) / 7) ** 2);
  const face: 1 | -1 = F >= RUN0 ? -1 : 1; // (he turns round to run: the card is mirrored on the frame he faces us)
  const R0 = rest(M, 0);
  // (his palms on the glass beside his face, elbows down: arms up and out wide was a Y)
  const brace: PP = hands2(M, { turn: 0, lean: 0, head: 10, legR: [10, 1], legL: [-10, -1], fingR: { c: 0, s: 0.8, t: 0.9 }, fingL: { c: 0, s: 0.8, t: 0.9 } }, [0.27, 0.05], [-0.27, 0.05]);
  const UPM: PP = { turn: 0, lean: 3, head: 4, legR: [13, 2], legL: [-13, -2] }; // (on his feet in the tank; the claws are held bent in front of him, never out wide)
  const curl: PP = { turn: 0, lean: 8, head: 6, legR: [16, -14], legL: [-16, 14], // (knees a little bent: thighs out and shins in was a frog)
     armR: [16, 2], armL: [-16, -2], fingR: { c: 0.9 }, fingL: { c: 0.9 } }; // (bent over, arms hanging: arms folded over his chest crossed)
  const claws = { c: 0.25, s: 1, t: 1 };
  const show = W("fangs", "claws") - 5;
  let pose: PP;
  if (F < RUN0)
    pose = poseKey(M, F, [
      [SCI - 6, Q],
      [SCI + 12, { ...Q, armL: [-75, -160], headTurn: -22, head: -4, fingL: { c: 0.85, t: 0.5 } }, "back"], // a tube, up to the light
      [SCI + 28, { armL: [-70, -154], head: -8, headTurn: -26 }], // he tips it
      [C.boss - 12, { armL: [-72, -158], head: -6 }],
      [C.boss + 2, { ...Q, headTurn: 18, armL: [-26, -58], fingL: { c: 0.85, t: 0.5 } }], // the boss: he turns, the tube comes down
      [HOOKED + 2, { headTurn: 16 }],
      [HOOKED + 10, hands2(M, { ...Q, lean: -7, head: 22, headTurn: 0, legR: [16, -14], legL: [-16, 14], fingL: OPEN, fingR: OPEN }, [0.4, -0.46], [-0.4, -0.46]), "snap"], // it bites: his knees go, his hands go out
      [C.reset - 8, { lean: -4, head: 16 }],
      [RUN0, { ...flip(R0), turn: 0, lean: 0, head: 0, headTurn: 0 }],
    ]);
  else if (F < RUN1) pose = { ...stroll(M, x, MX, TX, -1, 30, true), lean: 9 };
  else
    pose = poseKey(M, F, [
      [RUN1, R0],
      [RUN1 + 9, brace, "back"],
      [C.rigged + 40, { ...brace, head: 4 }],
      [C.rigged + 48, hands2(M, { ...brace, lean: -6, head: -10 }, [0.34, 0.1], [-0.3, -0.04]), "snap"], // it starts: thrown back against the glass
      [C.rigged + 62, { ...brace, lean: 4, head: 12 }],
      [C.fangs - 12, curl],
      [C.fangs + 6, curl],
      [jump, { ...curl, lean: 12, legR: [20, -18], legL: [-20, 18] }],
      [jump + 3, hands2(M, { ...Q, turn: 0, head: 0, fingR: { c: 0.9 }, fingL: { c: 0.9 } }, [0.3, -0.3], [-0.3, -0.3]), "out"], // (straight up, fists low: arms and knees thrown wide was a star)
      [jump + 8, { ...curl, lean: 14, legR: [22, -20], legL: [-22, 20], armR: [20, 10], armRK: [1, 1], armL: [-20, -10], armLK: [1, 1], head: 8 }, "snap"], // (he lands on bent knees: the Scarlet Spider's wide landing was a frog on him)
      [C.fangs_w - 2, { turn: 0, lean: 6, head: -4, legR: [13, 2], legL: [-13, -2], armR: [22, 30], armL: [-22, -30], fingR: { c: 0.8 }, fingL: { c: 0.8 } }, "back"], // up, the mouth open: fangs
      [show - 6, { lean: 5, head: 2 }],
      [show, hands2(M, { ...UPM, fingR: claws, fingL: claws }, [0.25, 0.03], [-0.25, 0.03]), "back"], // both hands come up in front of him: claws
      [show + 8, hands2(M, { ...UPM, head: 8, headTurn: 16, fingR: claws, fingL: claws }, [0.2, 0.1], [-0.27, -0.06])], // he looks at one,
      [show + 16, hands2(M, { ...UPM, head: 8, headTurn: -16, fingR: claws, fingL: claws }, [0.27, -0.06], [-0.2, 0.1])], // at the other,
      [C.ben - 4, hands2(M, { ...UPM, head: -4, headTurn: 0, fingR: claws, fingL: claws }, [0.24, 0.0], [-0.24, 0.0])], // and at us
    ]);
  const sq = 0.12 * bump(F, jump + 8, 2, 7) + 0.05 * bump(F, HOOKED + 2, 2, 6);
  const sip = C.boss + 46; // the glass is at his lips
  return { x, y, pose, sq, sip, jump, face, show };
};
const GLASS_H = 0.27;
// from: only the part of it above this height, drawn IN FRONT of a face (a card's head lies over everything else: the glass at his lips was
// hidden by his own cheek); the rest of it stays behind the fingers, on the same spot
const Glass: React.FC<{ p: Pt; tilt?: number; full?: number; from?: number }> = ({ p, tilt = 0, full = 1, from = 0 }) => {
  // (what is in the glass stays level however it is tipped: its inside, turned as it is, cut off at the level)
  const inside = ([[-0.078, GLASS_H - 0.02], [0.078, GLASS_H - 0.02], [0.064, 0.02], [-0.064, 0.02]] as Pt[]).map((q) => rotp(q, [0, 0], tilt));
  const ys = inside.map((q) => q[1]);
  const half = (v: number) => 0.074 + (0.016 * v) / GLASS_H;
  const out = ([[-0.09, GLASS_H], [0.09, GLASS_H], [half(from), from], [-half(from), from]] as Pt[]).map((q) => rotp(q, [0, 0], tilt));
  const lvl = Math.min(Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * 0.72 * full, Math.min(ys[0], ys[1]) + 0.012); // (and never over the low edge of the rim: there it runs into his mouth)
  const cam = useThree((st) => st.camera.position); // the front part is nearer the camera: set back so it covers the back part exactly
  const k = from ? (cam.z - 0.5) / (cam.z - 0.08) : 1;
  const wet: Pt[] = [];
  const cup = from ? ([[-0.078, GLASS_H - 0.02], [0.078, GLASS_H - 0.02], [half(from) - 0.01, from], [-half(from) + 0.01, from]] as Pt[]).map((q) => rotp(q, [0, 0], tilt)) : inside;
  cup.forEach((a, i) => {
    const b = cup[(i + 1) % 4];
    if (a[1] <= lvl) wet.push(a);
    if (a[1] <= lvl !== b[1] <= lvl) wet.push([a[0] + ((b[0] - a[0]) * (lvl - a[1])) / (b[1] - a[1]), lvl]);
  });
  return (
    <group position={[cam.x + (p[0] - cam.x) * k, cam.y + (p[1] - cam.y) * k, from ? 0.5 : 0.08]} scale={k}>
      <Poly k="gl" pts={out} fill="#DCEFF8" ink={from ? 0 : 0.01} />
      {from ? <Ribbon pts={[out[3], out[0], out[1], out[2]]} width={0.011} color="#14101A" z={0.008} seed="gl-rim" /> : null}
      {full > 0.03 && wet.length > 2 ? <Poly k="gq" pts={wet} fill="#E48A1E" ink={0} z={0.004} /> : null}
    </group>
  );
};
/** The test tube he is looking at when the boss comes over. */
const Tube: React.FC<{ p: Pt; tilt?: number }> = ({ p, tilt = 0 }) => (
  <group position={[p[0], p[1], 0.08]} rotation={[0, 0, (tilt * Math.PI) / 180]}>
    <Poly k="tb" pts={[[-0.035, 0.26], [0.035, 0.26], [0.035, 0.02], [0, -0.02], [-0.035, 0.02]]} fill="#DCEFF8" ink={0.01} />
    <Poly k="tq" pts={[[-0.027, 0.14], [0.027, 0.14], [0.027, 0.03], [0, 0], [-0.027, 0.03]]} fill="#7CE04A" ink={0} z={0.004} />
  </group>
);
const labTake = (F: number): Part[] => {
  const M = miguelAct(F);
  const mw: Who = { who: "miguel", x: M.x, y: M.y, face: M.face };
  // Spider-Man 2099, before: he shows the claws, cuts the air, and stands the way Miguel will
  const sp = poseKey("s2099", F, [
    [C.miguel, { ...Q, armR: [30, 60], armL: [-30, -60] }],
    [C.miguel + 20, { ...Q, turn: 16, armR: [72, 152], armL: [-34, -70], head: -4 }, "back"],
    [C.miguel + 30, { ...Q, turn: 16, armR: [78, 156], armL: [-34, -70], head: -4 }],
    [C.miguel + 37, { ...Q, turn: 4, lean: 8, armR: [-10, 30], armL: [-40, -90], head: 6 }, "snap"],
    [SCI - 8, Q, "back"],
  ]);
  // the boss: in from the right with a glass, hands it over, a hand on Miguel's shoulder when it bites, and off the way he came
  const S = "stone";
  const give = C.boss + 22;
  const leave = C.reset + 12;
  const sx = key(F, [[C.boss - 22, 5.0], [C.boss + 8, 3.02, "out"], [leave, 3.02], [leave + 34, 5.6, "in"]]);
  const sw: Who = { who: S, x: sx, y: 0, face: F >= leave ? 1 : -1 };
  const turnS = key(F, [[leave - 8, 0], [leave, 1]]); // he turns to go: through the front, where the card is mirrored
  const sTalk = say(F, C.boss + 4, give + 8);
  const gloat = say(F, HOOKED + 16, C.reset - 2);
  const sBase: PP = { ...(F < C.boss + 8 ? stroll(S, sx, 5.0, 3.02) : F >= leave ? stroll(S, sx, 3.02, 5.6, 1, 30, true) : (mixAny(rest(S), flip(rest(S, 0)), turnS) as PP)), headTurn: 4, fingR: { c: 0.7, s: 0.1, t: 0.7 }, fingL: { c: 0.5 } };
  if (F >= C.boss + 8 && F < leave) sBase.head = 3 * (sTalk.beat + gloat.beat);
  const MJ0 = heroJoints("miguel", M.pose);
  const offer: Pt = [MX + 0.72, 2.0];
  const mShoulder = at(mw, [MJ0.armR.sh[0] + 0.02, MJ0.armR.sh[1] + 0.06]);
  const SJ = heroJoints(S, sBase);
  const side = at(sw, SJ.armR.ha); // where his hand hangs when it has nothing to do
  const sHand = key<Pt>(F, [[C.boss - 22, [sx - 0.5, 1.75]], [C.boss + 6, [sx - 0.6, 1.8]], [give - 4, offer], [give + 6, offer], [give + 18, side], [HOOKED + 4, side], [HOOKED + 16, mShoulder], [C.reset - 2, mShoulder], [C.reset + 8, side, "out"]]);
  const stone: PP = F < C.reset + 8 ? { ...sBase, ...reach(sw, sBase, "armR", sHand) } : sBase;
  // Miguel's right hand: takes the glass, drinks, lets it fall
  // (the owner on v3: "miguel doesnt drink correctly": the glass stood out behind his hand, turned away from his mouth. So the glass
  // is what is placed: its rim ON his lips, tipped up more and more, and the hand holds it from the outside, a glass's length off his face)
  const mp: PP = { ...M.pose };
  const dk = key(F, [[M.sip - 12, 0], [M.sip - 3, 1], [M.sip + 10, 1], [HOOKED - 1, 0]]); // 1: the glass is at his lips
  const gulp = bump(F, M.sip + 2, 2, 4) + bump(F, M.sip + 8, 2, 4);
  mp.head = (mp.head ?? 0) - 13 * dk - 2.5 * gulp;
  const tip = key(F, [[M.sip - 12, 0], [M.sip - 3, 66], [M.sip + 2, 78], [M.sip + 10, 98], [HOOKED - 1, 8]]);
  const up: Pt = [-Math.sin((tip * Math.PI) / 180), Math.cos((tip * Math.PI) / 180)]; // from the glass's foot to its rim
  const lips = at(mw, heroJoints("miguel", mp).head(0.03, 0.1));
  // (the low edge of the rim is on the lower lip; the rest of the rim is above it, in front of the lips)
  const foot: Pt = [lips[0] - 0.02 + 0.05 * up[1] - up[0] * GLASS_H, lips[1] + 0.008 - 0.05 * up[0] - up[1] * GLASS_H];
  const mSide = at(mw, MJ0.armR.ha);
  const mHand = key<Pt>(F, [[give - 8, mSide], [give, [offer[0] - 0.02, offer[1]]], [give + 8, [offer[0] - 0.05, offer[1] - 0.05]], [M.sip - 3, [MX + 0.5, 2.05]], [M.sip + 10, [MX + 0.5, 2.0]], [HOOKED - 1, [MX + 0.55, 1.8]], [HOOKED + 10, mSide, "out"]]);
  // the glass sits in his PALM the whole way (it is put where the solved hand is, never beside it): GRIP is how far up the glass he holds it
  const GRIP = 0.05;
  const off: Pt = [0.03, -0.035];
  const want = mixAny(mHand, [foot[0] + up[0] * GRIP + off[0], foot[1] + up[1] * GRIP + off[1]], dk) as Pt;
  const palm = (p: PP): Pt => {
    const A = heroJoints("miguel", p).armR;
    return at(mw, [(A.ha[0] * 0.45 + A.tip[0] * 0.55), (A.ha[1] * 0.45 + A.tip[1] * 0.55)]);
  };
  const holding = F >= give - 8 && F < HOOKED + 10;
  if (holding) {
    // (the wrist turns on its own: with the hand's own angle given, the palm is a fixed step from the wrist and the arm is solved to that)
    Object.assign(mp, reach(mw, mp, "armR", want, 0.08));
    const own = key(F, [[give - 8, 0], [give, 1], [HOOKED - 1, 1], [HOOKED + 8, 0]]);
    mp.handR = mixAny(mp.armR![1], 122 + 62 * dk, own) as number;
    const [pm, wr] = [palm(mp), at(mw, heroJoints("miguel", mp).armR.ha)];
    Object.assign(mp, reach(mw, mp, "armR", [want[0] - pm[0] + wr[0], want[1] - pm[1] + wr[1]], 0));
    Object.assign(mp, F < HOOKED + 5 ? { fingR: { c: 0.62, s: 0.12, t: 0.75 } } : {});
  }
  const inHand = palm(mp);
  const fall = Math.max(0, F - HOOKED - 6);
  const glass: Pt = F < give ? [sHand[0] - 0.03, sHand[1] + 0.02] : F < HOOKED + 6 ? [inHand[0] - off[0] - up[0] * GRIP, inHand[1] - off[1] - up[1] * GRIP] : [MX + 0.56 + 0.012 * Math.min(fall, 14), Math.max(0.04, 1.42 - 0.011 * fall * fall)];
  // the tube in his other hand: it goes when the glass goes
  const tubeAt = at(mw, heroJoints("miguel", mp).armL.tip);
  const tfall = Math.max(0, F - HOOKED - 8);
  const tube: Pt = F < HOOKED + 8 ? [tubeAt[0], tubeAt[1] - 0.06] : [MX - 0.62 - 0.01 * Math.min(tfall, 14), Math.max(0.03, 1.3 - 0.011 * tfall * tfall)];
  const mTalk = say(F, C.boss + 6, give - 6);
  const mface = faces(F, [
    [SCI - 8, { mood: "neutral", gaze: [0, 0] }],
    [SCI + 8, { mood: "neutral", expr: "suspicious", gaze: [-1.5, 0.9], brow: -0.2 }], // the tube
    [SCI + 30, { mood: "smirk", expr: "happy", gaze: [-1.5, 0.9], brow: 0.3 }], // it worked
    [C.boss - 4, { mood: "neutral", gaze: [1.5, 0], brow: 0.2, talk: mTalk.open * 0.7 }], // the boss
    [give - 2, { mood: "neutral", expr: "suspicious", gaze: [1.3, -0.5], brow: -0.3 }], // what is this
    [M.sip - 5, { mood: "neutral", expr: "ooh", gaze: [0.6, -0.4], brow: 0.1 }], // (his mouth goes round for the rim)
    [M.sip + 11, { mood: "neutral", expr: "suspicious", gaze: [0.8, -0.7], brow: 0.4 }], // what was in that
    [HOOKED, { mood: "wide", expr: "ooh", gaze: [0, -1], brow: 0.9 }],
    [HOOKED + 8, { mood: "wide", expr: "pain", gaze: [0, -1], brow: 0.8, talk: 0.8 * bump(F, HOOKED + 12, 3, 16) }],
    [RUN0, { mood: "wide", expr: "scared", gaze: [1.4, 0], brow: 0.6 }],
    [RUN1 + 2, { mood: "angry", expr: "grit", gaze: [0, 0], brow: -0.5 }],
    [C.rigged + 46, { mood: "wide", expr: "pain", gaze: [0, 0.5], brow: 0.9, talk: 1 }],
    [C.rigged + 62, { mood: "sad", expr: "pain", gaze: [0, -1] }],
  ]);
  const m2face = faces(F, [
    [C.fangs - 10, { mood: "sad", expr: "pain", gaze: [0, -1] }],
    [M.jump, { mood: "wide", expr: "pain", gaze: [0.6, -1] }],
    [C.fangs_w - 6, { mood: "angry", expr: "shout", gaze: [0, 0], brow: -0.6, talk: 1 }], // fangs
    [M.show - 8, { mood: "wide", expr: "grit", gaze: [0, -0.8], brow: 0.5 }],
    [M.show + 4, { mood: "wide", expr: "ooh", gaze: [1.5, 0.3], brow: 0.8 }], // claws: one hand,
    [M.show + 13, { mood: "wide", expr: "scared", gaze: [-1.5, 0.3], brow: 0.9 }], // the other
    [C.ben - 6, { mood: "angry", expr: "grit", gaze: [0, 0], brow: -0.7 }],
  ]);
  return [
    { id: "spider", el: <Actor who="s2099" F={F} x={MX} pose={sp} mood="angry" wind={key(F, [[C.miguel, 0.9], [SCI, 0.4]])} /> },
    {
      id: "boss",
      el: (
        <>
          <Actor {...sw} F={F} pose={stone} {...faces(F, [[C.boss - 24, { mood: "smirk", gaze: [1.4, 0], talk: sTalk.open * 0.8 }], [give + 10, { mood: "smirk", gaze: [1.4, 0.2], brow: -0.3 }], [HOOKED + 10, { mood: "smirk", expr: "grin", gaze: [1.4, -0.3], brow: -0.4, talk: gloat.open * 0.6 }], [leave - 6, { mood: "smirk", gaze: [1.4, 0], brow: -0.2 }]])} />
          <Actor {...mw} F={F} sq={M.sq} pose={mp} {...mface} blink={Math.max(mface.blink, key(F, [[M.sip - 3, 0], [M.sip, 1], [M.sip + 8, 1], [M.sip + 11, 0]]), F > C.rigged + 60 && F < C.fangs + 8 ? 1 : 0)} />
          {F > C.boss - 22 && F < HOOKED + 17 ? <Glass p={glass} tilt={F > HOOKED + 6 ? Math.min(90, fall * 9) : tip} full={key(F, [[M.sip - 2, 1], [M.sip + 11, 0.12]])} /> : null}
          {dk > 0.02 ? <Glass p={glass} tilt={tip} full={key(F, [[M.sip - 2, 1], [M.sip + 11, 0.12]])} from={0.13} /> : null}
          {F > SCI - 6 ? <Tube p={tube} tilt={F > HOOKED + 8 ? Math.min(90, tfall * 9) : 8} /> : null}
        </>
      ),
    },
    { id: "m2", el: <Actor who="miguel2" F={F} x={M.x} y={M.y} face={M.face} sq={M.sq} pose={M.pose} {...m2face} blink={Math.max(m2face.blink, F < C.fangs + 8 ? 1 : 0)} /> },
  ];
};
// the supervisor at the screens: three taps on the thing in his hand, a look over his shoulder at the tank
const rigTake = (F: number): Part[] => {
  const tap = (i: number) => C.rigged + 8 + i * 13;
  const dw: Who = { who: "delgato", x: 0 };
  const base: PP = { turn: 18, headTurn: 0, lean: 3, head: 14, legR: [8, 1], legL: [-8, -1], fingL: { c: 0.6, t: 0.6 }, fingR: { c: 0.9, p: 1, t: 0.2 } };
  const dev: Pt = [-0.05, 1.12]; // (at his belt, in front of him: at chest height both arms folded shut and crossed, and the owner sent it back)
  const press = Math.max(...[0, 1, 2].map((i) => bump(F, tap(i), 3, 5)));
  const done = tap(2) + 10;
  const mutter = say(F, C.rigged - 6, done - 4);
  const p = key<PP>(F, [[C.rigged, base], [done, base], [done + 12, { ...base, headTurn: 34, head: 0, lean: 0 }], [done + 26, { ...base, headTurn: 32, head: -6, lean: -2 }], [done + 40, { ...base, headTurn: 30, head: -2 }]]);
  p.head = (p.head ?? 0) + 3 * press;
  Object.assign(p, reach(dw, p, "armL", dev));
  const side = at(dw, heroJoints("delgato", p).armR.ha);
  Object.assign(p, reach(dw, p, "armR", F < done + 16 ? [dev[0] + 0.17 - 0.04 * press, dev[1] + 0.16 - 0.1 * press] : key<Pt>(F, [[done + 16, [dev[0] + 0.17, dev[1] + 0.16]], [done + 34, side, "io"]]))); // (then the hand just drops to his side)
  const J2 = heroJoints("delgato", p);
  const h = at(dw, J2.armL.ha);
  return [
    {
      id: "delgato",
      el: (
        <>
          <Actor {...dw} F={F} pose={p} {...faces(F, [[C.rigged - 10, { mood: "neutral", expr: "suspicious", gaze: [-0.6, -1.4], brow: -0.4, talk: mutter.open * 0.45 }], [done + 6, { mood: "smirk", gaze: [1.8, 0.2], brow: -0.4 }], [done + 18, { mood: "smirk", expr: "grin", gaze: [1.8, 0.2], brow: -0.5 }]])} />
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
  const same: PP = { turn: 24, headTurn: 6, lean: 0, head: 0, legR: [9, 1], legL: [-9, -1], armR: [10, 16], armL: [-10, -16], fingR: { c: 0.05, s: 0.8, t: 0.9 }, fingL: { c: 0.5 } };
  const aim = { c: 0.9, p: 1, t: 0.3 };
  // one track for both: the clone does what Peter does, at the same moment, the other way round
  const both = (w: Who) =>
    poseKey(w.who, F, [
      [C.ben, same],
      [C.ben + 14, { ...same, head: 9 }],
      [up, { ...same, ...reach(a, same, "armR", [-0.07, 2.12]), head: 9 }, "back"], // a palm up, and the other one's palm meets it
      [up + 16, { head: -8 }],
      [point - 8, handAt(w.who, { ...same, head: -6, lean: -4, fingR: aim }, "armR", [0.3, -0.02])],
      [point, handAt(w.who, { ...same, head: 0, lean: 6, fingR: aim }, "armR", [0.5, -0.08]), "back"], // each points at the other: you are the clone
      [C.exile - 2, handAt(w.who, { ...same, lean: 5, fingR: aim }, "armR", [0.49, -0.1])],
      // then he is on his own: the arm comes down, the head goes down, he walks off toward us and looks back once
      ...(w === b
        ? ([
            [C.exile + 8, handAt(w.who, { ...same, head: 8, lean: 2, fingR: { c: 0.5, p: 0, t: 0.4 } }, "armR", [0.3, -0.4])],
            [C.exile + 18, { turn: 4, headTurn: 0, armR: [10, 18], armRK: [1, 1], head: 11, lean: 5 }],
            [back, { turn: 4, headTurn: 0, head: 12 }],
            [back + 8, { turn: 4, headTurn: 34, head: 6 }],
            [back + 22, { headTurn: 34, head: 6 }],
            [back + 32, { headTurn: 0, head: 11 }],
            [C.test, { turn: 2, headTurn: 0, head: 12, lean: 2, armR: [10, 16], armRK: [1, 1], armL: [-10, -16], armLK: [1, 1] }],
          ] as Key<PP>[])
        : ([
            [C.exile + 14, handAt(w.who, { ...same, fingR: { c: 0.2, p: 0, s: 0.5, t: 0.7 }, lean: 8 }, "armR", [0.42, -0.3])], // a hand out after him
            [back - 6, handAt(w.who, { ...same, fingR: { c: 0.2, p: 0, s: 0.5, t: 0.7 }, lean: 9, head: 2 }, "armR", [0.4, -0.34])],
            [back + 14, handAt(w.who, { ...same, lean: 3, head: 8 }, "armR", [0.24, -0.6])],
            [back + 30, { armR: [10, 16], armRK: [1, 1], lean: 0, head: 9 }],
          ] as Key<PP>[])),
    ]);
  const back = W("exile", "worthless") - 12;
  const ph = (F - C.exile - 16) / 26;
  const s = F > C.exile + 16 && F < C.test - 8 ? Math.sin(ph * 2 * Math.PI) * Math.min(1, (F - C.exile - 16) / 8, (C.test - 8 - F) / 8) : 0;
  const away = both(b);
  if (s) Object.assign(away, { legR: [9 + 3 * s, 1 + 9 * Math.max(0, s)], legL: [-9 + 3 * s, -1 - 9 * Math.max(0, -s)], footR: 26 * Math.max(0, s), footL: 26 * Math.max(0, -s) });
  const mood: FaceMood = F < point - 8 ? "neutral" : F < C.exile ? "wide" : "sad";
  return [
    { id: "spidey", el: <Actor {...a} F={F} z={-0.05} pose={both(a)} mood={mood} gaze={[1.5, 0]} /> },
    { id: "scarlet", el: <Actor {...b} F={F} y={0.04 * Math.abs(s)} pose={away} mood={mood} gaze={F < C.exile ? [1.5, 0] : [0, -1.2]} wind={0.3} /> },
  ];
};

// ------------------------------------------------------------------ the roof: the test, the suit, the glider, and the end
const Glider: React.FC<{ p: Pt; bank: number; F: number; expr: HeroExpr }> = ({ p, bank, F, expr }) => (
  <group position={[p[0], p[1], 0.1]} rotation={[0, 0, (bank * Math.PI) / 180]}>
    <Poly k="gdr" pts={[[-1.45, 0.02], [-0.5, 0.2], [0.5, 0.26], [1.3, 0.58], [0.84, 0.14], [1.4, 0.02], [0.84, -0.06], [1.1, -0.3], [0.3, -0.14], [-0.5, -0.12]]} fill="#4E4268" ink={0.016} />
    <Poly k="gdl" pts={[[-1.3, 0.04], [-0.5, 0.15], [0.5, 0.2], [0.7, 0.12], [-0.4, 0.05]]} fill="#7A6C9A" ink={0} z={0.004} />
    <Poly k="gde" pts={ell(-1.02, 0.07, 0.07, 0.04, 8)} fill="#F4D21E" ink={0} z={0.006} />
    <Actor who="goblin" F={F} x={0.1} y={0.2} face={-1} z={0.01} pose={{ turn: 24, lean: 16, head: -4, legR: [34, -28], legL: [-30, 26], armR: [84, 90], armL: [-50, -110], fingR: { c: 0.9, p: 1 }, fingL: { c: 1 } }} mood="angry" expr={expr} gaze={[1.6, -0.6]} talk={expr === "laugh" ? 0.5 + 0.4 * Math.abs(Math.sin(F * 0.6)) : 0} />
  </group>
);
const finale = (F: number): Part[] => {
  const REAL = W("test", "real") - 3;
  const hit = C.caught;
  const dz = C.quit + 44; // the suit changes on him here (film.py dissolves the two cards)
  const P = "peterspidey";
  const Bn = "benspidey";
  // ---- Ben: the Scarlet Spider, then Spider-Man, then down
  const lunge0 = hit - 22;
  const down = hit + 16; // on his back
  const lift0 = Math.min(C.opinion + 18, C.end - 56);
  const drop0 = C.quit + 14; // he lets the paper go
  const bx = key(F, [[lunge0, SX], [hit - 3, SX + 0.55, "out"], [hit + 4, SX + 0.12, "out"], [down, BX]]);
  const by = key(F, [[hit, 0], [hit + 4, 0.32, "out"], [down, 0, "in"]]);
  const bw: Who = { who: F < dz ? "scarlet" : Bn, x: bx, y: by };
  const stand: PP = { turn: 6, headTurn: -22, lean: 0, head: 6, legR: [8, 1], legL: [-8, -1], armL: [-10, -16], armR: [10, 16], fingR: { c: 0.6, t: 0.5 }, fingL: { c: 0.5 } };
  const hands: PP = hands2(Bn, { ...stand, headTurn: 0, head: 8, fingR: { c: 0.1, s: 0.6, t: 0.7 }, fingL: { c: 0.1, s: 0.6, t: 0.7 } }, [0.34, -0.4], [-0.34, -0.4]);
  const lying: PP = { ...PIETA.ben, lean: -80, head: 6, armR: [104, 108], armRK: [1, 1], armL: [-96, -80], armLK: [1, 1] };
  const up1: PP = { armR: [104, 108], armRK: [1, 1] };
  let bp = poseKey(Bn, F, [
    [C.test, { ...stand, head: 12, headTurn: 0 }],
    [C.test + 8, stand],
    [C.test + 24, { ...stand, head: 9 }], // he reads it
    [REAL - 2, { ...stand, head: 9 }],
    [REAL + 4, { ...stand, head: -6, lean: -3 }, "snap"], // "the real one": his head comes up
    [C.quit + 6, { ...stand, head: -2 }],
    [C.quit + 34, hands, "back"], // the paper has gone: he looks at his hands
    [dz + 6, hands],
    [dz + 16, { ...hands, fingR: FIST, fingL: FIST, head: 6 }], // the fists close in the new gloves
    [dz + 30, { ...stand, turn: 14, headTurn: 6, head: -5, armR: [16, 34], armRK: [1, 1], armL: [-16, -34], armLK: [1, 1], fingR: FIST, fingL: FIST, lean: -1 }, "back"],
    [lunge0 - 12, { turn: 14, headTurn: 6 }],
    [lunge0 - 6, { turn: 24, headTurn: 34, head: -12 }, "snap"], // he sees it first
    [lunge0 + 6, { turn: 22, lean: -8, legR: [26, -20], legL: [-22, 20], armR: [30, 60], armL: [-30, -60], head: -8 }],
    [hit - 3, hands2(Bn, { turn: 14, headTurn: 20, lean: 12, legR: [30, 6], legL: [-26, -14], head: -10, fingR: { c: 0.1, s: 0.8 }, fingL: { c: 0.1, s: 0.8 } }, [0.52, -0.16], [-0.5, -0.26]), "out"], // in its way, arms spread
    [hit + 3, { turn: 0, headTurn: 0, lean: -26, head: 26, armR: [84, 72], armL: [50, 70], legR: [44, 22], legL: [30, 48] }, "snap"],
    [down, lying, "in"],
    [lift0, lying],
    [lift0 + 16, { ...PIETA.ben, ...up1 }],
    [C.end - 36, { ...PIETA.ben, ...up1 }],
    [C.end - 14, PIETA.ben, "io"],
  ]);
  // ---- Peter, his mask off: brings the paper, steps back, sees it coming, gets to him
  const run0 = hit + 8;
  const kneel0 = run0 + 14;
  const A0 = C.test - 6; // he walks in
  const A1 = C.test + 12;
  const B0 = C.quit + 6; // he steps back
  const B1 = C.quit + 32;
  const px = key(F, [[A0, -4.8], [A1, -1.05, "out"], [B0, -1.05], [B1, -1.95], [hit - 12, -1.95], [hit - 2, -2.3, "out"], [run0, -2.3], [kneel0, PX, "io"]]);
  const pw: Who = { who: P, x: px, y: 0.14 * bump(F, hit - 6, 4, 5) };
  const R0 = rest(P);
  const open: PP = { ...handAt(P, R0, "armR", [0.44, -0.34]), fingR: OPEN };
  const tell = say(F, A1 + 2, REAL - 12);
  const yours = say(F, B1 + 8, B1 + 34);
  let pp: PP =
    F > A0 && F < A1
      ? stroll(P, px, -4.8, -1.05)
      : F > B0 && F < B1
        ? stroll(P, px, -1.05, -1.95, 1)
        : F > run0 && F < kneel0
          ? { ...stroll(P, px, -2.3, PX), lean: 12 }
          : poseKey(P, F, [
              [A1, R0],
              [B0, R0],
              [B1, R0],
              [B1 + 12, { ...R0, ...open }, "back"], // an open hand: it's yours
              [dz + 22, { ...R0, ...open }],
              [dz + 34, R0],
              [lunge0 - 2, R0],
              [lunge0 + 6, { ...R0, headTurn: 30 }, "snap"],
              [hit - 2, { ...R0, headTurn: 30, lean: -12, armL: [-60, -150], armLK: [1, 1], armR: [70, 150], armRK: [1, 1], legR: [14, 6], legL: [-14, -8] }],
              [hit + 6, { ...R0, headTurn: 24, lean: 4, armR: [70, 96], armRK: [1, 1], fingR: { c: 0, s: 0.9 } }], // a hand out to him
              [run0, R0],
              [kneel0, { ...R0, lean: 12 }],
              [kneel0 + 12, { ...PIETA.pet, armR: [50, 60], armRK: [1, 1] }, "io"],
              [lift0 + 16, { ...PIETA.pet, armR: [50, 60], armRK: [1, 1] }],
              [C.end - 36, { ...PIETA.pet, armR: [46, 70], armRK: [1, 1] }],
              [C.end - 14, PIETA.pet],
            ]);
  // (his head has its own track, so it runs on over the walks)
  pp = { ...pp, head: (pp.head ?? 0) + key(F, [[A1, 0], [A1 + 8, -3], [REAL + 4, -3], [REAL + 16, 10], [B1, 8], [B1 + 12, 2], [lunge0, 0], [lunge0 + 6, -14, "snap"], [hit + 6, -4], [run0, 0], [kneel0, 6], [kneel0 + 12, 0]]) + 2.5 * (tell.beat + yours.beat) };
  // ---- the paper: in Peter's hand, in Ben's other one, then let go
  const sheet0 = key<Pt>(F, [[A1, [px + 0.62, 1.85]], [A1 + 5, [-0.2, 1.95]], [A1 + 18, [0.3, 2.15], "io"], [REAL, [0.3, 2.15]], [REAL + 6, [0.32, 1.75]], [drop0, [0.32, 1.72]]]);
  const pf = Math.max(0, F - drop0);
  const sheet: Pt = F < drop0 ? sheet0 : [0.32 + 0.25 * Math.sin(pf * 0.3) - 0.012 * Math.min(pf, 30), Math.max(0.03, 1.72 - 0.058 * pf)];
  const flat = F >= drop0 ? Math.min(1, pf / 30) : 0;
  const mixPt = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const pHold = 1 - key(F, [[A1 + 6, 0], [A1 + 16, 1]]); // Peter has it until Ben has taken it
  if (pHold > 0) pp = { ...pp, ...reach(pw, pp, "armR", mixPt(at(pw, heroJoints(P, pp).armR.ha), [sheet0[0] - 0.06, sheet0[1] - 0.14], pHold), 0) };
  const bHold = key(F, [[A1 - 4, 0], [A1 + 5, 1], [drop0, 1], [drop0 + 10, 0]]);
  if (bHold > 0 && F < drop0 + 10) bp = { ...bp, ...reach(bw, bp, "armL", mixPt(at(bw, heroJoints(Bn, bp).armL.ha), [sheet0[0] + 0.04, sheet0[1] - 0.16], bHold), 0), fingL: { c: 0.7, t: 0.6 } };
  // ---- the Goblin on the glider: down at Peter, into Ben, up and away over Peter's head
  const gp = key<Pt>(F, [[C.glider - 6, [6.4, 4.6]], [hit - 2, [bx + 1.62, 1.92], "lin"], [hit + 4, [SX + 1.5, 1.96], "out"], [hit + 14, [0.4, 3.6], "in"], [hit + 26, [-4.2, 9.5], "lin"]]);
  const bank = key(F, [[C.glider - 6, 20], [hit - 2, 14], [hit + 4, 6], [hit + 14, -30], [hit + 26, -50]]);
  const t = (T0 * (F - C.copy + 6)) / (C.out - C.copy + 6);
  const pface = faces(F, [
    [A0, { mood: "neutral", gaze: [1.5, 0], talk: tell.open * 0.8, brow: 0.2 + 0.3 * tell.beat }], // he tells him what it says
    [REAL - 10, { mood: "neutral", gaze: [1.5, 0], brow: 0.1 }],
    [REAL + 8, { mood: "sad", gaze: [1.5, -1.2], brow: -0.3 }], // and what it means for him
    [B1 + 4, { mood: "smirk", expr: "happy", gaze: [1.5, 0], brow: 0.3, talk: yours.open * 0.8 }],
    [dz + 28, { mood: "neutral", gaze: [1.5, 0] }],
    [lunge0 + 2, { mood: "wide", expr: "scared", gaze: [1.8, 1], brow: 0.9 }],
    [hit, { mood: "wide", expr: "shout", gaze: [1.8, 0.4], brow: 0.9, talk: 1 }],
    [kneel0 + 12, { mood: "sad", gaze: [0.6, -1.6], brow: 0.5, talk: 0.6 * say(F, kneel0 + 14, lift0 + 10).open }],
    [lift0 + 14, { mood: "sad", expr: "pain", gaze: [0.6, -1.6], brow: 0.6 }],
  ]);
  return [
    { id: "peter", el: <Actor {...pw} F={F} z={-0.06} pose={pp} {...pface} /> },
    { id: "scarlet", el: <Actor {...bw} who="scarlet" F={F} pose={bp} mood={F < C.test + 20 ? "sad" : F < REAL ? "neutral" : "wide"} expr={F > C.test + 20 && F < REAL ? "suspicious" : undefined} gaze={F < C.test + 16 ? [-1.5, 0] : [-0.8, -0.4]} wind={0.3} /> },
    { id: "ben", el: <Actor {...bw} who={Bn} F={F} pose={bp} sq={0.08 * bump(F, hit + 1, 2, 6)} mood={F < lunge0 - 8 ? "neutral" : F < hit ? "angry" : "sad"} expr={F >= hit ? "pain" : undefined} gaze={F < dz + 16 ? [0, -1.2] : [1.4, 0.6]} /> },
    { id: "paper", el: <Result c={sheet} k={1 - 0.86 * flat} a={F < drop0 ? -8 : 20 * Math.sin(pf * 0.4) * (1 - flat)} /> },
    { id: "goblin", el: <Glider p={gp} bank={bank} F={F} expr={F > hit ? "laugh" : "grin"} /> },
    { id: "ash", el: <><Ash t={t} {...ASH} /><HeadAsh t={t} /></> },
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

const TAKES: Record<string, (F: number) => Part[]> = { acting, probe, hook, intro, noir, idol: idolTake, vulture: vultureTake, lab: labTake, rig: rigTake, clones, finale, ...MOUNTAIN_TAKES, ...BRIDGE_TAKES, ...IRON_TAKES, ...DOOM_TAKES, ...VERSUS_TAKES, ...FIGHT_TAKES };

/** `f0`, `step`: draw film frame f0 + n * step as frame n (a quick sheet of a take: scripts/take_sheet.py). */
/** `win`: [middle x, middle y, how high, pixels a card unit]: only that piece of the sheet, drawn as big as a shot needs it
 *  (scripts/spider_cut_takes.py); `w`, `h`: its size in pixels (spiderTakeSize gives the composition the same). */
export type SpiderTakeProps = { pass?: "color" | "matte" | "dark"; take?: string; part?: string; f0?: number; step?: number; win?: [number, number, number]; w?: number; h?: number; sub?: [number, number]; view?: [number, number, number, number] };
export const spiderTakeSize = ({ props }: { props: SpiderTakeProps }) => (props.w && props.h ? { width: props.w, height: props.h } : {});
export const SpiderTake: React.FC<SpiderTakeProps> = ({ pass, take = "probe", part, f0 = 0, step = 1, win, w = 1, h = 1, sub, view }) => {
  // `sub` [n, shutter]: every film frame is drawn n times over the time the shutter is open (scripts/card_cut.py averages them), so an arm blurs too
  const i = useCurrentFrame();
  LAMPS.off = pass === "dark";
  const F = sub ? f0 + Math.floor(i / sub[0]) + ((i % sub[0]) / sub[0]) * sub[1] : f0 + i * step;
  const fov = 12;
  // `view` [x0, y0, x1, y1]: the camera is the one that sees all of it, and only `win` of its picture is drawn, larger (spider_cut_takes.py --tight)
  const [cx, cy, span] = view ? [(view[0] + view[2]) / 2, (view[1] + view[3]) / 2, view[3] - view[1]] : win ?? [0, L.centerY, L.span];
  const wide = win ? (win[2] * w) / h : 0;
  const crop: [number, number, number, number, number, number] | undefined = view && win ? [view[2] - view[0], span, win[0] - wide / 2 - view[0], view[3] - win[1] - win[2] / 2, wide, win[2]] : undefined;
  const dist0 = span / 2 / Math.tan((fov * Math.PI) / 360);
  const parts = TAKES[take](F).filter((p) => !part || p.id === part);
  return (
    <CineStage camera={{ position: [cx, cy, dist0], lookAt: [cx, cy, 0], fov, crop }} {...(pass ? { sky: "#000000", exposure: 1, bloom: 0, vignette: 0, grain: 0, matte: pass === "matte" } : { sky: "#59627A" })}>
      <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
      <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
      {parts.map((p) => (
        <React.Fragment key={p.id}>{p.el}</React.Fragment>
      ))}
    </CineStage>
  );
};
