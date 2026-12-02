import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { mixHex } from "../comic3d/palette";
import { ellipse, mirror, Pt, smooth } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle, Joint } from "./rig";

const BASE = { red: "#E0252B", redLight: "#FF6A5C", redShade: "#A8141C", blue: "#1F4FD8", blueLight: "#5C8CFF", blueShade: "#14308C", web: "#4A070C", eye: "#FFFFFF", eyeRim: "#0B0A12", emblem: "#0B0A12" };
// the black suit: everything goes to shadow, the emblem turns white
const DARK: typeof BASE = { red: "#17151F", redLight: "#3A3654", redShade: "#0B0A12", blue: "#1E1B2E", blueLight: "#3A3654", blueShade: "#0B0A12", web: "#2B2840", eye: "#FFFFFF", eyeRim: "#0B0A12", emblem: "#FFFFFF" };

// Athletic comic-hero build, about seven heads tall: small head, wide shoulders, narrow waist, long legs.
// Each part is one solid muscular shape; the suit pattern and highlights are painted on top without outlines.
const HEAD = smooth([[-0.125, 0.2], [-0.12, 0.31], [-0.07, 0.39], [0, 0.41], [0.07, 0.39], [0.12, 0.31], [0.125, 0.2], [0.1, 0.1], [0.05, 0.03], [0, 0.01], [-0.05, 0.03], [-0.1, 0.1]], 2);
const HEAD_SHADE = smooth([[0.05, 0.39], [0.115, 0.31], [0.12, 0.2], [0.095, 0.1], [0.045, 0.035], [0.075, 0.13], [0.08, 0.26]], 2);
const HEAD_LIGHT = smooth([[-0.1, 0.27], [-0.085, 0.34], [-0.04, 0.385], [-0.06, 0.33], [-0.085, 0.27]], 2);
const NECK = smooth([[-0.07, -0.05], [0.07, -0.05], [0.06, 0.08], [-0.06, 0.08]], 1);
const TORSO = smooth([[-0.34, 2.0], [-0.16, 2.08], [0.16, 2.08], [0.34, 2.0], [0.375, 1.82], [0.33, 1.62], [0.24, 1.46], [0.21, 1.34], [0.255, 1.22], [0.2, 1.14], [0, 1.1], [-0.2, 1.14], [-0.255, 1.22], [-0.21, 1.34], [-0.24, 1.46], [-0.33, 1.62], [-0.375, 1.82]], 2);
// red front panel: across the shoulders, narrowing to a point at the belt
const PANEL = smooth([[-0.31, 1.99], [-0.15, 2.065], [0.15, 2.065], [0.31, 1.99], [0.31, 1.8], [0.225, 1.6], [0.13, 1.42], [0.06, 1.27], [0, 1.2], [-0.06, 1.27], [-0.13, 1.42], [-0.225, 1.6], [-0.31, 1.8]], 2);
const PANEL_SHADE = smooth([[0.07, 2.05], [0.3, 1.97], [0.3, 1.8], [0.215, 1.6], [0.125, 1.42], [0.06, 1.29], [0.11, 1.55], [0.17, 1.8]], 2);
const PEC_LIGHT = smooth([[-0.27, 1.9], [-0.12, 1.94], [-0.06, 1.84], [-0.16, 1.76], [-0.27, 1.8]], 2);
const BELT = smooth([[-0.25, 1.27], [-0.07, 1.25], [0, 1.185], [0.07, 1.25], [0.25, 1.27], [0.245, 1.215], [0.08, 1.19], [0, 1.13], [-0.08, 1.19], [-0.245, 1.215]], 1);
const UPPER = smooth([[-0.09, 0.1], [0.03, 0.125], [0.12, 0.07], [0.14, -0.08], [0.115, -0.26], [0.08, -0.45], [-0.07, -0.45], [-0.09, -0.27], [-0.1, -0.1]], 2);
const UPPER_RED = smooth([[-0.09, 0.1], [0.03, 0.125], [0.12, 0.07], [0.14, -0.08], [0.115, -0.26], [0.08, -0.45], [0.012, -0.45], [0.018, -0.22], [-0.04, -0.05]], 2);
const DELT_LIGHT = smooth([[-0.03, 0.085], [0.05, 0.095], [0.1, 0.03], [0.05, -0.02], [-0.02, 0.02]], 2);
const LOWER = smooth([[-0.075, 0.05], [0.08, 0.05], [0.1, -0.1], [0.082, -0.3], [0.062, -0.4], [0.09, -0.46], [0.082, -0.56], [0.0, -0.6], [-0.082, -0.56], [-0.09, -0.46], [-0.058, -0.4], [-0.078, -0.24]], 2);
const THIGH = smooth([[-0.13, 0.1], [0.15, 0.1], [0.175, -0.12], [0.145, -0.38], [0.1, -0.62], [-0.08, -0.62], [-0.1, -0.4], [-0.14, -0.16]], 2);
const THIGH_LIGHT = smooth([[0.04, 0.0], [0.13, -0.06], [0.12, -0.3], [0.07, -0.44], [0.05, -0.2]], 2);
const SHIN = smooth([[-0.085, 0.05], [0.095, 0.05], [0.125, -0.14], [0.1, -0.34], [0.075, -0.5], [0.2, -0.58], [0.22, -0.64], [-0.07, -0.66], [-0.08, -0.5], [-0.092, -0.3]], 2);
const BOOT = smooth([[-0.092, -0.26], [0.115, -0.2], [0.1, -0.34], [0.075, -0.5], [0.2, -0.58], [0.22, -0.64], [-0.07, -0.66], [-0.08, -0.5], [-0.092, -0.34]], 2);
const EYE: Pt[] = smooth([[0.012, 0.195], [0.045, 0.275], [0.108, 0.295], [0.115, 0.225], [0.072, 0.165], [0.028, 0.158]], 2);
const SPIDER: Pt[] = [[0, 0.09], [0.035, 0.04], [0.03, -0.06], [0, -0.1], [-0.03, -0.06], [-0.035, 0.04]];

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

/** Spider-Man as a rigged 2D card with an athletic comic-hero build. Feet at the origin, about 2.5 units tall. */
export const SpiderMan: React.FC<SpiderManProps> = ({
  frame,
  fps,
  position = [0, 0, 0],
  scale = 1,
  turn = 0,
  eyes = "neutral",
  eyePop = 1,
  armL = 11,
  armR = 8,
  foreL = 18,
  foreR = 12,
  legL = 9,
  legR = 11,
  kneeL = 0,
  kneeR = 0,
  head = 0,
  lean = 0,
  symbiote = 0,
  squash = [1, 1],
  ink = 0.03,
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

  const P = 0.0008; // painted-on layers sit just above their part, under its outline
  const arm = (side: 1 | -1, shoulder: number, elbow: number) => (
    <Joint at={[0.385 * side, 1.96]} rot={shoulder * side} z={0.02} scale={[side, 1]}>
      <InkShape pts={UPPER} fill={C.blue} {...sh(`ua${side}`)} />
      <InkShape pts={UPPER_RED} fill={C.red} ink={0} z={P} />
      <InkShape pts={DELT_LIGHT} fill={C.redLight} ink={0} z={P * 1.5} />
      {webs ? (
        <>
          <Ribbon pts={smooth([[-0.05, 0.02], [0.04, -0.02], [0.13, 0.0]], 1, false)} width={0.009} color={C.web} z={0.0012} />
          <Ribbon pts={smooth([[0.0, -0.14], [0.07, -0.17], [0.13, -0.15]], 1, false)} width={0.009} color={C.web} z={0.0012} />
          <Ribbon pts={[[0.06, 0.11], [0.085, -0.44]]} width={0.009} color={C.web} z={0.0012} />
        </>
      ) : null}
      <Joint at={[0, -0.43]} rot={elbow} z={0.004}>
        <InkShape pts={LOWER} fill={C.red} {...sh(`la${side}`)} />
        {webs ? (
          <>
            <Ribbon pts={[[-0.078, -0.12], [0.095, -0.12]]} width={0.009} color={C.web} z={0.0012} />
            <Ribbon pts={[[-0.075, -0.27], [0.085, -0.27]]} width={0.009} color={C.web} z={0.0012} />
            <Ribbon pts={[[0.0, 0.04], [0.0, -0.4]]} width={0.009} color={C.web} z={0.0012} />
          </>
        ) : null}
        {/* fist: wrist band and knuckles */}
        <Ribbon pts={[[-0.058, -0.4], [0.062, -0.4]]} width={0.014} z={0.0012} />
        {[-0.042, 0, 0.042].map((x) => (
          <Ribbon key={x} pts={[[x, -0.5], [x, -0.585]]} width={0.01} z={0.0012} />
        ))}
        {/* no outline on this cap: it hides the seam, so the arm bends as one limb */}
        <InkShape pts={ellipse(0, 0.0, 0.068, 0.065, 12)} fill={C.red} ink={0} z={0.005} />
      </Joint>
    </Joint>
  );
  const leg = (side: 1 | -1, hip: number, knee: number) => (
    <Joint at={[0.13 * side, 1.26]} rot={hip * side} z={0.002} scale={[side, 1]}>
      <InkShape pts={THIGH} fill={C.blue} {...sh(`th${side}`)} />
      <InkShape pts={THIGH_LIGHT} fill={C.blueLight} ink={0} z={P} />
      <Joint at={[0, -0.58]} rot={-knee} z={0.004}>
        <InkShape pts={SHIN} fill={C.blue} {...sh(`sh${side}`)} />
        <InkShape pts={BOOT} fill={C.red} ink={0} z={P} />
        <Ribbon pts={[[-0.092, -0.26], [0.115, -0.2]]} width={0.014} z={0.0012} />
        {webs ? (
          <>
            <Ribbon pts={[[-0.085, -0.4], [0.09, -0.38]]} width={0.009} color={C.web} z={0.0012} />
            <Ribbon pts={[[0.01, -0.24], [0.0, -0.64]]} width={0.009} color={C.web} z={0.0012} />
          </>
        ) : null}
        <InkShape pts={ellipse(0, 0.02, 0.085, 0.07, 12)} fill={C.blue} ink={0} z={0.005} />
      </Joint>
    </Joint>
  );

  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.62} color={shadowColor} /> : null}
      <group position={[0, 1.3, 0]} rotation={[0, 0, (turn * Math.PI) / 180]}>
        <group position={[0, -1.3, 0]} rotation={[0, 0, (lean * Math.PI) / 180]} scale={[squash[0], squash[1] * id.breath, 1]}>
          {leg(-1, legL, kneeL)}
          {leg(1, legR, kneeR)}
          <InkShape pts={TORSO} fill={C.blue} z={0.008} {...sh("torso")} />
          <InkShape pts={PANEL} fill={C.red} ink={0} z={0.008 + P} />
          <InkShape pts={PANEL_SHADE} fill={C.redShade} shade={0.45} ink={0} z={0.008 + P * 1.3} />
          <InkShape pts={PEC_LIGHT} fill={C.redLight} ink={0} z={0.008 + P * 1.3} />
          <InkShape pts={BELT} fill={C.red} ink={0} z={0.008 + P} />
          {/* the edge of the red panel, chest and ab definition */}
          <Ribbon pts={smooth([[0.31, 1.8], [0.225, 1.6], [0.13, 1.42], [0.06, 1.27], [0, 1.2], [-0.06, 1.27], [-0.13, 1.42], [-0.225, 1.6], [-0.31, 1.8]], 2, false)} width={0.014} z={0.0105} />
          <Ribbon pts={smooth([[-0.27, 1.77], [-0.14, 1.72], [0, 1.77], [0.14, 1.72], [0.27, 1.77]], 2, false)} width={0.013} z={0.0105} />
          {webs ? (
            <>
              {[-0.16, 0, 0.16].map((x) => (
                <Ribbon key={x} pts={[[x * 1.3, 2.05], [x, 1.75], [x * 0.45, 1.3]]} width={0.008} color={C.web} z={0.0102} />
              ))}
              {[1.94, 1.84, 1.62, 1.5, 1.38].map((y, i) => (
                <Ribbon key={y} pts={smooth([[-0.3 + i * 0.045, y + 0.02], [0, y - 0.03], [0.3 - i * 0.045, y + 0.02]], 1, false)} width={0.008} color={C.web} z={0.0102} />
              ))}
            </>
          ) : null}
          <group position={[0, 1.87, 0.011]} scale={0.9}>
            <InkShape pts={SPIDER} fill={C.emblem} ink={0} />
            {[-1, 1].map((s) => [0.07, 0.01, -0.05].map((y, i) => <Ribbon key={`${s}${i}`} pts={[[0.03 * s, y], [0.1 * s, y + 0.05 - i * 0.03], [0.13 * s, y - 0.02 - i * 0.03]]} width={0.014} color={C.emblem} />))}
          </group>
          {arm(-1, armL, foreL)}
          {arm(1, armR, foreR)}
          <Joint at={[0, 2.06]} rot={head + id.tilt} z={0.03} scale={[1.12, 1.12]}>
            <InkShape pts={NECK} fill={C.redShade} z={-0.004} {...sh("neck")} />
            <InkShape pts={HEAD} fill={C.red} {...sh("head")} />
            <InkShape pts={HEAD_SHADE} fill={C.redShade} shade={0.45} ink={0} z={P} />
            <InkShape pts={HEAD_LIGHT} fill={C.redLight} ink={0} z={P} />
            {webs ? (
              <>
                {[30, 62, 90, 118, 150, 205, 240, 270, 300, 335].map((a) => {
                  const r = (a * Math.PI) / 180;
                  return <Ribbon key={a} pts={[[0, 0.19], [Math.cos(r) * 0.118, 0.21 + Math.sin(r) * 0.195]]} width={0.006} color={C.web} z={0.0012} />;
                })}
                {[0.055, 0.095].map((rr) => (
                  <Ribbon key={rr} pts={ellipse(0, 0.2, rr, rr * 1.35, 18)} closed width={0.006} color={C.web} z={0.0012} />
                ))}
              </>
            ) : null}
            {[-1, 1].map((s) => (
              <group key={s} position={[0, 0, 0.004]} scale={[s, 1, 1]}>
                <group position={[0.065, 0.225, 0]} rotation={[0, 0, (e.rot * Math.PI) / 180]} scale={[e.sx * eyePop, e.sy * eyePop, 1]}>
                  <group position={[-0.065, -0.225, 0]}>
                    <InkShape pts={EYE} fill={C.eye} ink={0.028} inkColor={C.eyeRim} boil={boil} boilAmp={0.002} seed={`${name}-eye${s}`} />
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
export const SPIDEY_HEAD_Y = 2.3;
