import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../palette";

export type PanelSlideProps = {
  /** Frame the new panel starts sliding in. */
  start: number;
  from?: "left" | "right";
  border?: number;
  children: React.ReactNode;
};

/** Panel-slide transition: the new shot slides in over the old one like a comic panel with a white gutter. */
export const PanelSlide: React.FC<PanelSlideProps> = ({ start, from = "right", border = 28, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - start, fps, config: { damping: 16, stiffness: 190, mass: 0.7 } });
  const dir = from === "right" ? 1 : -1;
  const edge: React.CSSProperties = { position: "absolute", top: 0, bottom: 0, width: border, background: "#FFFFFF", borderLeft: `8px solid ${INK}`, borderRight: `8px solid ${INK}`, boxSizing: "content-box" };
  return (
    <AbsoluteFill style={{ transform: `translateX(${(1 - s) * 104 * dir}%)` }}>
      {children}
      {s < 0.995 ? <div style={{ ...edge, [from === "right" ? "left" : "right"]: -border - 16 }} /> : null}
    </AbsoluteFill>
  );
};
