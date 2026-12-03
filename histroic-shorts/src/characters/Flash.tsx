import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { mixHex } from "../comic3d/palette";
import { ellipse, mirror, Pt, smooth } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle, Joint } from "./rig";
import { LEAN_BODY as B } from "./SpiderMan";

const SKIN = "#F2C29A";
const SKIN_SHADE = "#D9A078";
type Cols = { suit: string; shade: string; trim: string; trimShade: string; disc: string; bolt: string; eye: string; skin: string; skinShade: string };
const FLASH: Cols = { suit: "#DC2A2E", shade: "#A8181E", trim: "#FFD23C", trimShade: "#D9A51E", disc: "#FFFFFF", bolt: "#FFD23C", eye: "#FFFFFF", skin: SKIN, skinShade: SKIN_SHADE };
const REVERSE: Cols = { suit: "#F2C230", shade: "#C4961A", trim: "#C8202A", trimShade: "#96141C", disc: "#14101A", bolt: "#E0252B", eye: "#FF3B3B", skin: SKIN, skinShade: SKIN_SHADE };
const STONE = "#9AA0B4";

const JAW: Pt[] = smooth([[-0.118, 0.205], [-0.062, 0.222], [0, 0.196], [0.062, 0.222], [0.118, 0.205], [0.112, 0.115], [0.062, 0.048], [0, 0.03], [-0.062, 0.048], [-0.112, 0.115]], 1);
const JAW_SHADE: Pt[] = smooth([[0.062, 0.215], [0.116, 0.2], [0.11, 0.115], [0.06, 0.05], [0.012, 0.034], [0.07, 0.11]], 1);
const LENS: Pt[] = smooth([[0.024, 0.258], [0.06, 0.298], [0.126, 0.288], [0.104, 0.244], [0.058, 0.232]], 1);
const WING: Pt[] = [[0.148, 0.3], [0.232, 0.41], [0.204, 0.325], [0.24, 0.31], [0.165, 0.245]];
const BOLT: Pt[] = [[0.022, 0.078], [-0.04, -0.008], [-0.006, -0.008], [-0.034, -0.082], [0.044, 0.012], [0.008, 0.012]];

export type FlashEyes = "neutral" | "angry" | "wide" | "happy" | "shut";
export type FlashMouth = "flat" | "smirk" | "open" | "grit" | "frown";
const EYES: Record<FlashEyes, { sx: number; sy: number; rot: number }> = {
  neutral: { sx: 1, sy: 1, rot: 0 },
  angry: { sx: 1.05, sy: 0.7, rot: -8 },
  wide: { sx: 1.15, sy: 1.5, rot: 4 },
  happy: { sx: 1, sy: 0.75, rot: 6 },
  shut: { sx: 1, sy: 0.14, rot: 0 },
};

export type FlashProps = {
  /** Sample time for the animation: pass onTwos(frame). */
  frame: number;
  fps: number;
  position?: [number, number, number];
  scale?: number;
  /** "reverse" = the Reverse-Flash (yellow suit, red eyes). */
  variant?: "flash" | "reverse";
  eyes?: FlashEyes;
  eyePop?: number;
  mouth?: FlashMouth;
  armL?: number;
  armR?: number;
  foreL?: number;
  foreR?: number;
  legL?: number;
  legR?: number;
  kneeL?: number;
  kneeR?: number;
  head?: number;
  lean?: number;
  /** 0..1: turned to stone (his speed stolen). */
  stone?: number;
  /** Draw the whole figure in one flat colour with no details: an after-image. */
  mono?: string;
  squash?: [number, number];
  ink?: number;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

/** A frontal run cycle for this rig. `ph` is the cycle angle in radians. Spread into the props. */
export const flashRun = (ph: number, amount = 1) => {
  const a = Math.sin(ph);
  const up = (x: number) => Math.max(0, x);
  return {
    legL: 5 + 16 * up(a) * amount,
    kneeL: -74 * up(a) * amount,
    legR: 5 + 16 * up(-a) * amount,
    kneeR: -74 * up(-a) * amount,
    armL: 24 - 26 * a * amount,
    foreL: 84 * amount + 6,
    armR: 24 + 26 * a * amount,
    foreR: 84 * amount + 6,
    lean: 2.5 * a * amount,
  };
};

/** The Flash (or the Reverse-Flash) as a rigged card in the same lean flat style as Spider-Man. Feet at the origin, about 2.5 units tall. */
export const Flash: React.FC<FlashProps> = ({ frame, fps, position = [0, 0, 0], scale = 1, variant = "flash", eyes = "neutral", eyePop = 1, mouth = "flat", armL = 6, armR = 6, foreL = 5, foreR = 5, legL = 4, legR = 4, kneeL = 0, kneeR = 0, head = 0, lean = 0, stone = 0, mono, squash = [1, 1], ink = 0.013, shadow = true, shadowColor, name = variant }) => {
  const id = idle(name, frame, fps);
  const boil = boilStep(frame);
  const base = variant === "reverse" ? REVERSE : FLASH;
  const st = Math.round(Math.max(0, Math.min(1, stone)) * 10) / 10;
  const C = (mono ? Object.fromEntries(Object.keys(base).map((k) => [k, mono])) : st > 0 ? Object.fromEntries(Object.entries(base).map(([k, v]) => [k, mixHex(v, k === "shade" || k === "trimShade" || k === "skinShade" ? "#6E7488" : STONE, st)])) : base) as Cols;
  const detail = !mono;
  const P = 0.0008;
  const BACK = -0.016;
  const body = (zAbs: number, key: string) => ({ ink: mono ? 0 : ink, inkZ: BACK - zAbs, boil, boilAmp: 0.003, seed: `${name}-${key}` });
  const INKC = "#14101A";
  const e = EYES[id.blink > 0.5 && eyes !== "wide" && st < 0.5 ? "shut" : eyes];

  const arm = (side: 1 | -1, shoulder: number, elbow: number) => (
    <Joint at={[0.272 * side, 1.905]} rot={shoulder * side} z={0.02} scale={[side, 1]}>
      <InkShape pts={B.UPPER} fill={C.suit} {...body(0.02, `ua${side}`)} />
      {detail ? <InkShape pts={B.UPPER_SHADE} fill={C.shade} shade={0.75} ink={0} z={P} /> : null}
      <Joint at={[0, -0.41]} rot={elbow} z={0.004}>
        <InkShape pts={B.LOWER} fill={C.suit} {...body(0.024, `la${side}`)} />
        {detail ? <Ribbon pts={[[-0.046, -0.1], [-0.012, -0.14], [0.014, -0.09], [0.054, -0.13]]} width={0.02} color={C.trim} z={0.0014} /> : null}
        <InkShape pts={B.THUMB} fill={C.suit} {...body(0.024, `tb${side}`)} />
        <InkShape pts={B.HAND} fill={C.suit} z={0.0004} {...body(0.0244, `hd${side}`)} />
        {detail ? <Ribbon pts={[[-0.029, -0.375], [0.033, -0.375]]} width={0.006} color={INKC} z={0.0016} /> : null}
      </Joint>
    </Joint>
  );
  const leg = (side: 1 | -1, hip: number, knee: number) => (
    <Joint at={[0.086 * side, 1.24]} rot={hip * side} z={0.002} scale={[side, 1]}>
      <InkShape pts={B.THIGH} fill={C.suit} {...body(0.002, `th${side}`)} />
      {detail ? <InkShape pts={B.THIGH_SHADE} fill={C.shade} shade={0.75} ink={0} z={P} /> : null}
      <Joint at={[0, -0.56]} rot={-knee} z={0.004}>
        <InkShape pts={B.SHIN} fill={C.suit} {...body(0.006, `sh${side}`)} />
        <InkShape pts={B.BOOT} fill={C.trim} ink={0} z={P} />
        {detail ? <Ribbon pts={[[-0.057, -0.24], [-0.02, -0.19], [0.02, -0.25], [0.07, -0.2]]} width={0.012} color={C.trim} z={0.0014} /> : null}
      </Joint>
    </Joint>
  );
  const mouthShape = () => {
    const y = 0.105;
    switch (mouth) {
      case "smirk":
        return <Ribbon pts={smooth([[-0.04, y - 0.004], [0, y - 0.01], [0.05, y + 0.016]], 1, false)} width={0.01} color={INKC} z={0.004} />;
      case "frown":
        return <Ribbon pts={smooth([[-0.042, y - 0.012], [0, y + 0.006], [0.042, y - 0.012]], 1, false)} width={0.01} color={INKC} z={0.004} />;
      case "open":
        return (
          <group position={[0, y - 0.006, 0.004]}>
            <InkShape pts={ellipse(0, 0, 0.04, 0.034, 14)} fill="#5A1426" ink={0.007} seed={`${name}-mo`} />
            <InkShape pts={ellipse(0, -0.016, 0.024, 0.013, 10)} fill="#F0708A" ink={0} z={0.001} />
          </group>
        );
      case "grit":
        return (
          <group position={[0, y, 0.004]}>
            <InkShape pts={smooth([[-0.05, 0.02], [0.05, 0.02], [0.054, -0.02], [-0.054, -0.02]], 1)} fill="#FFFFFF" ink={0.007} seed={`${name}-mg`} />
            {[-0.025, 0, 0.025].map((x) => (
              <Ribbon key={x} pts={[[x, 0.018], [x, -0.018]]} width={0.005} color={INKC} z={0.001} />
            ))}
            <Ribbon pts={[[-0.05, 0], [0.05, 0]]} width={0.005} color={INKC} z={0.001} />
          </group>
        );
      default:
        return <Ribbon pts={[[-0.038, y], [0.038, y + 0.003]]} width={0.01} color={INKC} z={0.004} />;
    }
  };

  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.5} color={shadowColor} /> : null}
      <group rotation={[0, 0, (lean * Math.PI) / 180]} scale={[squash[0], squash[1] * (st > 0.5 ? 1 : id.breath), 1]}>
        {leg(-1, legL, kneeL)}
        {leg(1, legR, kneeR)}
        <InkShape pts={B.TORSO} fill={C.suit} z={0.008} {...body(0.008, "torso")} />
        {detail ? (
          <>
            <InkShape pts={B.SIDE_SHADE} fill={C.shade} shade={0.75} ink={0} z={0.008 + P} />
            <Ribbon pts={[[-0.15, 1.345], [-0.07, 1.3], [-0.02, 1.34], [0.04, 1.285], [0.09, 1.33], [0.15, 1.345]]} width={0.02} color={C.trim} z={0.0102} />
            <Ribbon pts={smooth([[-0.19, 1.76], [-0.095, 1.72], [0, 1.74], [0.095, 1.72], [0.19, 1.76]], 2, false)} width={0.006} color={C.shade} z={0.0102} />
            <group position={[0, 1.83, 0.0108]} scale={1.05}>
              <InkShape pts={ellipse(0, 0, 0.098, 0.098, 22)} fill={C.disc} ink={0.008} seed={`${name}-disc`} />
              <InkShape pts={BOLT} fill={C.bolt} ink={variant === "reverse" ? 0 : 0.006} z={0.001} seed={`${name}-bolt`} />
            </group>
          </>
        ) : null}
        {arm(-1, armL, foreL)}
        {arm(1, armR, foreR)}
        <Joint at={[0, 2.05]} rot={head + (st > 0.5 ? 0 : id.tilt)} z={0.03}>
          <InkShape pts={B.NECK} fill={C.suit} z={-0.012} {...body(0.018, "neck")} />
          {[WING, mirror(WING)].map((p, i) => (
            <InkShape key={i} pts={p} fill={C.trim} z={-0.002} {...body(0.028, `wing${i}`)} />
          ))}
          <InkShape pts={B.HEAD} fill={C.suit} ink={mono ? 0 : ink} boil={boil} boilAmp={0.003} seed={`${name}-head`} />
          {detail ? (
            <>
              <InkShape pts={B.HEAD_SHADE} fill={C.shade} shade={0.75} ink={0} z={P} />
              <InkShape pts={JAW} fill={C.skin} ink={0.007} z={P * 2} seed={`${name}-jaw`} />
              <InkShape pts={JAW_SHADE} fill={C.skinShade} shade={0.8} ink={0} z={P * 3} />
              {[-1, 1].map((s) => (
                <group key={s} position={[0, 0, 0.004]} scale={[s, 1, 1]}>
                  <group position={[0.075, 0.265, 0]} rotation={[0, 0, (e.rot * Math.PI) / 180]} scale={[e.sx * eyePop, e.sy * eyePop, 1]}>
                    <group position={[-0.075, -0.265, 0]}>
                      <InkShape pts={LENS} fill={C.eye} ink={0.009} seed={`${name}-ln${s}`} />
                    </group>
                  </group>
                </group>
              ))}
              <Ribbon pts={[[0.004, 0.19], [0.014, 0.158], [-0.004, 0.152]]} width={0.007} color={INKC} z={0.004} />
              {mouthShape()}
            </>
          ) : null}
        </Joint>
      </group>
    </group>
  );
};
