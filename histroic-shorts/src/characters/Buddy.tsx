import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { INK } from "../comic3d/palette";
import { ellipse, mirror, Pt, smooth } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle, Joint } from "./rig";

/**
 * "Buddy": the big-head cast. A round head that is nearly half the figure, so the face reads on a phone,
 * with eyes, lids, brows and a mouth that are all driven by numbers (so any expression can blend into any other).
 * Feet at the origin, about 2.3 units tall.
 */

// ------------------------------------------------------------------ the face
export type Mouth = "smile" | "grin" | "frown" | "open" | "wobble" | "grit" | "o" | "flat";
export type Face = {
  /** Brow angle in degrees: + lifts the inner ends (sad, worried), - drops them (angry). */
  brow: number;
  /** Brow height, -1..1. */
  browY: number;
  /** Upper lid, 0 open .. 1 shut. */
  lid: number;
  /** Upper lid angle in degrees: + slopes down toward the outside (sad), - toward the nose (angry). */
  lidTilt: number;
  /** Lower lid pushing up, 0..1 (a real smile, a wince). */
  cheek: number;
  /** Eye size multiplier. */
  eye: number;
  /** Where the pupils look, -1..1 each way. */
  look: [number, number];
  /** Pupil size multiplier (small = shock). */
  pupil: number;
  mouth: Mouth;
  /** Mouth size multiplier. */
  mouthSize: number;
  blush: number;
  /** 0 none, 0..1 a welling drop, 1..2 full streams. */
  tears: number;
};

const F0: Face = { brow: 0, browY: 0, lid: 0.08, lidTilt: 0, cheek: 0, eye: 1, look: [0, 0], pupil: 1, mouth: "smile", mouthSize: 1, blush: 0.4, tears: 0 };
export const FACES = {
  neutral: F0,
  happy: { ...F0, browY: 0.5, cheek: 0.42, mouth: "grin", mouthSize: 1.15, blush: 0.9 },
  sad: { ...F0, brow: 24, browY: 0.2, lid: 0.38, lidTilt: 16, look: [0, -0.6], mouth: "frown", blush: 0.2 },
  crying: { ...F0, brow: 30, browY: 0.35, lid: 0.5, lidTilt: 20, cheek: 0.25, look: [0, -0.5], mouth: "wobble", mouthSize: 1.1, blush: 0.8, tears: 2 },
  angry: { ...F0, brow: -26, browY: -0.75, lid: 0.34, lidTilt: -20, eye: 0.95, mouth: "grit", mouthSize: 1.05, blush: 0 },
  shocked: { ...F0, brow: 6, browY: 1, lid: 0, eye: 1.28, pupil: 0.5, mouth: "open", mouthSize: 1.15, blush: 0 },
  scared: { ...F0, brow: 22, browY: 0.8, lid: 0, eye: 1.2, pupil: 0.6, look: [0.5, 0], mouth: "wobble", blush: 0 },
  smug: { ...F0, brow: -8, browY: -0.1, lid: 0.45, lidTilt: -4, look: [0.7, 0.1], mouth: "smile", mouthSize: 0.8, blush: 0.5 },
  determined: { ...F0, brow: -18, browY: -0.5, lid: 0.22, lidTilt: -12, mouth: "flat", blush: 0 },
  guilty: { ...F0, brow: 20, browY: 0.1, lid: 0.3, lidTilt: 10, look: [-0.8, -0.5], mouth: "flat", mouthSize: 0.7, blush: 0.6, tears: 0.6 },
} satisfies Record<string, Face>;
export type FaceName = keyof typeof FACES;

/** Blend two faces (numbers glide; the mouth shape switches halfway). */
export const mixFace = (a: Face, b: Face, t: number): Face => {
  const m = (x: number, y: number) => x + (y - x) * t;
  return { brow: m(a.brow, b.brow), browY: m(a.browY, b.browY), lid: m(a.lid, b.lid), lidTilt: m(a.lidTilt, b.lidTilt), cheek: m(a.cheek, b.cheek), eye: m(a.eye, b.eye), look: [m(a.look[0], b.look[0]), m(a.look[1], b.look[1])], pupil: m(a.pupil, b.pupil), mouth: t < 0.5 ? a.mouth : b.mouth, mouthSize: m(a.mouthSize, b.mouthSize) * (1 - 0.25 * Math.sin(Math.PI * t) * (a.mouth === b.mouth ? 0 : 1)), blush: m(a.blush, b.blush), tears: m(a.tears, b.tears) };
};

/** Keep the part of a polygon on the inner side of a line (point p0, outward normal n). */
const halfClip = (pts: Pt[], p0: Pt, n: Pt): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const da = (a[0] - p0[0]) * n[0] + (a[1] - p0[1]) * n[1];
    const db = (b[0] - p0[0]) * n[0] + (b[1] - p0[1]) * n[1];
    if (da <= 0) out.push(a);
    if (da < 0 !== db < 0 && da !== db) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
};
const rot = (p: Pt, deg: number): Pt => {
  const r = (deg * Math.PI) / 180;
  return [p[0] * Math.cos(r) - p[1] * Math.sin(r), p[0] * Math.sin(r) + p[1] * Math.cos(r)];
};
const area = (pts: Pt[]) => Math.abs(pts.reduce((s, p, i) => s + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0) / 2);

// ------------------------------------------------------------------ looks
export type BuddyLook = {
  /** "mask" = Spider-Man's mask (white lenses, no pupils or mouth). */
  head: "face" | "mask";
  skin?: string;
  hair?: string;
  hairStyle?: "short" | "bun" | "long" | "bald" | "cap";
  glasses?: boolean;
  /** "suit" = the Spider-Man suit. Otherwise plain clothes in these colours. */
  outfit: "suit" | { top: string; bottom: string; shoes: string; sleeves?: string };
};
export const LOOKS = {
  spidey: { head: "mask", outfit: "suit" },
  peterSuit: { head: "face", skin: "#F6D2B8", hair: "#6A4630", hairStyle: "short", outfit: "suit" },
  peter: { head: "face", skin: "#F6D2B8", hair: "#6A4630", hairStyle: "short", glasses: true, outfit: { top: "#3D7BD9", bottom: "#3A3F6E", shoes: "#F2F2F2" } },
  ben: { head: "face", skin: "#F1C9A8", hair: "#DADCE8", hairStyle: "short", glasses: true, outfit: { top: "#8A6A4A", bottom: "#4A4E72", shoes: "#3A2A1E" } },
  may: { head: "face", skin: "#F6D2B8", hair: "#E4E6F0", hairStyle: "bun", glasses: true, outfit: { top: "#7FC8B0", bottom: "#6A5E9C", shoes: "#3A2A1E" } },
  thief: { head: "face", skin: "#E8BE9C", hair: "#2A2F4A", hairStyle: "cap", outfit: { top: "#3E4A5E", bottom: "#2A2F4A", shoes: "#1C1E2E" } },
} satisfies Record<string, BuddyLook>;

const RED = "#E0252B";
const RED_D = "#B4161F";
const BLUE = "#2B62D9";
const BLUE_D = "#1F47A8";
const WEB = "#6E0A14";

// ------------------------------------------------------------------ body shapes
const limb = (len: number, w0: number, w1: number): Pt[] => smooth([[-w0, 0.03], [w0, 0.03], [w1, -len], [-w1, -len]], 2);
const UPPER = limb(0.34, 0.095, 0.085);
const FORE = limb(0.3, 0.085, 0.075);
const HAND = ellipse(0, -0.36, 0.105, 0.11, 16);
const THIGH = limb(0.4, 0.115, 0.1);
const SHOE: Pt[] = smooth([[-0.115, -0.3], [0.1, -0.3], [0.21, -0.42], [0.21, -0.5], [-0.115, -0.5]], 2);
const TORSO: Pt[] = smooth([[-0.27, 1.34], [0.27, 1.34], [0.35, 1.0], [0.3, 0.5], [-0.3, 0.5], [-0.35, 1.0]], 2);
const PANEL: Pt[] = smooth([[-0.2, 1.36], [0.2, 1.36], [0.17, 0.92], [0, 0.78], [-0.17, 0.92]], 1);
const BELT: Pt[] = smooth([[-0.31, 0.62], [0.31, 0.62], [0.3, 0.48], [-0.3, 0.48]], 1);
const TORSO_SHADE: Pt[] = smooth([[0.12, 1.3], [0.27, 1.32], [0.35, 1.0], [0.3, 0.52], [0.14, 0.52], [0.2, 0.95]], 2);
const HEAD_R: [number, number] = [0.56, 0.52];
const HEAD = ellipse(0, 0, HEAD_R[0], HEAD_R[1], 40);
const HEAD_SHADE: Pt[] = smooth([[0.26, 0.44], [0.5, 0.2], [0.55, -0.08], [0.4, -0.38], [0.12, -0.5], [0.34, -0.22], [0.4, 0.1]], 2);
const HAIR: Record<string, Pt[]> = {
  short: smooth([[-0.57, 0.02], [-0.55, 0.34], [-0.3, 0.57], [0.08, 0.62], [0.42, 0.5], [0.59, 0.2], [0.56, 0.0], [0.44, 0.2], [0.2, 0.33], [-0.06, 0.25], [-0.3, 0.3], [-0.46, 0.12]], 2),
  bun: smooth([[-0.57, -0.05], [-0.56, 0.32], [-0.3, 0.56], [0.1, 0.6], [0.44, 0.48], [0.58, 0.2], [0.56, -0.05], [0.42, 0.22], [0, 0.34], [-0.42, 0.22]], 2),
  long: smooth([[-0.62, -0.5], [-0.6, 0.3], [-0.3, 0.58], [0.1, 0.62], [0.46, 0.48], [0.62, 0.2], [0.64, -0.5], [0.46, -0.44], [0.48, 0.14], [0.1, 0.32], [-0.44, 0.16], [-0.46, -0.44]], 2),
  cap: smooth([[-0.58, 0.12], [-0.52, 0.4], [-0.2, 0.6], [0.2, 0.6], [0.5, 0.42], [0.6, 0.2], [0.86, 0.14], [0.86, 0.06], [0.3, 0.1], [-0.3, 0.1]], 1),
};

export type BuddyProps = {
  /** Sample time for the animation: pass onTwos(frame). */
  frame: number;
  fps: number;
  position?: [number, number, number];
  scale?: number;
  look?: BuddyLook;
  face?: Face;
  /** Shoulder / elbow angles in degrees. 0 = hanging, positive = raised outward. */
  armL?: number;
  armR?: number;
  foreL?: number;
  foreR?: number;
  legL?: number;
  legR?: number;
  /** Head tilt in degrees. */
  head?: number;
  lean?: number;
  squash?: [number, number];
  /** Flip the whole figure to face the other way (the head shade and gaze flip with it). */
  flip?: boolean;
  ink?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

export const Buddy: React.FC<BuddyProps> = ({ frame, fps, position = [0, 0, 0], scale = 1, look = LOOKS.spidey as BuddyLook, face = FACES.neutral, armL = 8, armR = 8, foreL = 6, foreR = 6, legL = 3, legR = 3, head = 0, lean = 0, squash = [1, 1], flip = false, ink = 0.034, shadow = true, shadowColor, name = "buddy" }) => {
  const id = idle(name, frame, fps);
  const boil = boilStep(frame);
  const suit = look.outfit === "suit";
  const cl = suit ? null : (look.outfit as { top: string; bottom: string; shoes: string; sleeves?: string });
  const mask = look.head === "mask";
  const skin = look.skin ?? "#F6D2B8";
  const BACK = -0.012;
  const part = (zAbs: number, key: string) => ({ ink, inkZ: BACK - zAbs, boil, boilAmp: 0.004, seed: `${name}-${key}` });
  const f: Face = id.blink > 0.5 && face.eye < 1.15 ? { ...face, lid: 1 } : face;

  const arm = (side: 1 | -1, shoulder: number, elbow: number) => (
    <Joint at={[0.3 * side, 1.25]} rot={shoulder * side} z={side === 1 ? 0.012 : -0.004} scale={[side, 1]}>
      <InkShape pts={UPPER} fill={suit ? RED : cl!.sleeves ?? cl!.top} {...part(0.012, `ua${side}`)} />
      <Joint at={[0, -0.32]} rot={elbow} z={0.002}>
        <InkShape pts={FORE} fill={suit ? BLUE : cl!.sleeves ?? cl!.top} {...part(0.014, `fa${side}`)} />
        <InkShape pts={HAND} fill={suit ? RED : skin} z={0.001} {...part(0.015, `hd${side}`)} />
      </Joint>
    </Joint>
  );
  const leg = (side: 1 | -1, hip: number) => (
    <Joint at={[0.15 * side, 0.56]} rot={hip * side} z={0.002} scale={[side, 1]}>
      <InkShape pts={THIGH} fill={suit ? BLUE : cl!.bottom} {...part(0.002, `lg${side}`)} />
      <InkShape pts={SHOE} fill={suit ? RED : cl!.shoes} z={0.001} {...part(0.003, `sh${side}`)} />
    </Joint>
  );

  // ---- eyes: an ellipse cut by an upper lid line and a lower cheek line, so the outline IS the eyelid
  const eye = (side: 1 | -1) => {
    const rx = (mask ? 0.2 : 0.135) * f.eye;
    const ry = (mask ? 0.215 : 0.175) * f.eye;
    const c: Pt = [side * (mask ? 0.235 : 0.2), mask ? 0.0 : 0.02];
    // mask lenses are teardrops tilted up at the outside; real eyes are upright
    const base = ellipse(0, 0, rx, ry, 30).map((p) => rot([p[0] * (mask ? 1 - 0.22 * (p[1] / ry < 0 ? -p[1] / ry : 0) : 1), p[1]], mask ? side * -16 : 0));
    const lidY = ry * (1 - 2 * f.lid);
    const nUp = rot([0, 1], -side * f.lidTilt);
    let shape = halfClip(base, rot([0, lidY], -side * f.lidTilt), nUp);
    const ck = f.cheek * (mask ? 0.45 : 1);
    if (ck > 0.01) shape = halfClip(shape, [0, -ry * (1 - 1.3 * ck)], [0, -1]);
    const shut = shape.length < 3 || area(shape) < rx * ry * 0.28;
    if (shut) {
      const up = f.cheek > 0.2; // a happy closed eye curves up, a blink curves down
      return (
        <group position={[c[0], c[1], 0.02]}>
          <Ribbon pts={smooth([[-rx, 0], [0, up ? rx * 0.55 : -rx * 0.35], [rx, 0]], 2, false)} width={0.05} z={0.004} />
        </group>
      );
    }
    const pr = (mask ? 0 : 0.082) * f.pupil * f.eye;
    const pc: Pt = [f.look[0] * side * (flip ? -1 : 1) * 0 + f.look[0] * rx * 0.42, f.look[1] * ry * 0.4 - ry * 0.05];
    const pupil = pr > 0 ? halfClip(halfClip(ellipse(pc[0], pc[1], pr, pr * 1.12, 18), rot([0, lidY], -side * f.lidTilt), nUp), [0, -ry * (1 - 1.3 * f.cheek)], [0, -1]) : [];
    return (
      <group position={[c[0], c[1], 0.02]}>
        <InkShape pts={shape} fill="#FFFFFF" ink={mask ? 0.07 : 0.032} boil={boil} boilAmp={0.003} seed={`${name}-eye${side}`} />
        {pupil.length >= 3 ? <InkShape pts={pupil} fill={INK} ink={0} z={0.003} /> : null}
        {pupil.length >= 3 && pr > 0.03 ? <InkShape pts={ellipse(pc[0] + pr * 0.35, pc[1] + pr * 0.4, pr * 0.3, pr * 0.3, 8)} fill="#FFFFFF" ink={0} z={0.005} /> : null}
      </group>
    );
  };
  const brow = (side: 1 | -1) => {
    if (mask) return null;
    const y = 0.27 + 0.07 * f.browY + (f.eye - 1) * 0.12;
    const a = rot([-0.13, 0], side * f.brow);
    const b = rot([0.13, 0], side * f.brow);
    return (
      <group position={[side * 0.2, y, 0.03]}>
        <Ribbon pts={[[side * a[0], a[1] * 1], [0, 0.015], [side * b[0], b[1] * 1]].map((p) => [p[0], p[1]] as Pt)} width={(t) => 0.062 - 0.02 * t} color={look.hair && look.hairStyle !== "bald" && look.hair !== "#DADCE8" && look.hair !== "#E4E6F0" ? look.hair : "#4A3A30"} />
      </group>
    );
  };
  const mouth = () => {
    if (mask) return null;
    const s = 0.17 * f.mouthSize;
    const y = -0.27;
    const dark = "#5A1426";
    switch (f.mouth) {
      case "smile":
        return <Ribbon pts={smooth([[-s, y + 0.035], [0, y - 0.045], [s, y + 0.035]], 2, false)} width={0.04} z={0.03} />;
      case "frown":
        return <Ribbon pts={smooth([[-s * 0.9, y - 0.04], [0, y + 0.035], [s * 0.9, y - 0.04]], 2, false)} width={0.04} z={0.03} />;
      case "flat":
        return <Ribbon pts={[[-s * 0.8, y], [s * 0.8, y + 0.008]]} width={0.04} z={0.03} />;
      case "wobble":
        return <Ribbon pts={smooth([[-s, y - 0.01], [-s * 0.5, y + 0.035], [0, y - 0.03], [s * 0.5, y + 0.035], [s, y - 0.01]], 1, false)} width={0.04} z={0.03} />;
      case "o":
        return <InkShape pts={ellipse(0, y, s * 0.4, s * 0.5, 14)} fill={dark} ink={0.03} z={0.03} seed={`${name}-mo`} />;
      case "open":
        return (
          <group position={[0, y - 0.03, 0.03]}>
            <InkShape pts={ellipse(0, 0, s * 0.75, s * 0.95, 20)} fill={dark} ink={0.034} seed={`${name}-mo`} />
            <InkShape pts={ellipse(0, -s * 0.5, s * 0.45, s * 0.36, 14)} fill="#F0708A" ink={0} z={0.003} />
          </group>
        );
      case "grin": {
        const d: Pt[] = smooth([[-s * 1.1, y + 0.05], [s * 1.1, y + 0.05], [s * 0.75, y - 0.11], [0, y - 0.16], [-s * 0.75, y - 0.11]], 2);
        return (
          <group position={[0, 0, 0.03]}>
            <InkShape pts={d} fill={dark} ink={0.034} seed={`${name}-mg`} />
            <InkShape pts={smooth([[-s * 0.95, y + 0.045], [s * 0.95, y + 0.045], [s * 0.82, y - 0.01], [-s * 0.82, y - 0.01]], 1)} fill="#FFFFFF" ink={0} z={0.003} />
            <InkShape pts={ellipse(0, y - 0.1, s * 0.42, s * 0.22, 12)} fill="#F0708A" ink={0} z={0.003} />
          </group>
        );
      }
      case "grit": {
        const r: Pt[] = smooth([[-s, y + 0.055], [s, y + 0.055], [s * 1.05, y - 0.055], [-s * 1.05, y - 0.055]], 1);
        return (
          <group position={[0, 0, 0.03]}>
            <InkShape pts={r} fill="#FFFFFF" ink={0.034} seed={`${name}-mt`} />
            <Ribbon pts={[[-s, y], [s, y]]} width={0.018} z={0.003} />
            {[-0.5, 0, 0.5].map((k) => (
              <Ribbon key={k} pts={[[s * k, y + 0.05], [s * k, y - 0.05]]} width={0.016} z={0.003} />
            ))}
          </group>
        );
      }
    }
  };
  const tears = (side: 1 | -1) => {
    if (f.tears <= 0.02) return null;
    const x = side * (mask ? 0.25 : 0.2);
    const top = mask ? -0.2 : -0.14;
    const wob = Math.sin(frame / 2.5 + side) * 0.012;
    if (f.tears < 1) {
      const k = f.tears;
      return side === 1 ? null : <InkShape pts={smooth([[x, top + 0.02], [x + 0.05 * k + 0.02, top - 0.09 * k - 0.04], [x, top - 0.14 * k - 0.06], [x - 0.05 * k - 0.02, top - 0.09 * k - 0.04]], 2)} fill="#8FD8FF" ink={0.02} z={0.034} seed={`${name}-tr`} />;
    }
    const len = 0.2 + 0.16 * (f.tears - 1);
    return <InkShape pts={smooth([[x - 0.045, top], [x + 0.045, top], [x + 0.055 + wob, top - len * 0.6], [x + 0.03, top - len], [x - 0.04 + wob, top - len], [x - 0.055, top - len * 0.5]], 2)} fill="#8FD8FF" ink={0.02} z={0.034} seed={`${name}-ts${side}`} />;
  };

  // web lines on the mask: spokes from between the eyes and scalloped rings
  const web = () => {
    const o: Pt = [0, -0.06];
    const edge = (a: number): Pt => [Math.cos(a) * HEAD_R[0] * 0.97, Math.sin(a) * HEAD_R[1] * 0.97];
    const N = 12;
    const spokes = Array.from({ length: N }, (_, i) => edge((i / N) * Math.PI * 2 + 0.26));
    return (
      <group position={[0, 0, 0.006]}>
        {spokes.map((e, i) => (
          <Ribbon key={i} pts={[o, e]} width={0.015} color={WEB} />
        ))}
        {[0.36, 0.66].map((k) => (
          <Ribbon
            key={k}
            closed
            width={0.015}
            color={WEB}
            pts={spokes.flatMap((e, i) => {
              const n = spokes[(i + 1) % N];
              const a: Pt = [o[0] + (e[0] - o[0]) * k, o[1] + (e[1] - o[1]) * k];
              const b: Pt = [o[0] + (n[0] - o[0]) * k, o[1] + (n[1] - o[1]) * k];
              const m: Pt = [o[0] + ((a[0] + b[0]) / 2 - o[0]) * 0.9, o[1] + ((a[1] + b[1]) / 2 - o[1]) * 0.9];
              return [a, m];
            })}
          />
        ))}
      </group>
    );
  };

  return (
    <group position={position} scale={[scale * (flip ? -1 : 1), scale, scale]}>
      {shadow ? <BlobShadow radius={0.5} color={shadowColor} /> : null}
      <group rotation={[0, 0, (lean * Math.PI) / 180]} scale={[squash[0], squash[1] * id.breath, 1]}>
        {leg(-1, legL)}
        {leg(1, legR)}
        {arm(-1, armL, foreL)}
        <InkShape pts={TORSO} fill={suit ? BLUE : cl!.top} z={0.006} {...part(0.006, "torso")} />
        {suit ? (
          <>
            <InkShape pts={PANEL} fill={RED} ink={0} z={0.0075} />
            <InkShape pts={BELT} fill={RED} ink={0} z={0.0075} />
            <group position={[0, 1.04, 0.009]}>
              <InkShape pts={ellipse(0, 0, 0.04, 0.062, 10)} fill={INK} ink={0} />
              {[-1, 1].map((s) => [0.05, 0.01, -0.03, -0.06].map((dy, i) => <Ribbon key={`${s}${i}`} pts={[[0, dy * 0.5], [s * 0.075, dy + (i < 2 ? 0.04 : -0.035)], [s * 0.11, dy + (i < 2 ? 0.02 : -0.075)]]} width={0.014} />))}
            </group>
          </>
        ) : (
          <InkShape pts={smooth([[-0.3, 0.66], [0.3, 0.66], [0.3, 0.48], [-0.3, 0.48]], 1)} fill={cl!.bottom} ink={0} z={0.0075} />
        )}
        <InkShape pts={TORSO_SHADE} fill={suit ? BLUE_D : darken(cl!.top, 0.22)} shade={0.75} ink={0} z={0.008} />
        {arm(1, armR, foreR)}
        <Joint at={[0, 1.3]} rot={head + id.tilt} z={0.02}>
          <group position={[0, 0.46, 0]}>
            {!mask && look.hairStyle === "bun" ? <InkShape pts={ellipse(0, 0.62, 0.2, 0.17, 16)} fill={look.hair!} z={-0.002} {...part(0.018, "bun")} /> : null}
            {!mask && look.hairStyle === "long" ? <InkShape pts={HAIR.long} fill={look.hair!} z={-0.002} {...part(0.018, "hairback")} /> : null}
            {!mask ? [-1, 1].map((s) => <InkShape key={s} pts={ellipse(s * 0.56, -0.04, 0.07, 0.1, 12)} fill={skin} z={-0.001} {...part(0.019, `ear${s}`)} />) : null}
            <InkShape pts={HEAD} fill={mask ? RED : skin} z={0} {...part(0.02, "head")} />
            <InkShape pts={HEAD_SHADE} fill={mask ? RED_D : darken(skin, 0.1)} shade={mask ? 0.72 : 0.88} ink={0} z={0.003} />
            {mask ? web() : null}
            {!mask && f.blush > 0.02 ? [-1, 1].map((s) => <InkShape key={s} pts={ellipse(s * 0.36, -0.17, 0.1, 0.06, 14)} fill={mixBlush(skin, f.blush)} ink={0} z={0.008} />) : null}
            {!mask && look.hairStyle && look.hairStyle !== "bald" && look.hairStyle !== "long" ? <InkShape pts={HAIR[look.hairStyle]} fill={look.hairStyle === "cap" ? "#F0C040" : look.hair!} ink={ink} boil={boil} z={0.012} seed={`${name}-hair`} /> : null}
            {!mask && look.hairStyle === "long" ? <InkShape pts={HAIR.short} fill={look.hair!} ink={ink} boil={boil} z={0.012} seed={`${name}-hair`} /> : null}
            {eye(-1)}
            {eye(1)}
            {brow(-1)}
            {brow(1)}
            {mouth()}
            {tears(-1)}
            {tears(1)}
            {!mask && look.glasses ? (
              <group position={[0, 0.02, 0.04]}>
                {[-1, 1].map((s) => (
                  <Ribbon key={s} pts={ellipse(s * 0.2, 0, 0.175, 0.2, 22)} closed width={0.026} color="#2A2F4A" />
                ))}
                <Ribbon pts={[[-0.03, 0.04], [0.03, 0.04]]} width={0.026} color="#2A2F4A" />
              </group>
            ) : null}
          </group>
        </Joint>
      </group>
    </group>
  );
};

const darken = (c: string, k: number) => `#${[0, 1, 2].map((i) => Math.round(parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) * (1 - k)).toString(16).padStart(2, "0")).join("")}`;

const mixBlush = (skin: string, k: number) => {
  const h = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const t = Math.min(1, k) * 0.75;
  const to = [255, 120, 130];
  return `#${[0, 1, 2].map((i) => Math.round(h(skin, i) + (to[i] - h(skin, i)) * t).toString(16).padStart(2, "0")).join("")}`;
};

export { mirror as _mirror };
