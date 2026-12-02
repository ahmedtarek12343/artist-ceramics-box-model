import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { ellipse, mirror, Pt, rect, smooth } from "../comic3d/shapes";
import { mixHex, RED_ACCENT } from "../comic3d/palette";
import { boilStep, lerp } from "../comic3d/timing";
import { Expression, idle, Joint, MouthShape } from "./rig";

const BASE = { suit: "#FFC81E", suitShade: "#E09A12", blue: "#1F3FA8", blueDark: "#162C78", skin: "#F4C9A0", skinShade: "#D9A277", hair: "#FFE27A", hairShade: "#E3B84A", white: "#FFFFFF", glow: "#FFF6B0", suitLight: "#FFE27A", hairLight: "#FFF4B8", iris: "#2E6FD8" };

const TORSO = smooth([[-0.42, 1.7], [-0.2, 1.78], [0.2, 1.78], [0.42, 1.7], [0.35, 1.38], [0.23, 1.02], [-0.23, 1.02], [-0.35, 1.38]], 2);
const TORSO_SHADE = smooth([[0.08, 1.74], [0.4, 1.68], [0.34, 1.38], [0.22, 1.05], [0.1, 1.05], [0.2, 1.4]], 2);
const BELT = smooth(rect(-0.24, 0.97, 0.24, 1.09), 1);
const LEG_L = smooth([[-0.23, 1.05], [-0.01, 1.05], [-0.04, 0.55], [-0.06, 0.3], [-0.21, 0.3], [-0.23, 0.6]], 2);
const BOOT_L = smooth([[-0.235, 0.46], [-0.035, 0.46], [-0.055, 0.12], [-0.1, -0.12], [-0.2, 0.06]], 2);
const UPPER = smooth([[-0.09, 0.07], [0.09, 0.07], [0.075, -0.36], [-0.075, -0.36]], 2);
const LOWER = smooth([[-0.075, 0.04], [0.075, 0.04], [0.06, -0.2], [-0.06, -0.2]], 2);
const GLOVE = smooth([[-0.095, -0.12], [0.095, -0.12], [0.07, -0.3], [-0.07, -0.3]], 1);
const FIST = ellipse(0, -0.37, 0.095, 0.1, 16);
const NECK = rect(-0.065, -0.06, 0.065, 0.08);
const FACE = smooth([[-0.17, 0.38], [-0.19, 0.2], [-0.13, 0.05], [0, -0.02], [0.13, 0.05], [0.19, 0.2], [0.17, 0.38], [0, 0.5]], 2);
const FACE_SHADE = smooth([[0.06, 0.02], [0.14, 0.07], [0.19, 0.22], [0.16, 0.36], [0.12, 0.2]], 2);
const BANGS = smooth([[-0.2, 0.28], [-0.22, 0.46], [-0.06, 0.6], [0.14, 0.58], [0.23, 0.44], [0.2, 0.28], [0.12, 0.42], [0.02, 0.36], [-0.08, 0.44]], 2);

// What each colour turns into as the Void takes him over.
const DARK: typeof BASE = { suit: "#2A1B4A", suitShade: "#1A1030", blue: "#0E0A1E", blueDark: "#07050F", skin: "#8C7FA8", skinShade: "#5E5280", hair: "#1B1230", hairShade: "#0E0A1E", white: RED_ACCENT, glow: RED_ACCENT, suitLight: "#3A2A66", hairLight: "#2A1B4A", iris: RED_ACCENT };

const MOUTHS: Record<MouthShape, { w: number; h: number; teeth?: boolean; tongue?: boolean }> = {
  A: { w: 0.075, h: 0.012 },
  B: { w: 0.085, h: 0.03, teeth: true },
  C: { w: 0.085, h: 0.06 },
  D: { w: 0.095, h: 0.1 },
  E: { w: 0.065, h: 0.07 },
  F: { w: 0.04, h: 0.05 },
  G: { w: 0.08, h: 0.032, teeth: true },
  H: { w: 0.08, h: 0.07, tongue: true },
  X: { w: 0.07, h: 0.01 },
};
const EXPR: Record<Expression, { brow: number; browY: number; eye: number; mouth?: MouthShape; grit?: boolean }> = {
  neutral: { brow: 0, browY: 0, eye: 1 },
  angry: { brow: -22, browY: -0.02, eye: 0.7, grit: true },
  shocked: { brow: 12, browY: 0.04, eye: 1.35, mouth: "D" },
  smug: { brow: -8, browY: 0, eye: 0.75, mouth: "A" },
  sad: { brow: 18, browY: 0.01, eye: 0.85, mouth: "A" },
  scheming: { brow: -14, browY: -0.01, eye: 0.6, mouth: "A" },
  laughing: { brow: 8, browY: 0.02, eye: 0.5, mouth: "D" },
};

export type SentryProps = {
  /** Sample time for the animation: pass onTwos(frame). */
  frame: number;
  fps: number;
  position?: [number, number, number];
  scale?: number;
  /** Height above the ground when floating. */
  float?: number;
  expression?: Expression;
  /** Rhubarb mouth shape for this frame (overrides the expression's mouth). */
  mouth?: MouthShape;
  /** Shoulder / elbow angles in degrees. 0 = arm hanging down, positive = raised outward. */
  armL?: number;
  armR?: number;
  foreL?: number;
  foreR?: number;
  /** Extra head tilt in degrees (added to the idle tilt). */
  head?: number;
  /** Whole-body lean in degrees. */
  lean?: number;
  /** 0..1 golden power glow in the eyes. */
  glow?: number;
  /** 0..1 corruption: his colours drain to shadow and his eyes burn red (the Void taking over). */
  corrupt?: number;
  /** Cape / hair blow amount: -1..1 (follow-through value, lagging the body). */
  wind?: number;
  /** Squash & stretch [x, y] for impacts. */
  squash?: [number, number];
  /** Ink line width in world units. */
  ink?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

/** The Sentry as a rigged 2D card: lean heroic V-shape, long blond hair, blue cape. Feet at the origin. */
export const Sentry: React.FC<SentryProps> = ({
  frame,
  fps,
  position = [0, 0, 0],
  scale = 1,
  float = 0,
  expression = "neutral",
  mouth,
  armL = 12,
  armR = 12,
  foreL = 8,
  foreR = 8,
  head = 0,
  lean = 0,
  glow = 0,
  corrupt = 0,
  wind = 0,
  squash = [1, 1],
  ink = 0.032,
  shadow = true,
  shadowColor,
  name = "sentry",
}) => {
  const id = idle(name, frame, fps);
  const boil = boilStep(frame);
  const e = EXPR[expression];
  const ct = Math.round(Math.max(0, Math.min(1, corrupt)) * 10) / 10; // stepped, so only a few colour variants exist
  const C = ct > 0 ? (Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, mixHex(v, DARK[k as keyof typeof BASE], ct)])) as typeof BASE) : BASE;
  const bob = float > 0 ? Math.sin((frame / fps) * Math.PI * 2 * 0.5) * 0.06 : 0;
  const w = wind + Math.sin((frame / fps) * Math.PI * 2 * 0.8) * 0.12;
  const sh = (s: string) => ({ ink, boil, seed: `${name}-${s}` });

  const cape: Pt[] = smooth(
    [[-0.36, 1.74], [0.36, 1.74], [0.62 + w * 0.25, 1.1], [0.78 + w * 0.5, 0.35], [0.4 + w * 0.6, 0.12], [0.1 + w * 0.5, 0.3], [-0.2 + w * 0.5, 0.1], [-0.6 + w * 0.45, 0.3], [-0.6 + w * 0.2, 1.1]],
    2,
  );
  const hairBack: Pt[] = smooth(
    [[-0.24, 0.44], [0, 0.6], [0.24, 0.44], [0.3 + w * 0.08, 0.1], [0.36 + w * 0.2, -0.2], [0.22 + w * 0.2, -0.3], [0.12, -0.04], [-0.12, -0.04], [-0.2 + w * 0.2, -0.3], [-0.36 + w * 0.2, -0.22], [-0.3 + w * 0.08, 0.1]],
    2,
  );
  const eyeH = 0.036 * e.eye * (1 - id.blink * 0.92);
  const m = MOUTHS[mouth ?? e.mouth ?? "X"];
  const eyeFill = glow > 0.5 || ct > 0.5 ? C.glow : C.white;

  const arm = (side: 1 | -1, shoulder: number, elbow: number) => (
    <Joint at={[0.39 * side, 1.66]} rot={shoulder * side} z={0.02}>
      <InkShape pts={UPPER} fill={C.suit} {...sh(`ua${side}`)} />
      <InkShape pts={ellipse(-0.025, -0.15, 0.03, 0.1, 10)} fill={C.suitLight} ink={0} z={0.002} />
      <Joint at={[0, -0.33]} rot={elbow * side} z={0.004}>
        <InkShape pts={LOWER} fill={C.suit} {...sh(`la${side}`)} />
        <InkShape pts={GLOVE} fill={C.blue} z={0.004} {...sh(`gl${side}`)} />
        <Ribbon pts={[[-0.1, -0.13], [0.1, -0.13]]} width={0.022} z={0.007} />
        <InkShape pts={FIST} fill={C.blue} z={0.008} {...sh(`fi${side}`)} />
      </Joint>
    </Joint>
  );

  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.55 - Math.min(0.25, float * 0.05)} color={shadowColor} /> : null}
      <group position={[0, float + bob, 0]} rotation={[0, 0, (lean * Math.PI) / 180]} scale={[squash[0], squash[1] * id.breath, 1]}>
        <InkShape pts={cape} fill={C.blue} z={-0.03} {...sh("cape")} />
        <InkShape pts={LEG_L} fill={C.suit} z={0} {...sh("legl")} />
        <InkShape pts={mirror(LEG_L)} fill={C.suit} z={0} {...sh("legr")} />
        <InkShape pts={BOOT_L} fill={C.blue} z={0.004} {...sh("bootl")} />
        <InkShape pts={mirror(BOOT_L)} fill={C.blue} z={0.004} {...sh("bootr")} />
        <InkShape pts={TORSO} fill={C.suit} z={0.008} {...sh("torso")} />
        <InkShape pts={TORSO_SHADE} fill={C.suitShade} shade={0.45} ink={0} z={0.01} />
        <InkShape pts={ellipse(-0.2, 1.58, 0.13, 0.085, 14)} fill={C.suitLight} ink={0} z={0.0095} />
        <Ribbon pts={smooth([[-0.31, 1.52], [-0.16, 1.45], [0, 1.5], [0.16, 1.45], [0.31, 1.52]], 2, false)} width={0.014} z={0.0112} />
        <Ribbon pts={[[0, 1.49], [0, 1.12]]} width={0.011} z={0.0112} />
        <Ribbon pts={[[-0.14, 1.31], [0.14, 1.31]]} width={0.01} z={0.0112} />
        <Ribbon pts={[[-0.12, 1.2], [0.12, 1.2]]} width={0.01} z={0.0112} />
        {[-1, 1].map((sd) => (
          <Ribbon key={`knee${sd}`} pts={[[0.07 * sd, 0.63], [0.19 * sd, 0.63]]} width={0.011} z={0.003} />
        ))}
        <InkShape pts={BELT} fill={C.blue} z={0.012} {...sh("belt")} />
        <InkShape pts={ellipse(0, 1.03, 0.075, 0.075, 14)} fill={C.suit} z={0.016} {...sh("buckle")} />
        <Ribbon pts={smooth([[0.03, 1.065], [-0.03, 1.06], [-0.03, 1.035], [0.03, 1.025], [0.03, 1.0], [-0.03, 0.995]], 2, false)} width={0.014} color={C.blue} z={0.02} />
        {arm(-1, armL, foreL)}
        {arm(1, armR, foreR)}
        <Joint at={[0, 1.76]} rot={head + id.tilt} z={0.03} scale={[1.2, 1.2]}>
          <InkShape pts={hairBack} fill={C.hair} z={-0.012} {...sh("hairb")} />
          <InkShape pts={NECK} fill={C.skinShade} z={-0.004} {...sh("neck")} />
          <InkShape pts={FACE} fill={C.skin} z={0} {...sh("face")} />
          <InkShape pts={FACE_SHADE} fill={C.skinShade} shade={0.5} ink={0} z={0.002} />
          <InkShape pts={BANGS} fill={C.hair} z={0.012} {...sh("bangs")} />
          <InkShape pts={smooth([[-0.15, 0.5], [-0.03, 0.565], [0.07, 0.535], [-0.04, 0.475], [-0.16, 0.42]], 2)} fill={C.hairLight} ink={0} z={0.014} />
          {[-1, 1].map((sd) => (
            <Ribbon key={`strand${sd}`} pts={[[0.25 * sd, 0.2], [0.29 * sd + w * 0.1, -0.05], [0.3 * sd + w * 0.18, -0.2]]} width={0.012} color={C.hairShade} z={-0.01} />
          ))}
          {[-1, 1].map((s) => (
            <group key={s}>
              {glow > 0.3 || ct > 0.5 ? <InkShape pts={ellipse(0.085 * s, 0.22, 0.075, 0.06, 12)} fill={ct > 0.5 ? "#5A0E18" : C.suit} ink={0} z={0.004} /> : null}
              <InkShape pts={ellipse(0.085 * s, 0.22, 0.048, Math.max(0.004, eyeH), 12)} fill={eyeFill} ink={0.016} boil={boil} z={0.006} seed={`${name}-eye${s}`} />
              {glow <= 0.5 && ct <= 0.5 && id.blink < 0.6 ? (
                <>
                  <InkShape pts={ellipse(0.085 * s, 0.22, 0.027, Math.min(0.03, eyeH), 10)} fill={C.iris} ink={0} z={0.008} />
                  <InkShape pts={ellipse(0.085 * s, 0.22, 0.013, Math.min(0.015, eyeH), 8)} fill="#0B0A12" ink={0} z={0.009} />
                  <InkShape pts={ellipse(0.085 * s + 0.011, 0.231, 0.007, 0.007, 6)} fill="#FFFFFF" ink={0} z={0.01} />
                </>
              ) : null}
              <Joint at={[0.085 * s, 0.295 + e.browY]} rot={-e.brow * s} z={0.014}>
                <Ribbon pts={[[-0.065, 0], [0.065, 0]]} width={0.036} boil={boil} boilAmp={0.004} seed={`${name}-brow${s}`} />
              </Joint>
            </group>
          ))}
          <Ribbon pts={[[-0.012, 0.16], [0.012, 0.13], [-0.004, 0.125]]} width={0.012} z={0.006} />
          {e.grit && !mouth ? (
            <group position={[0, 0.07, 0.006]}>
              <InkShape pts={smooth(rect(-0.085, -0.03, 0.085, 0.03), 1)} fill={C.white} ink={0.016} boil={boil} seed={`${name}-grit`} />
              <Ribbon pts={[[-0.08, 0], [0.08, 0]]} width={0.01} z={0.003} />
              {[-0.04, 0, 0.04].map((x) => (
                <Ribbon key={x} pts={[[x, -0.028], [x, 0.028]]} width={0.008} z={0.003} />
              ))}
            </group>
          ) : (
            <group position={[0, 0.07, 0.006]}>
              <InkShape pts={ellipse(0, 0, m.w, Math.max(0.006, m.h / 2), 12)} fill="#3A0D14" ink={0.016} boil={boil} seed={`${name}-mouth`} />
              {m.teeth ? <InkShape pts={rect(-m.w * 0.7, 0, m.w * 0.7, m.h * 0.4)} fill={C.white} ink={0} z={0.002} /> : null}
              {m.tongue ? <InkShape pts={ellipse(0, -m.h * 0.2, m.w * 0.5, m.h * 0.22, 8)} fill="#E8262B" ink={0} z={0.002} /> : null}
            </group>
          )}
        </Joint>
      </group>
    </group>
  );
};

export const SENTRY_HEAD_Y = 1.76 + 0.25;
export const sentryColors = BASE;
export { lerp };
