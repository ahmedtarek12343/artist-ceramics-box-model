import React from "react";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt } from "../comic3d/shapes";
import { drawFace, FaceMood, life } from "./face";
import { Figure, FigureCtx, Look, Pose } from "./Figure";

export type WitchWho = "wanda" | "hela" | "clea";
export type WitchProps = {
  position?: [number, number, number];
  scale?: number;
  /** Robe colour. */
  color?: string;
  /** Who is under the mask. */
  who?: WitchWho;
  /** 0 = masked and hooded, 1 = mask gone, face shown. */
  reveal?: number;
  /** Arm raise in degrees (0 hangs, 90 straight out, 150 up). */
  armL?: number;
  armR?: number;
  /** 0..1 glow in the eye sockets and hands. */
  glow?: number;
  glowColor?: string;
  ink?: number;
  boil?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
  /** Frame for the small living motions (blinks, eye darts, breathing, hair and hem sway). Leave out for a frozen figure. */
  frame?: number;
  fps?: number;
  mood?: FaceMood;
};

const FACE: Record<WitchWho, { skin: string; hair: string; eye: string; lips: string }> = {
  wanda: { skin: "#F0B48A", hair: "#9A3A22", eye: "#FF2A3C", lips: "#B8323E" },
  hela: { skin: "#E6E2DA", hair: "#14101A", eye: "#3CFF8A", lips: "#3A2A44" },
  clea: { skin: "#F2C6A4", hair: "#F1ECDD", eye: "#B06CFF", lips: "#B8323E" },
};
const IRON = "#8D94AE";
const IRON_D = "#555C7C";
const mirX = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as Pt).reverse();
/** A tapered horn along a curve, in head space. */
const horn = (bx: number, by: number, cx: number, cy: number, tx: number, ty: number, w: number, s: number): Pt[] => {
  const up: Pt[] = [];
  const dn: Pt[] = [];
  for (let k = 0; k <= 8; k++) {
    const u = k / 8;
    const x = (1 - u) * (1 - u) * bx + 2 * u * (1 - u) * cx + u * u * tx;
    const y = (1 - u) * (1 - u) * by + 2 * u * (1 - u) * cy + u * u * ty;
    const dx = 2 * (1 - u) * (cx - bx) + 2 * u * (tx - cx);
    const dy = 2 * (1 - u) * (cy - by) + 2 * u * (ty - cy);
    const l = Math.hypot(dx, dy) || 1;
    const h = w * (1 - u) + 0.004;
    up.push([s * (x - (dy / l) * h), y + (dx / l) * h]);
    dn.push([s * (x + (dy / l) * h), y - (dx / l) * h]);
  }
  return [...up, ...dn.reverse()];
};
/** Arm angles for a raise in degrees: the forearm bends up a little more than the upper arm. */
export const raise = (deg: number, sign: 1 | -1): [number, number] => [sign * (8 + deg * 0.92), sign * (4 + deg * 1.12)];

/** One of Doom's masked witches, on the shared figure rig: hooded robe and iron mask, and the face that is under it. */
export const Witch: React.FC<WitchProps> = ({ position = [0, 0, 0], scale = 1, color = "#2F7A4E", who = "wanda", reveal = 0, armL = 8, armR = 8, glow = 0, glowColor, ink, boil = 0, shadow = true, shadowColor, name = "witch", frame, fps = 30, mood = "neutral" }) => {
  const L = frame === undefined ? { blink: 0, gaze: [0, 0] as [number, number], browLift: 0, tilt: 0, breath: 1, sway: 0, pulse: 0.5 } : life(name, frame, fps);
  const F = FACE[who];
  const off = Math.min(1, Math.max(0, reveal));
  const shown = off >= 0.5;
  const gc = glowColor ?? F.eye;
  const dark = mixHex(color, "#120A20", 0.42);
  const lite = mixHex(color, "#FFFFFF", 0.28);
  const sash = mixHex(color, "#C8A064", 0.6);
  const hand = shown ? F.skin : IRON_D;
  const look: Look = { kind: "civ", torso: color, arm: color, fore: color, hand, leg: color, shin: color, foot: "#2A2338", skin: F.skin, hair: F.hair, hairStyle: "short", build: 0.76 };
  const pose: Pose = { view: 0, head: L.tilt * 0.7, armR: raise(armR + (L.breath - 1) * 90, 1), armL: raise(armL + (L.breath - 1) * 90, -1), legR: [5, 2], legL: [-5, -2] };

  const under = (c: FigureCtx) => {
    const out: React.ReactNode[] = [];
    if (glow > 0.05) for (const [k, A] of [["gl", c.S.armL], ["gr", c.S.armR]] as const) out.push(c.detail(ellipse(A.tip[0], A.tip[1], 0.2 * glow, 0.2 * glow, 14), gc, k));
    if (!shown) {
      out.push(c.shape(c.H([[-0.2, -0.12], [-0.27, 0.2], [-0.25, 0.44], [-0.13, 0.6], [0, 0.65], [0.13, 0.6], [0.25, 0.44], [0.27, 0.2], [0.2, -0.12], [0, -0.18]]), dark, "hood", { smoothing: 2 }));
    } else {
      if (who === "hela") {
        for (const s of [-1, 1]) {
          out.push(c.shape(c.H(horn(0.08, 0.44, 0.3, 0.56, 0.25, 0.9, 0.045, s)), "#14101A", `h1${s}`));
          out.push(c.shape(c.H(horn(0.13, 0.38, 0.44, 0.42, 0.48, 0.74, 0.04, s)), "#14101A", `h2${s}`));
          out.push(c.shape(c.H(horn(0.15, 0.3, 0.48, 0.26, 0.62, 0.5, 0.036, s)), "#14101A", `h3${s}`));
        }
      }
      const len = who === "clea" ? -0.26 : who === "hela" ? -0.5 : -0.56;
      const sw = L.sway * 0.022;
      out.push(c.shape(c.H([[-0.23 + sw, len], [-0.25 + sw * 0.3, 0.3], [-0.15, 0.49], [0, 0.535], [0.15, 0.49], [0.25 + sw * 0.3, 0.3], [0.23 + sw, len], [0.1 + sw * 1.3, len + 0.1 - Math.abs(sw) * 0.5], [-0.1 + sw * 1.3, len + 0.1 + Math.abs(sw) * 0.5]]), F.hair, "hairback", { smoothing: 2 }));
      // a light streak and a dark lock, so the hair reads as strands and not one flat shape
      out.push(c.stroke(c.H([[-0.2 + sw * 0.4, 0.28], [-0.215 + sw * 0.7, 0.05], [-0.19 + sw, len + 0.12]]), 0.02, "hairhi", mixHex(F.hair, "#FFFFFF", 0.3)));
      out.push(c.stroke(c.H([[0.2 + sw * 0.4, 0.26], [0.21 + sw * 0.7, 0.04], [0.185 + sw, len + 0.14]]), 0.018, "hairlo", mixHex(F.hair, "#120A20", 0.4)));
    }
    return out;
  };

  const over = (c: FigureCtx) => {
    const hy = c.S.hip[1];
    const sp = c.S.sp;
    const hem: Pt[] = ([[0.5, 0.07], [0.33, 0.0], [0.16, 0.07], [0, 0.0], [-0.16, 0.07], [-0.33, 0.0], [-0.5, 0.07]] as Pt[]).map(([x, y], i) => [x + L.sway * 0.018 * (i % 2 ? 1 : 0.5), y + (i % 2 ? 0 : 0.012 * Math.sin(L.sway * 1.6 + i))] as Pt);
    return [
      // the long robe, from the waist to the floor
      c.shape([sp(-0.17, 0.3), sp(0.17, 0.3), [0.3, hy * 0.62], ...hem, [-0.3, hy * 0.62]], color, "robe", { smoothing: 1 }),
      c.detail([sp(0.08, 0.28), sp(0.165, 0.28), [0.29, hy * 0.62], [0.48, 0.09], [0.34, 0.03], [0.2, 0.08], [0.2, hy * 0.6]], dark, "robesh", 0, 1),
      c.stroke([sp(-0.04, 0.2), [-0.02, hy * 0.5], [0, 0.04]], 0.016, "fold1"),
      c.stroke([[-0.2, hy * 0.6], [-0.16, 0.1]], 0.013, "fold2"),
      c.stroke([[0.5, 0.2], [0.33, 0.12], [0.16, 0.19], [0, 0.12], [-0.16, 0.19], [-0.33, 0.12], [-0.5, 0.2]], 0.03, "hem", lite),
      // sash across the body, belt, and a mantle over the shoulders
      c.detail([sp(-0.2, 0.9), sp(-0.07, 0.98), sp(0.17, 0.3), [0.27, hy * 0.7], [0.3, hy * 0.5], [0.16, hy * 0.46], sp(0.02, 0.3)], sash, "sash", 0.014),
      c.detail([sp(-0.165, 0.34), sp(0.165, 0.34), sp(0.17, 0.24), sp(-0.17, 0.24)], mixHex(sash, "#3A2618", 0.35), "belt", 0.014),
      c.shape([sp(-0.3, 0.9), sp(-0.11, 1.05), sp(0.11, 1.05), sp(0.3, 0.9), sp(0.24, 0.74), sp(0, 0.6), sp(-0.24, 0.74)], dark, "mantle", { smoothing: 2 }),
    ];
  };

  const top = (c: FigureCtx) => {
    const out: React.ReactNode[] = [];
    if (shown) {
      // shadow the head throws on the neck, then the drawn face
      out.push(c.detail(c.H([[-0.075, 0.012], [0.075, 0.012], [0.07, -0.045], [0, -0.03], [-0.07, -0.05]]), mixHex(F.skin, "#7A1038", 0.3), "necksh", 0, 1));
      if (who === "hela") for (const s of [-1, 1]) out.push(c.detail(c.H([[s * 0.022, 0.25], [s * 0.07, 0.31], [s * 0.15, 0.275], [s * 0.135, 0.215], [s * 0.07, 0.2]]), "#2A2238", `mk${s}`, 0, 1));
      out.push(...drawFace(c, { skin: F.skin, iris: F.eye, lips: F.lips, brow: who === "clea" ? "#8A7E6A" : who === "wanda" ? "#5A1E12" : "#14101A", blink: L.blink, gaze: L.gaze, browLift: L.browLift, mood, rim: gc, rimK: glow }));
      if (who === "wanda") out.push(c.detail(c.H([[-0.18, 0.31], [-0.21, 0.6], [-0.1, 0.44], [0, 0.66], [0.1, 0.44], [0.21, 0.6], [0.18, 0.31], [0.07, 0.38], [0, 0.31], [-0.07, 0.38]]), "#C8202A", "crown", 0.02));
      if (who === "hela") out.push(c.detail(c.H([[-0.18, 0.3], [-0.185, 0.4], [-0.1, 0.5], [0, 0.53], [0.1, 0.5], [0.185, 0.4], [0.18, 0.3], [0.1, 0.39], [0, 0.33], [-0.1, 0.39]]), "#14101A", "cap", 0.016, 1));
    } else {
      // the hood's rim round the face
      out.push(c.detail(c.H([[-0.2, 0.28], [-0.19, 0.46], [-0.1, 0.56], [0, 0.585], [0.1, 0.56], [0.19, 0.46], [0.2, 0.28], [0.15, 0.4], [0.08, 0.455], [0, 0.47], [-0.08, 0.455], [-0.15, 0.4]]), dark, "rim", 0.016, 1));
      for (const s of [-1, 1]) out.push(c.detail(c.H([[s * 0.15, 0.4], [s * 0.2, 0.28], [s * 0.215, 0.0], [s * 0.13, -0.1], [s * 0.155, 0.05], [s * 0.168, 0.22]]), dark, `rimS${s}`, 0.016, 1));
    }
    if (off < 1) {
      // the iron mask: lifts up and away as it comes off
      const n = c.S.neck;
      const MASK: Pt[] = [[-0.17, 0.27], [-0.162, 0.37], [-0.104, 0.45], [0, 0.475], [0.104, 0.45], [0.162, 0.37], [0.17, 0.27], [0.158, 0.15], [0.116, 0.052], [0.057, 0], [0, -0.01], [-0.057, 0], [-0.116, 0.052], [-0.158, 0.15]];
      const SOCK: Pt[] = [[0.03, 0.245], [0.055, 0.31], [0.14, 0.325], [0.148, 0.25], [0.108, 0.2], [0.055, 0.205]];
      const JAW: Pt[] = [[-0.15, 0.16], [-0.03, 0.125], [0, 0.19], [0.03, 0.125], [0.15, 0.16], [0.112, 0.055], [0.055, 0.006], [0, -0.004], [-0.055, 0.006], [-0.112, 0.055]];
      const local = (pts: Pt[]) => c.H(pts).map(([x, y]) => [x - n[0], y - n[1]] as Pt);
      out.push(
        <group key="mask" position={[n[0] + 0.7 * off, n[1] + 1.2 * off * off + 0.3 * off, 0.03]} rotation={[0, 0, -off * 1.5]} scale={1 - 0.3 * off}>
          {c.shape(local(MASK), IRON, "mask", { smoothing: 2 })}
          {c.detail(local([[0.06, 0.455], [0.155, 0.37], [0.162, 0.27], [0.15, 0.15], [0.11, 0.06], [0.06, 0.02], [0.1, 0.13], [0.118, 0.27], [0.105, 0.39]]), IRON_D, "masksh", 0, 2)}
          {c.detail(local(JAW), IRON_D, "jaw", 0.012)}
          {c.detail(local(SOCK), "#0C0814", "sockR", 0.014)}
          {c.detail(local(mirX(SOCK)), "#0C0814", "sockL", 0.014)}
          {glow > 0.05 ? [-1, 1].map((s) => c.detail(local(ellipse(s * 0.09, 0.262, 0.026 * glow + 0.012, 0.02 * glow + 0.01, 10)), gc, `mg${s}`)) : null}
          {c.detail(local(ellipse(0, 0.385, 0.045, 0.045, 14)), IRON_D, "ring", 0.012)}
          {c.detail(local(ellipse(0, 0.385, 0.02, 0.02, 10)), IRON, "ring2", 0.008)}
          {c.stroke(local([[0, 0.335], [0, 0.2]]), 0.012, "ridge")}
          {[-0.085, -0.04, 0.04, 0.085].flatMap((x) => [0.04, 0.085].map((y) => c.detail(local(ellipse(x * (y > 0.06 ? 1.15 : 0.75), y, 0.007, 0.007, 6)), "#20243A", `rv${x}${y}`)))}
          {c.detail(local([[-0.12, 0.39], [-0.08, 0.435], [-0.05, 0.42], [-0.1, 0.36]]), "#C9CEE0", "shine", 0, 1)}
        </group>,
      );
    }
    return out;
  };

  return <Figure pose={pose} look={look} position={position} scale={scale} ink={ink} boil={boil} shadow={shadow} shadowColor={shadowColor} name={name} mouth="flat" face={!shown} under={under} over={over} top={top} />;
};
