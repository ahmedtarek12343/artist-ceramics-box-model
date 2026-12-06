import React from "react";
import { AbsoluteFill } from "remotion";
import { Hero3D, mat } from "../characters/Hero3D";
import { HairMesh } from "../characters/RealHair";
import { HeadMesh, useHeadData, Weights } from "../characters/RealHead";
import { CineStage } from "../comic3d/CineStage";
import { COMIC_FONT } from "../comic3d/overlays/fonts";

const Lights: React.FC = () => (
  <>
    <hemisphereLight args={["#31457E", "#4A443C", 0.8]} />
    <directionalLight position={[-60, 80, 90]} intensity={2.4} color="#FFF6EA" />
    <directionalLight position={[6, 9, 16]} intensity={0.75} color="#8FB2FF" />
  </>
);

type Cell = { who?: "superman" | "sentry"; mood?: string; turn?: number; identity?: Weights; label?: string; hair?: boolean };
/** Bare heads in a grid, to compare face shapes and moods. */
const Grid: React.FC<{ cells: Cell[]; cols: number }> = ({ cells, cols }) => {
  const data = useHeadData();
  const rows = Math.ceil(cells.length / cols);
  const dx = 0.5;
  const dy = 0.68;
  if (!data) return null;
  return (
    <>
      <Lights />
      {cells.map((c, i) => (
        <group key={i} position={[((i % cols) - (cols - 1) / 2) * dx, ((rows - 1) / 2 - Math.floor(i / cols)) * dy - 0.25, 0]} rotation={[0, ((c.turn ?? 0) * Math.PI) / 180, 0]}>
          <HeadMesh data={data} who={c.who ?? "superman"} mood={c.mood ?? "neutral"} blink={0} iris="#2F6FD0" mk={mat} identity={c.identity} />
          {c.hair === false || c.identity ? null : <HairMesh data={data} who={c.who ?? "superman"} color={c.who === "sentry" ? "#E2B13C" : "#17151C"} mk={mat} />}
        </group>
      ))}
    </>
  );
};

/** A test bench for the 3D heroes' heads. Not part of any video. */
export const HeadLab: React.FC<{ mode?: "heroes" | "ids"; from?: number; cells?: Cell[]; cols?: number }> = ({ mode = "heroes", from = 0, cells, cols = 4 }) => {
  if (mode === "ids" || cells) {
    const list: Cell[] =
      cells ??
      Array.from({ length: 10 }, (_, k) => {
        const name = `identity${String(from + k).padStart(3, "0")}`;
        return [
          { identity: { [name]: -2.5 }, label: `${from + k} −` },
          { identity: { [name]: 2.5 }, label: `${from + k} +` },
        ];
      }).flat();
    const rows = Math.ceil(list.length / cols);
    const dist = 16;
    const fovY = (2 * Math.atan((rows * 0.68 * 0.5 * 1.04) / dist) * 180) / Math.PI;
    return (
      <AbsoluteFill style={{ background: "#0A0F1E" }}>
        <CineStage sky="#0A0F1E" exposure={1.0} bloom={0.3} bloomRadius={0.6} grain={0} vignette={0} camera={{ position: [0, 0, dist], lookAt: [0, 0, 0], fov: fovY }}>
          <Grid cells={list} cols={cols} />
        </CineStage>
        {list.map((c, i) => (
          <div key={i} style={{ position: "absolute", left: (i % cols) * (1080 / cols) + 8, top: Math.floor(i / cols) * (1920 / rows) + 6, color: "#FFE14A", font: `34px ${COMIC_FONT}` }}>
            {c.label}
          </div>
        ))}
      </AbsoluteFill>
    );
  }
  const who = ["superman", "sentry"] as const;
  const turns = [0, -38, -80];
  const moods = ["neutral", "angry", "neutral"];
  return (
    <AbsoluteFill style={{ background: "#01020A" }}>
      {who.map((w, r) =>
        turns.map((t, c) => (
          <div key={`${r}-${c}`} style={{ position: "absolute", left: c * 360, top: r * 640, width: 360, height: 640, overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transformOrigin: "0 0", transform: "scale(0.3334)" }}>
              <CineStage sky="#0A0F1E" exposure={1.0} bloom={0.4} bloomRadius={0.6} camera={{ position: [0, 2.94, 2.3], lookAt: [0, 2.9, 0], fov: 24 }}>
                <Lights />
                <group rotation={[0, (t * Math.PI) / 180, 0]}>
                  <Hero3D who={w} position={[0, 0, 0]} mood={moods[c] as never} frame={40} fps={30} name={`${w}${c}`} />
                </group>
              </CineStage>
            </div>
          </div>
        )),
      )}
    </AbsoluteFill>
  );
};
