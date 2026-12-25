import React from "react";
import { useCurrentFrame } from "remotion";
import { Fing, Pose } from "../characters/Figure";
import { FaceMood } from "../characters/face";
import { HeroExpr } from "../characters/faceHero";
import { Hero, heroJoints, HeroWho } from "../characters/Hero";
import { armAt, Pt, shoulder, swing, walk, WALK_END } from "../characters/motion";
import { CineStage } from "../comic3d/CineStage";

// A character's acting sheets (the owner, December 25, 2026: "add stylesheets and make as many expressions for better
// engagement all sheets u want for their possible animations"). Every frame of this composition is one drawing: a face
// (kind "faces") or a whole-body move made with the motion layer (kind "moves", characters/motion.ts), for any card.
// scripts/act_sheet.py draws them and lays them out with their names (it reads the names from the two lists below: one
// entry a line, the name first).
type PP = Partial<Pose>;
type Face = { mood?: FaceMood; expr?: HeroExpr; gaze?: [number, number]; brow?: number; blink?: number; talk?: number; head?: number; turn?: number };
type Move = Face & { pose: PP; facing?: 1 | -1; y?: number };

// FACES
const FACES: Record<string, Face> = {
  "neutral": {},
  "happy": { expr: "happy" },
  "angry": { mood: "angry" },
  "scared": { expr: "scared" },
  "sad": { mood: "sad" },
  "suspicious": { expr: "suspicious" },
  "smirk": { mood: "smirk" },
  "shocked": { mood: "wide" },
  "shout": { expr: "shout" },
  "laugh": { expr: "laugh" },
  "disgust": { expr: "disgust" },
  "ooh": { expr: "ooh" },
  "grit": { expr: "grit" },
  "pain": { expr: "pain" },
  "grin": { expr: "grin" },
  "thinking": { gaze: [-1.3, 1.3], brow: 0.5, head: 5 },
  "side-eye": { expr: "suspicious", gaze: [1.9, 0] },
  "eye-roll": { mood: "smirk", gaze: [0.2, 1.9], brow: 0.7 },
  "worried": { mood: "sad", brow: 0.9, gaze: [0.3, -0.5] },
  "nervous": { expr: "scared", gaze: [1.7, 0.2], talk: 0.15 },
  "determined": { mood: "angry", brow: -0.9, gaze: [0, 0] },
  "surprised": { mood: "wide", brow: 1, talk: 0.5 },
  "tired": { mood: "sad", blink: 0.62, head: 8 },
  "wince": { expr: "pain", blink: 1 },
  "relieved": { expr: "happy", blink: 0.86, head: -4 },
  "smug": { mood: "smirk", blink: 0.42, brow: 0.5, head: -6 },
  "furious": { expr: "shout", mood: "angry", brow: -1 },
  "asking": { brow: 0.9, talk: 0.45, head: -7 },
  "listening": { brow: 0.3, gaze: [1.3, 0.2], head: 8 },
  "look-up": { gaze: [0, 1.8], head: -10 },
  "look-down": { gaze: [0, -1.8], head: 12 },
  "look-away": { gaze: [-1.9, -0.2], mood: "sad" },
  "talk-small": { talk: 0.25 },
  "talk-mid": { talk: 0.6, brow: 0.2 },
  "talk-wide": { talk: 1, brow: 0.5 },
  "q-neutral": { turn: 38 },
  "q-happy": { turn: 38, expr: "happy" },
  "q-angry": { turn: 38, mood: "angry" },
  "q-scared": { turn: 38, expr: "scared" },
  "q-talk": { turn: 38, talk: 0.7, brow: 0.3 },
};

const OPEN: Fing = { c: 0.08, s: 0.65, t: 0.75 };
const FIST: Fing = { c: 1, s: 0, t: 0 };
const STAND: PP = { legR: [7, 1], legL: [-7, -1], lean: 0, head: 0, turn: 0, headTurn: 0 };
const HR: Pt = [0.1, -0.78];
const HL: Pt = [-0.1, -0.78];
/** A pose with both wrists put somewhere, in the hero's heights from each shoulder. */
const H = (who: HeroWho, base: PP, R: Pt = HR, L: Pt = HL): PP => {
  const h = heroJoints(who, {}).h;
  const at = (k: "armR" | "armL", p: Pt) => {
    const s = shoulder(who, base, k);
    return armAt(who, base, k, [s[0] + p[0] * h, s[1] + p[1] * h]);
  };
  return { ...base, ...at("armR", R), ...at("armL", L) };
};
const HI: Pt = [-0.5, 0.6];
const wave = (who: HeroWho, t: number, dx = 0): Move => ({ pose: { ...H(who, { ...STAND, turn: 30 }, HR, t < 1 ? swing(-1, HL, HI, t) : [HI[0] + dx, HI[1]]), fingL: OPEN }, expr: "happy", talk: t >= 1 ? 0.6 : 0 });
const step = (who: HeroWho, i: number): Move => ({ pose: walk(who, i / 8, 1, 40), gaze: [1.3, 0] });

// MOVES
const MOVES: Record<string, (who: HeroWho) => Move> = {
  "stand": (w) => ({ pose: H(w, STAND) }),
  "walk-1": (w) => step(w, 0),
  "walk-2": (w) => step(w, 1),
  "walk-3": (w) => step(w, 2),
  "walk-4": (w) => step(w, 3),
  "walk-5": (w) => step(w, 4),
  "walk-6": (w) => step(w, 5),
  "walk-7": (w) => step(w, 6),
  "walk-8": (w) => step(w, 7),
  "walk-stop": (w) => ({ pose: walk(w, WALK_END, 0, 30) }),
  "turn-1": (w) => ({ pose: H(w, { ...STAND, turn: 28 }), gaze: [1.2, 0] }),
  "turn-2-eyes-head": (w) => ({ pose: H(w, { ...STAND, turn: 28, headTurn: -50 }), gaze: [-1.6, 0], mood: "wide" }),
  "turn-3": (w) => ({ pose: H(w, { ...STAND, turn: 0, headTurn: -24 }), gaze: [-1, 0] }),
  "turn-4": (w) => ({ pose: H(w, { ...STAND, turn: 18, headTurn: 6 }), facing: -1, gaze: [0.6, 0] }),
  "turn-5": (w) => ({ pose: H(w, { ...STAND, turn: 28 }), facing: -1, gaze: [1.2, 0] }),
  "wave-1": (w) => wave(w, 0.35),
  "wave-2": (w) => wave(w, 0.7),
  "wave-3": (w) => wave(w, 1, -0.12),
  "wave-4": (w) => wave(w, 1, 0.12),
  "point": (w) => ({ pose: { ...H(w, { ...STAND, turn: 26, lean: 3 }, [0.84, 0.0]), fingR: { c: 1, p: 1, s: 0, t: 0.2 } }, mood: "angry", gaze: [1.5, 0] }),
  "tell": (w) => ({ pose: { ...H(w, { ...STAND, turn: 30, lean: 3 }, [0.52, -0.26]), fingR: OPEN }, talk: 0.7, brow: 0.4, gaze: [1.3, 0.1] }),
  "plead": (w) => ({ pose: { ...H(w, { ...STAND, lean: 4, head: -4 }, [0.4, -0.42], [-0.4, -0.42]), fingR: OPEN, fingL: OPEN }, mood: "sad", brow: 1, talk: 0.4 }),
  "shrug": (w) => ({ pose: { ...H(w, { ...STAND, head: -9 }, [0.56, -0.3], [-0.56, -0.3]), fingR: OPEN, fingL: OPEN }, mood: "sad", brow: 0.8 }),
  "stop-hand": (w) => ({ pose: { ...H(w, { ...STAND, turn: 28, lean: -3 }, [0.66, 0.12]), fingR: { c: 0, s: 1, t: 1 }, handR: 0 }, mood: "angry", talk: 0.5, gaze: [1.4, 0] }),
  "flinch": (w) => ({ pose: { ...H(w, { ...STAND, turn: 30, lean: -12, head: -6 }, [0.52, 0.28], [-0.56, 0.26]), fingR: OPEN, fingL: OPEN }, mood: "wide", expr: "scared", brow: 1, gaze: [1.2, -0.6] }),
  "cheer": (w) => ({ pose: { ...H(w, { ...STAND, lean: -3, head: -8, legR: [12, 4], legL: [-12, -4] }, [0.34, 0.74], [-0.34, 0.74]), fingR: FIST, fingL: FIST }, expr: "laugh", brow: 0.6, y: 0.18 }),
  "reach-up": (w) => ({ pose: { ...H(w, { ...STAND, turn: 22, lean: -2, head: -14 }, [0.3, 0.86]), fingR: OPEN }, gaze: [0.6, 1.7] }),
  "wind-up": (w) => ({ pose: { ...H(w, { ...STAND, turn: 32, lean: -7, legR: [16, 4], legL: [-14, -6] }, [-0.46, -0.34], [0.3, -0.36]), fingR: FIST, fingL: FIST }, mood: "angry", expr: "grit", gaze: [1.5, 0] }),
  "punch": (w) => ({ pose: { ...H(w, { ...STAND, turn: 34, lean: 14, legR: [26, 6], legL: [-22, -8] }, [0.88, 0.0], [-0.44, -0.46]), fingR: FIST, fingL: FIST }, mood: "angry", expr: "shout", gaze: [1.5, 0] }),
  "fist-out": (w) => ({ pose: { ...H(w, { ...STAND, turn: 28, lean: 7 }, [0.78, -0.03]), fingR: FIST }, mood: "smirk", expr: "happy", gaze: [1.4, 0] }),
  "hurt": (w) => ({ pose: { ...H(w, { ...STAND, turn: 20, lean: -15, head: 10, legR: [4, 10], legL: [-16, -4] }, [0.34, -0.6], [-0.5, -0.44]), fingR: OPEN, fingL: OPEN }, expr: "pain", blink: 1 }),
  "head-tilt-sad": (w) => ({ pose: H(w, { ...STAND, lean: 8, head: 24 }), mood: "sad", gaze: [0, -1.6] }),
};

export const ACT_FRAMES = Math.max(Object.keys(FACES).length, Object.keys(MOVES).length);

export const ActSheet: React.FC<{ who?: HeroWho; kind?: "faces" | "moves" }> = ({ who = "peter", kind = "faces" }) => {
  const f = useCurrentFrame();
  const faces = kind === "faces";
  const m: Move = faces ? ((F) => ({ ...F, pose: { turn: F.turn ?? 0, head: F.head ?? 0 } }))(Object.values(FACES)[Math.min(Object.keys(FACES).length - 1, f)]) : Object.values(MOVES)[Math.min(Object.keys(MOVES).length - 1, f)](who);
  const J = heroJoints(who, m.pose);
  const eye = J.head(0, 0.26);
  const [at, span]: [Pt, number] = faces ? [[eye[0], eye[1] - 0.06], 1.1] : [[0.1 * (m.facing ?? 1), 1.78 + (m.y ?? 0) * 0.5], 4.3];
  const fov = 12;
  const dist = span / 2 / Math.tan((fov * Math.PI) / 360);
  return (
    <CineStage camera={{ position: [at[0], at[1], dist], lookAt: [at[0], at[1], 0], fov }} sky="#E9EEF6" exposure={1.05} bloom={0.15}>
      <hemisphereLight args={["#FFFFFF", "#B8B0C0", 1.3]} />
      <directionalLight position={[-4, 8, 9]} intensity={2.2} color="#FFF4E0" />
      <group position={[0, m.y ?? 0, 0]}>
        <Hero who={who} shadow={false} glow={0} fps={30} blink={m.blink ?? 0} pose={m.pose} mood={m.mood} expr={m.expr} gaze={m.gaze ?? [0, 0]} brow={m.brow} talk={m.talk} facing={m.facing ?? 1} />
      </group>
    </CineStage>
  );
};
