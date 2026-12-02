import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { mixHex } from "../comic3d/palette";
import { clipLine, ellipse, mirror, Pt, smooth } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle, Joint } from "./rig";

const BASE = { red: "#E2403C", redLight: "#F0635A", redShade: "#B02A2C", blue: "#5E9FD0", blueLight: "#86BDE4", blueShade: "#3F78AE", web: "#14101A", eye: "#FFF6C8", eyeRim: "#0B0A12", emblem: "#0B0A12" };
// the black suit: everything goes to shadow, the emblem turns white
const DARK: typeof BASE = { red: "#1B1924", redLight: "#2E2B40", redShade: "#0D0C14", blue: "#232033", blueLight: "#34304A", blueShade: "#0D0C14", web: "#34304A", eye: "#FFFFFF", eyeRim: "#0B0A12", emblem: "#FFFFFF" };

// A lean, natural figure in a flat animated-series style: slim neck, sloped shoulders, thin arms,
// tapered legs. The whole body shares ONE thin outline (every part's ink sits behind all the fills),
// so there are no lines at the joints. Shading is one flat darker tone per colour.
const HEAD = smooth([[-0.16, 0.24], [-0.155, 0.34], [-0.1, 0.42], [0, 0.445], [0.1, 0.42], [0.155, 0.34], [0.16, 0.24], [0.125, 0.12], [0.065, 0.04], [0, 0.02], [-0.065, 0.04], [-0.125, 0.12]], 2);
const HEAD_SHADE = smooth([[0.075, 0.425], [0.15, 0.34], [0.155, 0.24], [0.12, 0.12], [0.06, 0.045], [0.0, 0.03], [0.07, 0.1], [0.11, 0.24], [0.1, 0.36]], 2);
const NECK = smooth([[-0.062, -0.06], [0.062, -0.06], [0.055, 0.1], [-0.055, 0.1]], 1);
const TORSO = smooth([[-0.06, 2.06], [0.06, 2.06], [0.12, 2.02], [0.26, 1.965], [0.305, 1.9], [0.285, 1.76], [0.225, 1.6], [0.155, 1.44], [0.145, 1.36], [0.168, 1.26], [0.16, 1.18], [0.085, 1.13], [0, 1.12], [-0.085, 1.13], [-0.16, 1.18], [-0.168, 1.26], [-0.145, 1.36], [-0.155, 1.44], [-0.225, 1.6], [-0.285, 1.76], [-0.305, 1.9], [-0.26, 1.965], [-0.12, 2.02]], 2);
// red: across the shoulders, narrowing down the front to the belt
const PANEL = smooth([[-0.06, 2.06], [0.06, 2.06], [0.12, 2.02], [0.26, 1.965], [0.305, 1.9], [0.3, 1.84], [0.19, 1.74], [0.12, 1.58], [0.082, 1.42], [0.086, 1.36], [-0.086, 1.36], [-0.082, 1.42], [-0.12, 1.58], [-0.19, 1.74], [-0.3, 1.84], [-0.305, 1.9], [-0.26, 1.965], [-0.12, 2.02]], 1);
const PANEL_SHADE = smooth([[0.1, 2.03], [0.255, 1.96], [0.3, 1.9], [0.295, 1.845], [0.185, 1.74], [0.115, 1.58], [0.08, 1.42], [0.082, 1.37], [0.035, 1.37], [0.05, 1.6], [0.12, 1.8]], 1);
const SIDE_SHADE = smooth([[0.19, 1.72], [0.28, 1.77], [0.225, 1.6], [0.156, 1.44], [0.147, 1.37], [0.09, 1.37], [0.087, 1.44], [0.125, 1.58]], 1);
const BELT: Pt[] = [[-0.148, 1.365], [0.148, 1.365], [0.168, 1.27], [0.085, 1.24], [0, 1.2], [-0.085, 1.24], [-0.168, 1.27]];
const UPPER = smooth([[-0.05, 0.02], [0.0, 0.05], [0.05, 0.03], [0.07, -0.05], [0.062, -0.25], [0.05, -0.43], [-0.042, -0.43], [-0.048, -0.25], [-0.056, -0.08]], 2);
const CAP = smooth([[-0.05, 0.02], [0.0, 0.05], [0.05, 0.03], [0.07, -0.05], [0.069, -0.15], [0.0, -0.1], [-0.055, -0.055]], 1);
const UPPER_SHADE = smooth([[-0.055, -0.07], [-0.012, -0.105], [-0.006, -0.43], [-0.042, -0.43], [-0.048, -0.25]], 1);
const LOWER = smooth([[-0.043, 0.03], [0.048, 0.03], [0.056, -0.08], [0.046, -0.26], [0.033, -0.38], [-0.029, -0.38], [-0.045, -0.2]], 2);
const GLOVE = smooth([[-0.046, -0.16], [0.053, -0.14], [0.046, -0.26], [0.033, -0.38], [-0.029, -0.38], [-0.044, -0.24]], 1);
const HAND = smooth([[-0.03, -0.36], [0.034, -0.36], [0.052, -0.42], [0.056, -0.5], [0.046, -0.575], [0.02, -0.61], [-0.012, -0.605], [-0.036, -0.56], [-0.044, -0.47]], 2);
const THUMB = smooth([[-0.022, -0.39], [-0.058, -0.425], [-0.072, -0.485], [-0.058, -0.515], [-0.04, -0.49], [-0.03, -0.44]], 2);
const THIGH = smooth([[-0.078, 0.08], [0.088, 0.1], [0.098, -0.05], [0.088, -0.3], [0.065, -0.58], [-0.046, -0.58], [-0.06, -0.3], [-0.082, -0.06]], 2);
const THIGH_SHADE = smooth([[-0.08, -0.04], [-0.028, -0.08], [-0.01, -0.57], [-0.046, -0.58], [-0.06, -0.3]], 1);
const SHIN = smooth([[-0.05, 0.04], [0.062, 0.04], [0.076, -0.1], [0.066, -0.3], [0.04, -0.52], [0.045, -0.58], [0.13, -0.63], [0.125, -0.67], [-0.035, -0.67], [-0.04, -0.58], [-0.036, -0.52], [-0.055, -0.28], [-0.061, -0.1]], 2);
const BOOT = smooth([[-0.057, -0.24], [0.07, -0.22], [0.066, -0.3], [0.04, -0.52], [0.045, -0.58], [0.13, -0.63], [0.125, -0.67], [-0.035, -0.67], [-0.04, -0.58], [-0.036, -0.52], [-0.055, -0.3]], 1);
const EYE_OUT: Pt[] = smooth([[0.02, 0.19], [0.046, 0.3], [0.14, 0.345], [0.15, 0.25], [0.098, 0.168], [0.04, 0.15]], 1);
const EYE_IN: Pt[] = smooth([[0.04, 0.192], [0.062, 0.256], [0.122, 0.288], [0.13, 0.238], [0.092, 0.184], [0.05, 0.17]], 1);

// Web lines are clipped to the shape they are drawn on, so none of them pokes past the outline.
const shrink = (pts: Pt[], cx: number, cy: number, k: number): Pt[] => pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
const PANEL_IN = shrink(PANEL, 0, 1.72, 0.975);
const HEAD_IN = shrink(HEAD, 0, 0.235, 0.955);
const TORSO_WEBS: Pt[][] = [
  ...[-0.19, -0.095, 0, 0.095, 0.19].map((x) => clipLine([[x * 0.5, 2.05], [x, 1.8], [x * 0.4, 1.37]], PANEL_IN)),
  ...[1.98, 1.9, 1.82, 1.66, 1.56, 1.46].map((y, i) => clipLine(smooth([[-0.26 + i * 0.034, y + 0.015], [0, y - 0.025], [0.26 - i * 0.034, y + 0.015]], 1, false), PANEL_IN)),
].filter((l) => l.length > 2);
const HEAD_WEBS: Pt[][] = [28, 58, 90, 122, 152, 205, 240, 270, 300, 335]
  .map((a) => {
    const r = (a * Math.PI) / 180;
    return clipLine([[0, 0.19], [Math.cos(r) * 0.17, 0.225 + Math.sin(r) * 0.235]], HEAD_IN);
  })
  .filter((l) => l.length > 2);
// a small shadow under the chin; the neck itself is the same red as the suit
const CHIN_SHADOW = smooth([[-0.056, 0.085], [0.056, 0.085], [0.052, 0.0], [0, -0.03], [-0.052, 0.0]], 1);

/** The shared lean body, for other heroes drawn in the same style. */
export const LEAN_BODY = { HEAD, HEAD_SHADE, NECK, TORSO, SIDE_SHADE, BELT, UPPER, UPPER_SHADE, LOWER, GLOVE, HAND, THUMB, THIGH, THIGH_SHADE, SHIN, BOOT };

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

/** Spider-Man as a rigged 2D card: lean build, flat animated-series look, one thin continuous outline. Feet at the origin, about 2.5 units tall. */
export const SpiderMan: React.FC<SpiderManProps> = ({
  frame,
  fps,
  position = [0, 0, 0],
  scale = 1,
  turn = 0,
  eyes = "neutral",
  eyePop = 1,
  armL = 6,
  armR = 6,
  foreL = 5,
  foreR = 5,
  legL = 4,
  legR = 4,
  kneeL = 0,
  kneeR = 0,
  head = 0,
  lean = 0,
  symbiote = 0,
  squash = [1, 1],
  ink = 0.012,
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
  const body = (zAbs: number, key: string) => ({ ink: ink, inkZ: BACK - zAbs, boil, boilAmp: 0.003, seed: `${name}-${key}` });
  const web = (pts: Pt[], wdt = 0.0045, z = 0.0012) => (webs ? <Ribbon pts={pts} width={wdt} color={C.web} z={z} /> : null);

  const arm = (side: 1 | -1, shoulder: number, elbow: number) => (
    <Joint at={[0.272 * side, 1.905]} rot={shoulder * side} z={0.02} scale={[side, 1]}>
      <InkShape pts={UPPER} fill={C.blue} {...body(0.02, `ua${side}`)} />
      <InkShape pts={UPPER_SHADE} fill={C.blueShade} shade={0.75} ink={0} z={P} />
      <InkShape pts={CAP} fill={C.red} ink={0} z={P * 1.2} />
      {/* the inner edge of the arm, drawn only where it passes over the body */}
      <Ribbon pts={smooth([[-0.056, -0.05], [-0.05, -0.22], [-0.044, -0.36]], 1, false)} width={0.008} z={0.0014} />
      {web([[-0.045, -0.02], [0.02, -0.04], [0.068, -0.07]])}
      {web([[0.008, 0.045], [0.02, -0.11]])}
      <Ribbon pts={smooth([[-0.055, -0.055], [0.0, -0.1], [0.069, -0.15]], 1, false)} width={0.006} z={0.0014} />
      <Joint at={[0, -0.41]} rot={elbow} z={0.004}>
        <InkShape pts={LOWER} fill={C.blue} {...body(0.024, `la${side}`)} />
        <InkShape pts={GLOVE} fill={C.red} ink={0} z={P} />
        <InkShape pts={THUMB} fill={C.red} {...body(0.024, `tb${side}`)} />
        <InkShape pts={HAND} fill={C.red} z={0.0004} {...body(0.0244, `hd${side}`)} />
        <Ribbon pts={[[-0.046, -0.16], [0.053, -0.14]]} width={0.007} z={0.0014} />
        {web([[-0.042, -0.26], [0.046, -0.25]])}
        {web([[0.006, -0.15], [0.002, -0.36]])}
        {/* wrist, thumb edge and finger lines */}
        <Ribbon pts={[[-0.029, -0.375], [0.033, -0.375]]} width={0.006} z={0.0016} />
        <Ribbon pts={smooth([[-0.026, -0.4], [-0.034, -0.45], [-0.04, -0.5]], 1, false)} width={0.006} z={0.0016} />
        {[-0.012, 0.012, 0.034].map((x, i) => (
          <Ribbon key={x} pts={[[x, -0.5 + i * 0.004], [x + 0.004, -0.595 + Math.abs(i - 1) * 0.012]]} width={0.005} z={0.0016} />
        ))}
      </Joint>
    </Joint>
  );
  const leg = (side: 1 | -1, hip: number, knee: number) => (
    <Joint at={[0.086 * side, 1.24]} rot={hip * side} z={0.002} scale={[side, 1]}>
      <InkShape pts={THIGH} fill={C.blue} {...body(0.002, `th${side}`)} />
      <InkShape pts={THIGH_SHADE} fill={C.blueShade} shade={0.75} ink={0} z={P} />
      <Joint at={[0, -0.56]} rot={-knee} z={0.004}>
        <InkShape pts={SHIN} fill={C.blue} {...body(0.006, `sh${side}`)} />
        <InkShape pts={BOOT} fill={C.red} ink={0} z={P} />
        <Ribbon pts={[[-0.057, -0.24], [0.07, -0.22]]} width={0.007} z={0.0014} />
        {web([[-0.048, -0.36], [0.058, -0.35]])}
        {web([[-0.038, -0.5], [0.042, -0.5]])}
        {web([[0.008, -0.23], [0.002, -0.66]])}
      </Joint>
    </Joint>
  );

  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.5} color={shadowColor} /> : null}
      <group position={[0, 1.3, 0]} rotation={[0, 0, (turn * Math.PI) / 180]}>
        <group position={[0, -1.3, 0]} rotation={[0, 0, (lean * Math.PI) / 180]} scale={[squash[0], squash[1] * id.breath, 1]}>
          {leg(-1, legL, kneeL)}
          {leg(1, legR, kneeR)}
          <InkShape pts={TORSO} fill={C.blue} z={0.008} {...body(0.008, "torso")} />
          <InkShape pts={SIDE_SHADE} fill={C.blueShade} shade={0.75} ink={0} z={0.008 + P} />
          <InkShape pts={PANEL} fill={C.red} ink={0} z={0.008 + P * 1.2} />
          <InkShape pts={BELT} fill={C.red} ink={0} z={0.008 + P * 1.2} />
          <InkShape pts={PANEL_SHADE} fill={C.redShade} shade={0.75} ink={0} z={0.008 + P * 1.6} />
          {/* thin lines where red meets blue */}
          <Ribbon pts={smooth([[0.3, 1.84], [0.19, 1.74], [0.12, 1.58], [0.082, 1.42], [0.086, 1.365]], 1, false)} width={0.007} z={0.0102} />
          <Ribbon pts={smooth([[-0.3, 1.84], [-0.19, 1.74], [-0.12, 1.58], [-0.082, 1.42], [-0.086, 1.365]], 1, false)} width={0.007} z={0.0102} />
          <Ribbon pts={[[-0.148, 1.365], [0.148, 1.365]]} width={0.007} z={0.0102} />
          <Ribbon pts={[[-0.168, 1.27], [-0.085, 1.24], [0, 1.2], [0.085, 1.24], [0.168, 1.27]]} width={0.007} z={0.0102} />
          {/* chest line and webbing */}
          <Ribbon pts={smooth([[-0.19, 1.76], [-0.095, 1.72], [0, 1.75], [0.095, 1.72], [0.19, 1.76]], 2, false)} width={0.006} z={0.0102} />
          {TORSO_WEBS.map((l, i) => (
            <React.Fragment key={i}>{web(l, 0.0045, 0.0101)}</React.Fragment>
          ))}
          <group position={[0, 1.79, 0.0108]}>
            <InkShape pts={ellipse(0, 0, 0.03, 0.036, 12)} fill={C.emblem} ink={0} />
            {[-1, 1].map((s) => [0.02, 0.0, -0.02].map((y, i) => <Ribbon key={`${s}${i}`} pts={[[0.02 * s, y], [0.05 * s, y + 0.02 - i * 0.02], [0.062 * s, y - 0.005 - i * 0.02]]} width={0.008} color={C.emblem} />))}
          </group>
          {arm(-1, armL, foreL)}
          {arm(1, armR, foreR)}
          <Joint at={[0, 2.05]} rot={head + id.tilt} z={0.03}>
            <InkShape pts={NECK} fill={C.red} z={-0.012} {...body(0.018, "neck")} />
            <InkShape pts={CHIN_SHADOW} fill={C.redShade} shade={0.75} ink={0} z={-0.012 + P} />
            <InkShape pts={HEAD} fill={C.red} ink={ink} boil={boil} boilAmp={0.003} seed={`${name}-head`} />
            <InkShape pts={HEAD_SHADE} fill={C.redShade} shade={0.75} ink={0} z={P} />
            {HEAD_WEBS.map((l, i) => (
              <React.Fragment key={i}>{web(l)}</React.Fragment>
            ))}
            {webs ? [0.06, 0.11].map((rr) => <Ribbon key={rr} pts={ellipse(0, 0.2, rr, rr * 1.3, 18)} closed width={0.0045} color={C.web} z={0.0012} />) : null}
            {[-1, 1].map((s) => (
              <group key={s} position={[0, 0, 0.004]} scale={[s, 1, 1]}>
                <group position={[0.085, 0.245, 0]} rotation={[0, 0, (e.rot * Math.PI) / 180]} scale={[e.sx * eyePop, e.sy * eyePop, 1]}>
                  <group position={[-0.085, -0.245, 0]}>
                    <InkShape pts={EYE_OUT} fill={C.eyeRim} ink={0} />
                    <InkShape pts={EYE_IN} fill={C.eye} ink={0} z={0.001} />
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
export const SPIDEY_HEAD_Y = 2.28;
