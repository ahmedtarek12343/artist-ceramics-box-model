import { useFrame, useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo, useRef } from "react";
import { useVideoConfig } from "remotion";
import * as THREE from "three";
import { CameraShot } from "./ComicStage";

const Rig: React.FC<{ shot: CameraShot }> = ({ shot }) => {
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
    camera.near = 0.2;
    camera.far = 600;
    camera.updateProjectionMatrix();
  }, -1);
  return null;
};

export type RealStageProps = {
  camera: CameraShot;
  /** Background colour (the sky far away). */
  sky?: string;
  /** Fog [near, far] in the sky colour. */
  fog?: [number, number] | false;
  exposure?: number;
  children: React.ReactNode;
};

/**
 * The "lit 3D set" stage: smooth physically shaded materials, soft cast shadows, filmic tone mapping,
 * no ink outlines and no halftone on the set. Flat character cards drawn inside it keep their ink look.
 */
export const RealStage: React.FC<RealStageProps> = ({ camera, sky = "#060A1C", fog = false, exposure = 1, children }) => {
  const { width, height } = useVideoConfig();
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: sky }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        dpr={1}
        gl={{ antialias: true, alpha: false, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: exposure }}
        camera={{ fov: camera.fov ?? 40, position: camera.position }}
        onCreated={({ gl }) => {
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <color attach="background" args={[sky]} />
        {fog ? <fog attach="fog" args={[sky, fog[0], fog[1]]} /> : null}
        <Rig shot={camera} />
        {children}
      </ThreeCanvas>
    </div>
  );
};

let glowTex: THREE.DataTexture | null = null;
const getGlowTex = () => {
  if (glowTex) return glowTex;
  const n = 64;
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / (n / 2);
      const a = Math.max(0, 1 - r) ** 2.4;
      d.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
    }
  glowTex = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  glowTex.magFilter = THREE.LinearFilter;
  glowTex.minFilter = THREE.LinearFilter;
  glowTex.needsUpdate = true;
  return glowTex;
};

/** A soft additive halo round a light source (stands in for bloom). Always faces the camera. */
export const Glow: React.FC<{ at: [number, number, number]; size?: number; color?: string; k?: number }> = ({ at, size = 1, color = "#FFC878", k = 1 }) => {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: getGlowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false }), [color]);
  mat.opacity = k;
  return <sprite position={at} scale={[size, size, 1]} material={mat} />;
};

/** Marks every mesh under it as casting (and optionally receiving) shadows: lets the flat character cards throw real shadows. */
export const Casts: React.FC<{ receive?: boolean; children: React.ReactNode }> = ({ receive = false, children }) => {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    ref.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        if (receive) o.receiveShadow = true;
      }
    });
  });
  return <group ref={ref}>{children}</group>;
};
