import React from "react";
import { BlobShadow, InkShape, Ribbon } from "../comic3d/InkShape";
import { ellipse, mirror, Pt, rect, smooth, starburst } from "../comic3d/shapes";
import { boilStep } from "../comic3d/timing";
import { idle, Joint } from "./rig";

const C = { cloak: "#1E7A3A", cloakDark: "#145228", tunic: "#2FA24A", tunicShade: "#1F7A36", steel: "#B8BECC", steelShade: "#7E869C", steelDark: "#4E546A", belt: "#6B4A22", gold: "#F2B632", hoodIn: "#0C2E18", socket: "#15131F", glow: "#C8FF4A", glowHot: "#FFFFD8", magic: "#7DFF5A" };

const TUNIC = smooth([[-0.46, 1.8], [-0.2, 1.88], [0.2, 1.88], [0.46, 1.8], [0.42, 1.3], [0.38, 0.72], [0.22, 0.58], [-0.22, 0.58], [-0.38, 0.72], [-0.42, 1.3]], 2);
const TUNIC_SHADE = smooth([[0.1, 1.84], [0.44, 1.78], [0.4, 1.3], [0.36, 0.74], [0.22, 0.62], [0.24, 1.2]], 2);
const BELT = smooth(rect(-0.42, 1.04, 0.42, 1.17), 1);
const LEG_L = smooth([[-0.3, 0.78], [-0.04, 0.78], [-0.05, 0.3], [-0.28, 0.3]], 1);
// an armoured boot seen from the front: the shaft, and the foot pointing at the viewer (a rounded toe box, a steel toe
// cap, a dark sole)
// One armoured leg from under the tunic down to the toe, so the boot never sits on the leg as a separate block.
const BOOT_L = smooth([[-0.3, 0.78], [-0.04, 0.78], [-0.045, 0.36], [-0.03, 0.2], [-0.005, 0.12], [0.0, 0.04], [-0.03, 0.0], [-0.31, 0.0], [-0.34, 0.04], [-0.335, 0.12], [-0.31, 0.2], [-0.295, 0.36]], 1);
const BOOT_SHADE_L = smooth([[-0.12, 0.76], [-0.045, 0.76], [-0.05, 0.36], [-0.035, 0.2], [-0.012, 0.11], [-0.025, 0.045], [-0.12, 0.045], [-0.11, 0.2], [-0.115, 0.36]], 1);
const BOOT_CUFF_L = smooth([[-0.33, 0.43], [-0.015, 0.43], [-0.02, 0.34], [-0.325, 0.34]], 1);
const TOE_L = smooth([[-0.26, 0.15], [-0.09, 0.15], [-0.055, 0.09], [-0.09, 0.05], [-0.26, 0.05], [-0.295, 0.09]], 1);
const SOLE_L: Pt[] = [[-0.335, 0.045], [-0.005, 0.045], [-0.03, 0.0], [-0.31, 0.0]];
const PAULDRON = ellipse(0, 0.02, 0.15, 0.13, 14);
const UPPER = smooth([[-0.11, 0.06], [0.11, 0.06], [0.1, -0.38], [-0.1, -0.38]], 2);
const LOWER = smooth([[-0.1, 0.04], [0.1, 0.04], [0.085, -0.22], [-0.085, -0.22]], 2);
const CUFF = smooth([[-0.13, -0.02], [0.13, -0.02], [0.1, -0.2], [-0.1, -0.2]], 1);
const PALM = smooth([[-0.1, -0.2], [0.1, -0.2], [0.11, -0.36], [-0.11, -0.36]], 1);
const HOOD = smooth([[-0.3, -0.08], [-0.35, 0.28], [-0.22, 0.6], [0, 0.69], [0.22, 0.6], [0.35, 0.28], [0.3, -0.08], [0, -0.14]], 2);
const HOOD_IN = smooth([[-0.23, 0.0], [-0.26, 0.26], [-0.17, 0.5], [0, 0.57], [0.17, 0.5], [0.26, 0.26], [0.23, 0.0], [0, -0.07]], 2);
const MASK = smooth([[-0.185, 0.42], [-0.2, 0.2], [-0.14, 0.03], [0, -0.04], [0.14, 0.03], [0.2, 0.2], [0.185, 0.42], [0, 0.5]], 2);
const MASK_SHADE = smooth([[0.05, 0.0], [0.14, 0.05], [0.2, 0.2], [0.18, 0.4], [0.1, 0.46], [0.13, 0.2]], 2);
const SOCKET_L: Pt[] = [[-0.155, 0.31], [-0.03, 0.26], [-0.035, 0.21], [-0.14, 0.215]];

export type DoomProps = {
  /** Sample time for the animation: pass onTwos(frame). */
  frame: number;
  fps: number;
  position?: [number, number, number];
  scale?: number;
  /** Shoulder / elbow angles in degrees. 0 = arm hanging down, positive = raised outward. */
  armL?: number;
  armR?: number;
  foreL?: number;
  foreR?: number;
  head?: number;
  lean?: number;
  /** 0..1 eye glow. Drive it from the voiceover amplitude when Doom speaks (he has no mouth to sync). */
  eyeGlow?: number;
  /** 0..1 green magic burst around the right hand. */
  magic?: number;
  /** Cloak sway: -1..1 (follow-through value, lagging the body). */
  wind?: number;
  squash?: [number, number];
  /** Draw as a dark back-view silhouette (for foreground over-the-shoulder shots). */
  silhouette?: boolean;
  ink?: number;
  /** Outline colour (e.g. a coloured rim so a silhouette reads against a dark background). */
  inkColor?: string;
  shadow?: boolean;
  shadowColor?: string;
  name?: string;
};

/** Doctor Doom as a rigged 2D card: wide hooded cloak, steel mask and gauntlets. Feet at the origin. */
export const Doom: React.FC<DoomProps> = ({
  frame,
  fps,
  position = [0, 0, 0],
  scale = 1,
  armL = 8,
  armR = 8,
  foreL = 6,
  foreR = 6,
  head = 0,
  lean = 0,
  eyeGlow = 0.6,
  magic = 0,
  wind = 0,
  squash = [1, 1],
  silhouette = false,
  ink = 0.036,
  inkColor,
  shadow = true,
  shadowColor,
  name = "doom",
}) => {
  const id = idle(name, frame, fps);
  const boil = boilStep(frame);
  const w = wind + Math.sin((frame / fps) * Math.PI * 2 * 0.45) * 0.08;
  const sil = "#0A1A12";
  const col = (c: string) => (silhouette ? sil : c);
  const sh = (s: string) => ({ ink, inkColor, boil, seed: `${name}-${s}` });
  const glow = Math.min(1, eyeGlow * (0.8 + 0.2 * id.pulse));

  const cloak: Pt[] = smooth(
    [[-0.5, 1.84], [0.5, 1.84], [0.8 + w * 0.12, 0.95], [0.92 + w * 0.35, 0.04], [0.45 + w * 0.3, 0.12], [0.0 + w * 0.25, 0.03], [-0.45 + w * 0.3, 0.12], [-0.92 + w * 0.35, 0.04], [-0.8 + w * 0.12, 0.95]],
    2,
  );

  const arm = (side: 1 | -1, shoulder: number, elbow: number, withMagic: boolean) => (
    <Joint at={[0.48 * side, 1.72]} rot={shoulder * side} z={0.03}>
      <InkShape pts={UPPER} fill={col(C.steel)} {...sh(`ua${side}`)} />
      {!silhouette ? <Ribbon pts={[[-0.1, -0.2], [0.1, -0.2]]} width={0.014} z={0.003} /> : null}
      <Joint at={[0, -0.35]} rot={elbow * side} z={0.004}>
        {withMagic && magic > 0.02 ? (
          <group position={[0, -0.3, -0.02]} scale={magic}>
            <InkShape pts={starburst(0, 0, 0.26, 0.5, 9, `${name}-mg-${Math.floor(frame / 2)}`)} fill={C.magic} ink={ink} boil={boil} seed={`${name}-mg`} />
            <InkShape pts={starburst(0, 0, 0.14, 0.3, 7, `${name}-mg2-${Math.floor(frame / 2)}`)} fill={C.glowHot} ink={0} z={0.003} />
          </group>
        ) : null}
        <InkShape pts={LOWER} fill={col(C.steel)} {...sh(`la${side}`)} />
        <InkShape pts={CUFF} fill={col(C.steelShade)} z={0.004} {...sh(`cuff${side}`)} />
        <InkShape pts={PALM} fill={col(C.steel)} z={0.008} {...sh(`palm${side}`)} />
        {[-0.075, -0.025, 0.025, 0.075].map((x, i) => (
          <InkShape key={i} pts={smooth(rect(x - 0.022, -0.5 + Math.abs(x) * 0.5, x + 0.022, -0.34), 1)} fill={col(C.steel)} z={0.006} {...sh(`fing${side}${i}`)} />
        ))}
        <InkShape pts={smooth([[0.1 * side, -0.22], [0.17 * side, -0.26], [0.15 * side, -0.36], [0.09 * side, -0.34]], 1)} fill={col(C.steel)} z={0.006} {...sh(`thumb${side}`)} />
      </Joint>
      <InkShape pts={PAULDRON} fill={col(C.steelShade)} z={0.01} {...sh(`pd${side}`)} />
    </Joint>
  );

  return (
    <group position={position} scale={scale}>
      {shadow ? <BlobShadow radius={0.85} color={shadowColor} /> : null}
      <group rotation={[0, 0, (lean * Math.PI) / 180]} scale={[squash[0], squash[1] * id.breath, 1]}>
        <InkShape pts={cloak} fill={col(C.cloak)} z={silhouette ? 0.05 : -0.03} {...sh("cloak")} />
        {[-1, 1].map((s) => (
          <group key={`boot${s}`} scale={[-s, 1, 1]}>
            <InkShape pts={BOOT_L} fill={col(C.steel)} z={0.004} {...sh(`boot${s}`)} />
            {!silhouette ? (
              <>
                <InkShape pts={BOOT_SHADE_L} fill={C.steelShade} ink={0} z={0.0052} />
                <InkShape pts={TOE_L} fill="#E4E8F2" ink={0.012} boil={boil} z={0.0056} seed={`${name}-toe${s}`} />
                <InkShape pts={SOLE_L} fill={C.steelDark} ink={0} z={0.006} />
                <Ribbon pts={[[-0.31, 0.205], [-0.17, 0.185], [-0.03, 0.205]]} width={0.014} z={0.0064} />
                <Ribbon pts={[[-0.3, 0.42], [-0.17, 0.4], [-0.045, 0.42]]} width={0.012} z={0.0064} />
              </>
            ) : null}
          </group>
        ))}
        <InkShape pts={TUNIC} fill={col(C.tunic)} z={0.008} {...sh("tunic")} />
        {!silhouette ? (
          <>
            <InkShape pts={TUNIC_SHADE} fill={C.tunicShade} shade={0.45} ink={0} z={0.01} />
            <Ribbon pts={[[-0.2, 1.0], [-0.27, 0.68]]} width={0.012} z={0.0112} />
            <Ribbon pts={[[0.04, 1.0], [0.02, 0.63]]} width={0.012} z={0.0112} />
            <Ribbon pts={[[0.25, 1.0], [0.31, 0.7]]} width={0.012} z={0.0112} />
            <Ribbon pts={smooth([[-0.32, 1.66], [-0.2, 1.45], [-0.24, 1.25]], 2, false)} width={0.012} z={0.0112} />
            <Ribbon pts={[[-0.62, 1.05], [-0.72, 0.18]]} width={0.016} color={C.cloakDark} z={-0.027} />
            <Ribbon pts={[[0.62, 1.05], [0.72, 0.18]]} width={0.016} color={C.cloakDark} z={-0.027} />
          </>
        ) : null}
        <InkShape pts={BELT} fill={col(C.belt)} z={0.012} {...sh("belt")} />
        <InkShape pts={ellipse(0, 1.105, 0.085, 0.085, 14)} fill={col(C.gold)} z={0.016} {...sh("buckle")} />
        {arm(-1, armL, foreL, false)}
        {arm(1, armR, foreR, true)}
        {!silhouette ? <Ribbon pts={smooth([[-0.3, 1.8], [0, 1.68], [0.3, 1.8]], 2, false)} width={0.03} color={C.gold} z={0.04} /> : null}
        {[-1, 1].map((s) => (
          <InkShape key={s} pts={ellipse(0.31 * s, 1.8, 0.075, 0.075, 12)} fill={col(C.gold)} z={0.044} {...sh(`clasp${s}`)} />
        ))}
        <Joint at={[0, 1.86]} rot={head + id.tilt * 0.6} z={0.05}>
          <InkShape pts={HOOD} fill={col(C.cloak)} z={silhouette ? 0.03 : -0.01} {...sh("hood")} />
          {!silhouette ? (
            <>
              <InkShape pts={HOOD_IN} fill={C.hoodIn} ink={0} z={-0.006} />
              <InkShape pts={MASK} fill={C.steel} z={0} {...sh("mask")} />
              <InkShape pts={MASK_SHADE} fill={C.steelShade} shade={0.45} ink={0} z={0.002} />
              <InkShape pts={smooth([[-0.16, 0.37], [-0.125, 0.41], [-0.1, 0.2], [-0.135, 0.17]], 1)} fill="#E4E8F2" ink={0} z={0.003} />
              <InkShape pts={smooth([[-0.29, 0.28], [-0.2, 0.55], [-0.05, 0.645], [-0.17, 0.5], [-0.23, 0.27]], 2)} fill={C.tunic} ink={0} z={-0.008} />
              <Ribbon pts={smooth([[-0.17, 0.335], [0, 0.295], [0.17, 0.335]], 1, false)} width={0.016} z={0.0075} />
              {[-1, 1].map((s) => (
                <group key={s} scale={[s, 1, 1]}>
                  <InkShape pts={SOCKET_L} fill={C.socket} ink={0.014} boil={boil} z={0.006} seed={`${name}-sock${s}`} />
                  <InkShape pts={ellipse(-0.09, 0.25, 0.03 + 0.02 * glow, 0.016 + 0.012 * glow, 10)} fill={C.glow} ink={0} z={0.009} />
                  <InkShape pts={ellipse(-0.165, 0.4, 0.012, 0.012, 6)} fill={C.steelDark} ink={0} z={0.006} />
                  <InkShape pts={ellipse(-0.15, 0.1, 0.012, 0.012, 6)} fill={C.steelDark} ink={0} z={0.006} />
                </group>
              ))}
              <InkShape pts={[[0, 0.21], [0.03, 0.13], [-0.03, 0.13]]} fill={C.steelShade} ink={0.012} boil={boil} z={0.006} seed={`${name}-nose`} />
              <InkShape pts={rect(-0.075, 0.03, 0.075, 0.09)} fill={C.socket} ink={0.014} boil={boil} z={0.006} seed={`${name}-grille`} />
              {[-0.04, 0, 0.04].map((x) => (
                <Ribbon key={x} pts={[[x, 0.03], [x, 0.09]]} width={0.014} color={C.steel} z={0.009} />
              ))}
            </>
          ) : null}
        </Joint>
      </group>
    </group>
  );
};

export const DOOM_HEAD_Y = 1.86 + 0.25;
export const doomColors = C;
