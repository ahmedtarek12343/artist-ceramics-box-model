import { useFrame, useThree } from "@react-three/fiber";
import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export type ComicPostProps = {
  /** Halftone cell size in pixels at 1080 px width. */
  dotSize?: number;
  /** Grid angle in degrees. */
  angle?: number;
  /** 0..1: how strongly the dots darken shadows / mid-tones. Highlights always stay clean. */
  strength?: number;
  dotColor?: string;
  /** Paper grain opacity (0 = off). */
  grain?: number;
  /** Grain seed: pass grainStep(frame) so it re-seeds every 2 frames. */
  grainSeed?: number;
  /** Optional printed-comic colour misregistration in pixels (off by default). */
  misregistration?: number;
  /** 0..1 darkening toward the corners (focuses the eye, adds depth). */
  vignette?: number;
};

const FRAG = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uRes;
  uniform float uDot; uniform float uAngle; uniform float uStrength; uniform vec3 uDotColor;
  uniform float uGrain; uniform float uGrainSeed; uniform float uMis; uniform float uVig;
  varying vec2 vUv;
  float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  void main(){
    vec4 s = texture2D(tScene, vUv);
    vec3 col = s.rgb;
    if (uMis > 0.0) col.r = texture2D(tScene, vUv + vec2(uMis, 0.0) / uRes).r;
    // alpha carries the light level written by the toon / flat materials: 1 = lit, lower = shadow
    float dark = clamp(1.0 - s.a, 0.0, 1.0);
    float scale = uRes.x / 1080.0;
    float c = cos(uAngle), sn = sin(uAngle);
    vec2 g = mat2(c, -sn, sn, c) * (vUv * uRes) / (uDot * scale);
    float d = length(fract(g) - 0.5);
    float r = sqrt(dark) * 0.62;
    float aa = 1.2 / (uDot * scale);
    float dotMask = (1.0 - smoothstep(r - aa, r + aa, d)) * step(0.02, dark);
    col = mix(col, uDotColor, dotMask * uStrength);
    col *= 1.0 - uVig * smoothstep(0.5, 1.0, length((vUv - 0.5) * vec2(1.0, 1.15)) * 1.3);
    // paper grain
    float n = hash(floor(vUv * uRes / (1.5 * scale)) + uGrainSeed * 37.0) - 0.5;
    col += n * uGrain;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/**
 * Post pass: renders the scene to a target, then draws it with comic halftone dots in the shadows,
 * and paper grain. Put exactly one inside a ThreeCanvas (ComicStage does this for you).
 */
export const ComicPost: React.FC<ComicPostProps> = (props) => {
  const { gl, scene, camera } = useThree();
  const p = useRef(props);
  p.current = props;
  const post = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uDot: { value: 7 },
        uAngle: { value: Math.PI / 4 },
        uStrength: { value: 0.55 },
        uDotColor: { value: new THREE.Color("#0B0A1E") },
        uGrain: { value: 0.05 },
        uGrainSeed: { value: 0 },
        uMis: { value: 0 },
        uVig: { value: 0.3 },
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
    });
    const s = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    s.add(quad);
    return { scene: s, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mat, quad };
  }, []);
  const rt = useMemo(() => new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType }), []);
  useEffect(
    () => () => {
      rt.dispose();
      post.mat.dispose();
      post.quad.geometry.dispose();
    },
    [rt, post],
  );
  const size = useMemo(() => new THREE.Vector2(), []);
  useFrame(() => {
    gl.getDrawingBufferSize(size);
    if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y);
    const { dotSize = 7, angle = 45, strength = 0.55, dotColor = "#0B0A1E", grain = 0.05, grainSeed = 0, misregistration = 0, vignette = 0.32 } = p.current;
    const u = post.mat.uniforms;
    u.tScene.value = rt.texture;
    u.uRes.value.copy(size);
    u.uDot.value = dotSize;
    u.uAngle.value = (angle * Math.PI) / 180;
    u.uStrength.value = strength;
    u.uDotColor.value.set(dotColor);
    u.uGrain.value = grain;
    u.uGrainSeed.value = grainSeed;
    u.uMis.value = misregistration;
    u.uVig.value = vignette;
    gl.setRenderTarget(rt);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.render(post.scene, post.cam);
  }, 1);
  return null;
};
