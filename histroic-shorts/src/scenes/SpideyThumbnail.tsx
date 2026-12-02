import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { SpiderMan } from "../characters/SpiderMan";
import { CameraShot, ComicStage } from "../comic3d/ComicStage";
import { InkShape, Ribbon } from "../comic3d/InkShape";
import { ActionWord } from "../comic3d/overlays/ActionWord";
import { CaptionBox } from "../comic3d/overlays/CaptionBox";
import { SpeedLines } from "../comic3d/overlays/SpeedLines";
import { INK, RED_ACCENT, spideyPalette } from "../comic3d/palette";
import { starburst } from "../comic3d/shapes";
import { SpideyWorld } from "./SpideyDoomsday";
import { TrackerPhone } from "./spideyProps";

export type SpideyThumbnailProps = {
  /** half: his mask, one side red and one side black suit. hang: upside down in front of the sun. space: the tracker with him peeking over it. */
  variant?: "half" | "hang" | "space";
  /** The big text. */
  text?: string;
  /** Optional small yellow tag. */
  tag?: string;
};

/**
 * Still thumbnails for the Spider-Man / Doomsday Short, three different layouts (none is the diagonal split).
 *   npx remotion still src/index.ts SpideyThumbnail out/thumb.png --frame=20 --props='{"variant":"half","text":"DOOMSDAY?"}'
 */
export const SpideyThumbnail: React.FC<SpideyThumbnailProps> = ({ variant = "half", text, tag }) => {
  const frame = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const P = spideyPalette;
  const stage = { palette: P, halftone: { dotSize: 7, angle: 45, strength: 0.35 }, keyLight: [-4, 7, 6] as [number, number, number] };
  const burst = (at: [number, number, number], size: number) => (
    <group position={at} scale={size}>
      <InkShape pts={starburst(0, 0, 0.8, 1.5, 13, "tb")} fill="#FFE46A" ink={0.05} seed="tb" />
      <InkShape pts={starburst(0, 0, 0.42, 0.8, 11, "tb2")} fill="#FFFFFF" ink={0} z={0.01} />
    </group>
  );

  if (variant === "half") {
    // one face, split down the middle: the red suit on the left, the black suit on the right
    const cam: CameraShot = { position: [-0.04, 2.3, 0.5], lookAt: [-0.04, 2.52, -1], fov: 36, roll: 0 };
    const zig: [number, number][] = [[0.5, -0.02], [0.47, 0.1], [0.54, 0.2], [0.46, 0.32], [0.53, 0.44], [0.47, 0.55], [0.54, 0.66], [0.47, 0.78], [0.52, 0.9], [0.49, 1.02]];
    const clip = `polygon(${zig.map(([x, y]) => `${x * 100}% ${y * 100}%`).join(", ")}, 100% 102%, 100% -2%)`;
    const d = zig.map(([x, y], i) => `${i ? "L" : "M"}${x * w},${y * h}`).join(" ");
    return (
      <AbsoluteFill style={{ background: P.sky }}>
        <ComicStage {...stage} camera={cam} flash={0.15}>
          <SpideyWorld frame={frame} set="city" palette={P} spidey={{ eyes: "wide", eyePop: 1.1, head: 0 }} />
        </ComicStage>
        <AbsoluteFill style={{ clipPath: clip }}>
          <ComicStage {...stage} camera={cam} flash={0.35} flashColor="#FFFFFF">
            <SpideyWorld frame={frame} set="city" palette={P} spidey={{ symbiote: 1, eyes: "angry", eyePop: 1.1, head: 0 }}>
              {burst([0, 2.6, -1.3], 0.62)}
            </SpideyWorld>
          </ComicStage>
        </AbsoluteFill>
        <AbsoluteFill>
          <svg width={w} height={h}>
            <path d={d} fill="none" stroke={INK} strokeWidth={34} strokeLinejoin="miter" />
            <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={16} strokeLinejoin="miter" />
          </svg>
        </AbsoluteFill>
        <ActionWord text={text ?? "DOOMSDAY?"} x={w * 0.5} y={h * 0.74} start={-40} size={(text ?? "DOOMSDAY?").length > 9 ? 170 : 215} rotate={-5} color={P.flash} shadow={RED_ACCENT} />
        {tag ? <CaptionBox text={tag} x={w * 0.5} y={h * 0.86} start={-40} size={74} rotate={-3} /> : null}
      </AbsoluteFill>
    );
  }

  if (variant === "hang") {
    // upside down on a web, his head huge, the green storm far behind him
    const S = 1.15;
    const y = 2.0;
    const cam: CameraShot = { position: [0.2, 2.35, 0.85], lookAt: [0.05, 2.22, -1], fov: 40, roll: 3 };
    return (
      <AbsoluteFill style={{ background: P.sky }}>
        <ComicStage {...stage} camera={cam} flash={0.12}>
          <SpideyWorld frame={frame} set="city" palette={P} doomHorizon={1}>
            <group position={[0, 0, -1]}>
              <Ribbon pts={[[0, y + 2.55 * S], [0, 30]]} width={0.028} color="#FFFFFF" z={-0.02} />
              <SpiderMan frame={frame} fps={fps} position={[0, y, 0]} scale={S} turn={180} shadow={false} eyes="wide" eyePop={1.12} armL={16} armR={16} foreL={12} foreR={12} legL={10} legR={-2} kneeL={34} kneeR={8} />
            </group>
          </SpideyWorld>
        </ComicStage>
        <SpeedLines cx={0.5} cy={0.36} seed="hang" color={P.flash} inner={700} count={26} opacity={0.6} />
        <ActionWord text={text ?? "3 CLUES"} x={w * 0.5} y={h * 0.68} start={-40} size={(text ?? "3 CLUES").length > 8 ? 190 : 270} rotate={-6} color={P.flash} shadow={RED_ACCENT} />
        {tag ? <CaptionBox text={tag} x={w * 0.5} y={h * 0.81} start={-40} size={74} rotate={-3} /> : null}
      </AbsoluteFill>
    );
  }

  // space: the tracker shows the dot far from Earth, and he stares at it over the top of the phone
  const cam: CameraShot = { position: [0.3, 2.75, 4.5], lookAt: [0.05, 2.75, 0.5], fov: 40, roll: 3 };
  return (
    <AbsoluteFill style={{ background: P.sky }}>
      <ComicStage {...stage} camera={cam} flash={0.15}>
        <SpideyWorld frame={frame} set="city" palette={P} spidey={{ position: [0.2, 1.32, 0.2], shadow: false, eyes: "wide", eyePop: 1.25, head: 5, lean: -3 }}>
          <TrackerPhone frame={frame} position={[0, 1.95, 0.5]} rotation={[0.03, 0.12, -0.05]} scale={1.3} mode="space" dot={1} fly={1} />
        </SpideyWorld>
      </ComicStage>
      <ActionWord text="?!" x={w * 0.8} y={h * 0.5} start={-40} size={300} rotate={10} color="#FFFFFF" shadow={RED_ACCENT} />
      <ActionWord text={text ?? "IN SPACE"} x={w * 0.47} y={h * 0.76} start={-40} size={(text ?? "IN SPACE").length > 9 ? 170 : 220} rotate={-5} color={P.flash} shadow={RED_ACCENT} />
      {tag ? <CaptionBox text={tag} x={w * 0.5} y={h * 0.88} start={-40} size={74} rotate={-3} /> : null}
    </AbsoluteFill>
  );
};
