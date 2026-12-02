import React from "react";
import { AbsoluteFill, random, spring, useVideoConfig } from "remotion";
import { InkShape } from "../comic3d/InkShape";
import { starburst } from "../comic3d/shapes";
import { smooth01 } from "../comic3d/timing";

export type BurstProps = {
  /** Sample frame (on twos) and fps. */
  frame: number;
  fps: number;
  /** Frame the burst pops. */
  start: number;
  at: [number, number, number];
  size?: number;
  color?: string;
  core?: string;
  /** Frames it lives before shrinking away. */
  life?: number;
  spikes?: number;
  squashY?: number;
};

/** A comic explosion / impact burst in the 3D world: pops with a spring, crackles, then shrinks away. */
export const Burst: React.FC<BurstProps> = ({ frame, fps, start, at, size = 1, color = "#FFC81E", core = "#FFFFFF", life = 14, spikes = 11, squashY = 1 }) => {
  const f = frame - start;
  if (f < 0 || f > life) return null;
  const s = spring({ frame: f, fps, config: { damping: 9, stiffness: 240, mass: 0.5 } }) * (1 - smooth01((f - life + 5) / 5));
  const k = Math.max(0.001, s * size);
  return (
    <group position={at} scale={[k, k * squashY, 1]}>
      <InkShape pts={starburst(0, 0, 0.75, 1.45, spikes, `burst-${start}-${frame}`)} fill={color} ink={0.07} seed={`burst-${start}`} />
      <InkShape pts={starburst(0, 0, 0.4, 0.85, spikes - 2, `burstc-${start}-${frame}`)} fill={core} ink={0} z={0.01} />
    </group>
  );
};

export type VoidCreepProps = {
  /** 0..1: shadow tendrils creeping in from the frame edges. */
  progress?: number;
  /** 0..1: one huge tendril whipping across the frame (0 = not started, 1 = gone). */
  swipe?: number;
  /** Change every few frames so the tendrils writhe. */
  seed?: number | string;
  color?: string;
  rim?: string;
};

/** 2D overlay: the Void's tendrils reaching in from the edges of the screen, and a whip across it. */
export const VoidCreep: React.FC<VoidCreepProps> = ({ progress = 0, swipe = 0, seed = 0, color = "#07050F", rim = "#6A3FD0" }) => {
  const { width: w, height: h } = useVideoConfig();
  const tendrils = [
    { from: [0, h * 0.18], dir: [1, 0.25] },
    { from: [w, h * 0.3], dir: [-1, 0.2] },
    { from: [0, h * 0.62], dir: [1, -0.15] },
    { from: [w, h * 0.72], dir: [-1, -0.25] },
    { from: [w * 0.25, h], dir: [0.2, -1] },
    { from: [w * 0.8, 0], dir: [-0.25, 1] },
  ];
  const path = (x0: number, y0: number, dx: number, dy: number, len: number, i: number) => {
    const wob = (k: number) => (random(`vc-${i}-${k}-${seed}`) - 0.5) * 90;
    const nx = -dy;
    const ny = dx;
    const p = (t: number, o: number) => `${x0 + dx * len * t + nx * o},${y0 + dy * len * t + ny * o}`;
    return `M${p(0, 0)} Q${p(0.3, wob(1))} ${p(0.55, wob(2))} T${p(1, wob(3))}`;
  };
  const sw = swipe > 0 && swipe < 1;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={w} height={h}>
        {progress > 0.01
          ? tendrils.map((t, i) => {
              const d = path(t.from[0], t.from[1], t.dir[0], t.dir[1], w * 0.55 * progress * (0.7 + 0.5 * random(`vcl-${i}`)), i);
              return (
                <g key={i} fill="none" strokeLinecap="round">
                  <path d={d} stroke={rim} strokeWidth={84} />
                  <path d={d} stroke={color} strokeWidth={62} />
                </g>
              );
            })
          : null}
        {sw ? (
          <g fill="none" strokeLinecap="round" strokeDasharray={`${w * 1.1} ${w * 4}`} strokeDashoffset={w * 1.1 - swipe * w * 2.6}>
            <path d={`M${-w * 0.1},${h * 0.2} Q${w * 0.5},${h * 0.5} ${w * 1.1},${h * 0.36}`} stroke={rim} strokeWidth={230} />
            <path d={`M${-w * 0.1},${h * 0.2} Q${w * 0.5},${h * 0.5} ${w * 1.1},${h * 0.36}`} stroke={color} strokeWidth={196} />
          </g>
        ) : null}
      </svg>
    </AbsoluteFill>
  );
};
