import React from "react";
import { useVideoConfig } from "remotion";
import { Doom, DoomProps } from "../characters/Doom";
import { Sentry, SentryProps } from "../characters/Sentry";
import { VoidShadow, VoidShadowProps } from "../characters/VoidShadow";
import { CastleSet } from "../comic3d/env/CastleSet";
import { Embers } from "../comic3d/env/Embers";
import { InkShape } from "../comic3d/InkShape";
import { Lightning } from "../comic3d/Lightning";
import { ComicPalette } from "../comic3d/palette";
import { Pt, starburst } from "../comic3d/shapes";
import { boilStep, onTwos, srand } from "../comic3d/timing";

export const SENTRY_SCALE = 1.5;
export const SENTRY_FLOAT = 1.6;
export const SENTRY_POS: [number, number, number] = [0, 0, -1.5];
export const SENTRY_HEAD_Y = SENTRY_SCALE * (SENTRY_FLOAT + 2.05);
export const SENTRY_CHEST_Y = SENTRY_SCALE * (SENTRY_FLOAT + 1.35);
export const DOOM_Z = 2.6;

export type PowerStormProps = {
  /** Sample frame (on twos). */
  frame: number;
  position: [number, number, number];
  /** 0..1 size / intensity. */
  power?: number;
  color?: string;
  bolts?: number;
};

/** Power aura + crackling lightning around a character (each bolt lives 4 frames, staggered). */
export const PowerStorm: React.FC<PowerStormProps> = ({ frame, position, power = 1, color = "#FFC81E", bolts = 7 }) => {
  if (power <= 0.02) return null;
  return (
    <group position={position}>
      <group position={[0, 0, -0.12]} scale={power}>
        <InkShape pts={starburst(0, 0.1, 0.95, 1.5, 11, `aura-${frame}`)} fill={color} ink={0.07} shade={0.82} boil={boilStep(frame)} seed="aura" />
        <InkShape pts={starburst(0, 0.1, 0.6, 1.0, 9, `aura2-${frame}`)} fill="#FFF3B0" ink={0} z={0.01} />
      </group>
      {Array.from({ length: bolts }, (_, i) => {
        const life = Math.floor((frame + i * 2) / 4);
        const a = (i / bolts) * Math.PI * 2 + srand(`ba-${i}-${life}`) * 0.5;
        const r = (2.2 + Math.abs(srand(`br-${i}-${life}`)) * 2.2) * power;
        const from: Pt = [Math.cos(a) * 0.75, 0.1 + Math.sin(a) * 0.95];
        const to: Pt = [Math.cos(a) * r * 0.8, 0.1 + Math.sin(a) * r];
        // only bolts pointing down may pass in front of the body, so nothing ever crosses the face
        return <Lightning key={i} from={from} to={to} seed={`bolt-${i}-${life}`} color={color} width={0.1 * Math.max(0.5, power)} z={Math.sin(a) < -0.35 ? 0.12 : -0.06} />;
      })}
    </group>
  );
};

export type BattleWorldProps = {
  /** Raw frame. Characters and effects are sampled on twos (or on ones when `ones` is set). */
  frame: number;
  palette: ComicPalette;
  /** Animate characters on ones for a big action moment. */
  ones?: boolean;
  sentry?: (Partial<SentryProps> & { storm?: number; stormColor?: string }) | null;
  doom?: (Partial<DoomProps> & { mode: "front" | "silhouette" }) | null;
  voids?: Partial<VoidShadowProps>[];
  /** Seed for a lightning fork in the sky behind the towers (omit for none). */
  skyStrike?: string | number;
  /** Extra three.js content for this shot. */
  children?: React.ReactNode;
};

/** The world of this story: castle set + the Sentry, Doom and the Void, each driven by props per shot. */
export const BattleWorld: React.FC<BattleWorldProps> = ({ frame, palette, ones = false, sentry, doom, voids = [], skyStrike, children }) => {
  const { fps } = useVideoConfig();
  const f = ones ? frame : onTwos(frame);
  return (
    <>
      <CastleSet palette={palette} boil={boilStep(frame)} frame={frame} />
      <Embers frame={frame} fps={fps} color={palette.window} />
      {skyStrike !== undefined ? (
        <group position={[0, 0, -33]}>
          <Lightning from={[-7, 30]} to={[-3.5, 6]} seed={`sky-a-${skyStrike}`} color="#D9D4FF" coreColor="#FFFFFF" width={0.5} segments={9} branches={2} />
          <Lightning from={[8, 31]} to={[5.5, 9]} seed={`sky-b-${skyStrike}`} color="#D9D4FF" coreColor="#FFFFFF" width={0.38} segments={8} branches={1} z={0.05} />
        </group>
      ) : null}
      {voids.map((v, i) => (
        <VoidShadow key={i} frame={f} fps={fps} position={[0, 2.2, -3.8]} scale={2.1} name={`void${i}`} {...v} />
      ))}
      {sentry ? (
        <>
          <PowerStorm frame={f} position={[SENTRY_POS[0], SENTRY_SCALE * ((sentry.float ?? SENTRY_FLOAT) + 1.35), SENTRY_POS[2]]} power={sentry.storm ?? 0} color={sentry.stormColor ?? palette.heroA} />
          <Sentry frame={f} fps={fps} position={SENTRY_POS} scale={SENTRY_SCALE} float={SENTRY_FLOAT} shadowColor={palette.shadow} {...sentry} />
        </>
      ) : null}
      {doom?.mode === "silhouette" ? (
        <Doom frame={f} fps={fps} position={[-0.15, -1.62, 3.3]} silhouette shadow={false} ink={0.05} wind={0.3} {...doom} />
      ) : doom?.mode === "front" ? (
        <group position={[0, 0, DOOM_Z]} rotation={[0, Math.PI, 0]}>
          <Doom frame={f} fps={fps} wind={0.25} shadowColor={palette.shadow} {...doom} />
        </group>
      ) : null}
      {children}
    </>
  );
};
