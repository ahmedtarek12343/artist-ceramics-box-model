import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { mixHex } from "../comic3d/palette";
import { ellipse, mirror, Pt, smooth } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle, Joint } from "./rig";

const BASE = { red: "#E0252B", redShade: "#A8141C", blue: "#1F4FD8", blueShade: "#17389C", web: "#5C0A10", eye: "#FFFFFF", eyeRim: "#0B0A12", emblem: "#0B0A12" };
// the black suit: everything goes to shadow, the emblem turns white
const DARK: typeof BASE = { red: "#17151F", redShade: "#0B0A12", blue: "#1E1B2E", blueShade: "#0B0A12", web: "#2B2840", eye: "#FFFFFF", eyeRim: "#0B0A12", emblem: "#FFFFFF" };

// Normal comic-hero proportions (about six and a half heads tall): broad shoulders, V-shaped torso,
// muscular limbs drawn as solid tapered shapes. Big readable faces come from the camera, not a big head.
const HEAD = smooth([[-0.2, 0.3], [-0.19, 0.42], [-0.1, 0.5], [0.1, 0.5], [0.19, 0.42], [0.2, 0.3], [0.17, 0.14], [0.09, 0.02], [0, -0.01], [-0.09, 0.02], [-0.17, 0.14]], 2);
const HEAD_SHADE = smooth([[0.07, 0.48], [0.18, 0.4], [0.19, 0.28], [0.16, 0.14], [0.08, 0.03], [0.12, 0.16], [0.12, 0.34]], 2);
const NECK = smooth([[-0.085, -0.06], [0.085, -0.06], [0.075, 0.1], [-0.075, 0.1]], 1);
const TORSO = smooth([[-0.47, 1.93], [-0.24, 2.02], [0.24, 2.02], [0.47, 1.93], [0.41, 1.62], [0.28, 1.32], [0.26, 1.12], [-0.26, 1.12], [-0.28, 1.32], [-0.41, 1.62]], 2);
const TORSO_SIDE = smooth([[0.33, 1.7], [0.42, 1.66], [0.36, 1.5], [0.28, 1.32], [0.26, 1.14], [0.15, 1.14], [0.2, 1.4], [0.28, 1.58]], 2);
const TORSO_SHADE = smooth([[0.06, 1.98], [0.2, 1.98], [0.28, 1.68], [0.2, 1.4], [0.14, 1.16], [0.05, 1.16], [0.1, 1.5]], 2);
const HIPS = smooth([[-0.27, 1.3], [0.27, 1.3], [0.27, 1.08], [0.04, 1.02], [-0.04, 1.02], [-0.27, 1.08]], 2);
const UPPER = smooth([[-0.11, 0.09], [0.12, 0.1], [0.135, -0.1], [0.1, -0.42], [-0.085, -0.42], [-0.105, -0.12]], 2);
const ARM_INNER = smooth([[-0.1, -0.08], [-0.03, -0.12], [-0.02, -0.4], [-0.085, -0.4]], 2);
const LOWER = smooth([[-0.09, 0.04], [0.09, 0.04], [0.105, -0.14], [0.075, -0.36], [0.095, -0.46], [0.05, -0.56], [-0.05, -0.56], [-0.09, -0.46], [-0.07, -0.36]], 2);
const THIGH = smooth([[-0.135, 0.09], [0.145, 0.09], [0.14, -0.26], [0.105, -0.57], [-0.09, -0.57], [-0.125, -0.28]], 2);
const SHIN = smooth([[-0.1, 0.04], [0.1, 0.04], [0.12, -0.2], [0.075, -0.5], [0.17, -0.58], [0.16, -0.64], [-0.08, -0.64], [-0.095, -0.3]], 2);
const EYE: Pt[] = smooth([[0.07, 0.03], [0.2, 0.17], [0.38, 0.19], [0.4, 0.0], [0.26, -0.15], [0.09, -0.1]], 2);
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

/** Spider-Man as a rigged 2D card with normal comic-hero proportions. Feet at the origin, about 2.4 units tall. */
export const SpiderMan: React.FC<SpiderManProps> = ({
  frame,
  fps,
  position = [0, 0, 0],
  scale = 1,
  turn = 0,
  eyes = "neutral",
  eyePop = 1,
  armL = 14,
  armR = 14,
  foreL = 10,
  foreR = 10,
  legL = 4,
  legR = 4,
  kneeL = 0,
  kneeR = 0,
  head = 0,
  lean = 0,
  symbiote = 0,
  squash = [1, 1],
  ink = 0.034,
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

  const arm = (side: 1 | -1, shoulder: number, elbow: number) => (
    <Joint at={[0.42 * side, 1.89]} rot={shoulder * side} z={0.02} scale={[side, 1]}>
      <InkShape pts={UPPER} fill={C.red} {...sh(`ua${side}`)} />
      <InkShape pts={ARM_INNER} fill={C.blue} ink={0} z={0.002} />
      <Joint at={[0, -0.4]} rot={elbow} z={0.004}>
        <InkShape pts={LOWER} fill={C.red} {...sh(`la${side}`)} />
        {webs ? (
          <>
            <Ribbon pts={[[-0.095, -0.14], [0.1, -0.14]]} width={0.012} color={C.web} z={0.003} />
            <Ribbon pts={[[-0.075, -0.32], [0.08, -0.32]]} width={0.012} color={C.web} z={0.003} />
          </>
        ) : null}
        {/* no outline on this cap: it hides the seam, so the arm bends as one limb instead of two stacked parts */}
        <InkShape pts={ellipse(0, 0.0, 0.082, 0.075, 12)} fill={C.red} ink={0} z={0.005} />
      </Joint>
    </Joint>
  );
  const leg = (side: 1 | -1, hip: number, knee: number) => (
    <Joint at={[0.14 * side, 1.16]} rot={hip * side} z={0.002} scale={[side, 1]}>
      <InkShape pts={THIGH} fill={C.blue} {...sh(`th${side}`)} />
      <InkShape pts={ellipse(0.03, -0.3, 0.035, 0.13, 10)} fill={C.blueShade} shade={0.5} ink={0} z={0.002} />
      <Joint at={[0, -0.54]} rot={-knee} z={0.004}>
        <InkShape pts={SHIN} fill={C.red} {...sh(`sh${side}`)} />
        <InkShape pts={ellipse(0, 0.02, 0.09, 0.07, 12)} fill={C.blue} ink={0} z={0.005} />
        {webs ? <Ribbon pts={[[-0.095, -0.16], [0.11, -0.16]]} width={0.012} color={C.web} z={0.003} /> : null}
      </Joint>
    </Joint>
  );

  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.6} color={shadowColor} /> : null}
      <group position={[0, 1.25, 0]} rotation={[0, 0, (turn * Math.PI) / 180]}>
        <group position={[0, -1.25, 0]} rotation={[0, 0, (lean * Math.PI) / 180]} scale={[squash[0], squash[1] * id.breath, 1]}>
          {leg(-1, legL, kneeL)}
          {leg(1, legR, kneeR)}
          <InkShape pts={HIPS} fill={C.blue} z={0.006} {...sh("hips")} />
          <InkShape pts={TORSO} fill={C.red} z={0.008} {...sh("torso")} />
          <InkShape pts={TORSO_SIDE} fill={C.blue} ink={0} z={0.0095} />
          <InkShape pts={mirror(TORSO_SIDE)} fill={C.blue} ink={0} z={0.0095} />
          <InkShape pts={TORSO_SHADE} fill={C.redShade} shade={0.45} ink={0} z={0.0105} />
          <Ribbon pts={smooth([[-0.27, 1.3], [0, 1.25], [0.27, 1.3]], 1, false)} width={0.03} color={C.red} z={0.0108} />
          {/* muscle lines: chest, centre line, abs */}
          <Ribbon pts={smooth([[-0.3, 1.74], [-0.15, 1.66], [0, 1.72], [0.15, 1.66], [0.3, 1.74]], 2, false)} width={0.014} color={C.web} z={0.011} />
          <Ribbon pts={[[0, 1.71], [0, 1.3]]} width={0.011} color={C.web} z={0.011} />
          <Ribbon pts={[[-0.13, 1.52], [0.13, 1.52]]} width={0.01} color={C.web} z={0.011} />
          <Ribbon pts={[[-0.12, 1.41], [0.12, 1.41]]} width={0.01} color={C.web} z={0.011} />
          <group position={[0, 1.82, 0.013]} scale={1.15}>
            <InkShape pts={SPIDER} fill={C.emblem} ink={0} />
            {[-1, 1].map((s) => [0.07, 0.01, -0.05].map((y, i) => <Ribbon key={`${s}${i}`} pts={[[0.03 * s, y], [0.1 * s, y + 0.05 - i * 0.03], [0.13 * s, y - 0.02 - i * 0.03]]} width={0.014} color={C.emblem} />))}
          </group>
          {arm(-1, armL, foreL)}
          {arm(1, armR, foreR)}
          <Joint at={[0, 1.99]} rot={head + id.tilt} z={0.03}>
            <InkShape pts={NECK} fill={C.redShade} z={-0.004} {...sh("neck")} />
            <InkShape pts={HEAD} fill={C.red} {...sh("head")} />
            <InkShape pts={HEAD_SHADE} fill={C.redShade} shade={0.45} ink={0} z={0.002} />
            {webs ? (
              <>
                {[25, 60, 90, 120, 155, 205, 240, 270, 300, 335].map((a) => {
                  const r = (a * Math.PI) / 180;
                  return <Ribbon key={a} pts={[[0, 0.22], [Math.cos(r) * 0.185, 0.25 + Math.sin(r) * 0.24]]} width={0.008} color={C.web} z={0.003} />;
                })}
                {[0.09, 0.15].map((rr) => (
                  <Ribbon key={rr} pts={ellipse(0, 0.23, rr, rr * 1.15, 18)} closed width={0.008} color={C.web} z={0.003} />
                ))}
              </>
            ) : null}
            {[-1, 1].map((s) => (
              <group key={s} position={[0.008 * s, 0.25, 0.006]} scale={[s * 0.44, 0.44, 1]}>
                <group position={[0.22, 0.03, 0]} rotation={[0, 0, (e.rot * Math.PI) / 180]} scale={[e.sx * eyePop, e.sy * eyePop, 1]}>
                  <group position={[-0.22, -0.03, 0]}>
                    <InkShape pts={EYE} fill={C.eye} ink={0.075} inkColor={C.eyeRim} boil={boil} seed={`${name}-eye${s}`} />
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
export const SPIDEY_HEAD_Y = 2.24;
