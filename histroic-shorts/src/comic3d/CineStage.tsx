import { useFrame, useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { CameraShot } from "./ComicStage";
import { CARD_MARK } from "./materials";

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
    if (s.crop) camera.setViewOffset(...s.crop);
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
  /**
   * "lit": the production look. AgX colour, ambient occlusion in the corners and under the feet, and the flat
   * character cards lit by the set (its light colour, a soft key that rounds them, a rim that lifts them off the
   * background). Off by default so older videos render as they were.
   */
  look?: "lit";
  cardLight?: CardLight;
  /** Ambient occlusion strength (lit look). */
  ao?: number;
  /** Output only the card mask (white = card), for compositing the cards over a world rendered elsewhere (Blender). */
  matte?: boolean;
};

/** How the set's light falls on the character cards. Directions are in world space, pointing toward the light. */
export type CardLight = {
  /** The colour of the light on the characters (multiplies their drawn colours; can go above 1). */
  tint?: string;
  tintK?: number;
  key?: [number, number, number];
  /** How much the key rounds the cards (0 = flat). */
  keyK?: number;
  rim?: string;
  rimDir?: [number, number, number];
  rimK?: number;
};

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

// The lit look: ambient occlusion on everything, then the character cards (alpha 0 in the scene buffer) get the set's
// light. A soft disc of the card mask round each pixel gives a 2D normal: it rounds the cards toward the key light and
// puts a thin rim on the edges that face the rim light.
const LIT_FRAG = /* glsl */ `
  uniform sampler2D tScene; uniform sampler2D tAO; uniform vec2 uRes; uniform float uR;
  uniform float uAO; uniform vec3 uTint; uniform vec2 uKey; uniform float uKeyK; uniform vec3 uRim; uniform vec2 uRimDir; uniform float uRimK;
  varying vec2 vUv;
  void main(){
    vec4 s = texture2D(tScene, vUv);
    float m = clamp(1.0 - s.a, 0.0, 1.0);
    float ao = texture2D(tAO, vUv).r;
    // the AO denoise can divide by zero on a depth edge for one frame: keep it a plain 0..1 shade
    ao = (ao == ao) ? clamp(ao, 0.0, 1.0) : 1.0;
    vec3 col = s.rgb * mix(1.0, ao, uAO * (1.0 - 0.45 * m));
    if (m < 0.004) { gl_FragColor = vec4(col, 1.0); return; }
    vec2 g = vec2(0.0); float sum = 0.0;
    const int N = 28;
    for (int i = 0; i < N; i++) {
      float fi = float(i) + 0.5;
      float a = fi * 2.39996323;
      vec2 o = vec2(cos(a), sin(a)) * sqrt(fi / float(N));
      float mi = clamp(1.0 - texture2D(tScene, vUv + o * uR / uRes).a, 0.0, 1.0);
      g += o * mi; sum += mi;
    }
    float cover = sum / float(N);
    vec2 out2 = -g / float(N) * 2.2;
    vec3 n = normalize(vec3(out2 * 1.5, 1.0));
    vec3 L = normalize(vec3(uKey, 0.55));
    float lam = dot(n, L);
    float form = 1.0 + uKeyK * (lam - dot(vec3(0.0, 0.0, 1.0), L));
    float edge = smoothstep(0.8, 0.5, cover);
    float rd = length(out2) > 1e-4 ? max(dot(normalize(out2), normalize(uRimDir + 1e-5)), 0.0) : 0.0;
    float rim = edge * rd * rd;
    vec3 lit = col * uTint * form + uRim * uRimK * rim;
    gl_FragColor = vec4(mix(col, lit, m), 1.0);
  }`;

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
  // a single broken or blinding pixel (a NaN, or a specular spike far past anything real) must not reach the bloom,
  // which would spread it into a white cloud over the frame
  vec3 tap(vec2 uv){
    vec3 c = texture2D(tScene, uv).rgb;
    if (!(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b)) return vec3(0.0);
    return clamp(c, vec3(0.0), vec3(40.0));
  }
  void main(){
    vec3 c0 = tap(vUv);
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
      acc += tap(uv) * m; w += m;
    }
    gl_FragColor = vec4(acc / w, 1.0);
  }`;

const OUT_FRAG = /* glsl */ `
  uniform sampler2D tColor; uniform vec2 uRes;
  uniform float uExposure; uniform float uFlash; uniform vec3 uFlashColor;
  uniform float uVig; uniform float uGrain; uniform float uGrainSeed; uniform float uSat; uniform float uContrast; uniform vec3 uShadowTint;
  uniform float uAgx;
  varying vec2 vUv;
  // AgX (the view transform Blender uses), with its "punchy" look so the cartoon colours keep their life
  vec3 agxContrast(vec3 x){ vec3 x2 = x * x; vec3 x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
  vec3 agx(vec3 color){
    const mat3 toRec2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
    const mat3 fromRec2020 = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
    const mat3 inset = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
    const mat3 outset = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
    const float minEv = -12.47393; const float maxEv = 4.026069;
    color = inset * (toRec2020 * color);
    color = clamp((log2(max(color, 1e-10)) - minEv) / (maxEv - minEv), 0.0, 1.0);
    color = agxContrast(color);
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = pow(max(color, 0.0), vec3(1.35));
    color = luma + 1.4 * (color - luma);
    color = outset * color;
    color = pow(max(vec3(0.0), color), vec3(2.2));
    return clamp(fromRec2020 * color, 0.0, 1.0);
  }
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
    col = uAgx > 0.5 ? agx(col) : neutral(col);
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
      uniforms: { tColor: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uExposure: { value: 1 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color("#FFFFFF") }, uVig: { value: 0.3 }, uGrain: { value: 0 }, uGrainSeed: { value: 0 }, uSat: { value: 1 }, uContrast: { value: 0 }, uShadowTint: { value: new THREE.Color("#000000") }, uAgx: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: OUT_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    const lit = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, tAO: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uR: { value: 20 }, uAO: { value: 1 }, uTint: { value: new THREE.Color("#FFFFFF") }, uKey: { value: new THREE.Vector2(-0.5, 0.8) }, uKeyK: { value: 0.4 }, uRim: { value: new THREE.Color("#FFFFFF") }, uRimDir: { value: new THREE.Vector2(1, 0.3) }, uRimK: { value: 0.6 } },
      vertexShader: VERT,
      fragmentShader: LIT_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    const rtLit = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dof);
    quad.frustumCulled = false;
    const s = new THREE.Scene();
    s.add(quad);
    const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.6, 0.6, 1.0);
    const matte = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null } },
      vertexShader: VERT,
      fragmentShader: "uniform sampler2D tScene; varying vec2 vUv; void main(){ float m = clamp(texture2D(tScene, vUv).r, 0.0, 1.0); gl_FragColor = vec4(vec3(m), 1.0); }",
      depthTest: false,
      depthWrite: false,
    });
    const white = new THREE.MeshBasicMaterial({ color: "#FFFFFF", side: THREE.DoubleSide, toneMapped: false, fog: false });
    return { white, matte, depth, rtScene, rtA, rtB, rtLit, dof, out, lit, quad, scene: s, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), bloom, gtao: null as GTAOPass | null };
  }, []);
  useEffect(
    () => () => {
      kit.rtScene.dispose();
      kit.rtA.dispose();
      kit.rtB.dispose();
      kit.rtLit.dispose();
      kit.lit.dispose();
      kit.gtao?.dispose();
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
      kit.rtLit.setSize(size.x, size.y);
      kit.bloom.setSize(size.x, size.y);
      kit.gtao?.setSize(size.x, size.y);
    }
    const { lens, exposure = 1, bloom = 0.55, bloomRadius = 0.6, bloomThreshold = 1.0, flash = 0, flashColor = "#FFFFFF", vignette = 0.34, grain = 0.012, grainSeed = 0, saturation = 1.06, contrast = 0.22, shadowTint = "#2A3A7A", look, cardLight, ao = 1 } = p.current;
    const px = size.x / 1080;
    const lit = look === "lit";
    // 1: the scene, in linear HDR, with its depth (in the lit look the cards mark themselves with alpha 0)
    CARD_MARK.value = lit ? 1 : 0;
    gl.setRenderTarget(kit.rtScene);
    gl.clear();
    gl.render(scene, camera);
    CARD_MARK.value = 0;
    if (p.current.matte) {
      // every drawn thing in plain white on black: the cards' exact outline
      const bgWas = scene.background;
      scene.background = null;
      scene.overrideMaterial = kit.white;
      // (a glow is light, not a thing: painted white it was a black box round the head)
      const glows: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if ((o as THREE.Sprite).isSprite && o.visible && (o as THREE.Sprite).material.blending === THREE.AdditiveBlending) glows.push(o);
      });
      glows.forEach((o) => (o.visible = false));
      gl.setRenderTarget(kit.rtScene);
      gl.setClearColor(0x000000, 1);
      gl.clear();
      gl.render(scene, camera);
      glows.forEach((o) => (o.visible = true));
      scene.overrideMaterial = null;
      scene.background = bgWas;
      kit.matte.uniforms.tScene.value = kit.rtScene.texture;
      kit.quad.material = kit.matte;
      gl.setRenderTarget(null);
      gl.render(kit.scene, kit.cam);
      return;
    }
    let colorTex = kit.rtScene.texture;
    if (lit) {
      // 1b: ambient occlusion from the depth, then the set's light on the cards
      if (!kit.gtao) {
        kit.gtao = new GTAOPass(scene, camera, size.x, size.y, { depthTexture: kit.depth });
        kit.gtao.output = GTAOPass.OUTPUT.Off;
        kit.gtao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 16, distanceFallOff: 0.6 });
        kit.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
      }
      kit.gtao.render(gl, kit.rtLit, kit.rtScene, 0, false);
      const l = kit.lit.uniforms;
      const cl = cardLight ?? {};
      const toView = (v: [number, number, number] | undefined, def: [number, number, number]) => {
        const w = new THREE.Vector3(...(v ?? def)).normalize().transformDirection(camera.matrixWorldInverse);
        return new THREE.Vector2(w.x, w.y);
      };
      l.tScene.value = kit.rtScene.texture;
      l.tAO.value = kit.gtao.pdRenderTarget.texture;
      l.uRes.value.copy(size);
      l.uR.value = 16 * px;
      l.uAO.value = ao;
      l.uTint.value.set(cl.tint ?? "#FFFFFF").multiplyScalar(cl.tintK ?? 1);
      l.uKey.value.copy(toView(cl.key, [-0.5, 0.8, 0.6]));
      l.uKeyK.value = cl.keyK ?? 0.45;
      l.uRim.value.set(cl.rim ?? "#FFFFFF");
      l.uRimDir.value.copy(toView(cl.rimDir, [0.6, 0.4, -0.7]));
      l.uRimK.value = cl.rimK ?? 0.7;
      kit.quad.material = kit.lit;
      gl.setRenderTarget(kit.rtLit);
      gl.render(kit.scene, kit.cam);
      colorTex = kit.rtLit.texture;
    }
    // 2: the lens blur
    const d = kit.dof.uniforms;
    d.tScene.value = colorTex;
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
    o.uAgx.value = lit ? 1 : 0;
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

/**
 * Image-based light from a sky material: the sky is baked once into a prefiltered environment map, so every standard
 * material gets soft fill from the sky's colours and real reflections (car paint, metal, glass), as in Blender's world light.
 */
export const SkyEnv: React.FC<{ material: THREE.Material; intensity?: number; name: string }> = ({ material, intensity = 0.6, name }) => {
  const { gl, scene } = useThree();
  const tex = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), material));
    const rt = pm.fromScene(s, 0, 0.1, 100);
    pm.dispose();
    return rt;
    // one bake per sky
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, name]);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    scene.environment = tex.texture;
    scene.environmentIntensity = intensity;
  }, -3);
  return null;
};
