import React from "react";
import { random, spring } from "remotion";
import { CALM } from "../comic3d/timing";

/** A joint: children rotate around this point (shoulder, elbow, neck), so limbs swing instead of sliding. */
export const Joint: React.FC<{ at: [number, number]; rot?: number; z?: number; scale?: [number, number]; children: React.ReactNode }> = ({ at, rot = 0, z = 0, scale, children }) => (
  <group position={[at[0], at[1], z]} rotation={[0, 0, (rot * Math.PI) / 180]} scale={scale ? [scale[0], scale[1], 1] : undefined}>
    {children}
  </group>
);

export type Idle = {
  /** Body scaleY (scale from the feet). */
  breath: number;
  /** 0 = eyes open, 1 = closed. */
  blink: number;
  /** Head tilt in degrees from weight shifts. */
  tilt: number;
  /** 0..1 slow pulse for masked characters' eye glow. */
  pulse: number;
};

/** Always-on idle life: breathing, random blinks every 2-5 s, small head tilts. Deterministic per character name. */
export const idle = (name: string, frame: number, fps: number): Idle => {
  const t = frame / fps;
  const phase = random(`breath-${name}`) * Math.PI * 2;
  const breath = 1 + 0.012 * Math.sin(t * Math.PI * 2 * 0.33 + phase);
  // blinks
  let blink = 0;
  let bt = 0.6 + random(`blink0-${name}`) * 1.5;
  for (let n = 0; n < 60 && bt <= t + 0.2; n++) {
    const f = frame - Math.round(bt * fps);
    if (f >= 0 && f < 4) blink = [0.5, 1, 1, 0.5][Math.floor(f)]; // (a fight is drawn between the frames too)
    bt += 2 + random(`blink-${name}-${n}`) * 3;
  }
  // weight shifts: a new small head tilt every 3-6 s, eased with a calm spring
  let tilt = 0;
  let wt = 0;
  let prev = 0;
  for (let n = 0; n < 40 && wt <= t; n++) {
    const target = (random(`tilt-${name}-${n}`) * 2 - 1) * 3.5;
    const s = spring({ frame: frame - Math.round(wt * fps), fps, config: CALM });
    tilt = prev + (target - prev) * s;
    prev = target;
    wt += 3 + random(`shift-${name}-${n}`) * 3;
  }
  const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.9 + phase);
  return { breath, blink, tilt, pulse };
};

/** Rhubarb mouth shapes A-H plus X (rest). */
export type MouthShape = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";
export type MouthCue = { start: number; end: number; value: MouthShape };

/** Pick the mouth shape for this frame from Rhubarb cues, never switching faster than every 2 frames. */
export const mouthAt = (cues: MouthCue[] | undefined, frame: number, fps: number, offsetFrames = 0): MouthShape => {
  if (!cues || cues.length === 0) return "X";
  const f = Math.floor((frame - offsetFrames) / 2) * 2; // hold >= 2 frames
  const t = f / fps;
  const cue = cues.find((c) => c.start <= t && t < c.end);
  return cue ? cue.value : "X";
};

export type Expression = "neutral" | "angry" | "shocked" | "smug" | "sad" | "scheming" | "laughing";
