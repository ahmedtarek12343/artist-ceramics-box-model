import React from "react";
import { AbsoluteFill, random, useVideoConfig } from "remotion";

export type SpeedLinesProps = {
  /** Focus point, 0..1 of the frame. */
  cx?: number;
  cy?: number;
  count?: number;
  color?: string;
  /** Radius (px) around the focus that stays clear. */
  inner?: number;
  /** Change to redraw the lines (pass onTwos(frame)). */
  seed?: string | number;
  opacity?: number;
  /** Max wedge width in degrees. */
  thickness?: number;
};

/** Radial comic speed lines converging on a focus point. Put behind a reveal or a fast move. */
export const SpeedLines: React.FC<SpeedLinesProps> = ({ cx = 0.5, cy = 0.5, count = 46, color = "#0B0A12", inner = 380, seed = 0, opacity = 1, thickness = 2.2 }) => {
  const { width, height } = useVideoConfig();
  const x = cx * width;
  const y = cy * height;
  const R = Math.hypot(width, height);
  return (
    <AbsoluteFill style={{ opacity, pointerEvents: "none" }}>
      <svg width={width} height={height}>
        {Array.from({ length: count }, (_, i) => {
          const a = ((i + random(`${seed}-a-${i}`) * 0.8) / count) * Math.PI * 2;
          const w = ((0.4 + random(`${seed}-w-${i}`) * thickness) * Math.PI) / 180;
          const r0 = inner * (0.85 + random(`${seed}-r-${i}`) * 0.7);
          const p = (ang: number, r: number) => `${x + Math.cos(ang) * r},${y + Math.sin(ang) * r}`;
          return <polygon key={i} points={`${p(a, r0)} ${p(a - w, R)} ${p(a + w, R)}`} fill={color} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};
