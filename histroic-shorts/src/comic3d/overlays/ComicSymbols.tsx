import React from "react";
import { random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { INK, RED_ACCENT } from "../palette";
import { boilStep } from "../timing";

type SymProps = { x: number; y: number; start: number; size?: number; color?: string };

const usePop = (start: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { frame, s: frame < start ? 0 : spring({ frame: frame - start, fps, config: { damping: 8, stiffness: 240, mass: 0.5 } }) };
};

/** Short radiating strokes: surprise / shock. */
export const ShockLines: React.FC<SymProps & { count?: number; from?: number; to?: number }> = ({ x, y, start, size = 180, color = "#FFFFFF", count = 7, from = -160, to = -20 }) => {
  const { frame, s } = usePop(start);
  if (s === 0) return null;
  const b = boilStep(frame);
  return (
    <svg style={{ position: "absolute", left: x - size, top: y - size, overflow: "visible" }} width={size * 2} height={size * 2}>
      {Array.from({ length: count }, (_, i) => {
        const a = ((from + ((to - from) * i) / (count - 1) + (random(`sl-${i}-${b}`) - 0.5) * 6) * Math.PI) / 180;
        const r0 = size * 0.55;
        const r1 = size * (0.55 + 0.4 * s * (i % 2 === 0 ? 1 : 0.7));
        const p = { x1: size + Math.cos(a) * r0, y1: size + Math.sin(a) * r0, x2: size + Math.cos(a) * r1, y2: size + Math.sin(a) * r1 };
        return (
          <g key={i} strokeLinecap="round">
            <line {...p} stroke={INK} strokeWidth={size * 0.13} />
            <line {...p} stroke={color} strokeWidth={size * 0.07} />
          </g>
        );
      })}
    </svg>
  );
};

/** The classic four-pronged anger vein. */
export const AngerVein: React.FC<SymProps> = ({ x, y, start, size = 90, color = RED_ACCENT }) => {
  const { frame, s } = usePop(start);
  if (s === 0) return null;
  const throb = 1 + 0.08 * Math.sin((Math.floor(frame / 2) * 2) / 3);
  const d = "M-0.15,-0.9 Q-0.2,-0.2 -0.9,-0.15 M0.15,-0.9 Q0.2,-0.2 0.9,-0.15 M-0.9,0.15 Q-0.2,0.2 -0.15,0.9 M0.9,0.15 Q0.2,0.2 0.15,0.9";
  return (
    <svg style={{ position: "absolute", left: x - size, top: y - size, overflow: "visible" }} width={size * 2} height={size * 2} viewBox="-1 -1 2 2">
      <g transform={`scale(${s * throb}) rotate(12)`} fill="none" strokeLinecap="round">
        <path d={d} stroke={INK} strokeWidth={0.32} />
        <path d={d} stroke={color} strokeWidth={0.17} />
      </g>
    </svg>
  );
};

/** A sweat drop that pops in and slides down. */
export const SweatDrop: React.FC<SymProps> = ({ x, y, start, size = 60, color = "#9FE3FF" }) => {
  const { frame, s } = usePop(start);
  if (s === 0) return null;
  const slide = Math.min(40, (frame - start) * 1.2);
  return (
    <svg style={{ position: "absolute", left: x - size, top: y - size + slide, overflow: "visible" }} width={size * 2} height={size * 2} viewBox="-1 -1 2 2">
      <path d="M0,-0.9 C0.5,-0.2 0.6,0.1 0.6,0.35 A0.6,0.6 0 1 1 -0.6,0.35 C-0.6,0.1 -0.5,-0.2 0,-0.9 Z" transform={`scale(${s})`} fill={color} stroke={INK} strokeWidth={0.16} strokeLinejoin="round" />
    </svg>
  );
};
