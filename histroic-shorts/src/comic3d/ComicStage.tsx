import { useFrame, useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { ComicPost, ComicPostProps } from "./ComicPost";
import { ComicPalette, mixHex } from "./palette";
import { grainStep } from "./timing";

export type CameraShot = {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
  /** Dutch angle in degrees. */
  roll?: number;
  /** Only this piece of the picture is drawn, as large as the canvas (fullWidth, fullHeight, x, y, width, height, in any one unit): CineStage. */
  crop?: [number, number, number, number, number, number];
};

const CameraRig: React.FC<{ shot: CameraShot }> = ({ shot }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const ref = useRef(shot);
  ref.current = shot;
  useFrame(() => {
    const s = ref.current;
    camera.position.set(...s.position);
    camera.up.set(0, 1, 0);
    camera.lookAt(...s.lookAt);
    if (s.roll) camera.rotateZ((s.roll * Math.PI) / 180);
    camera.fov = s.fov ?? 40;
    camera.near = 0.1;
    camera.far = 200;
    camera.updateProjectionMatrix();
  }, -1);
  return null;
};

export type ComicStageProps = {
  palette: ComicPalette;
  /** Camera for this frame. Compute it from the raw frame so it stays smooth. */
  camera: CameraShot;
  /** Screen shake in pixels [x, y] (see shake()). */
  shake?: [number, number];
  /** Punch-in scale (see punchIn()). */
  punch?: number;
  /** Direction the key light comes FROM. One strong key light sets the comic shadow shape. */
  keyLight?: [number, number, number];
  keyColor?: string;
  keyIntensity?: number;
  ambient?: number;
  /** 0..1 lightning / impact flash: lifts the light and tints it with palette.flash. */
  flash?: number;
  /** Flash tint (defaults to palette.flash). */
  flashColor?: string;
  halftone?: Pick<ComicPostProps, "dotSize" | "angle" | "strength" | "misregistration" | "vignette">;
  grain?: number;
  /** Distance fog [near, far] on the 3D set: far towers and mountains fade toward the sky (atmospheric depth). */
  fog?: [number, number] | false;
  /** Impact frame: flips the picture to a harsh negative. Turn on for 2 frames on the biggest hits. */
  impact?: boolean;
  /** Horizontal motion blur in px for whip-pans. */
  whipBlur?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * One comic "shot": a three.js canvas with the cel-shading light setup, camera, halftone + grain post pass.
 * Everything inside is driven by Remotion's frame (no three clock).
 */
export const ComicStage: React.FC<ComicStageProps> = ({
  palette,
  camera,
  shake = [0, 0],
  punch = 1,
  keyLight = [-4, 8, 5],
  keyColor = "#FFFFFF",
  keyIntensity = 0.85,
  ambient = 0.2,
  flash = 0,
  flashColor,
  halftone,
  grain = 0.05,
  fog = [12, 62],
  impact = false,
  whipBlur = 0,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const blurId = `whip-${Math.round(whipBlur)}`;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: palette.sky, ...style }}>
      {whipBlur > 0.5 ? (
        <svg width="0" height="0" style={{ position: "absolute" }}>
          <filter id={blurId} x="-20%" width="140%">
            <feGaussianBlur stdDeviation={`${whipBlur} 0`} />
          </filter>
        </svg>
      ) : null}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(${shake[0]}px, ${shake[1]}px) scale(${punch * (shake[0] || shake[1] ? 1.03 : 1)})`,
          filter: impact ? "invert(1) saturate(0.35) contrast(1.4) brightness(0.82)" : whipBlur > 0.5 ? `url(#${blurId})` : undefined,
        }}
      >
        <ThreeCanvas width={width} height={height} flat dpr={1} gl={{ antialias: false, alpha: false, preserveDrawingBuffer: true }} camera={{ fov: camera.fov ?? 40, position: camera.position }}>
          <color attach="background" args={[palette.sky]} />
          {fog ? <fog attach="fog" args={[mixHex(palette.sky, palette.skyGlow, 0.7), fog[0], fog[1]]} /> : null}
          <CameraRig shot={camera} />
          <ambientLight intensity={Math.PI * (ambient + flash * 0.5)} color={flash > 0.05 ? flashColor ?? palette.flash : "#FFFFFF"} />
          <directionalLight position={keyLight} intensity={Math.PI * (keyIntensity + flash * 0.35)} color={keyColor} />
          {children}
          <ComicPost dotColor={palette.dot} grain={grain} grainSeed={grainStep(frame)} {...halftone} />
        </ThreeCanvas>
      </div>
    </div>
  );
};
