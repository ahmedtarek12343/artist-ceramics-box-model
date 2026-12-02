import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../palette";
import { COMIC_FONT } from "./fonts";

export type CaptionBoxProps = {
  text: string;
  /** Centre position in px. */
  x: number;
  y: number;
  start: number;
  end?: number;
  size?: number;
  rotate?: number;
  /** Box and text colours. */
  fill?: string;
  color?: string;
};

/** A comic narration box (the little rectangle that says "MEANWHILE..."), popping in. */
export const CaptionBox: React.FC<CaptionBoxProps> = ({ text, x, y, start, end, size = 58, rotate = -3, fill = "#FFE46A", color = INK }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < start || (end !== undefined && frame >= end)) return null;
  const s = spring({ frame: frame - start, fps, config: { damping: 10, stiffness: 240, mass: 0.6 } });
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}>
      <div
        style={{
          position: "absolute",
          transform: `translate(-50%, -50%) rotate(${rotate}deg) scale(${s})`,
          background: fill,
          color,
          border: `8px solid ${INK}`,
          boxShadow: `10px 10px 0 ${INK}`,
          padding: `${size * 0.18}px ${size * 0.45}px`,
          fontFamily: COMIC_FONT,
          fontSize: size,
          lineHeight: 1.05,
          letterSpacing: size * 0.03,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    </div>
  );
};
