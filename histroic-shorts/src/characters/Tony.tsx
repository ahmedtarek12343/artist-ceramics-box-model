import React from "react";
import { mixHex } from "../comic3d/palette";
import { ellipse, Pt } from "../comic3d/shapes";
import { drawFace, FaceMood, life } from "./face";
import { Figure, FigureCtx, Look, Pose } from "./Figure";
import { raise } from "./Witch";

export type TonyProps = {
  position?: [number, number, number];
  scale?: number;
  /** Red and gold armour instead of the suit. */
  armor?: boolean;
  /** 0 = face shown, 1 = faceplate down (armour only). */
  helmet?: number;
  /** 0..1 Doom's iron mask over his face (1 = fully on; lower values fly it in from the upper right). */
  doomMask?: number;
  /** A cloak behind the body (Doom's green when he wears the armour). */
  cape?: string;
  armL?: number;
  armR?: number;
  /** 0..1 glow of the chest reactor and the raised hand. */
  glow?: number;
  glowColor?: string;
  mood?: FaceMood;
  mono?: string;
  frame?: number;
  fps?: number;
  ink?: number;
  boil?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

const SKIN = "#E8B58C";
const HAIR = "#2A1A14";
const RED = "#B8202C";
const GOLD = "#F2B632";
const IRON = "#8D94AE";
const IRON_D = "#555C7C";
const mirX = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as Pt).reverse();

/** Tony Stark on the shared figure rig: dark suit or Iron Man armour, the drawn face with his goatee, a glowing reactor. */
export const Tony: React.FC<TonyProps> = ({ position = [0, 0, 0], scale = 1, armor = false, helmet = 0, doomMask = 0, cape, armL = 8, armR = 8, glow = 0.5, glowColor = "#9AF0FF", mood = "neutral", mono, frame, fps = 30, ink, boil = 0, shadow = true, shadowColor, name = "tony" }) => {
  const L = frame === undefined ? { blink: 0, gaze: [0, 0] as [number, number], browLift: 0, tilt: 0, breath: 1, sway: 0, pulse: 0.5 } : life(name, frame, fps);
  const closed = armor && helmet >= 0.5;
  const SUIT = "#262B44";
  const look: Look = armor
    ? { kind: "civ", torso: RED, arm: GOLD, fore: RED, hand: RED, leg: GOLD, shin: RED, foot: RED, skin: SKIN, hair: HAIR, hairStyle: "short", build: 0.96 }
    : { kind: "civ", torso: SUIT, arm: SUIT, fore: SUIT, hand: SKIN, leg: "#1C2034", shin: "#1C2034", foot: "#14101A", skin: SKIN, hair: HAIR, hairStyle: "short", build: 0.9 };
  const pose: Pose = { view: 0, head: L.tilt * 0.7, armR: raise(armR + (L.breath - 1) * 90, 1), armL: raise(armL + (L.breath - 1) * 90, -1), legR: [6, 2], legL: [-6, -2] };

  const under = (c: FigureCtx) => {
    if (!cape) return null;
    const sp = c.S.sp;
    const sw = L.sway * 0.03;
    return [
      c.shape([sp(-0.34, 0.98), sp(0.34, 0.98), [0.62 + sw, 0.5], [0.7 + sw * 1.5, 0.06], [0.3 + sw, 0.0], [0, 0.07], [-0.3 + sw, 0.0], [-0.7 + sw * 1.5, 0.06], [-0.62 + sw, 0.5]], cape, "cape", { smoothing: 2 }),
      c.shape(c.H([[-0.24, -0.1], [-0.3, 0.2], [-0.27, 0.46], [-0.14, 0.62], [0, 0.67], [0.14, 0.62], [0.27, 0.46], [0.3, 0.2], [0.24, -0.1], [0, -0.16]]), mixHex(cape, "#0A1A10", 0.35), "hood", { smoothing: 2 }),
    ];
  };

  const over = (c: FigureCtx) => {
    const sp = c.S.sp;
    const g = 0.55 + 0.45 * glow * (0.8 + 0.2 * L.pulse);
    const out: React.ReactNode[] = [];
    if (armor) {
      out.push(c.detail([sp(-0.2, 0.5), sp(0.2, 0.5), sp(0.15, 0.22), sp(-0.15, 0.22)], GOLD, "abs", 0.014, 1));
      out.push(c.stroke([sp(-0.26, 0.84), sp(-0.1, 0.62), sp(0.1, 0.62), sp(0.26, 0.84)], 0.014, "chestline"));
      out.push(c.detail([sp(0.06, 0.95), sp(0.27, 0.86), sp(0.2, 0.52), sp(0.16, 0.24), sp(0.1, 0.24), sp(0.13, 0.6)], mixHex(RED, "#3A0A28", 0.4), "armsh", 0, 1));
    } else {
      out.push(c.detail([sp(-0.07, 1.02), sp(0.07, 1.02), sp(0.0, 0.52)], "#F4F0E8", "shirt", 0.012));
      out.push(c.detail([sp(-0.022, 0.98), sp(0.022, 0.98), sp(0.03, 0.72), sp(0, 0.62), sp(-0.03, 0.72)], "#C8202A", "tie", 0.01));
      out.push(c.detail([sp(-0.075, 1.03), sp(-0.2, 0.9), sp(-0.03, 0.56), sp(-0.01, 0.6)], mixHex(SUIT, "#FFFFFF", 0.14), "lapL", 0.012));
      out.push(c.detail([sp(0.075, 1.03), sp(0.2, 0.9), sp(0.03, 0.56), sp(0.01, 0.6)], mixHex(SUIT, "#000000", 0.25), "lapR", 0.012));
      out.push(c.detail([sp(0.1, 0.92), sp(0.27, 0.86), sp(0.2, 0.5), sp(0.16, 0.1), sp(0.08, 0.1), sp(0.12, 0.5)], mixHex(SUIT, "#0A0820", 0.45), "suitsh", 0, 1));
    }
    const r = sp(0, 0.76);
    out.push(c.detail(ellipse(r[0], r[1], 0.075 * g, 0.075 * g, 16), mixHex(glowColor, "#FFFFFF", 0.1), "reactorG", 0));
    out.push(c.detail(ellipse(r[0], r[1], 0.05, 0.05, 14), "#FFFFFF", "reactor", 0.012));
    if (glow > 0.6) for (const [k, A] of [["gr", c.S.armR]] as const) out.push(c.detail(ellipse(A.tip[0], A.tip[1], 0.16 * glow, 0.16 * glow, 14), glowColor, k));
    return out;
  };

  const top = (c: FigureCtx) => {
    const out: React.ReactNode[] = [];
    if (closed) {
      const up = (1 - helmet) * 0.5;
      out.push(c.shape(c.H([[-0.185, 0.27], [-0.175, 0.4], [-0.105, 0.5], [0, 0.53], [0.105, 0.5], [0.175, 0.4], [0.185, 0.27], [0.165, 0.12], [0.1, 0.0], [0, -0.03], [-0.1, 0.0], [-0.165, 0.12]]), RED, "helm", { smoothing: 2 }));
      out.push(c.detail(c.H([[0.08, 0.5], [0.17, 0.4], [0.18, 0.27], [0.16, 0.12], [0.1, 0.01], [0.12, 0.2], [0.13, 0.36]]), mixHex(RED, "#3A0A28", 0.4), "helmsh", 0, 1));
      const plate: Pt[] = [[-0.13, 0.36 + up], [-0.06, 0.43 + up], [0.06, 0.43 + up], [0.13, 0.36 + up], [0.14, 0.2 + up], [0.1, 0.06 + up], [0.05, 0.02 + up], [-0.05, 0.02 + up], [-0.1, 0.06 + up], [-0.14, 0.2 + up]];
      out.push(c.detail(c.H(plate), GOLD, "plate", 0.016, 1));
      out.push(c.detail(c.H([[0.06, 0.42 + up], [0.13, 0.36 + up], [0.14, 0.2 + up], [0.1, 0.06 + up], [0.06, 0.03 + up], [0.09, 0.2 + up]]), mixHex(GOLD, "#8A4A10", 0.4), "platesh", 0, 1));
      const slit: Pt[] = [[0.035, 0.252 + up], [0.115, 0.275 + up], [0.122, 0.248 + up], [0.04, 0.232 + up]];
      out.push(c.detail(c.H(slit), mixHex(glowColor, "#FFFFFF", 0.5), "slitR", 0.01));
      out.push(c.detail(c.H(mirX(slit)), mixHex(glowColor, "#FFFFFF", 0.5), "slitL", 0.01));
      out.push(c.stroke(c.H([[-0.045, 0.1 + up], [0.045, 0.1 + up]]), 0.012, "mouthslit"));
      return out;
    }
    out.push(c.detail(c.H([[-0.075, 0.012], [0.075, 0.012], [0.07, -0.045], [0, -0.03], [-0.07, -0.05]]), mixHex(SKIN, "#7A1038", 0.3), "necksh", 0, 1));
    out.push(...drawFace(c, { skin: SKIN, iris: "#6A4A2A", lips: "#B0705A", brow: HAIR, blink: L.blink, gaze: L.gaze, browLift: L.browLift, mood, rim: glowColor, rimK: glow * 0.5 }));
    // the goatee: moustache and a trimmed beard round the chin
    out.push(c.detail(c.H([[-0.06, 0.098], [-0.02, 0.112], [0, 0.106], [0.02, 0.112], [0.06, 0.098], [0.066, 0.078], [0.03, 0.094], [0, 0.092], [-0.03, 0.094], [-0.066, 0.078]]), HAIR, "stache", 0, 1));
    out.push(c.detail(c.H([[-0.066, 0.08], [-0.07, 0.04], [-0.04, 0.004], [0, -0.008], [0.04, 0.004], [0.07, 0.04], [0.066, 0.08], [0.045, 0.05], [0.02, 0.058], [0, 0.04], [-0.02, 0.058], [-0.045, 0.05]]), HAIR, "beard", 0, 1));
    if (doomMask > 0.02) {
      const off = 1 - Math.min(1, doomMask);
      const n = c.S.neck;
      const MASK: Pt[] = [[-0.19, 0.27], [-0.18, 0.39], [-0.115, 0.48], [0, 0.51], [0.115, 0.48], [0.18, 0.39], [0.19, 0.27], [0.172, 0.14], [0.125, 0.04], [0.06, -0.012], [0, -0.022], [-0.06, -0.012], [-0.125, 0.04], [-0.172, 0.14]];
      const SOCK: Pt[] = [[0.03, 0.245], [0.055, 0.31], [0.14, 0.325], [0.148, 0.25], [0.108, 0.2], [0.055, 0.205]];
      const local = (pts: Pt[]) => c.H(pts).map(([x, y]) => [x - n[0], y - n[1]] as Pt);
      out.push(
        <group key="dmask" position={[n[0] + 0.9 * off, n[1] + 1.4 * off * off + 0.3 * off, 0.03]} rotation={[0, 0, -off * 1.5]} scale={1 + 0.2 * off}>
          {c.shape(local(MASK), IRON, "dm", { smoothing: 2 })}
          {c.detail(local([[0.06, 0.49], [0.17, 0.39], [0.18, 0.27], [0.165, 0.14], [0.12, 0.05], [0.06, 0.0], [0.105, 0.13], [0.125, 0.27], [0.11, 0.4]]), IRON_D, "dmsh", 0, 2)}
          {c.detail(local(SOCK), "#0C0814", "dsR", 0.014)}
          {c.detail(local(mirX(SOCK)), "#0C0814", "dsL", 0.014)}
          {[-1, 1].map((s) => c.detail(local(ellipse(s * 0.09, 0.262, 0.03, 0.022, 10)), "#C8FF4A", `dg${s}`))}
          {c.detail(local([[-0.07, 0.14], [0.07, 0.14], [0.05, 0.03], [-0.05, 0.03]]), IRON_D, "dgrill", 0.012)}
          {[-0.03, 0, 0.03].map((x) => c.stroke(local([[x, 0.13], [x, 0.04]]), 0.008, `dgl${x}`))}
          {[-0.14, 0.14].flatMap((x) => [0.4, 0.12].map((y) => c.detail(local(ellipse(x * (y > 0.3 ? 0.85 : 0.8), y, 0.008, 0.008, 6)), "#20243A", `drv${x}${y}`)))}
          {c.detail(local([[-0.13, 0.41], [-0.085, 0.46], [-0.055, 0.445], [-0.105, 0.38]]), "#C9CEE0", "dshine", 0, 1)}
        </group>,
      );
    }
    return out;
  };

  return <Figure pose={pose} look={look} position={position} scale={scale} ink={ink} boil={boil} shadow={shadow} shadowColor={shadowColor} name={name} mono={mono} mouth="flat" face={false} under={under} over={over} top={top} />;
};
