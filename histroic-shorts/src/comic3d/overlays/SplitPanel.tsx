import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../palette";

export type SplitPanelProps = {
  /** Content of the upper-left panel and the lower-right panel (each fills the whole frame). */
  top: React.ReactNode;
  bottom: React.ReactNode;
  /** Frame the panels slide in. */
  start: number;
  /** Height of the split on the left and right edges, 0..1. */
  leftY?: number;
  rightY?: number;
  /** White gutter width in px. */
  border?: number;
  /** Shift each panel's content so its subject sits inside the panel (px). */
  topShift?: number;
  bottomShift?: number;
  /** Draw the white comic frame around the whole picture (default true). */
  frame?: boolean;
  /** What shows while the panels slide in (default ink). Pass "transparent" to keep the shot underneath on screen. */
  background?: string;
  /** Use this frame instead of the current one (for stills). */
  at?: number;
};

/** Diagonal split panels with a thick white gutter for face-offs. Panels slide in from opposite sides. */
export const SplitPanel: React.FC<SplitPanelProps> = ({ top, bottom, start, leftY = 0.6, rightY = 0.4, border = 30, topShift = 0, bottomShift = 0, frame: outer = true, background = INK, at }) => {
  const live = useCurrentFrame();
  const frame = at ?? live;
  const { fps, width, height } = useVideoConfig();
  const cfg = { damping: 14, stiffness: 170, mass: 0.7 };
  const a = spring({ frame: frame - start, fps, config: cfg });
  const b = spring({ frame: frame - start - 2, fps, config: cfg });
  const L = leftY * 100;
  const R = rightY * 100;
  return (
    <AbsoluteFill style={{ background }}>
      <AbsoluteFill style={{ clipPath: `polygon(0 0, 100% 0, 100% ${R}%, 0 ${L}%)`, transform: `translateX(${(a - 1) * 105}%)` }}>
        <AbsoluteFill style={{ transform: `translateY(${topShift}px)` }}>{top}</AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `polygon(0 ${L}%, 100% ${R}%, 100% 100%, 0 100%)`, transform: `translateX(${(1 - b) * 105}%)` }}>
        <AbsoluteFill style={{ transform: `translateY(${bottomShift}px)` }}>{bottom}</AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <svg width={width} height={height}>
          <line x1={-40} y1={leftY * height + 40 * ((leftY - rightY) * height) / width} x2={width + 40} y2={rightY * height - 40 * ((leftY - rightY) * height) / width} stroke={INK} strokeWidth={border + 16} strokeDasharray={`${a * 2400} 2400`} />
          <line x1={-40} y1={leftY * height + 40 * ((leftY - rightY) * height) / width} x2={width + 40} y2={rightY * height - 40 * ((leftY - rightY) * height) / width} stroke="#FFFFFF" strokeWidth={border} strokeDasharray={`${a * 2400} 2400`} />
          {outer ? (
            <>
              <rect x={border / 2} y={border / 2} width={width - border} height={height - border} fill="none" stroke="#FFFFFF" strokeWidth={border} />
              <rect x={border + 4} y={border + 4} width={width - border * 2 - 8} height={height - border * 2 - 8} fill="none" stroke={INK} strokeWidth={8} />
            </>
          ) : null}
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
