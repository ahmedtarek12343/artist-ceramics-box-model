import React, { useEffect, useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Flare, SkyEnv } from "../comic3d/CineStage";
import { V3 } from "../comic3d/InkTube";
import { booksTex, checkerTex, plankTex, stoneTex, windowGlowTex, windowTex } from "../comic3d/textures";

// The two multiverse sets of "Who might not survive Avengers: Doomsday?": the end of time where Loki holds the
// timelines, and a city at dusk with other worlds coming into its sky.

const geoCache = new Map<string, THREE.BufferGeometry>();
/** A bevelled box, cached by size. */
export const rbox = (w: number, h: number, d: number, r = 0.05) => {
  const k = `${w}|${h}|${d}|${r}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 3, r);
    geoCache.set(k, g);
  }
  return g;
};
const VSKY = `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NOISE = `
  float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.5; float s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }`;
const SKY_GEO = new THREE.SphereGeometry(400, 48, 24);

// ================================================================== the end of time
/** The void past the last timeline: near-black blue, violet and teal nebula, stars, a green glow where the tree grows. */
export const voidSky = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uGlow: { value: 1 } },
  vertexShader: VSKY,
  fragmentShader: `uniform float uT; uniform float uGlow; varying vec3 vP; ${NOISE}
    void main() {
      vec2 uv = vec2(atan(vP.x, -vP.z), vP.y * 1.6);
      vec3 c = mix(vec3(0.02, 0.03, 0.06), vec3(0.04, 0.03, 0.09), smoothstep(-0.4, 0.8, vP.y));
      float n = fbm(uv * 1.7 + vec2(uT * 0.002, 0.0));
      float m = fbm(uv * 3.1 - vec2(0.0, uT * 0.003));
      c += vec3(0.16, 0.06, 0.24) * smoothstep(0.45, 0.85, n) * 0.9;
      c += vec3(0.02, 0.2, 0.18) * smoothstep(0.55, 0.9, m) * 0.7;
      float st = hs(floor(uv * 260.0));
      c += vec3(0.9, 0.95, 1.0) * step(0.9965, st) * (0.6 + 0.4 * sin(uT * 0.2 + st * 80.0));
      float g = max(0.0, dot(vP, normalize(vec3(0.0, 0.45, -1.0))));
      c += vec3(0.2, 0.7, 0.4) * pow(g, 14.0) * 0.3 * uGlow + vec3(0.9, 0.75, 0.35) * pow(g, 40.0) * 0.3 * uGlow;
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});

/** A tube along a smooth curve that knows how far along it each vertex is (for light running along the strand). */
const strandGeo = (ctrl: V3[], r0: number, r1: number, seg = 90, radial = 6) => {
  const curve = new THREE.CatmullRomCurve3(ctrl.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const frames = curve.computeFrenetFrames(seg, false);
  const pos: number[] = [];
  const along: number[] = [];
  const nrm: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const p = curve.getPointAt(t);
    const r = lerpN(r0, r1, t) * (0.75 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.6)));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cx = Math.cos(a);
      const sy = Math.sin(a);
      const nx = cx * N.x + sy * B.x;
      const ny = cx * N.y + sy * B.y;
      const nz = cx * N.z + sy * B.z;
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
      nrm.push(nx, ny, nz);
      along.push(t);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      idx.push(a, a + radial, b, b, a + radial, b + radial);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("along", new THREE.Float32BufferAttribute(along, 1));
  g.setIndex(idx);
  return g;
};
const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;

const strandMat = (color: string) =>
  new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uGrow: { value: 1 }, uT: { value: 0 }, uPhase: { value: 0 }, uK: { value: 1 }, uWave: { value: -1 } },
    vertexShader: `attribute float along; varying float vA; varying vec3 vN; varying vec3 vV;
      void main() { vA = along; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uGrow; uniform float uT; uniform float uPhase; uniform float uK; uniform float uWave;
      varying float vA; varying vec3 vN; varying vec3 vV;
      void main() {
        float vis = smoothstep(uGrow + 0.015, uGrow - 0.015, vA);
        float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
        float pulse = exp(-pow((vA - fract(uT * 0.012 + uPhase)) * 10.0, 2.0)) * 1.6;
        float wave = exp(-pow((vA - uWave) * 7.0, 2.0)) * 3.0;
        float tip = smoothstep(uGrow - 0.05, uGrow, vA) * 2.0;
        vec3 c = uColor * (0.55 + 0.9 * core + pulse + wave + tip) * uK;
        gl_FragColor = vec4(c * vis, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

export type StrandSet = { grow: number; wave: number; k: number; t: number };
/**
 * The timelines: bundles of light from Loki's two hands, sweeping back into one trunk behind his throne and branching
 * across the void like a tree. `grow` reveals them from his hands outward, `wave` runs a bright band along all of them.
 */
export const Timelines: React.FC<{ handL: V3; handR: V3 } & StrandSet> = ({ handL, handR, grow, wave, k, t }) => {
  const key = `${handL.map((v) => v.toFixed(2)).join()}|${handR.map((v) => v.toFixed(2)).join()}`;
  const strands = useMemo(() => {
    const out: { geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial }[] = [];
    const cols = ["#6CFFA8", "#8CFFC8", "#FFD76A", "#7AF0FF", "#B8FF8A"];
    [-1, 1].forEach((s) => {
      const h = s < 0 ? handL : handR;
      for (let j = 0; j < 7; j++) {
        const r = (q: string) => random(`tl${s}${j}${q}`) - 0.5;
        const a = s * (0.22 + 0.19 * j + 0.1 * r("a"));
        const ctrl: V3[] = [
          h,
          [h[0] + s * 0.32 + 0.1 * r("x1"), h[1] + 0.22 + 0.12 * r("y1"), h[2] - 0.25],
          [s * (1.15 + 0.14 * j), h[1] + 1.1 + 0.3 * r("y2"), -1.7 + 0.3 * r("z2")],
          [s * (0.38 + 0.06 * j), 5.4 + 0.3 * r("y3"), -3.7],
          [s * 0.12 + 0.08 * (j - 3), 8.4, -4.5 + 0.2 * r("z4")],
          [Math.sin(a) * 3.0, 8.6 + Math.cos(a) * 4.0, -5.0 + 1.2 * r("z5")],
          [Math.sin(a) * 5.4, 8.6 + Math.cos(a) * 8.0, -5.6 + 2.0 * r("z6")],
        ];
        out.push({ geo: strandGeo(ctrl, 0.03, 0.022), mat: strandMat(cols[(j + (s > 0 ? 2 : 0)) % cols.length]) });
        // finer offshoots from the outer branches
        if (j % 2 === 0) {
          const b = a + s * 0.22;
          out.push({
            geo: strandGeo([ctrl[4], ctrl[5], [Math.sin(b) * 4.4, 8.6 + Math.cos(b) * 6.6, ctrl[5][2] - 0.6], [Math.sin(b + s * 0.1) * 6.6, 8.6 + Math.cos(b) * 10.2, ctrl[5][2] - 1.4]], 0.018, 0.012),
            mat: strandMat(cols[(j + 1) % cols.length]),
          });
        }
      }
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(
    () => () =>
      strands.forEach((s) => {
        s.geo.dispose();
        s.mat.dispose();
      }),
    [strands],
  );
  return (
    <group>
      {strands.map((s, i) => {
        const u = s.mat.uniforms;
        u.uGrow.value = grow;
        u.uWave.value = wave;
        u.uK.value = k;
        u.uT.value = t;
        u.uPhase.value = random(`tlp${i}`);
        return <mesh key={i} geometry={s.geo} material={s.mat} frustumCulled={false} />;
      })}
    </group>
  );
};

let EM: ReturnType<typeof makeEndMats> | null = null;
const makeEndMats = () => {
  const st = stoneTex("#4A4A58");
  const top = st.clone();
  top.repeat.set(4, 4);
  top.needsUpdate = true;
  return {
    floor: new THREE.MeshStandardMaterial({ map: top, bumpMap: top, bumpScale: 2, roughness: 0.6, metalness: 0.1 }),
    stone: new THREE.MeshStandardMaterial({ map: st, bumpMap: st, bumpScale: 2, roughness: 0.85 }),
    under: new THREE.MeshStandardMaterial({ color: "#2A2A34", roughness: 0.95, flatShading: true }),
    gold: new THREE.MeshStandardMaterial({ color: "#C8A040", roughness: 0.3, metalness: 1 }),
    rubble: new THREE.MeshStandardMaterial({ color: "#5A5A68", roughness: 0.9, flatShading: true }),
  };
};
const endMats = () => (EM ??= makeEndMats());
/** A craggy rock: a rounded-off icosahedron with its corners pushed in and out. */
const ROCK_GEO = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let k = seen.get(key);
    if (k === undefined) {
      k = 0.72 + 0.4 * random(`rock${seen.size}`);
      seen.set(key, k);
    }
    p.setXYZ(i, v.x * k, v.y * k * 0.8, v.z * k);
  }
  g.computeVertexNormals();
  return g;
})();

/** The Citadel at the end of time. `seat` is the throne's seat height above the platform. */
export const EndOfTime: React.FC<{ frame: number; glow?: number; fg?: V3[]; seat?: number }> = ({ frame, glow = 1, fg = [], seat = 0.6 }) => {
  voidSky.uniforms.uT.value = frame;
  voidSky.uniforms.uGlow.value = glow;
  const M = endMats();
  const rocks = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const a = Math.PI * (1.05 + random(`rk-a${i}`) * 0.9);
        const r = 5 + random(`rk-r${i}`) * 9;
        return { p: [Math.cos(a) * r, -1 + random(`rk-y${i}`) * 9, -2 + Math.sin(a) * r * 0.8] as V3, s: 0.15 + random(`rk-s${i}`) * 0.5, sp: (random(`rk-v${i}`) - 0.5) * 0.02 };
      }),
    [],
  );
  return (
    <>
      <mesh geometry={SKY_GEO} material={voidSky} />
      <SkyEnv material={voidSky} name="void" intensity={0.5} />
      <hemisphereLight args={["#6A78C8", "#10101A", 0.25]} />
      {/* the tree's light from behind and above: the rim on everything */}
      <directionalLight position={[0, 9, -8]} intensity={2.2 * glow} color="#9AFFC0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 8, -8, 1, 40]} />
      </directionalLight>
      <directionalLight position={[-4, 5, 9]} intensity={0.9} color="#8A9CFF" />
      <pointLight position={[0, 5.5, -3.2]} color="#7DFFB0" intensity={30 * glow} distance={14} decay={1.6} />
      {/* the platform: a disc of flagstones with a gold ring, broken rim stones, the rock it was torn from underneath */}
      <mesh position={[0, 0.3, 0]} material={M.floor} receiveShadow castShadow>
        <cylinderGeometry args={[4.4, 4.3, 0.6, 48]} />
      </mesh>
      <mesh position={[0, -1.6, 0]} rotation={[Math.PI, 0, 0]} material={M.under}>
        <coneGeometry args={[4.3, 3.4, 9, 1]} />
      </mesh>
      <mesh position={[0, 0.61, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.gold}>
        <ringGeometry args={[2.7, 2.82, 64]} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        return <mesh key={`rs${i}`} position={[Math.cos(a) * 4.1, 0.7 + (i % 3) * 0.08, Math.sin(a) * 4.1]} rotation={[0.2 * i, a, 0.3]} geometry={rbox(0.6, 0.3 + (i % 3) * 0.15, 0.5, 0.04)} material={M.stone} castShadow />;
      })}
      {/* the throne */}
      <group position={[0, 0.6, -1.8]}>
        <mesh position={[0, seat / 2, 0]} geometry={rbox(1.4, seat, 1.0, 0.06)} material={M.stone} castShadow receiveShadow />
        <mesh position={[0, seat + 1.05, -0.42]} geometry={rbox(1.5, 2.7, 0.28, 0.06)} material={M.stone} castShadow />
        <mesh position={[0, seat + 2.6, -0.42]} rotation={[0, Math.PI / 4, 0]} material={M.stone} castShadow>
          <coneGeometry args={[0.75, 0.7, 4]} />
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.72, seat + 0.25, 0]} geometry={rbox(0.22, 0.5, 1.0, 0.05)} material={M.stone} castShadow />
        ))}
        <mesh position={[0, seat + 2.35, -0.26]} geometry={rbox(1.56, 0.08, 0.06, 0.02)} material={M.gold} />
        <mesh position={[0, seat + 0.02, 0.5]} geometry={rbox(1.44, 0.06, 0.06, 0.02)} material={M.gold} />
      </group>
      {/* snapped columns round the back of the platform */}
      {[[-3.3, -1.6, 3.4, 0.08], [3.4, -1.3, 2.4, -0.12], [-2.2, -3.2, 1.6, 0.15], [2.3, -3.3, 3.0, -0.05]].map(([x, z, hgt, tilt], i) => (
        <group key={`col${i}`} position={[x, 0.6, z]} rotation={[0, 0, tilt]}>
          <mesh position={[0, hgt / 2, 0]} material={M.stone} castShadow receiveShadow>
            <cylinderGeometry args={[0.32, 0.36, hgt, 14]} />
          </mesh>
          <mesh position={[0, hgt + 0.05, 0]} rotation={[0.3, i, 0.2]} material={M.rubble} scale={0.36}>
            <primitive object={ROCK_GEO} attach="geometry" />
          </mesh>
        </group>
      ))}
      {rocks.map((r, i) => (
        <mesh key={`rk${i}`} position={[r.p[0], r.p[1] + Math.sin(frame * 0.02 + i) * 0.15, r.p[2]]} rotation={[frame * r.sp, frame * r.sp * 1.3 + i, 0]} scale={r.s} geometry={ROCK_GEO} material={M.rubble} castShadow />
      ))}
      {fg.map((p, i) => (
        <mesh key={`fg${i}`} position={[p[0], p[1] + Math.sin(frame * 0.025 + i * 2) * 0.08, p[2]]} rotation={[frame * 0.004 + i, frame * 0.006 + i * 2, 0.4]} scale={0.32 + 0.1 * i} geometry={ROCK_GEO} material={M.rubble} />
      ))}
      {/* time dust rising through the light */}
      {Array.from({ length: 28 }, (_, i) => (
        <Flare key={`td${i}`} at={[(random(`tdx${i}`) - 0.5) * 9 + Math.sin(frame * 0.02 + i) * 0.3, ((random(`tdy${i}`) * 8 + frame * 0.012 * (1 + (i % 3))) % 8) - 0.5, 2 - random(`tdz${i}`) * 8]} size={0.06 + 0.04 * (i % 3)} color={i % 3 ? "#9AFFC8" : "#FFE08A"} power={1.8} k={0.7} />
      ))}
    </>
  );
};

// ================================================================== the city, and the other worlds in its sky
export const duskSky = new THREE.ShaderMaterial({
  uniforms: { uEerie: { value: 0 } },
  vertexShader: VSKY,
  fragmentShader: `uniform float uEerie; varying vec3 vP;
    void main() {
      float y = vP.y;
      vec3 hor = mix(vec3(1.0, 0.56, 0.34), vec3(0.9, 0.42, 0.55), uEerie);
      vec3 mid = mix(vec3(0.62, 0.36, 0.52), vec3(0.42, 0.26, 0.6), uEerie);
      vec3 top = mix(vec3(0.1, 0.12, 0.3), vec3(0.08, 0.06, 0.22), uEerie);
      vec3 c = y < 0.0 ? hor * 0.6 : mix(mix(hor, mid, smoothstep(0.0, 0.16, y)), top, smoothstep(0.12, 0.7, y));
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});

/** The same city at other hours: a clear day, dawn, and a blue moonlit night. */
export type CityTime = "dusk" | "day" | "dawn" | "night";
const flatSky = (hor: string, mid: string, top: string) =>
  new THREE.ShaderMaterial({
    vertexShader: VSKY,
    fragmentShader: `varying vec3 vP;
    void main() {
      float y = vP.y;
      vec3 hor = vec3(${hor}); vec3 mid = vec3(${mid}); vec3 top = vec3(${top});
      vec3 c = y < 0.0 ? hor * 0.92 : mix(mix(hor, mid, smoothstep(0.0, 0.2, y)), top, smoothstep(0.15, 0.75, y));
      gl_FragColor = vec4(c, 1.0);
    }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
const CITY_SKY: Record<Exclude<CityTime, "dusk">, THREE.ShaderMaterial> = {
  day: flatSky("0.8, 0.9, 1.0", "0.42, 0.68, 0.98", "0.14, 0.4, 0.9"),
  dawn: flatSky("1.0, 0.78, 0.56", "0.72, 0.74, 0.92", "0.3, 0.48, 0.88"),
  night: flatSky("0.16, 0.26, 0.52", "0.06, 0.1, 0.3", "0.02, 0.03, 0.11"),
};

export type PlanetKind = "earth" | "red" | "ringed";
const planetMat = (kind: PlanetKind) =>
  new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uSun: { value: new THREE.Vector3(-0.6, 0.25, 0.75).normalize() }, uT: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vO; varying vec3 vV;
      void main() { vO = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uK; uniform vec3 uSun; uniform float uT; varying vec3 vN; varying vec3 vW; varying vec3 vO; varying vec3 vV; ${NOISE}
      void main() {
        vec2 uv = vec2(atan(vO.x, vO.z) * 1.6 + uT * 0.0015, vO.y * 2.4);
        vec3 c;
        ${
          kind === "earth"
            ? `float land = smoothstep(0.52, 0.56, fbm(uv * 1.6));
               c = mix(vec3(0.08, 0.22, 0.52), mix(vec3(0.22, 0.42, 0.2), vec3(0.6, 0.52, 0.34), fbm(uv * 4.0)), land);
               float cl = smoothstep(0.55, 0.75, fbm(uv * 2.4 + vec2(uT * 0.003, 0.0)));
               c = mix(c, vec3(0.95), cl * 0.85);
               c = mix(c, vec3(0.92, 0.95, 1.0), smoothstep(0.8, 0.95, abs(vO.y)));`
            : kind === "red"
              ? `float n = fbm(uv * 2.2); c = mix(vec3(0.55, 0.16, 0.08), vec3(0.85, 0.42, 0.2), n);
                 c *= 0.75 + 0.35 * smoothstep(0.3, 0.7, fbm(uv * 6.0));`
              : `float b = sin(vO.y * 22.0 + fbm(uv * 3.0) * 4.0); c = mix(vec3(0.42, 0.3, 0.62), vec3(0.78, 0.62, 0.86), 0.5 + 0.5 * b);`
        }
        float d = max(dot(normalize(vN), uSun), 0.0);
        vec3 lit = c * (0.08 + 1.05 * d);
        float rim = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0);
        vec3 atm = ${kind === "earth" ? "vec3(0.45, 0.7, 1.0)" : kind === "red" ? "vec3(1.0, 0.55, 0.35)" : "vec3(0.8, 0.6, 1.0)"};
        lit += atm * rim * (0.35 + 0.9 * d) * 1.3;
        gl_FragColor = vec4(lit, uK);
      }`,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: true,
  });
const ringMat = () =>
  new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uK; varying vec3 vP; void main() { float r = length(vP.xy); float b = 0.5 + 0.5 * sin(r * 0.9); float a = smoothstep(1.35, 1.45, r / 30.0) * smoothstep(2.3, 2.1, r / 30.0) * (0.4 + 0.5 * b);
      gl_FragColor = vec4(vec3(0.85, 0.75, 0.95) * (0.6 + 0.4 * b), a * uK); }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
const PLANET_GEO = new THREE.SphereGeometry(1, 96, 64);
const PLANETS = new Map<string, THREE.ShaderMaterial>();
let RING: THREE.ShaderMaterial | null = null;
/** A world hanging in the sky, lit by the setting sun, with a glowing rim of atmosphere. `k` fades it in. */
export const Planet: React.FC<{ kind: PlanetKind; at: V3; r: number; k: number; frame: number; spin?: number; /** One material per id, so several worlds of a kind fade in on their own. */ id?: string }> = ({ kind, at, r, k, frame, spin = 0, id = "" }) => {
  const key = `${kind}${id}`;
  let m = PLANETS.get(key);
  if (!m) {
    m = planetMat(kind);
    PLANETS.set(key, m);
  }
  m.uniforms.uK.value = Math.min(1, k);
  m.uniforms.uT.value = frame;
  if (k <= 0.001) return null;
  const ring = kind === "ringed" ? (RING ??= ringMat()) : null;
  if (ring) ring.uniforms.uK.value = Math.min(1, k);
  return (
    <group position={at} rotation={[0.3, spin, 0.2]}>
      <mesh geometry={PLANET_GEO} material={m} scale={r} renderOrder={-5} />
      {ring ? (
        <mesh rotation={[1.25, 0, 0.25]} material={ring} renderOrder={-4}>
          <ringGeometry args={[r * 1.35, r * 2.35, 96]} />
        </mesh>
      ) : null}
    </group>
  );
};

type Facade = "dark" | "stone" | "glass";
const FACADES: Record<Facade, { seed: string; lit: number; base: string; rough: number; metal: number }> = {
  dark: { seed: "a", lit: 0.42, base: "#2A2E3A", rough: 0.6, metal: 0.2 },
  stone: { seed: "b", lit: 0.32, base: "#8A7466", rough: 0.85, metal: 0 },
  glass: { seed: "c", lit: 0.55, base: "#22324A", rough: 0.22, metal: 0.6 },
};
const facadeCache = new Map<string, THREE.MeshStandardMaterial>();
/** A facade material whose windows stay the same size on any building (about 1.5 m wide, one floor per 3.3 m). */
// by day: red brick, sandstone and blue glass, the windows mirroring the sky; by night: blue-grey, fewer lights on
const FACADES_DAY: Record<Facade, { seed: string; lit: number; base: string; rough: number; metal: number }> = {
  dark: { seed: "a", lit: 0.5, base: "#B65A3E", rough: 0.85, metal: 0 },
  stone: { seed: "b", lit: 0.45, base: "#DCC8A4", rough: 0.85, metal: 0 },
  glass: { seed: "c", lit: 0.7, base: "#4C82C0", rough: 0.3, metal: 0.25 },
};
const FACADES_NIGHT: Record<Facade, { seed: string; lit: number; base: string; rough: number; metal: number }> = {
  dark: { seed: "a", lit: 0.22, base: "#1E2C4E", rough: 0.7, metal: 0.1 },
  stone: { seed: "b", lit: 0.18, base: "#34425F", rough: 0.85, metal: 0 },
  glass: { seed: "c", lit: 0.28, base: "#182A4C", rough: 0.3, metal: 0.4 },
};
const facade = (type: Facade, w: number, h: number, time: CityTime = "dusk") => {
  const rx = Math.max(0.5, Math.round((w / 9) * 2) / 2);
  const ry = Math.max(0.5, Math.round((h / 50) * 2) / 2);
  const sun = time === "day" || time === "dawn";
  const key = `${type}|${rx}|${ry}${time === "dusk" ? "" : `|${time}`}`;
  let m = facadeCache.get(key);
  if (!m) {
    const F = (sun ? FACADES_DAY : time === "night" ? FACADES_NIGHT : FACADES)[type];
    const glass = sun ? "#A8D0F4" : "#FFD08A";
    const t = windowTex(F.seed, F.lit, F.base, glass).clone();
    const e = windowGlowTex(F.seed, F.lit, "#FFD08A", F.base).clone();
    [t, e].forEach((x) => {
      x.repeat.set(rx, ry);
      x.needsUpdate = true;
    });
    m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: e, emissive: new THREE.Color(time === "night" ? "#FFE0A0" : "#FFC878"), emissiveIntensity: sun ? 0.12 : time === "night" ? 1.2 : 1.5, roughness: F.rough, metalness: F.metal });
    facadeCache.set(key, m);
  }
  return m;
};
let CM: ReturnType<typeof makeCityMats> | null = null;
const makeCityMats = () => ({
  roof: new THREE.MeshStandardMaterial({ color: "#4A4248", roughness: 0.95 }),
  ledge: new THREE.MeshStandardMaterial({ color: "#8A766A", roughness: 0.85 }),
  cap: new THREE.MeshStandardMaterial({ color: "#3A3640", roughness: 0.8 }),
  tank: new THREE.MeshStandardMaterial({ color: "#6A4A34", roughness: 0.85 }),
  iron: new THREE.MeshStandardMaterial({ color: "#2A2A30", roughness: 0.6, metalness: 0.7 }),
  unit: new THREE.MeshStandardMaterial({ color: "#9A9AA2", roughness: 0.5, metalness: 0.6 }),
  door: new THREE.MeshStandardMaterial({ color: "#5A3A2E", roughness: 0.7 }),
  street: new THREE.MeshStandardMaterial({ color: "#141018", roughness: 1 }),
});
let CMD: ReturnType<typeof makeCityMats> | null = null;
let CMN: ReturnType<typeof makeCityMats> | null = null;
const std0 = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const cityMats = (time: CityTime = "dusk") =>
  time === "day" || time === "dawn"
    ? (CMD ??= { roof: std0("#8E8C94", 0.95), ledge: std0("#C08A6C", 0.85), cap: std0("#6C6A74", 0.8), tank: std0("#A8703F", 0.85), iron: std0("#4A4A54", 0.6, 0.3), unit: std0("#C4C6CE", 0.5, 0.3), door: std0("#7A4A36", 0.7), street: std0("#6A6E78", 1) })
    : time === "night"
      ? (CMN ??= { roof: std0("#2A3048", 0.95), ledge: std0("#46506E", 0.85), cap: std0("#222840", 0.8), tank: std0("#4A4458", 0.85), iron: std0("#1E2230", 0.6, 0.5), unit: std0("#5A6480", 0.5, 0.5), door: std0("#34304A", 0.7), street: std0("#0A0E1C", 1) })
      : (CM ??= makeCityMats());
const GROUND_Y = -30;

type Tower = { x: number; z: number; w: number; d: number; h: number; type: Facade; tier: boolean; mast: boolean; ry: number };
const TowerMesh: React.FC<{ t: Tower; blink: number; time?: CityTime }> = ({ t, blink, time = "dusk" }) => {
  const M = cityMats(time);
  const h1 = t.tier ? t.h * 0.72 : t.h;
  const h2 = t.h - h1;
  return (
    <group position={[t.x, GROUND_Y, t.z]} rotation={[0, t.ry, 0]}>
      <mesh position={[0, h1 / 2, 0]} geometry={rbox(t.w, h1, t.d, 0.15)} material={facade(t.type, t.w, h1, time)} castShadow receiveShadow />
      <mesh position={[0, h1 + 0.25, 0]} geometry={rbox(t.w + 0.5, 0.5, t.d + 0.5, 0.08)} material={M.ledge} />
      {t.tier ? <mesh position={[0, h1 + h2 / 2, 0]} geometry={rbox(t.w * 0.66, h2, t.d * 0.66, 0.12)} material={facade(t.type, t.w * 0.66, h2, time)} castShadow /> : null}
      {t.tier ? <mesh position={[0, t.h + 0.25, 0]} geometry={rbox(t.w * 0.66 + 0.4, 0.5, t.d * 0.66 + 0.4, 0.08)} material={M.ledge} /> : null}
      <mesh position={[t.w * 0.12, t.h + 1.2, -t.d * 0.1]} geometry={rbox(t.w * 0.3, 2, t.d * 0.25, 0.08)} material={M.cap} />
      {t.mast && time !== "day" && time !== "dawn" ? (
        <>
          <mesh position={[0, t.h + 5, 0]} material={M.iron}>
            <cylinderGeometry args={[0.12, 0.25, 9, 6]} />
          </mesh>
          <Flare at={[0, t.h + 9.6, 0]} size={2.2} color="#FF4A3A" power={2.4} k={blink} />
        </>
      ) : null}
    </group>
  );
};

/** A rooftop in the city at dusk: tar roof, brick parapet, a wooden water tank, the stair hut; towers all round. */
const CLOUD_MAT = new THREE.MeshBasicMaterial({ color: "#FFFFFF", fog: false });
const CLOUD_GEO = new THREE.SphereGeometry(1, 20, 12);
/** A cartoon cloud: a row of puffs, flat underneath. */
const Cloud: React.FC<{ at: [number, number, number]; s: number; seed: string; tint?: string }> = ({ at, s, seed, tint }) => {
  const mat = useMemo(() => (tint ? new THREE.MeshBasicMaterial({ color: tint, fog: false }) : CLOUD_MAT), [tint]);
  return (
    <group position={at} scale={s}>
      {[-2.1, -1.0, 0.1, 1.2, 2.2].map((x, i) => {
        const r = 0.75 + 0.55 * random(`${seed}${i}`) * (i === 0 || i === 4 ? 0.5 : 1);
        return <mesh key={i} geometry={CLOUD_GEO} material={mat} position={[x, r * 0.35, 0]} scale={[r * 1.2, r * 0.8, r * 0.5]} />;
      })}
    </group>
  );
};

export const SkyCity: React.FC<{ frame: number; eerie?: number; time?: CityTime }> = ({ frame, eerie = 0, time = "dusk" }) => {
  duskSky.uniforms.uEerie.value = eerie;
  const M = cityMats(time);
  const sky = time === "dusk" ? duskSky : CITY_SKY[time];
  const sun = time === "day" || time === "dawn";
  // towers placed by direction from the roof (degrees right of straight ahead, -z): the middle stays low so the
  // sky over the city is open, tall towers stand either side and frame it when the camera looks up
  const towers = useMemo(() => {
    const out: Tower[] = [];
    const put = (az: number, d: number, w: number, h: number, type: Facade, tier: boolean, mast: boolean, seed: string) => {
      const a = (az * Math.PI) / 180;
      out.push({ x: -0.6 + Math.sin(a) * d, z: 4.4 - Math.cos(a) * d, w, d: w * (0.75 + 0.3 * random(`${seed}d`)), h, type, tier, mast, ry: (random(`${seed}r`) - 0.5) * 0.3 });
    };
    const types: Facade[] = ["dark", "stone", "glass"];
    // the far skyline, a band across the whole view
    for (let i = 0; i < 46; i++) {
      const az = -52 + (104 * i) / 45 + (random(`fb-a${i}`) - 0.5) * 2;
      const mid = Math.abs(az) < 16;
      const d = 75 + random(`fb-d${i}`) * 85;
      const h = mid ? 26 + random(`fb-h${i}`) * 18 : 32 + random(`fb-h${i}`) * 34;
      put(az, d, 9 + random(`fb-w${i}`) * 10, h, types[i % 3], random(`fb-t${i}`) > 0.6, !mid && random(`fb-m${i}`) > 0.75, `fb${i}`);
    }
    // tall towers either side, nearer
    for (let i = 0; i < 12; i++) {
      const sd = i % 2 ? 1 : -1;
      const az = sd * (19 + random(`ft-a${i}`) * 12);
      put(az, 42 + random(`ft-d${i}`) * 22, 11 + random(`ft-w${i}`) * 6, 85 + random(`ft-h${i}`) * 40, types[(i + 1) % 3], random(`ft-t${i}`) > 0.4, random(`ft-m${i}`) > 0.5, `ft${i}`);
    }
    // the low neighbouring buildings just past our parapet
    [
      [-22, 16, 10, 25],
      [-6, 19, 12, 23],
      [9, 15, 9, 26],
      [24, 18, 11, 27.5],
      [38, 14, 9, 24],
    ].forEach(([az, d, w, h], i) => put(az, d, w, h, types[(i + 2) % 3], false, false, `nb${i}`));
    return out;
  }, []);
  const blink = (i: number) => (Math.floor(frame / 18 + i * 0.7) % 2) * 0.9;
  return (
    <>
      <mesh geometry={SKY_GEO} material={sky} />
      <SkyEnv material={sky} name={time} intensity={sun ? 1.0 : 0.6} />
      <hemisphereLight args={time === "day" ? ["#CFE6FF", "#9A8C7C", 0.95] : time === "dawn" ? ["#FFE0C4", "#8C7A78", 0.8] : time === "night" ? ["#6C8CD0", "#10182C", 0.5] : ["#C8A0C8", "#2A2030", 0.35]} />
      {sun
        ? [[-62, 62, -150, 9], [38, 78, -170, 12], [86, 52, -140, 8], [-18, 96, -190, 11], [-105, 80, -160, 10]].map(([x, y, z, s], i) => <Cloud key={`cl${i}`} at={[x, y, z]} s={s} seed={`cl${i}`} tint={time === "dawn" ? "#FFE6D2" : undefined} />)
        : null}
      <directionalLight position={time === "day" ? [-26, 44, 30] : time === "night" ? [10, 40, -20] : [-30, 14, 25]} intensity={time === "day" ? 3.3 : time === "dawn" ? 2.8 : time === "night" ? 1.3 : 2.4} color={time === "day" ? "#FFF6E4" : time === "dawn" ? "#FFD0A0" : time === "night" ? "#A8C0FF" : "#FFB080"} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-14, 14, 14, -14, 1, 90]} />
      </directionalLight>
      {/* the streets far below */}
      <mesh position={[0, GROUND_Y, -60]} rotation={[-Math.PI / 2, 0, 0]} material={M.street}>
        <planeGeometry args={[500, 400]} />
      </mesh>
      {/* the rooftop we stand on: tar, a brick parapet round three sides, the stair hut, a water tank, AC units */}
      <mesh position={[0, -0.25, 0]} geometry={rbox(16, 0.5, 14, 0.04)} material={M.roof} receiveShadow />
      <mesh position={[0, -15.5, 0]} geometry={rbox(16, 30, 14, 0.1)} material={facade("stone", 16, 30, time)} />
      {[-1, 1].map((sd) => (
        <mesh key={`pp${sd}`} position={[sd * 7.8, 0.45, -1]} geometry={rbox(0.4, 0.9, 12, 0.05)} material={M.ledge} castShadow receiveShadow />
      ))}
      <mesh position={[0, 0.45, -6.8]} geometry={rbox(16, 0.9, 0.4, 0.05)} material={M.ledge} castShadow receiveShadow />
      <mesh position={[0, 0.93, -6.8]} geometry={rbox(16.2, 0.08, 0.55, 0.02)} material={M.cap} />
      <group position={[-4.6, 0, -2.4]}>
        <mesh position={[0, 1.3, 0]} geometry={rbox(2.4, 2.6, 2.2, 0.06)} material={M.ledge} castShadow receiveShadow />
        <mesh position={[0, 2.65, 0]} geometry={rbox(2.6, 0.14, 2.4, 0.03)} material={M.cap} castShadow />
        <mesh position={[0.3, 1.05, 1.11]} geometry={rbox(0.9, 2.0, 0.06, 0.02)} material={M.door} />
        <mesh position={[-0.7, 4.6, -0.5]} material={M.iron} castShadow>
          <cylinderGeometry args={[0.04, 0.06, 4, 6]} />
        </mesh>
        {[3.6, 4.6, 5.6].map((y) => (
          <mesh key={y} position={[-0.7, y, -0.5]} rotation={[0, 0, Math.PI / 2]} material={M.iron}>
            <cylinderGeometry args={[0.02, 0.02, 0.9, 4]} />
          </mesh>
        ))}
      </group>
      {[[-1.6, -5.2], [0.2, -5.4]].map(([x, z], i) => (
        <group key={`ac${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.5, 0]} geometry={rbox(1.4, 1.0, 1.0, 0.05)} material={M.unit} castShadow receiveShadow />
          <mesh position={[0, 1.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.iron}>
            <circleGeometry args={[0.36, 20]} />
          </mesh>
        </group>
      ))}
      <group position={[3.2, 0, -4.4]}>
        {[[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].map(([x, z], i) => (
          <mesh key={i} position={[x, 1.5, z]} material={M.iron} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 3, 8]} />
          </mesh>
        ))}
        <mesh position={[0, 3.1, 0]} geometry={rbox(2.3, 0.15, 2.3, 0.03)} material={M.iron} castShadow />
        <mesh position={[0, 4.4, 0]} material={M.tank} castShadow receiveShadow>
          <cylinderGeometry args={[1.25, 1.3, 2.5, 28]} />
        </mesh>
        {[3.5, 4.4, 5.3].map((y) => (
          <mesh key={y} position={[0, y, 0]} material={M.iron}>
            <torusGeometry args={[1.29, 0.035, 6, 32]} />
          </mesh>
        ))}
        <mesh position={[0, 6.05, 0]} material={M.tank} castShadow>
          <coneGeometry args={[1.4, 0.9, 28]} />
        </mesh>
      </group>
      {towers.map((t, i) => (
        <TowerMesh key={`tw${i}`} t={t} blink={blink(i)} time={time} />
      ))}
    </>
  );
};

// ================================================================== the study: Magneto and Xavier over a game of chess
/** The evening outside the study windows, and the light it gives the room. */
export const studySky = new THREE.ShaderMaterial({
  vertexShader: VSKY,
  fragmentShader: `varying vec3 vP;
    void main() {
      float y = vP.y;
      vec3 c = mix(vec3(1.0, 0.62, 0.38), vec3(0.36, 0.3, 0.5), smoothstep(-0.05, 0.5, y));
      c = mix(c, vec3(0.16, 0.12, 0.12), smoothstep(0.0, -0.3, y));
      float w = smoothstep(0.6, 0.95, max(dot(vP, normalize(vec3(-1.0, 0.15, 0.2))), 0.0));
      gl_FragColor = vec4(c + vec3(1.0, 0.7, 0.4) * w * 0.8, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});
const lathe = (pts: [number, number][], seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const BASE: [number, number][] = [[0, 0], [0.034, 0], [0.034, 0.008], [0.028, 0.014], [0.03, 0.02], [0.02, 0.026]];
export type PieceKind = "pawn" | "rook" | "bishop" | "queen" | "king";
const PIECES: Record<PieceKind, THREE.BufferGeometry> = {
  pawn: lathe([...BASE, [0.012, 0.05], [0.017, 0.054], [0.012, 0.058], [0.016, 0.066], [0.016, 0.074], [0.01, 0.082], [0, 0.084]]),
  rook: lathe([...BASE, [0.016, 0.06], [0.022, 0.066], [0.022, 0.084], [0.016, 0.084], [0.016, 0.078], [0, 0.078]]),
  bishop: lathe([...BASE, [0.012, 0.07], [0.018, 0.074], [0.012, 0.078], [0.017, 0.09], [0.012, 0.102], [0.004, 0.108], [0.006, 0.112], [0, 0.116]]),
  queen: lathe([...BASE, [0.012, 0.08], [0.02, 0.086], [0.013, 0.09], [0.02, 0.11], [0.014, 0.114], [0.008, 0.118], [0, 0.122]]),
  king: lathe([...BASE, [0.013, 0.086], [0.021, 0.092], [0.014, 0.096], [0.019, 0.116], [0.012, 0.12], [0, 0.12]]),
};
const CROSS_V = new THREE.BoxGeometry(0.006, 0.026, 0.006);
const CROSS_H = new THREE.BoxGeometry(0.018, 0.006, 0.006);
let SM: ReturnType<typeof makeStudyMats> | null = null;
const makeStudyMats = () => {
  const pl = plankTex("#7A5234").clone();
  pl.repeat.set(5, 5);
  pl.needsUpdate = true;
  const panel = plankTex("#5A3A26").clone();
  panel.repeat.set(4, 1);
  panel.needsUpdate = true;
  return {
    floor: new THREE.MeshStandardMaterial({ map: pl, bumpMap: pl, bumpScale: 1.5, roughness: 0.42, metalness: 0.05 }),
    panel: new THREE.MeshStandardMaterial({ map: panel, roughness: 0.6 }),
    wood: new THREE.MeshPhysicalMaterial({ color: "#4A2A18", roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    trim: new THREE.MeshStandardMaterial({ color: "#2E1A10", roughness: 0.5 }),
    books: new THREE.MeshStandardMaterial({ map: booksTex(), roughness: 0.8 }),
    board: new THREE.MeshPhysicalMaterial({ map: checkerTex(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
    ivory: new THREE.MeshPhysicalMaterial({ color: "#EFE4CC", roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    ebony: new THREE.MeshPhysicalMaterial({ color: "#1A1416", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
    leather: new THREE.MeshPhysicalMaterial({ color: "#5A1A16", roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
    rug: new THREE.MeshStandardMaterial({ color: "#6A1E22", roughness: 1 }),
    rugEdge: new THREE.MeshStandardMaterial({ color: "#C8A060", roughness: 1 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneTex("#6A625C"), roughness: 0.9 }),
    sky: new THREE.MeshBasicMaterial({ color: "#FFFFFF", toneMapped: false, fog: false }),
    brass: new THREE.MeshStandardMaterial({ color: "#C8A050", roughness: 0.3, metalness: 1 }),
    shade: new THREE.MeshStandardMaterial({ color: "#F0D8A8", emissive: new THREE.Color("#FFB860"), emissiveIntensity: 1.2, roughness: 0.8, side: THREE.DoubleSide }),
  };
};
export const studyMats = () => (SM ??= makeStudyMats());
/** A chess piece standing at `at` (feet on the board), ivory or ebony. `glow` lights it with Magneto's power. */
export const Piece: React.FC<{ kind: PieceKind; at: V3; white: boolean; s?: number; ry?: number; tilt?: number }> = ({ kind, at, white, s = 1, ry = 0, tilt = 0 }) => {
  const M = studyMats();
  const m = white ? M.ivory : M.ebony;
  return (
    <group position={at} rotation={[tilt, ry, 0]} scale={s}>
      <mesh geometry={PIECES[kind]} material={m} castShadow />
      {kind === "king" ? (
        <>
          <mesh position={[0, 0.132, 0]} geometry={CROSS_V} material={m} castShadow />
          <mesh position={[0, 0.136, 0]} geometry={CROSS_H} material={m} />
        </>
      ) : null}
    </group>
  );
};
export const TABLE_Y = 0.78;
export const SQ = 0.1;
/** The centre of a square on the board (file 0..7 across x, rank 0..7 along z from Xavier's side to Magneto's). */
export const square = (file: number, rank: number): V3 => [(file - 3.5) * SQ, TABLE_Y + 0.012, (3.5 - rank) * SQ];
/** A game in the middle: [kind, file, rank, white]. White is Xavier's (near, +z), black is Magneto's. */
export const GAME: [PieceKind, number, number, boolean][] = [
  ["king", 6, 0, true], ["rook", 5, 0, true], ["pawn", 5, 1, true], ["pawn", 6, 1, true], ["pawn", 7, 2, true], ["bishop", 3, 2, true], ["pawn", 4, 3, true], ["queen", 3, 0, true], ["pawn", 0, 1, true], ["rook", 0, 0, true],
  ["king", 4, 7, false], ["rook", 7, 7, false], ["pawn", 5, 6, false], ["pawn", 6, 6, false], ["pawn", 7, 6, false], ["pawn", 4, 4, false], ["bishop", 2, 5, false], ["queen", 3, 6, false], ["pawn", 0, 5, false], ["rook", 0, 7, false],
];
/** A wing armchair in oxblood leather, its seat front at the origin, facing +z. */
export const WingChair: React.FC<{ at: V3; ry?: number }> = ({ at, ry = 0 }) => {
  const M = studyMats();
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <mesh position={[0, 0.42, -0.3]} geometry={rbox(0.86, 0.22, 0.66, 0.08)} material={M.leather} castShadow receiveShadow />
      <mesh position={[0, 1.0, -0.62]} rotation={[-0.08, 0, 0]} geometry={rbox(0.86, 1.25, 0.2, 0.09)} material={M.leather} castShadow receiveShadow />
      {[-1, 1].map((sd) => (
        <React.Fragment key={sd}>
          <mesh position={[sd * 0.4, 0.62, -0.28]} geometry={rbox(0.14, 0.32, 0.7, 0.06)} material={M.leather} castShadow />
          <mesh position={[sd * 0.4, 1.22, -0.5]} rotation={[0, sd * -0.35, 0]} geometry={rbox(0.12, 0.6, 0.36, 0.05)} material={M.leather} castShadow />
          {[-1, 1].map((fz) => (
            <mesh key={fz} position={[sd * 0.36, 0.15, -0.3 + fz * 0.26]} geometry={rbox(0.07, 0.3, 0.07, 0.02)} material={M.wood} />
          ))}
        </React.Fragment>
      ))}
      <mesh position={[0, 0.25, -0.3]} geometry={rbox(0.84, 0.12, 0.64, 0.04)} material={M.wood} castShadow />
    </group>
  );
};

/** Xavier's study at dusk: plank floor and a rug, bookshelves, tall windows full of evening, a fire, the chess table. */
export const Study: React.FC<{ frame: number; pieces?: boolean; skip?: number }> = ({ frame, pieces = true, skip = -1 }) => {
  const M = studyMats();
  const fl = 0.85 + 0.15 * Math.sin(frame * 0.9) * Math.sin(frame * 0.37 + 1);
  return (
    <>
      <mesh geometry={SKY_GEO} material={studySky} />
      <SkyEnv material={studySky} name="study" intensity={0.45} />
      <hemisphereLight args={["#C8B0A0", "#2A1A14", 0.3]} />
      {/* evening sun through the windows on the left */}
      <directionalLight position={[-9, 4, 2.5]} intensity={2.6} color="#FFB070" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-5, 5, 5, -5, 1, 30]} />
      </directionalLight>
      <directionalLight position={[5, 3, 6]} intensity={0.5} color="#9AA8E0" />
      <pointLight position={[2.6, 0.7, 3.2]} color="#FF8A3A" intensity={9 * fl} distance={7} decay={1.6} />
      <pointLight position={[2.7, 1.75, -2.6]} color="#FFC070" intensity={5} distance={6} decay={1.6} />
      {/* floor, rug, walls */}
      <mesh position={[0, -0.05, 0]} geometry={rbox(7.4, 0.1, 7.4, 0.02)} material={M.floor} receiveShadow />
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.rugEdge} receiveShadow>
        <planeGeometry args={[3.6, 3.0]} />
      </mesh>
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.rug} receiveShadow>
        <planeGeometry args={[3.4, 2.8]} />
      </mesh>
      {/* the back wall (behind Magneto): floor-to-ceiling books */}
      <mesh position={[0, 1.8, -3.7]} geometry={rbox(7.4, 3.6, 0.2, 0.02)} material={M.panel} receiveShadow />
      <mesh position={[0, 1.85, -3.55]} material={M.books} receiveShadow>
        <planeGeometry args={[6.6, 3.2]} />
      </mesh>
      {[-3.35, -1.1, 1.1, 3.35].map((x) => (
        <mesh key={`up${x}`} position={[x, 1.8, -3.5]} geometry={rbox(0.16, 3.6, 0.3, 0.02)} material={M.trim} castShadow />
      ))}
      {/* the front wall (behind Xavier): panelling and a stone fireplace */}
      <mesh position={[0, 1.8, 3.7]} geometry={rbox(7.4, 3.6, 0.2, 0.02)} material={M.panel} receiveShadow />
      <group position={[2.4, 0, 3.45]}>
        <mesh position={[0, 0.75, 0]} geometry={rbox(1.9, 1.5, 0.4, 0.04)} material={M.stone} castShadow receiveShadow />
        <mesh position={[0, 0.5, -0.19]} geometry={rbox(1.0, 0.8, 0.05, 0.02)} material={M.trim} />
        <mesh position={[0, 1.56, -0.05]} geometry={rbox(2.1, 0.12, 0.55, 0.03)} material={M.wood} castShadow />
        <Flare at={[0, 0.4, -0.25]} size={0.9 * fl} color="#FF8A3A" power={2.2} k={0.9} />
        <Flare at={[0.15, 0.3, -0.26]} size={0.5 * fl} color="#FFD070" power={2.4} k={0.9} />
      </group>
      {/* the left wall: two tall windows full of evening */}
      <mesh position={[-3.7, 1.8, 0]} geometry={rbox(0.2, 3.6, 7.4, 0.02)} material={M.panel} receiveShadow />
      {[-1.4, 1.4].map((z) => (
        <group key={`win${z}`} position={[-3.58, 1.75, z]}>
          <mesh rotation={[0, Math.PI / 2, 0]} material={M.sky}>
            <planeGeometry args={[1.3, 2.5]} />
          </mesh>
          <mesh position={[0.03, 0, 0]} geometry={rbox(0.08, 2.6, 0.08, 0.01)} material={M.trim} />
          {[-0.6, 0, 0.6].map((y) => (
            <mesh key={y} position={[0.03, y, 0]} geometry={rbox(0.08, 0.06, 1.3, 0.01)} material={M.trim} />
          ))}
          <mesh position={[0.05, 0, 0]} geometry={rbox(0.1, 2.7, 1.45, 0.02)} material={M.trim} visible={false} />
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[0.06, 0, sd * 0.7]} geometry={rbox(0.12, 2.7, 0.1, 0.02)} material={M.wood} castShadow />
          ))}
          <mesh position={[0.08, -1.3, 0]} geometry={rbox(0.2, 0.08, 1.5, 0.02)} material={M.wood} />
        </group>
      ))}
      {/* the right wall and a brass floor lamp */}
      <mesh position={[3.7, 1.8, 0]} geometry={rbox(0.2, 3.6, 7.4, 0.02)} material={M.panel} receiveShadow />
      <group position={[2.7, 0, -2.6]}>
        <mesh position={[0, 0.8, 0]} material={M.brass} castShadow>
          <cylinderGeometry args={[0.025, 0.03, 1.6, 8]} />
        </mesh>
        <mesh position={[0, 0.02, 0]} material={M.brass}>
          <cylinderGeometry args={[0.2, 0.22, 0.04, 20]} />
        </mesh>
        <mesh position={[0, 1.72, 0]} material={M.shade}>
          <cylinderGeometry args={[0.18, 0.3, 0.32, 24, 1, true]} />
        </mesh>
      </group>
      <mesh position={[0, 3.65, 0]} geometry={rbox(7.4, 0.1, 7.4, 0.02)} material={M.trim} />
      {/* the chess table: a solid walnut pedestal with the board inlaid on top */}
      <mesh position={[0, TABLE_Y / 2 - 0.03, 0]} geometry={rbox(0.78, TABLE_Y - 0.06, 0.78, 0.04)} material={M.wood} castShadow receiveShadow />
      <mesh position={[0, TABLE_Y - 0.02, 0]} geometry={rbox(1.02, 0.05, 1.02, 0.02)} material={M.wood} castShadow receiveShadow />
      <mesh position={[0, TABLE_Y + 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.board} receiveShadow>
        <planeGeometry args={[0.86, 0.86]} />
      </mesh>
      {pieces ? GAME.map(([k, f, r, w], i) => (i === skip ? null : <Piece key={`pc${i}`} kind={k} at={square(f, r)} white={w} s={1.2} ry={i} />)) : null}
      <WingChair at={[0, 0, -0.98]} />
      <WingChair at={[0, 0, 0.98]} ry={Math.PI} />
    </>
  );
};
