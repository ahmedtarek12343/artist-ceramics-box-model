import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { INK } from "../comic3d/palette";
import { ellipse, Pt, smooth } from "../comic3d/shapes";
import { Joint } from "./rig";
import { HAND } from "./Witch";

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
const BLUE_D = "#1E3A86";
const NAVY = "#182A5E";
const SKIN = "#E9B892";
const SKIN_D = "#C98E6C";
const HAIR = "#17151F";
const GREY = "#B9BECC";
const BELT = "#6A4428";
const GOLD = "#F0B93A";
const SPELL = "#FFB03C";
const HS = 1.32;
const headT = { position: [0, 2.12 * (1 - HS), 0] as [number, number, number], scale: [HS * 1.14, HS * 0.84, 1] as [number, number, number] };

const TUNIC = smooth([[-0.36, 2.1], [-0.14, 2.2], [0.14, 2.2], [0.36, 2.1], [0.4, 1.4], [0.47, 0.82], [0.08, 0.92], [0, 1.02], [-0.08, 0.92], [-0.47, 0.82], [-0.4, 1.4]], 1);
const FACE = smooth([[-0.16, 2.42], [-0.165, 2.6], [-0.1, 2.74], [0, 2.78], [0.1, 2.74], [0.165, 2.6], [0.16, 2.42], [0.1, 2.2], [0, 2.13], [-0.1, 2.2]], 2);
const SLEEVE: Pt[] = [[-0.1, 0.05], [0.1, 0.05], [0.1, -0.5], [-0.09, -0.5]];
const BRACER: Pt[] = [[-0.095, -0.44], [0.105, -0.44], [0.085, -0.84], [-0.075, -0.84]];

/** Doctor Strange: blue tunic, belts, the Eye of Agamotto and the red Cloak of Levitation. Front-view card. */
export const Strange: React.FC<StrangeProps> = ({ position = [0, 0, 0], scale = 1, armL = 10, armR = 10, glow = 0, wind = 0, spin = 0, ink = 0.03, boil = 0, shadow = true, shadowColor, name = "strange" }) => {
  let n = 0;
  const z = () => (n += 1) * 0.002;
  const body = (pts: Pt[], fill: string, key: string) => <InkShape key={key} pts={pts} fill={fill} ink={ink} inkZ={-0.03 - n * 0.002} z={z()} boil={boil} seed={`${name}-${key}`} />;
  const det = (pts: Pt[], fill: string, key: string, line = 0) => <InkShape key={key} pts={pts} fill={fill} ink={line} z={z()} boil={boil} seed={`${name}-${key}`} />;
  const line = (pts: Pt[], w: number, key: string, c = INK) => <Ribbon key={key} pts={pts} width={w} color={c} z={z()} boil={boil} boilAmp={0.004} seed={`${name}-${key}`} />;
  const s = wind * 0.14;
  const arm = (sign: number, deg: number, key: string) => (
    <Joint key={key} at={[sign * 0.4, 2.0]} rot={sign * deg} z={z()}>
      <InkShape pts={SLEEVE} fill={BLUE} ink={ink} boil={boil} seed={`${name}-${key}`} />
      <InkShape pts={BRACER} fill={NAVY} ink={ink} z={0.002} boil={boil} seed={`${name}-${key}b`} />
      {[-0.54, -0.64, -0.74].map((y) => (
        <Ribbon key={y} pts={[[-0.085, y], [0.095, y - 0.03]]} width={0.016} color={BELT} z={0.004} />
      ))}
      <group scale={[sign, 1, 1]}>
      <InkShape pts={HAND} fill={SKIN} ink={ink * 0.8} z={-0.001} boil={boil} seed={`${name}-${key}h`} />
      <Ribbon pts={[[-0.02, -1.01], [-0.02, -1.12]]} width={0.012} z={0.0005} />
      <Ribbon pts={[[0.035, -1.01], [0.035, -1.12]]} width={0.012} z={0.0005} />
      </group>
      {glow > 0.05 ? (
        <group position={[0, -1.0, 0.03]} rotation={[0, 0, spin * 0.25 * sign]} scale={glow}>
          <Ribbon pts={ellipse(0, 0, 0.3, 0.3, 22)} closed width={0.035} color={SPELL} seed={`${key}c1`} />
          <Ribbon pts={ellipse(0, 0, 0.2, 0.2, 16)} closed width={0.018} color="#FFE9A8" seed={`${key}c2`} />
          <Ribbon pts={[[0.3, 0], [0, 0.3], [-0.3, 0], [0, -0.3]]} closed width={0.022} color={SPELL} seed={`${key}c3`} />
          <Ribbon pts={[[0.21, 0.21], [-0.21, 0.21], [-0.21, -0.21], [0.21, -0.21]]} closed width={0.022} color={SPELL} seed={`${key}c4`} />
        </group>
      ) : null}
    </Joint>
  );
  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.8} color={shadowColor} /> : null}
      {/* the Cloak of Levitation, behind everything, with its tall collar */}
      {body(smooth([[-0.5, 2.16], [0.5, 2.16], [0.82 + s, 1.25], [1.0 + s * 2, 0.12], [0.66 + s * 2, 0.26], [0.36 + s, 0.06], [0.02 + s, 0.22], [-0.3 + s, 0.06], [-0.62 + s * 2, 0.24], [-0.98 + s * 2, 0.1], [-0.82 + s, 1.25]], 1), RED, "cloak")}
      {det(smooth([[-0.34, 1.9], [0.34, 1.9], [0.5 + s, 0.4], [0.02 + s, 0.3], [-0.5 + s, 0.4]], 1), RED_D, "cloakin")}
      {[-0.72, 0.72].map((x) => line([[x * 0.75, 1.7], [x + s * 1.5, 0.35]], 0.016, `cf${x}`, RED_D))}
      {[-1, 1].map((sd) => body([[sd * 0.2, 2.12], [sd * 0.34, 2.5], [sd * 0.66, 2.98], [sd * 0.6, 2.4], [sd * 0.5, 2.02]], RED, `collar${sd}`))}
      {[-1, 1].map((sd) => det([[sd * 0.24, 2.14], [sd * 0.36, 2.48], [sd * 0.58, 2.8], [sd * 0.5, 2.3], [sd * 0.4, 2.08]], RED_D, `collin${sd}`))}
      {arm(-1, armL, "al")}
      {/* legs and boots */}
      {[-1, 1].map((sd) => body([[sd * 0.05, 1.05], [sd * 0.33, 1.05], [sd * 0.3, 0.3], [sd * 0.1, 0.3]], NAVY, `leg${sd}`))}
      {[-1, 1].map((sd) => body(smooth([[sd * 0.08, 0.42], [sd * 0.32, 0.42], [sd * 0.34, 0.08], [sd * 0.4, 0.0], [sd * 0.06, 0.0]], 1), "#3A2618", `boot${sd}`))}
      {/* tunic, wrapped and split at the front */}
      {body(TUNIC, BLUE, "tunic")}
      {det(smooth([[0.16, 2.12], [0.35, 2.08], [0.39, 1.4], [0.45, 0.86], [0.2, 0.92], [0.24, 1.5]], 1), BLUE_D, "tunicsh")}
      {det([[-0.13, 2.2], [0.13, 2.2], [0.02, 1.86]], "#C9D2EA", "shirt")}
      {line([[-0.15, 2.2], [0.04, 1.86], [0.1, 1.5]], 0.02, "wrap1")}
      {line([[0.15, 2.2], [0.03, 1.9]], 0.02, "wrap2")}
      {line([[0, 1.02], [0.02, 1.28]], 0.016, "split")}
      {/* belts */}
      {det([[-0.41, 1.5], [0.41, 1.5], [0.42, 1.3], [-0.42, 1.3]], BELT, "belt", ink * 0.7)}
      {det([[-0.42, 1.38], [0.42, 1.2], [0.43, 1.12], [-0.43, 1.3]], "#4A2E1A", "belt2", ink * 0.6)}
      {det([[-0.07, 1.47], [0.07, 1.47], [0.07, 1.33], [-0.07, 1.33]], GOLD, "buckle", ink * 0.6)}
      {/* cloak clasps over the shoulders */}
      {[-1, 1].map((sd) => body(smooth([[sd * 0.16, 2.2], [sd * 0.5, 2.14], [sd * 0.54, 1.86], [sd * 0.34, 1.72], [sd * 0.24, 1.9]], 1), RED, `clasp${sd}`))}
      {[-1, 1].map((sd) => det(ellipse(sd * 0.32, 1.86, 0.05, 0.05, 10), GOLD, `pin${sd}`, ink * 0.5))}
      {/* the Eye of Agamotto */}
      {line([[-0.26, 2.06], [0, 1.74], [0.26, 2.06]], 0.016, "cord", "#3A2618")}
      {det(smooth([[-0.13, 1.72], [0, 1.82], [0.13, 1.72], [0, 1.62]], 1), GOLD, "eye", ink * 0.7)}
      {det(ellipse(0, 1.72, 0.045 + 0.015 * glow, 0.045 + 0.015 * glow, 10), glow > 0.3 ? "#9CFF6A" : "#2FA24A", "eyegem")}
      {arm(1, armR, "ar")}
      <group {...headT}>
        {/* hair behind, face, then the swept-back top with grey temples */}
        {body(smooth([[-0.19, 2.36], [-0.2, 2.62], [-0.13, 2.82], [0, 2.9], [0.13, 2.82], [0.2, 2.62], [0.19, 2.36]], 2), HAIR, "hairback")}
        {det(FACE, SKIN, "face", ink * 0.7)}
        {det(smooth([[0.08, 2.72], [0.16, 2.6], [0.155, 2.42], [0.095, 2.21], [0.04, 2.16], [0.09, 2.34], [0.11, 2.56]], 1), SKIN_D, "facesh")}
        {det(smooth([[-0.175, 2.6], [-0.15, 2.78], [-0.04, 2.9], [0.1, 2.88], [0.18, 2.74], [0.175, 2.58], [0.11, 2.7], [0.0, 2.72], [-0.06, 2.66], [-0.13, 2.68]], 1), HAIR, "hairtop", ink * 0.6)}
        {line([[-0.02, 2.84], [0.07, 2.76]], 0.012, "strand", "#3A3648")}
        {[-1, 1].map((sd) => det(smooth([[sd * 0.175, 2.6], [sd * 0.12, 2.68], [sd * 0.13, 2.5], [sd * 0.172, 2.46]], 1), GREY, `temple${sd}`, ink * 0.4))}
        {[-1, 1].map((sd) => det(ellipse(sd * 0.075, 2.5, 0.033, 0.022, 12), "#FFFFFF", `ew${sd}`, ink * 0.5))}
        {[-1, 1].map((sd) => det(ellipse(sd * 0.075, 2.5, 0.016, 0.02, 10), "#3A6FA8", `ei${sd}`))}
        {[-1, 1].map((sd) => line([[sd * 0.025, 2.545], [sd * 0.08, 2.575], [sd * 0.135, 2.555]], 0.026, `brow${sd}`, HAIR))}
        {line([[0.012, 2.47], [0.028, 2.39], [0.0, 2.375]], 0.013, "nose")}
        {/* the goatee: moustache, soul patch and chin */}
        {det(smooth([[-0.085, 2.3], [-0.05, 2.345], [0, 2.335], [0.05, 2.345], [0.085, 2.3], [0.04, 2.315], [0, 2.305], [-0.04, 2.315]], 1), HAIR, "tache", ink * 0.3)}
        {line([[-0.04, 2.285], [0.04, 2.285]], 0.012, "mouth", "#7A3A30")}
        {det(smooth([[-0.085, 2.3], [-0.07, 2.2], [-0.03, 2.15], [0, 2.14], [0.03, 2.15], [0.07, 2.2], [0.085, 2.3], [0.055, 2.25], [0.03, 2.265], [0, 2.24], [-0.03, 2.265], [-0.055, 2.25]], 1), HAIR, "goatee", ink * 0.3)}
        {line([[-0.02, 2.19], [0.02, 2.19]], 0.01, "chingrey", GREY)}
      </group>
    </group>
  );
};
