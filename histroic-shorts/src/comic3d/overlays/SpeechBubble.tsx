import React from "react";
import { random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../palette";
import { boilStep } from "../timing";
import { COMIC_FONT } from "./fonts";

export type SpeechBubbleProps = {
  lines: string[];
  /** Bubble centre in px. */
  x: number;
  y: number;
  /** Where the tail points (the speaker's mouth), in px. */
  tailTo: [number, number];
  start: number;
  end?: number;
  size?: number;
  /** "shout" draws a spiky burst bubble instead of a round one. */
  variant?: "speech" | "shout";
  fill?: string;
  color?: string;
};

/** Comic speech bubble with a tail, popping in with squash & stretch. */
export const SpeechBubble: React.FC<SpeechBubbleProps> = ({ lines, x, y, tailTo, start, end, size = 84, variant = "speech", fill = "#FFFFFF", color = INK }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = frame - start;
  if (f < 0 || (end !== undefined && frame >= end)) return null;
  const pop = spring({ frame: f, fps, config: { damping: 9, stiffness: 230, mass: 0.6 } });
  const sy = f < 2 ? 0.75 : 1 + (1 - Math.min(1, pop)) * 0.2;
  const longest = Math.max(...lines.map((l) => l.length));
  const w = Math.max(260, longest * size * 0.46 + size * 1.5);
  const h = lines.length * size * 1.05 + size * 1.1;
  const b = boilStep(frame);
  const n = variant === "shout" ? 26 : 40;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const spike = variant === "shout" ? (i % 2 === 0 ? 1.22 : 0.92) : 1;
    const j = 1 + (random(`sb-${i}-${b}`) - 0.5) * 0.03;
    // superellipse so the bubble hugs the text block
    const c = Math.cos(a);
    const s = Math.sin(a);
    const rx = (w / 2) * Math.sign(c) * Math.abs(c) ** 0.7;
    const ry = (h / 2) * Math.sign(s) * Math.abs(s) ** 0.7;
    return `${rx * spike * j},${ry * spike * j}`;
  }).join(" ");
  const tx = tailTo[0] - x;
  const ty = tailTo[1] - y;
  const tl = Math.hypot(tx, ty) || 1;
  const nx = -ty / tl;
  const ny = tx / tl;
  const base = 0.32 * Math.min(w, h);
  const bx = (tx / tl) * Math.min(w, h) * 0.3;
  const by = (ty / tl) * Math.min(w, h) * 0.3;
  const tail = `${bx + nx * base * 0.5},${by + ny * base * 0.5} ${tx},${ty} ${bx - nx * base * 0.5},${by - ny * base * 0.5}`;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}>
      <div style={{ position: "absolute", transform: `scale(${pop / sy}, ${pop * sy})` }}>
        <svg style={{ position: "absolute", overflow: "visible" }} width={1} height={1}>
          <polygon points={tail} fill={fill} stroke={INK} strokeWidth={14} strokeLinejoin="round" />
          <polygon points={pts} fill={fill} stroke={INK} strokeWidth={14} strokeLinejoin="round" />
          <polygon points={tail} fill={fill} />
        </svg>
        <div style={{ position: "absolute", transform: "translate(-50%, -50%)", textAlign: "center", fontFamily: COMIC_FONT, fontSize: size, lineHeight: 1.05, color, whiteSpace: "nowrap", letterSpacing: size * 0.02 }}>
          {lines.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      </div>
    </div>
  );
};
