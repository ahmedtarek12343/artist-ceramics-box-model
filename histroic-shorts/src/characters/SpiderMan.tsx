import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { mixHex } from "../comic3d/palette";
import { ellipse, mirror, Pt, smooth } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle, Joint } from "./rig";

const BASE = { red: "#E0252B", redLight: "#FF6A5C", redShade: "#A8141C", blue: "#1F4FD8", blueLight: "#5C8CFF", blueShade: "#14308C", web: "#4A070C", eye: "#FFFFFF", eyeRim: "#0B0A12", emblem: "#0B0A12" };
// the black suit: everything goes to shadow, the emblem turns white
const DARK: typeof BASE = { red: "#17151F", redLight: "#3A3654", redShade: "#0B0A12", blue: "#1E1B2E", blueLight: "#3A3654", blueShade: "#0B0A12", web: "#2B2840", eye: "#FFFFFF", eyeRim: "#0B0A12", emblem: "#FFFFFF" };

// A sleek, athletic figure about eight heads tall. The whole body shares ONE outline (every part's ink
// sits behind all the fills), so shoulders flow into arms and thighs into shins with no lines at the joints.
// Suit: red head, shoulders, chest band, centre strip, belt, outer arms and boots; blue sides, inner arms and legs.
const HEAD = smooth([[-0.12, 0.21], [-0.118, 0.3], [-0.075, 0.37], [0, 0.39], [0.075, 0.37], [0.118, 0.3], [0.12, 0.21], [0.095, 0.1], [0.05, 0.03], [0, 0.0], [-0.05, 0.03], [-0.095, 0.1]], 2);
const HEAD_SHADE = smooth([[0.05, 0.37], [0.112, 0.3], [0.115, 0.21], [0.09, 0.1], [0.045, 0.035], [0.07, 0.13], [0.078, 0.26]], 2);
const HEAD_LIGHT = smooth([[-0.098, 0.27], [-0.082, 0.33], [-0.04, 0.368], [-0.058, 0.32], [-0.082, 0.27]], 2);
const TORSO = smooth([[-0.09, 2.21], [0.09, 2.21], [0.18, 2.155], [0.29, 2.125], [0.355, 2.05], [0.355, 1.92], [0.33, 1.78], [0.27, 1.62], [0.19, 1.5], [0.21, 1.38], [0.225, 1.3], [0.12, 1.24], [0, 1.22], [-0.12, 1.24], [-0.225, 1.3], [-0.21, 1.38], [-0.19, 1.5], [-0.27, 1.62], [-0.33, 1.78], [-0.355, 1.92], [-0.355, 2.05], [-0.29, 2.125], [-0.18, 2.155]], 2);
// red: shoulders and chest band, with the strip running down the middle to the belt
const YOKE: Pt[] = [[-0.09, 2.21], [0.09, 2.21], [0.18, 2.155], [0.29, 2.125], [0.355, 2.05], [0.355, 1.92], [0.348, 1.85], [0.068, 1.85], [0.064, 1.5], [-0.064, 1.5], [-0.068, 1.85], [-0.348, 1.85], [-0.355, 1.92], [-0.355, 2.05], [-0.29, 2.125], [-0.18, 2.155]];
const BELT: Pt[] = [[-0.197, 1.515], [0.197, 1.515], [0.213, 1.4], [0.09, 1.375], [0, 1.31], [-0.09, 1.375], [-0.213, 1.4]];
const SIDE_SHADE = smooth([[0.1, 1.84], [0.34, 1.84], [0.32, 1.76], [0.265, 1.62], [0.195, 1.52], [0.13, 1.52], [0.18, 1.66]], 2);
const YOKE_SHADE = smooth([[0.11, 2.19], [0.28, 2.115], [0.345, 2.04], [0.342, 1.87], [0.18, 1.87], [0.23, 2.0]], 2);
const PEC_LIGHT = smooth([[-0.26, 2.06], [-0.13, 2.1], [-0.09, 1.99], [-0.18, 1.93], [-0.28, 1.97]], 2);
const ABS_LIGHT = smooth([[-0.27, 1.8], [-0.13, 1.8], [-0.12, 1.6], [-0.215, 1.58]], 2);
const UPPER = smooth([[-0.07, 0.065], [0.0, 0.09], [0.07, 0.065], [0.097, -0.04], [0.088, -0.2], [0.066, -0.36], [0.058, -0.47], [-0.055, -0.47], [-0.06, -0.36], [-0.075, -0.2], [-0.08, -0.05]], 2);
const UPPER_BLUE = smooth([[-0.079, -0.1], [-0.018, -0.15], [-0.011, -0.47], [-0.055, -0.47], [-0.06, -0.36], [-0.075, -0.2]], 2);
const DELT_LIGHT = smooth([[-0.01, 0.06], [0.05, 0.05], [0.082, -0.03], [0.04, -0.07], [0.0, -0.02]], 2);
const LOWER = smooth([[-0.056, 0.04], [0.058, 0.04], [0.078, -0.08], [0.066, -0.26], [0.046, -0.39], [0.066, -0.43], [0.062, -0.51], [0.0, -0.54], [-0.062, -0.51], [-0.066, -0.43], [-0.042, -0.39], [-0.058, -0.22]], 2);
const LOWER_BLUE = smooth([[-0.056, 0.03], [-0.01, 0.03], [-0.017, -0.2], [-0.054, -0.2]], 1);
const THIGH = smooth([[-0.11, 0.1], [0.115, 0.12], [0.14, -0.05], [0.13, -0.3], [0.095, -0.5], [0.082, -0.66], [-0.066, -0.66], [-0.075, -0.5], [-0.105, -0.28], [-0.12, -0.08]], 2);
const THIGH_LIGHT = smooth([[0.03, 0.0], [0.1, -0.06], [0.095, -0.3], [0.058, -0.46], [0.04, -0.2]], 2);
const THIGH_SHADE = smooth([[-0.12, -0.08], [-0.05, -0.12], [-0.03, -0.45], [-0.08, -0.5], [-0.115, -0.28]], 2);
const SHIN = smooth([[-0.07, 0.05], [0.08, 0.05], [0.1, -0.12], [0.088, -0.32], [0.056, -0.52], [0.06, -0.6], [0.15, -0.68], [0.14, -0.73], [-0.052, -0.73], [-0.056, -0.6], [-0.052, -0.52], [-0.078, -0.3], [-0.082, -0.12]], 2);
const BOOT = smooth([[-0.079, -0.32], [0.089, -0.32], [0.056, -0.52], [0.06, -0.6], [0.15, -0.68], [0.14, -0.73], [-0.052, -0.73], [-0.056, -0.6], [-0.052, -0.52]], 1);
const EYE: Pt[] = smooth([[0.016, 0.195], [0.04, 0.29], [0.104, 0.325], [0.117, 0.24], [0.078, 0.16], [0.032, 0.148]], 2);
const SPIDER: Pt[] = [[0, 0.1], [0.04, 0.045], [0.034, -0.07], [0, -0.115], [-0.034, -0.07], [-0.04, 0.045]];

export type SpiderEyes = "neutral" | "wide" | "squint" | "sad" | "angry" | "happy";
const EYES: Record<SpiderEyes, { sx: number; sy: number; rot: number }> = {
  neutral: { sx: 1, sy: 1, rot: 0 },
  wide: { sx: 1.14, sy: 1.22, rot: 0 },
  squint: { sx: 1.02, sy: 0.5, rot: 0 },
  sad: { sx: 0.98, sy: 0.86, rot: -16 },
  angry: { sx: 1.02, sy: 0.72, rot: 14 },
  happy: { sx: 1.04, sy: 0.66, rot: -6 },
};

export type SpiderManProps = {
  /** Sample time for the animation: pass onTwos(frame). */
  frame: number;
  fps: number;
  position?: [number, number, number];
  scale?: number;
  /** Turn the whole card (degrees): 180 hangs him upside down from a web. */
  turn?: number;
  eyes?: SpiderEyes;
  /** Extra eye size multiplier for pops. */
  eyePop?: number;
  /** Shoulder / elbow angles in degrees. 0 = arm hanging down, positive = raised outward. */
  armL?: number;
  armR?: number;
  foreL?: number;
  foreR?: number;
  /** Hip / knee angles in degrees. 0 = leg straight down, positive = out to the side / bent. */
  legL?: number;
  legR?: number;
  kneeL?: number;
  kneeR?: number;
  head?: number;
  lean?: number;
  /** 0..1: the black suit taking over (colours drain to black, emblem turns white). */
  symbiote?: number;
  squash?: [number, number];
  ink?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

/** Spider-Man as a rigged 2D card: sleek athletic build under one continuous outline. Feet at the origin, about 2.6 units tall. */
export const SpiderMan: React.FC<SpiderManProps> = ({
  frame,
  fps,
  position = [0, 0, 0],
  scale = 1,
  turn = 0,
  eyes = "neutral",
  eyePop = 1,
  armL = 11,
  armR = 11,
  foreL = -4,
  foreR = -4,
  legL = 7,
  legR = 7,
  kneeL = 0,
  kneeR = 0,
  head = 0,
  lean = 0,
  symbiote = 0,
  squash = [1, 1],
  ink = 0.022,
  shadow = true,
  shadowColor,
  name = "spidey",
}) => {
  const id = idle(name, frame, fps);
  const boil = boilStep(frame);
  const st = Math.round(Math.max(0, Math.min(1, symbiote)) * 10) / 10;
  const C = st > 0 ? (Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, mixHex(v, DARK[k as keyof typeof BASE], st)])) as typeof BASE) : BASE;
  const sh = (s: string) => ({ ink, boil, seed: `${name}-${s}` });
  const e = EYES[id.blink > 0.5 && eyes !== "wide" ? "squint" : eyes];
  const webs = st < 0.6;

  const P = 0.0008; // painted-on layers sit just above their part
  const BACK = -0.006; // every body outline goes to this depth, behind all the fills
  const body = (zAbs: number, key: string) => ({ ink: ink, inkZ: BACK - zAbs, boil, seed: `${name}-${key}` });
  const web = (pts: Pt[], wdt = 0.008, z = 0.0012) => (webs ? <Ribbon pts={pts} width={wdt} color={C.web} z={z} /> : null);

  const arm = (side: 1 | -1, shoulder: number, elbow: number) => (
    <Joint at={[0.35 * side, 2.035]} rot={shoulder * side} z={0.02} scale={[side, 1]}>
      <InkShape pts={UPPER} fill={C.red} {...body(0.02, `ua${side}`)} />
      <InkShape pts={UPPER_BLUE} fill={C.blue} ink={0} z={P} />
      <InkShape pts={DELT_LIGHT} fill={C.redLight} ink={0} z={P} />
      {/* the inner edge of the arm, drawn only where it passes over the body */}
      <Ribbon pts={smooth([[-0.081, -0.04], [-0.077, -0.2], [-0.062, -0.36]], 1, false)} width={0.011} z={0.0014} />
      {web(smooth([[-0.04, 0.0], [0.03, -0.03], [0.094, -0.02]], 1, false))}
      {web(smooth([[-0.018, -0.16], [0.04, -0.19], [0.09, -0.17]], 1, false))}
      {web(smooth([[-0.011, -0.33], [0.03, -0.35], [0.07, -0.33]], 1, false))}
      {web([[0.038, 0.07], [0.05, -0.2], [0.03, -0.46]])}
      <Joint at={[0, -0.45]} rot={elbow} z={0.004}>
        <InkShape pts={LOWER} fill={C.red} {...body(0.024, `la${side}`)} />
        <InkShape pts={LOWER_BLUE} fill={C.blue} ink={0} z={P} />
        {web([[-0.01, -0.06], [0.074, -0.07]])}
        {web([[-0.055, -0.24], [0.066, -0.24]])}
        {web([[0.025, 0.03], [0.016, -0.38]])}
        <Ribbon pts={[[-0.042, -0.39], [0.046, -0.39]]} width={0.01} z={0.0014} />
        {[-0.03, 0, 0.03].map((x) => (
          <Ribbon key={x} pts={[[x, -0.465], [x, -0.525]]} width={0.007} z={0.0014} />
        ))}
      </Joint>
    </Joint>
  );
  const leg = (side: 1 | -1, hip: number, knee: number) => (
    <Joint at={[0.115 * side, 1.36]} rot={hip * side} z={0.002} scale={[side, 1]}>
      <InkShape pts={THIGH} fill={C.blue} {...body(0.002, `th${side}`)} />
      <InkShape pts={THIGH_LIGHT} fill={C.blueLight} ink={0} z={P} />
      <Joint at={[0, -0.63]} rot={-knee} z={0.004}>
        <InkShape pts={SHIN} fill={C.blue} {...body(0.006, `sh${side}`)} />
        <InkShape pts={BOOT} fill={C.red} ink={0} z={P} />
        <Ribbon pts={[[-0.079, -0.32], [0.089, -0.32]]} width={0.011} z={0.0014} />
        <Ribbon pts={[[-0.075, -0.352], [0.084, -0.352]]} width={0.007} z={0.0014} />
        {web([[-0.062, -0.46], [0.07, -0.45]])}
        {web([[-0.054, -0.58], [0.064, -0.58]])}
        {web([[0.008, -0.36], [0.0, -0.72]])}
      </Joint>
    </Joint>
  );

  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.62} color={shadowColor} /> : null}
      <group position={[0, 1.35, 0]} rotation={[0, 0, (turn * Math.PI) / 180]}>
        <group position={[0, -1.35, 0]} rotation={[0, 0, (lean * Math.PI) / 180]} scale={[squash[0], squash[1] * id.breath, 1]}>
          {leg(-1, legL, kneeL)}
          {leg(1, legR, kneeR)}
          <InkShape pts={TORSO} fill={C.blue} z={0.008} {...body(0.008, "torso")} />
          <InkShape pts={ABS_LIGHT} fill={C.blueLight} ink={0} z={0.008 + P} />
          <InkShape pts={SIDE_SHADE} fill={C.blueShade} shade={0.5} ink={0} z={0.008 + P} />
          <InkShape pts={YOKE} fill={C.red} ink={0} z={0.008 + P * 1.2} />
          <InkShape pts={BELT} fill={C.red} ink={0} z={0.008 + P * 1.2} />
          <InkShape pts={YOKE_SHADE} fill={C.redShade} shade={0.45} ink={0} z={0.008 + P * 1.6} />
          <InkShape pts={PEC_LIGHT} fill={C.redLight} ink={0} z={0.008 + P * 1.6} />
          {/* thin lines where red meets blue */}
          <Ribbon pts={[[0.348, 1.85], [0.068, 1.85], [0.064, 1.515]]} width={0.008} z={0.0102} />
          <Ribbon pts={[[-0.348, 1.85], [-0.068, 1.85], [-0.064, 1.515]]} width={0.008} z={0.0102} />
          <Ribbon pts={[[-0.197, 1.515], [0.197, 1.515]]} width={0.008} z={0.0102} />
          <Ribbon pts={[[-0.213, 1.4], [-0.09, 1.375], [0, 1.31], [0.09, 1.375], [0.213, 1.4]]} width={0.008} z={0.0102} />
          {/* webbing on the red: lines fanning out from the emblem, rings across them */}
          {[-0.27, -0.14, 0, 0.14, 0.27].map((x) => (
            <React.Fragment key={x}>{web([[x * 0.35, 2.2], [x, 1.86]], 0.007, 0.0101)}</React.Fragment>
          ))}
          {[2.12, 2.03, 1.94].map((y, i) => (
            <React.Fragment key={y}>{web(smooth([[-0.17 - i * 0.085, y + 0.02], [0, y - 0.035], [0.17 + i * 0.085, y + 0.02]], 1, false), 0.007, 0.0101)}</React.Fragment>
          ))}
          {[1.78, 1.7, 1.62, 1.55].map((y) => (
            <React.Fragment key={y}>{web([[-0.064, y], [0.064, y]], 0.007, 0.0101)}</React.Fragment>
          ))}
          {web([[0, 1.86], [0, 1.31]], 0.007, 0.0101)}
          {[-0.13, -0.065, 0.065, 0.13].map((x) => (
            <React.Fragment key={x}>{web([[x, 1.515], [x * 0.9, 1.385]], 0.007, 0.0101)}</React.Fragment>
          ))}
          <group position={[0, 2.0, 0.0108]} scale={0.74}>
            <InkShape pts={SPIDER} fill={C.emblem} ink={0} />
            {[-1, 1].map((s) => [0.075, 0.02, -0.035, -0.08].map((y, i) => <Ribbon key={`${s}${i}`} pts={[[0.03 * s, y], [0.12 * s, y + (i < 2 ? 0.07 - i * 0.03 : -0.02 - (i - 2) * 0.04)], [0.17 * s, y + (i < 2 ? 0.02 - i * 0.03 : -0.1 - (i - 2) * 0.03)]]} width={0.017} color={C.emblem} />))}
          </group>
          {arm(-1, armL, foreL)}
          {arm(1, armR, foreR)}
          <Joint at={[0, 2.2]} rot={head + id.tilt} z={0.03} scale={[1.06, 1.06]}>
            <InkShape pts={HEAD} fill={C.red} ink={ink} boil={boil} seed={`${name}-head`} />
            <InkShape pts={HEAD_SHADE} fill={C.redShade} shade={0.45} ink={0} z={P} />
            <InkShape pts={HEAD_LIGHT} fill={C.redLight} ink={0} z={P} />
            {[32, 62, 90, 118, 148, 205, 240, 270, 300, 335].map((a) => {
              const r = (a * Math.PI) / 180;
              return <React.Fragment key={a}>{web([[0, 0.185], [Math.cos(r) * 0.113, 0.2 + Math.sin(r) * 0.185]], 0.0055)}</React.Fragment>;
            })}
            {webs ? [0.05, 0.088].map((rr) => <Ribbon key={rr} pts={ellipse(0, 0.195, rr, rr * 1.4, 18)} closed width={0.0055} color={C.web} z={0.0012} />) : null}
            {[-1, 1].map((s) => (
              <group key={s} position={[0, 0, 0.004]} scale={[s, 1, 1]}>
                <group position={[0.065, 0.235, 0]} rotation={[0, 0, (e.rot * Math.PI) / 180]} scale={[e.sx * eyePop, e.sy * eyePop, 1]}>
                  <group position={[-0.065, -0.235, 0]}>
                    <InkShape pts={EYE} fill={C.eye} ink={0.042} inkColor={C.eyeRim} boil={boil} boilAmp={0.002} seed={`${name}-eye${s}`} />
                  </group>
                </group>
              </group>
            ))}
          </Joint>
        </group>
      </group>
    </group>
  );
};

/** Where his head centre is, above his feet, at scale 1. */
export const SPIDEY_HEAD_Y = 2.41;
