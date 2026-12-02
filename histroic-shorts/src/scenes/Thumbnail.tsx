import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ComicStage } from "../comic3d/ComicStage";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { ComicPalette, INK, sentryDoomPalette } from "../comic3d/palette";
import { BattleWorld, DOOM_Z, SENTRY_HEAD_Y } from "./BattleWorld";

export type ThumbnailProps = {
  /** The big text across the middle (2-3 words). */
  text?: string;
  palette?: ComicPalette;
};

/**
 * Still thumbnail: the Sentry and Doom in a diagonal split with one big line of text.
 * Render one frame of it:  npm run still:thumb
 */
export const Thumbnail: React.FC<ThumbnailProps> = ({ text = "0 PUNCHES", palette = sentryDoomPalette }) => {
  const frame = useCurrentFrame();
  const { width: w, height: h } = useVideoConfig();
  const halftone = { dotSize: 8, angle: 45, strength: 0.55 };
  return (
    <AbsoluteFill style={{ background: palette.sky }}>
      <SplitPanel
        start={-40}
        topShift={-h * 0.22}
        bottomShift={h * 0.25}
        border={26}
        frame={false}
        top={
          <>
            <ComicStage palette={palette} halftone={halftone} flash={0.3} camera={{ position: [0.5, SENTRY_HEAD_Y - 0.9, 3.2], lookAt: [0, SENTRY_HEAD_Y - 0.05, -1.5], fov: 34, roll: -4 }}>
              <BattleWorld frame={frame} palette={palette} skyStrike="thumb" sentry={{ storm: 1, expression: "angry", glow: 1, armL: 62, armR: 62, foreL: -34, foreR: -34, head: -4, wind: 0.5 }} voids={[{}]} />
            </ComicStage>
            <SpeedLines cx={0.5} cy={0.5} seed="thumb-a" color={palette.flash} inner={480} count={30} opacity={0.8} />
          </>
        }
        bottom={
          <>
            <ComicStage palette={palette} halftone={halftone} keyLight={[-5, 6, -4]} flash={0.2} flashColor="#7DFF5A" camera={{ position: [-0.5, 1.35, 0.45], lookAt: [0, 2.05, DOOM_Z], fov: 34, roll: 4 }}>
              <BattleWorld frame={frame} palette={palette} doom={{ mode: "front", eyeGlow: 1 }} />
            </ComicStage>
            <SpeedLines cx={0.5} cy={0.5} seed="thumb-b" color="#7DFF5A" inner={480} count={30} opacity={0.7} />
          </>
        }
      />
      <ActionWord text={text} x={w * 0.5} y={h * 0.5} start={-40} size={text.length > 10 ? 170 : text.length > 8 ? 235 : 290} rotate={-12.5} color={palette.accent} shadow={INK} stroke="#FFFFFF" />
    </AbsoluteFill>
  );
};
