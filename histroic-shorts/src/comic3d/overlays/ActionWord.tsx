import React from "react";
import { random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { INK, RED_ACCENT } from "../palette";
import { boilStep } from "../timing";
import { COMIC_FONT } from "./fonts";

export type ActionWordProps = {
  text: string;
  /** Centre position in px. */
  x: number;
  y: number;
  /** Frame the word pops in. */
  start: number;
  /** Frames it stays before popping out (omit to stay). */
  duration?: number;
  size?: number;
  rotate?: number;
  color?: string;
  stroke?: string;
  /** Second fill colour for the offset "print" shadow. */
  shadow?: string;
};

/** Hand-lettered action word (BOOM, KRAK, ZZRAKK) that pops in with squash & stretch and boils. */
export const ActionWord: React.FC<ActionWordProps> = ({ text, x, y, start, duration, size = 190, rotate = -8, color = "#FFD84A", stroke = INK, shadow = RED_ACCENT }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = frame - start;
  if (f < 0 || (duration !== undefined && f > duration + 4)) return null;
  const pop = spring({ frame: f, fps, config: { damping: 8, stiffness: 220, mass: 0.6 } });
  const out = duration !== undefined ? spring({ frame: f - duration, fps, config: { damping: 20, stiffness: 260 } }) : 0;
  const s = pop * (1 - out);
  // squash & stretch: wide and flat on the first frames, then stretch past 1 and settle
  const sy = f < 2 ? 0.7 : 1 + (1 - Math.min(1, pop)) * 0.25;
  const sx = 1 / sy;
  const jig = (random(`aw-${text}-${boilStep(frame)}`) - 0.5) * 1.6;
  const common: React.CSSProperties = { position: "absolute", left: 0, top: 0, whiteSpace: "nowrap", fontFamily: COMIC_FONT, fontSize: size, lineHeight: 1, letterSpacing: size * 0.03 };
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}>
      <div style={{ position: "absolute", transform: `translate(-50%, -50%) rotate(${rotate + jig}deg) scale(${s * sx}, ${s * sy})`, transformOrigin: "50% 50%" }}>
        <div style={{ position: "relative" }}>
          <span style={{ ...common, color: shadow, WebkitTextStroke: `${size * 0.14}px ${stroke}`, transform: `translate(${size * 0.06}px, ${size * 0.07}px)` }}>{text}</span>
          <span style={{ ...common, color: stroke, WebkitTextStroke: `${size * 0.14}px ${stroke}` }}>{text}</span>
          <span style={{ ...common, position: "relative", color }}>{text}</span>
        </div>
      </div>
    </div>
  );
};
