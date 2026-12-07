import { useFrame, useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { CameraShot } from "./ComicStage";

const NEAR = 0.2;
const FAR = 900;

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
    camera.near = NEAR;
    camera.far = FAR;
    camera.updateProjectionMatrix();
  }, -1);
  return null;
};

export type CineLens = {
  /** Distance from the camera that is sharp, in world units. */
  focus: number;
  /** Largest blur radius in px at 1080 wide (0 = no depth of field). */
  blur?: number;
  /** How fast things go soft away from the focus distance (1 = gentle, 3 = shallow). */
  k?: number;
  /** 0..1: how much of the full blur the far background gets. */
  far?: number;
};

export type CinePostProps = {
  lens?: CineLens;
  exposure?: number;
  /** Glow round anything brighter than white. */
  bloom?: number;
  bloomRadius?: number;
  bloomThreshold?: number;
  /** 0..1 flash: lifts the whole picture toward `flashColor`. */
  flash?: number;
  flashColor?: string;
  vignette?: number;
  /** Fine film grain (0 = off). */
  grain?: number;
  grainSeed?: number;
  saturation?: number;
  contrast?: number;
  /** Colour the shadows lean to. */
  shadowTint?: string;
};

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

// Depth of field in one gather pass: each tap counts only if its own blur circle reaches this pixel.
const DOF_FRAG = /* glsl */ `
  uniform sampler2D tScene; uniform sampler2D tDepth;
  uniform vec2 uRes; uniform float uNear; uniform float uFar;
  uniform float uFocus; uniform float uBlur; uniform float uK; uniform float uFarK;
  varying vec2 vUv;
  float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
  float coc(float z){
    float c = abs(1.0 - uFocus / z) * uK;
    if (z > uFocus) c = min(c, uFarK);
    return clamp(c, 0.0, 1.0) * uBlur;
  }
  void main(){
    vec3 c0 = texture2D(tScene, vUv).rgb;
    if (uBlur < 0.5) { gl_FragColor = vec4(c0, 1.0); return; }
    float z0 = viewZ(vUv);
    float r0 = coc(z0);
    vec3 acc = c0; float w = 1.0;
    const int N = 40;
    for (int i = 1; i <= N; i++) {
      float fi = float(i);
      float r = uBlur * sqrt(fi / float(N));
      float a = fi * 2.39996323;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r / uRes;
      float zs = viewZ(uv);
      float rs = coc(zs);
      // something behind a sharp object must not smear over it
      if (zs > z0) rs = min(rs, r0 * 2.0);
      float m = smoothstep(r - 1.5, r + 1.5, rs);
      acc += texture2D(tScene, uv).rgb * m; w += m;
    }
    gl_FragColor = vec4(acc / w, 1.0);
  }`;

const OUT_FRAG = /* glsl */ `
  uniform sampler2D tColor; uniform vec2 uRes;
  uniform float uExposure; uniform float uFlash; uniform vec3 uFlashColor;
  uniform float uVig; uniform float uGrain; uniform float uGrainSeed; uniform float uSat; uniform float uContrast; uniform vec3 uShadowTint;
  varying vec2 vUv;
  float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  // Khronos neutral tone map: colours below ~0.76 pass untouched, highlights roll off without going grey
  vec3 neutral(vec3 color){
    const float startCompression = 0.8 - 0.04;
    const float desaturation = 0.15;
    float x = min(color.r, min(color.g, color.b));
    float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
    color -= offset;
    float peak = max(color.r, max(color.g, color.b));
    if (peak < startCompression) return color;
    float d = 1.0 - startCompression;
    float newPeak = 1.0 - d * d / (peak + d - startCompression);
    color *= newPeak / peak;
    float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
    return mix(color, vec3(newPeak), g);
  }
  void main(){
    vec2 d = vUv - 0.5;
    // a touch of lens colour fringing toward the corners
    vec2 ca = d * dot(d, d) * 2.4 / uRes * 1080.0 * 0.0022;
    vec3 col = vec3(texture2D(tColor, vUv + ca).r, texture2D(tColor, vUv).g, texture2D(tColor, vUv - ca).b);
    col *= uExposure * (1.0 + uFlash * 0.6);
    col = mix(col, uFlashColor * 1.4, uFlash * 0.16);
    col = neutral(col);
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, uSat);
    col = mix(col, col * col * (3.0 - 2.0 * col), uContrast);
    col += uShadowTint * (1.0 - smoothstep(0.0, 0.35, l)) * 0.06;
    col *= 1.0 - uVig * smoothstep(0.45, 1.0, length(d * vec2(1.0, 1.1)) * 1.3);
    col += (hash(floor(vUv * uRes / (uRes.x / 1080.0 * 1.5)) + uGrainSeed * 37.0) - 0.5) * uGrain;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/** The lens and grade for the lit 3D stage: depth of field, bloom, tone map, vignette. One per canvas. */
const CinePost: React.FC<CinePostProps> = (props) => {
  const { gl, scene, camera } = useThree();
  const p = useRef(props);
  p.current = props;
  const kit = useMemo(() => {
    const depth = new THREE.DepthTexture(4, 4);
    depth.type = THREE.UnsignedIntType;
    const rtScene = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType, depthTexture: depth });
    const rtA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const rtB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const dof = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: NEAR }, uFar: { value: FAR }, uFocus: { value: 10 }, uBlur: { value: 0 }, uK: { value: 1.6 }, uFarK: { value: 0.6 } },
      vertexShader: VERT,
      fragmentShader: DOF_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    const out = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uExposure: { value: 1 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color("#FFFFFF") }, uVig: { value: 0.3 }, uGrain: { value: 0 }, uGrainSeed: { value: 0 }, uSat: { value: 1 }, uContrast: { value: 0 }, uShadowTint: { value: new THREE.Color("#000000") } },
      vertexShader: VERT,
      fragmentShader: OUT_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dof);
    quad.frustumCulled = false;
    const s = new THREE.Scene();
    s.add(quad);
    const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.6, 0.6, 1.0);
    return { depth, rtScene, rtA, rtB, dof, out, quad, scene: s, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), bloom };
  }, []);
  useEffect(
    () => () => {
      kit.rtScene.dispose();
      kit.rtA.dispose();
      kit.rtB.dispose();
      kit.depth.dispose();
      kit.dof.dispose();
      kit.out.dispose();
      kit.quad.geometry.dispose();
      kit.bloom.dispose();
    },
    [kit],
  );
  const size = useMemo(() => new THREE.Vector2(), []);
  useFrame(() => {
    gl.getDrawingBufferSize(size);
    if (kit.rtScene.width !== size.x || kit.rtScene.height !== size.y) {
      kit.rtScene.setSize(size.x, size.y);
      kit.rtA.setSize(size.x, size.y);
      kit.rtB.setSize(size.x, size.y);
      kit.bloom.setSize(size.x, size.y);
    }
    const { lens, exposure = 1, bloom = 0.55, bloomRadius = 0.6, bloomThreshold = 1.0, flash = 0, flashColor = "#FFFFFF", vignette = 0.34, grain = 0.012, grainSeed = 0, saturation = 1.06, contrast = 0.22, shadowTint = "#2A3A7A" } = p.current;
    const px = size.x / 1080;
    // 1: the scene, in linear HDR, with its depth
    gl.setRenderTarget(kit.rtScene);
    gl.clear();
    gl.render(scene, camera);
    // 2: the lens blur
    const d = kit.dof.uniforms;
    d.tScene.value = kit.rtScene.texture;
    d.tDepth.value = kit.depth;
    d.uRes.value.copy(size);
    d.uFocus.value = lens?.focus ?? 10;
    d.uBlur.value = (lens?.blur ?? 0) * px;
    d.uK.value = lens?.k ?? 1.6;
    d.uFarK.value = lens?.far ?? 0.6;
    kit.quad.material = kit.dof;
    gl.setRenderTarget(kit.rtA);
    gl.render(kit.scene, kit.cam);
    // 3: bloom, added onto the same buffer
    if (bloom > 0.01) {
      kit.bloom.strength = bloom;
      kit.bloom.radius = bloomRadius;
      kit.bloom.threshold = bloomThreshold;
      kit.bloom.render(gl, kit.rtB, kit.rtA, 0, false);
    }
    // 4: tone map and grade to the screen
    const o = kit.out.uniforms;
    o.tColor.value = kit.rtA.texture;
    o.uRes.value.copy(size);
    o.uExposure.value = exposure;
    o.uFlash.value = flash;
    o.uFlashColor.value.set(flashColor);
    o.uVig.value = vignette;
    o.uGrain.value = grain;
    o.uGrainSeed.value = grainSeed;
    o.uSat.value = saturation;
    o.uContrast.value = contrast;
    o.uShadowTint.value.set(shadowTint);
    kit.quad.material = kit.out;
    gl.setRenderTarget(null);
    gl.render(kit.scene, kit.cam);
  }, 1);
  return null;
};

export type CineStageProps = CinePostProps & {
  camera: CameraShot;
  /** Clear colour (space, or the sky far away). */
  sky?: string;
  fog?: [number, number] | false;
  fogColor?: string;
  shake?: [number, number];
  punch?: number;
  /** Impact frame: a harsh negative for a frame or two. */
  impact?: boolean;
  /** A constant zoom margin so shakes never show the edge (set it and the picture never jumps in scale when a shake starts). */
  overscan?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * The cinematic stage: a physically lit 3D world (soft cast shadows, HDR, bloom, depth of field, filmic grade).
 * No ink lines or halftone on the world; the flat character cards drawn inside keep their own ink.
 */
export const CineStage: React.FC<CineStageProps> = ({ camera, sky = "#000000", fog = false, fogColor, shake = [0, 0], punch = 1, impact = false, overscan, style, children, ...post }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: sky, ...style }}>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${shake[0]}px, ${shake[1]}px) scale(${punch * (overscan ?? (shake[0] || shake[1] ? 1.03 : 1))})`, filter: impact ? "invert(1) saturate(0.35) contrast(1.4) brightness(0.82)" : undefined }}>
        <ThreeCanvas
          width={width}
          height={height}
          flat
          shadows
          dpr={1}
          gl={{ antialias: false, alpha: false, preserveDrawingBuffer: true }}
          camera={{ fov: camera.fov ?? 40, position: camera.position, near: NEAR, far: FAR }}
          onCreated={({ gl }) => {
            gl.shadowMap.type = THREE.PCFSoftShadowMap;
            gl.localClippingEnabled = true;
          }}
        >
          <color attach="background" args={[sky]} />
          {fog ? <fog attach="fog" args={[fogColor ?? sky, fog[0], fog[1]]} /> : null}
          <Rig shot={camera} />
          {children}
          <CinePost grainSeed={Math.floor(frame / 2)} {...post} />
        </ThreeCanvas>
      </div>
    </div>
  );
};

let softTex: THREE.DataTexture | null = null;
const getSoftTex = () => {
  if (softTex) return softTex;
  const n = 64;
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / (n / 2);
      d.set([255, 255, 255, Math.round(Math.max(0, 1 - r) ** 2.2 * 255)], (y * n + x) * 4);
    }
  softTex = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  softTex.magFilter = THREE.LinearFilter;
  softTex.minFilter = THREE.LinearFilter;
  softTex.needsUpdate = true;
  return softTex;
};

/** A light source you can see: an additive halo, brighter than white when `power` > 1 so the bloom picks it up. */
export const Flare: React.FC<{ at: [number, number, number]; size?: number; color?: string; power?: number; k?: number }> = ({ at, size = 1, color = "#FFFFFF", power = 1, k = 1 }) => {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: getSoftTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false }), []);
  mat.color.set(color).multiplyScalar(power);
  mat.opacity = k;
  return <sprite position={at} scale={[size, size, 1]} material={mat} />;
};

/** A soft puff of dust or smoke (ordinary blending, so it can darken as well as lighten). */
export const Puff: React.FC<{ at: [number, number, number]; size?: number; color?: string; k?: number }> = ({ at, size = 1, color = "#B9B2A6", k = 1 }) => {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: getSoftTex(), depthWrite: false, transparent: true, toneMapped: false, fog: false }), []);
  mat.color.set(color);
  mat.opacity = k;
  return <sprite position={at} scale={[size, size, 1]} material={mat} />;
};

/** Marks every mesh under it as casting shadows: lets the flat character cards throw real shadows on the set. */
export const Casts: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ref = useRef<THREE.Group>(null);
  // inside the frame loop, before the render: an effect would run after the first frame is already drawn
  useFrame(() => {
    ref.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
  }, -2);
  return <group ref={ref}>{children}</group>;
};

/**
 * Cuts everything under it with a plane given in world space: the side the normal points to stays.
 * Two copies of a card, each cut on opposite sides of the same plane, tear one figure into two halves.
 */
export const Clip: React.FC<{ normal: [number, number, number]; point: [number, number, number]; children: React.ReactNode }> = ({ normal, point, children }) => {
  const ref = useRef<THREE.Group>(null);
  const plane = useMemo(() => new THREE.Plane(), []);
  const clones = useMemo(() => new Map<THREE.Material, THREE.Material>(), []);
  useEffect(() => () => clones.forEach((m) => m.dispose()), [clones]);
  useFrame(({ gl }) => {
    gl.localClippingEnabled = true; // ComicStage does not switch it on by itself
    plane.normal.set(...normal).normalize();
    plane.constant = -plane.normal.dot(new THREE.Vector3(...point));
    ref.current?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.Material;
      if (mat.userData.clipped) return;
      let c = clones.get(mat);
      if (!c) {
        c = mat.clone();
        c.onBeforeCompile = mat.onBeforeCompile;
        c.clippingPlanes = [plane];
        c.userData = { clipped: true };
        clones.set(mat, c);
      }
      m.material = c;
    });
  }, -2);
  return <group ref={ref}>{children}</group>;
};
