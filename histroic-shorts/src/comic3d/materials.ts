import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * How shading reaches the halftone pass: every material writes a "light level" into the
 * alpha channel of the scene render target (1 = fully lit / clean, lower = shadow -> dots).
 */

let gradient: THREE.DataTexture | null = null;
/** Hard 3-step gradient map (dark / mid / light), NearestFilter so the bands stay hard-edged. */
export const getGradientMap = (steps: [number, number, number] = [80, 160, 255]) => {
  if (gradient) return gradient;
  const tex = new THREE.DataTexture(new Uint8Array(steps), 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  gradient = tex;
  return tex;
};

const ALPHA_FROM_BAND = `
#include <dithering_fragment>
#if NUM_DIR_LIGHTS > 0
  gl_FragColor.a = texture2D( gradientMap, vec2( dot( normal, directionalLights[ 0 ].direction ) * 0.5 + 0.5, 0.0 ) ).r;
#endif
`;

const toonCache = new Map<string, THREE.MeshToonMaterial>();
/** MeshToonMaterial with the 3-step gradient map; also writes its light band to alpha for the halftone pass. */
export const getToonMaterial = (color: string) => {
  const hit = toonCache.get(color);
  if (hit) return hit;
  const mat = new THREE.MeshToonMaterial({ color, gradientMap: getGradientMap() });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <dithering_fragment>", ALPHA_FROM_BAND);
  };
  toonCache.set(color, mat);
  return mat;
};

/**
 * Set to 1 while a CineStage with the lit look renders: every card pixel then writes alpha 0, so the post pass
 * can find the characters on screen and light them (form, rim, colour of the set's light). 0 everywhere else.
 */
export const CARD_MARK = { value: 0 };
const inkCache = new Map<string, THREE.MeshBasicMaterial>();
/**
 * Flat unlit colour for 2D cards. `shade` (0..1) is written to alpha: 1 = clean, lower = halftone dots.
 */
export const getFlatMaterial = (color: string, shade = 1) => {
  const key = `${color}|${shade}`;
  const hit = inkCache.get(key);
  if (hit) return hit;
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false, fog: false });
  mat.opacity = shade; // carried to the shader's `opacity` uniform; the material stays opaque
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCardMark = CARD_MARK;
    shader.fragmentShader =
      "uniform float uCardMark;\n" +
      shader.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  gl_FragColor.a = opacity * (1.0 - uCardMark);");
  };
  inkCache.set(key, mat);
  return mat;
};

/** Inverted-hull outline: black back faces pushed out along (smoothed) normals, with line boil. */
export const makeOutlineMaterial = (color: string) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uWidth: { value: 0.04 },
      uBoil: { value: 0 },
      uBoilAmp: { value: 0.25 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      uniform float uWidth; uniform float uBoil; uniform float uBoilAmp;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 wn = normalize(mat3(modelMatrix) * normal);
        float wob = 1.0 + uBoilAmp * (hash(position * 3.7 + uBoil * 1.37) - 0.5) * 2.0;
        wp.xyz += wn * uWidth * wob;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main(){ gl_FragColor = vec4(uColor, 1.0); }`,
  });

/** Copy of a geometry with welded vertices and smooth normals, so the hull has no gaps at hard edges. */
export const makeHullGeometry = (geometry: THREE.BufferGeometry) => {
  const g = geometry.clone();
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const merged = mergeVertices(g, 1e-4);
  merged.computeVertexNormals();
  return merged;
};
