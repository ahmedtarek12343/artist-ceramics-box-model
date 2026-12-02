import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { INK, RED_ACCENT } from "../palette";
import { COMIC_FONT } from "./fonts";

export type CaptionProps = {
  /** One string per line. Wrap a word in *stars* to paint it in the highlight colour. */
  lines: string[];
  /** Frame it appears. Use a negative start to have it fully on screen at frame 0. */
  start: number;
  end?: number;
  /** Vertical centre, 0..1 of the frame height. */
  y?: number;
  size?: number;
  color?: string;
  highlight?: string;
  rotate?: number;
};

/** Big comic caption: white hand-lettering with a thick ink stroke, pops in line by line. */
export const Caption: React.FC<CaptionProps> = ({ lines, start, end, y = 0.62, size = 128, color = "#FFFFFF", highlight = RED_ACCENT, rotate = -3 }) => {
  const frame = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  if (frame < start || (end !== undefined && frame >= end)) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y * height, transform: `translateY(-50%) rotate(${rotate}deg)`, display: "flex", flexDirection: "column", alignItems: "center", pointerEvents: "none" }}>
      {lines.map((line, i) => {
        const s = spring({ frame: frame - start - i * 3, fps, config: { damping: 9, stiffness: 240, mass: 0.6 } });
        const parts = line.split("*");
        const layer = (stroke: boolean): React.ReactNode =>
          parts.map((t, j) => (
            <span key={j} style={{ color: stroke ? INK : j % 2 === 1 ? highlight : color, WebkitTextStroke: stroke ? `${size * 0.2}px ${INK}` : undefined }}>
              {t}
            </span>
          ));
        return (
          <div key={i} style={{ position: "relative", fontFamily: COMIC_FONT, fontSize: size, lineHeight: 1.02, letterSpacing: size * 0.02, whiteSpace: "nowrap", transform: `scale(${s})` }}>
            <div style={{ position: "absolute", inset: 0, transform: `translate(${size * 0.05}px, ${size * 0.06}px)` }}>{layer(true)}</div>
            <div style={{ position: "absolute", inset: 0 }}>{layer(true)}</div>
            <div style={{ position: "relative" }}>{layer(false)}</div>
          </div>
        );
      })}
    </div>
  );
};
