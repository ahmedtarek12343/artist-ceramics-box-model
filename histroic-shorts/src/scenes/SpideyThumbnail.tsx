import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ComicStage } from "../comic3d/ComicStage";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { SplitPanel } from "../comic3d/overlays/SplitPanel";
import { comicCastlePalette, INK, spideyPalette } from "../comic3d/palette";
import { SpideyWorld } from "./SpideyDoomsday";

export type SpideyThumbnailProps = {
  /** The big text across the middle (2-3 words). */
  text?: string;
  /** 0..1: how far the black suit has taken him over. */
  symbiote?: number;
};

/**
 * Still thumbnail for the Spider-Man / Doomsday Short: his mask above, Doom below, one big line of text.
 * Render one frame of it:  npm run still:spidey:thumb
 */
export const SpideyThumbnail: React.FC<SpideyThumbnailProps> = ({ text = "3 CLUES", symbiote = 0 }) => {
  const frame = useCurrentFrame();
  const { width: w, height: h } = useVideoConfig();
  const P = spideyPalette;
  const PC = comicCastlePalette;
  return (
    <AbsoluteFill style={{ background: P.sky }}>
      <SplitPanel
        start={-40}
        topShift={-h * 0.2}
        bottomShift={h * 0.24}
        border={26}
        frame={false}
        top={
          <>
            <ComicStage palette={P} halftone={{ dotSize: 7, angle: 45, strength: 0.35 }} keyLight={[-4, 7, 6]} flash={0.15} camera={{ position: [0.15, 2.3, 0.75], lookAt: [0, 2.5, -1], fov: 36, roll: -4 }}>
              <SpideyWorld frame={frame} set="city" palette={P} spidey={{ eyes: "wide", eyePop: 1.15, symbiote }} />
            </ComicStage>
            <SpeedLines cx={0.5} cy={0.5} seed="st-a" color={P.flash} inner={520} count={30} opacity={0.7} />
          </>
        }
        bottom={
          <>
            <ComicStage palette={PC} halftone={{ dotSize: 8, angle: 45, strength: 0.55 }} ambient={0.34} keyLight={[-5, 6, -4]} flash={0.2} flashColor="#7DFF5A" camera={{ position: [-0.45, 1.5, 0.2], lookAt: [0, 2.08, 2.6], fov: 36, roll: 4 }}>
              <SpideyWorld frame={frame} set="castle" palette={PC} doom={{ eyeGlow: 1 }} />
            </ComicStage>
            <SpeedLines cx={0.5} cy={0.5} seed="st-b" color="#7DFF5A" inner={480} count={30} opacity={0.7} />
          </>
        }
      />
      <ActionWord text={text} x={w * 0.5} y={h * 0.5} start={-40} size={text.length > 10 ? 170 : text.length > 8 ? 235 : 290} rotate={-12.5} color={P.flash} shadow={INK} stroke={INK} />
    </AbsoluteFill>
  );
};
