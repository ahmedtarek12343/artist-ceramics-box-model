import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Caption } from "./Caption";

export type TimedWord = { w: string; t: number };

export type WordCaptionsProps = {
  /** Words with their spoken time in seconds (from the voiceover timing). */
  words: TimedWord[];
  /** Last frame of the line. */
  end: number;
  /** Words (lower-case, no punctuation) to paint in the highlight colour. */
  emphasis?: string[];
  maxWords?: number;
  y?: number;
  size?: number;
  rotate?: number;
  highlight?: string;
};

const clean = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");

/** Narration captions that land on the spoken words: 2-3 words at a time, emphasis words highlighted. */
export const WordCaptions: React.FC<WordCaptionsProps> = ({ words, end, emphasis = [], maxWords = 3, y = 0.71, size = 124, rotate = -3, highlight }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chunks: TimedWord[][] = [];
  let cur: TimedWord[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= maxWords || /[.,!?…]$/.test(w.w)) {
      chunks.push(cur);
      cur = [];
    }
  }
  if (cur.length) chunks.push(cur);
  const idx = chunks.findIndex((c, i) => {
    const a = Math.round(c[0].t * fps) - 1;
    const b = i + 1 < chunks.length ? Math.round(chunks[i + 1][0].t * fps) - 1 : end;
    return frame >= a && frame < b;
  });
  if (idx < 0) return null;
  const c = chunks[idx];
  const text = c.map((w) => (emphasis.includes(clean(w.w)) ? `*${w.w.toUpperCase()}*` : w.w.toUpperCase())).join(" ").replace(/\.\.\./g, "…");
  // long chunks wrap onto two lines
  const parts = text.split(" ");
  const lines = text.length > 14 && parts.length > 1 ? [parts.slice(0, Math.ceil(parts.length / 2)).join(" "), parts.slice(Math.ceil(parts.length / 2)).join(" ")] : [text];
  return <Caption lines={lines} start={Math.round(c[0].t * fps) - 1} y={y} size={size} rotate={rotate} highlight={highlight} />;
};
