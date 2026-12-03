import React from "react";
import { Ribbon } from "../comic3d/InkShape";
import { ellipse, Pt } from "../comic3d/shapes";
import { Figure, FigureCtx, Look, Pose } from "./Figure";
import { raise } from "./Witch";

export type StrangeProps = {
  position?: [number, number, number];
  scale?: number;
  /** Arm raise in degrees (0 hangs, 90 straight out). */
  armL?: number;
  armR?: number;
  /** 0..1 spell circles at the hands and a lit Eye of Agamotto. */
  glow?: number;
  /** Cloak sway, -1..1. */
  wind?: number;
  /** Change every couple of frames to make the spell circles turn. */
  spin?: number;
  ink?: number;
  boil?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

const RED = "#C8202A";
const RED_D = "#8A1420";
const BLUE = "#2F55B0";
const NAVY = "#182A5E";
const SKIN = "#E9B892";
const HAIR = "#17151F";
const GREY = "#B9BECC";
const BELT = "#6A4428";
const GOLD = "#F0B93A";
const SPELL = "#FFB03C";
const LOOK: Look = { kind: "civ", torso: BLUE, arm: BLUE, fore: NAVY, hand: SKIN, leg: NAVY, shin: NAVY, foot: "#3A2618", skin: SKIN, hair: HAIR, hairStyle: "short", build: 0.92 };

/** Doctor Strange on the shared figure rig: blue tunic, belts, the Eye of Agamotto and the red Cloak of Levitation. */
export const Strange: React.FC<StrangeProps> = ({ position = [0, 0, 0], scale = 1, armL = 10, armR = 10, glow = 0, wind = 0, spin = 0, ink, boil = 0, shadow = true, shadowColor, name = "strange" }) => {
  const s = wind * 0.14;
  const pose: Pose = { view: 0, armR: raise(armR, 1), armL: raise(armL, -1), legR: [7, 3], legL: [-7, -3] };

  const under = (c: FigureCtx) => {
    const hy = c.S.hip[1];
    const sp = c.S.sp;
    return [
      c.shape([sp(-0.3, 0.98), sp(0.3, 0.98), [0.6 + s, hy * 0.95], [0.8 + s * 2, 0.1], [0.52 + s * 2, 0.22], [0.26 + s, 0.05], [0.0 + s, 0.2], [-0.26 + s, 0.05], [-0.52 + s * 2, 0.2], [-0.8 + s * 2, 0.08], [-0.6 + s, hy * 0.95]], RED, "cloak", { smoothing: 1 }),
      c.detail([sp(-0.26, 0.8), sp(0.26, 0.8), [0.42 + s, 0.36], [0.0 + s, 0.28], [-0.42 + s, 0.36]], RED_D, "cloakin", 0, 1),
      ...[-1, 1].map((d) => c.shape(c.H([[d * 0.1, -0.08], [d * 0.22, 0.24], [d * 0.44, 0.64], [d * 0.41, 0.2], [d * 0.33, -0.12]]), RED, `collar${d}`)),
      ...[-1, 1].map((d) => c.detail(c.H([[d * 0.14, -0.06], [d * 0.24, 0.22], [d * 0.39, 0.5], [d * 0.35, 0.14], [d * 0.28, -0.1]]), RED_D, `collin${d}`)),
    ];
  };

  const over = (c: FigureCtx) => {
    const hy = c.S.hip[1];
    const sp = c.S.sp;
    const eye = sp(0, 0.6);
    return [
      // the tunic's split skirt, belts and buckle
      c.shape([sp(-0.185, 0.26), sp(0.185, 0.26), [0.31, hy - 0.4], [0.05, hy - 0.34], [0, hy - 0.24], [-0.05, hy - 0.34], [-0.31, hy - 0.4]], BLUE, "skirt", { smoothing: 1 }),
      c.detail([sp(0.09, 0.24), sp(0.18, 0.24), [0.3, hy - 0.38], [0.12, hy - 0.34]], c.dark(BLUE), "skirtsh", 0, 1),
      c.detail([sp(-0.185, 0.36), sp(0.185, 0.36), sp(0.19, 0.2), sp(-0.19, 0.2)], BELT, "belt", 0.014),
      c.detail([sp(-0.19, 0.24), sp(0.2, 0.1), sp(0.2, 0.02), sp(-0.19, 0.16)], "#4A2E1A", "belt2", 0.012),
      c.detail([sp(-0.055, 0.345), sp(0.055, 0.345), sp(0.055, 0.215), sp(-0.055, 0.215)], GOLD, "buckle", 0.012),
      // wrapped collar with the shirt showing
      c.detail([sp(-0.09, 1.02), sp(0.09, 1.02), sp(0.01, 0.76)], "#C9D2EA", "shirt"),
      c.stroke([sp(-0.1, 1.02), sp(0.02, 0.76), sp(0.07, 0.4)], 0.018, "wrap1"),
      c.stroke([sp(0.1, 1.02), sp(0.02, 0.8)], 0.018, "wrap2"),
      // the cloak's clasps on the shoulders
      ...[-1, 1].map((d) => c.shape([sp(d * 0.1, 1.04), sp(d * 0.31, 0.96), sp(d * 0.32, 0.76), sp(d * 0.2, 0.68), sp(d * 0.14, 0.82)], RED, `clasp${d}`, { smoothing: 1 })),
      ...[-1, 1].map((d) => c.detail(ellipse(sp(d * 0.2, 0.76)[0], sp(d * 0.2, 0.76)[1], 0.04, 0.04, 10), GOLD, `pin${d}`, 0.012)),
      // the Eye of Agamotto
      c.stroke([sp(-0.16, 0.9), eye, sp(0.16, 0.9)], 0.014, "cord", "#3A2618"),
      c.detail([[eye[0] - 0.1, eye[1]], [eye[0], eye[1] + 0.075], [eye[0] + 0.1, eye[1]], [eye[0], eye[1] - 0.075]], GOLD, "eye", 0.014, 1),
      c.detail(ellipse(eye[0], eye[1], 0.034 + 0.012 * glow, 0.034 + 0.012 * glow, 10), glow > 0.3 ? "#9CFF6A" : "#2FA24A", "gem"),
    ];
  };

  const top = (c: FigureCtx) => {
    const out: React.ReactNode[] = [];
    for (const d of [-1, 1]) {
      out.push(c.detail(c.H([[d * 0.176, 0.25], [d * 0.13, 0.36], [d * 0.136, 0.2], [d * 0.17, 0.15]]), GREY, `temple${d}`, 0.01, 1));
      out.push(c.detail(c.H(ellipse(d * 0.078, 0.25, 0.011, 0.013, 8)), "#5A9AE0", `iris${d}`));
    }
    out.push(c.detail(c.H([[-0.075, 0.1], [-0.04, 0.128], [0, 0.118], [0.04, 0.128], [0.075, 0.1], [0.035, 0.108], [0, 0.1], [-0.035, 0.108]]), HAIR, "tache", 0, 1));
    out.push(c.detail(c.H([[-0.075, 0.1], [-0.062, 0.03], [-0.028, -0.006], [0, -0.014], [0.028, -0.006], [0.062, 0.03], [0.075, 0.1], [0.048, 0.058], [0.026, 0.068], [0, 0.05], [-0.026, 0.068], [-0.048, 0.058]]), HAIR, "goatee", 0, 1));
    out.push(c.stroke(c.H([[-0.018, 0.024], [0.018, 0.024]]), 0.01, "chingrey", GREY));
    if (glow > 0.05) {
      for (const [k, A, d] of [["sl", c.S.armL, -1], ["sr", c.S.armR, 1]] as const) {
        const sq = (r: number, a: number): Pt[] => [0, 1, 2, 3].map((i) => [Math.cos(a + (i * Math.PI) / 2) * r, Math.sin(a + (i * Math.PI) / 2) * r] as Pt);
        out.push(
          <group key={k} position={[A.tip[0], A.tip[1], 0.06]} rotation={[0, 0, spin * 0.25 * d]} scale={glow}>
            <Ribbon pts={ellipse(0, 0, 0.3, 0.3, 22)} closed width={0.035} color={SPELL} seed={`${k}c1`} />
            <Ribbon pts={ellipse(0, 0, 0.2, 0.2, 16)} closed width={0.018} color="#FFE9A8" seed={`${k}c2`} />
            <Ribbon pts={sq(0.3, 0)} closed width={0.022} color={SPELL} seed={`${k}c3`} />
            <Ribbon pts={sq(0.3, Math.PI / 4)} closed width={0.022} color={SPELL} seed={`${k}c4`} />
          </group>,
        );
      }
    }
    return out;
  };

  return <Figure pose={pose} look={LOOK} position={position} scale={scale} ink={ink} boil={boil} shadow={shadow} shadowColor={shadowColor} name={name} mouth="flat" under={under} over={over} top={top} />;
};
