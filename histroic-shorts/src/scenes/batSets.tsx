import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { BAT_SIGN } from "../characters/Hero";
import { Flare, Puff, SkyEnv } from "../comic3d/CineStage";
import { V3 } from "../comic3d/InkTube";
import { stoneTex, windowGlowTex, windowTex } from "../comic3d/textures";
import { rbox } from "./surviveSets";

// The sets of "Why everyone wants to be Batman": a Gotham rooftop under the bat-signal, the Batcave, a doctor's
// office, a gala, and Arkham Asylum in a storm. Lit like the other cinematic sets (real lights, cast shadows).

const VSKY = `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NOISE = `
  float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.5; float s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }`;
const SKY_GEO = new THREE.SphereGeometry(400, 48, 24);
const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

// ================================================================== the bat-signal
let signTex: THREE.CanvasTexture | null = null;
/** The bat-signal where it lands on the clouds: a warm oval of light with soft edges and the bat cut out of it. */
export const getSignTex = () => {
  if (signTex) return signTex;
  const N = 512;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const g = cv.getContext("2d")!;
  g.save();
  g.translate(N / 2, N / 2);
  g.scale(1, 0.74);
  const grd = g.createRadialGradient(0, 0, N * 0.04, 0, 0, N * 0.5);
  grd.addColorStop(0, "rgba(255,248,214,1)");
  grd.addColorStop(0.74, "rgba(255,232,160,0.96)");
  grd.addColorStop(0.86, "rgba(255,212,120,0.5)");
  grd.addColorStop(1, "rgba(255,200,100,0)");
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, N / 2, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // the bat: black, so with additive light it leaves the cloud dark
  g.fillStyle = "#000000";
  g.beginPath();
  BAT_SIGN.forEach(([x, y], i) => {
    const px = N / 2 + x * N * 0.39;
    const py = N / 2 - y * N * 0.39 - N * 0.01;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  });
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  signTex = t;
  return t;
};
const BEAM_V = `varying float vY; varying vec3 vN; varying vec3 vV;
  void main() { vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const BEAM_F = `uniform vec3 uColor; uniform float uK; uniform float uTop; varying float vY; varying vec3 vN; varying vec3 vV;
  void main() { float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float fade = mix(1.0, uTop, vY) * smoothstep(0.0, 0.03, vY);
    gl_FragColor = vec4(uColor * edge * fade * uK, 1.0); }`;
/** A soft cone of light from `from` to `to`: bright at the lamp, thinning out toward the far end. */
export const LightBeam: React.FC<{ from: V3; to: V3; r0: number; r1: number; color?: string; k?: number; top?: number }> = ({ from, to, r0, r1, color = "#FFE6A8", k = 1, top = 0.25 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: k }, uTop: { value: top } },
        vertexShader: BEAM_V,
        fragmentShader: BEAM_F,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    [color, top],
  );
  mat.uniforms.uK.value = k;
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const mid = add3(from, [d.x / 2, d.y / 2, d.z / 2]);
  return (
    <mesh position={mid} quaternion={q} material={mat} renderOrder={5}>
      <cylinderGeometry args={[r1, r0, L, 40, 1, true]} />
    </mesh>
  );
};
/** The bat-signal: the lamp on a police roof, its beam, and the bat on the clouds. `k` 0..1 switches it on. */
export const BatSignal: React.FC<{ lamp: V3; sign: V3; size: number; k?: number; frame: number }> = ({ lamp, sign, size, k = 1, frame }) => {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: getSignTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false }), []);
  const fl = 1 + 0.03 * Math.sin(frame * 0.7) + 0.02 * Math.sin(frame * 1.9);
  mat.color.setRGB(1.6 * k * fl, 1.5 * k * fl, 1.3 * k * fl);
  const iron = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3A3C44", roughness: 0.4, metalness: 0.8 }), []);
  const d = new THREE.Vector3(sign[0] - lamp[0], sign[1] - lamp[1], sign[2] - lamp[2]).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  return (
    <>
      {/* the lamp: a drum on a yoke, its glass face toward the sky */}
      <group position={lamp}>
        <mesh position={[0, -1.1, 0]} material={iron} castShadow>
          <cylinderGeometry args={[0.25, 0.4, 1.6, 10]} />
        </mesh>
        <group quaternion={q}>
          <mesh material={iron} castShadow>
            <cylinderGeometry args={[1.05, 0.9, 1.4, 24]} />
          </mesh>
        </group>
        <Flare at={[d.x * 0.8, d.y * 0.8, d.z * 0.8]} size={3.2} color="#FFF0C8" power={3.2} k={0.9 * k} />
      </group>
      <LightBeam from={add3(lamp, [d.x * 0.7, d.y * 0.7, d.z * 0.7])} to={sign} r0={0.9} r1={size * 0.42} color="#FFE2A0" k={0.16 * k} top={0.18} />
      <sprite position={sign} scale={[size, size, 1]} material={mat} renderOrder={4} />
      <Flare at={sign} size={size * 2.2} color="#FFD890" power={0.5} k={0.22 * k} />
    </>
  );
};

// ================================================================== Gotham at night
/** A Gotham night: amber haze low down, heavy clouds, a pale moon. `uFlash` lights the clouds for a lightning strike. */
export const gothamSky = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uFlash: { value: 0 } },
  vertexShader: VSKY,
  fragmentShader: `uniform float uT; uniform float uFlash; varying vec3 vP; ${NOISE}
    void main() {
      vec3 d = normalize(vP);
      float y = d.y;
      vec3 top = vec3(0.016, 0.022, 0.055);
      vec3 mid = vec3(0.06, 0.068, 0.13);
      vec3 hor = vec3(0.34, 0.2, 0.13);
      vec3 c = mix(hor, mid, smoothstep(-0.02, 0.2, y));
      c = mix(c, top, smoothstep(0.18, 0.75, y));
      c = y < 0.0 ? hor * 0.55 : c;
      vec2 q = d.xz / max(0.06, y + 0.1) * 1.3 + vec2(uT * 0.004, uT * 0.0015);
      float cl = smoothstep(0.4, 0.8, fbm(q * 0.8));
      vec3 cloud = mix(vec3(0.2, 0.15, 0.14), vec3(0.08, 0.085, 0.13), smoothstep(0.02, 0.35, y));
      c = mix(c, cloud, cl * smoothstep(-0.02, 0.06, y) * 0.9);
      vec3 md = normalize(vec3(0.42, 0.5, 1.0));
      float mm = dot(d, md);
      c += vec3(0.95, 0.96, 1.0) * smoothstep(0.99955, 0.9998, mm) * (1.0 - 0.7 * cl);
      c += vec3(0.22, 0.27, 0.42) * pow(max(mm, 0.0), 80.0) * 0.7;
      c += vec3(0.55, 0.6, 0.85) * uFlash * (0.25 + 1.1 * cl) * smoothstep(-0.05, 0.3, y);
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});

const gothFacades = new Map<string, THREE.MeshStandardMaterial>();
/** A dark stone facade whose windows keep one size on any tower (lit amber, some greenish). */
const gothFacade = (kind: number, w: number, h: number) => {
  const rx = Math.max(0.5, Math.round((w / 8) * 2) / 2);
  const ry = Math.max(0.5, Math.round((h / 44) * 2) / 2);
  const key = `${kind}|${rx}|${ry}`;
  let m = gothFacades.get(key);
  if (!m) {
    const base = ["#2C2A30", "#3A3434", "#26282E"][kind];
    const lit = [0.26, 0.2, 0.34][kind];
    const warm = ["#FFB860", "#FFC878", "#E8D890"][kind];
    const t = windowTex(`gth${kind}`, lit, base, warm).clone();
    const e = windowGlowTex(`gth${kind}`, lit, warm, base).clone();
    [t, e].forEach((x) => {
      x.repeat.set(rx, ry);
      x.needsUpdate = true;
    });
    m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: e, emissive: new THREE.Color("#FFB060"), emissiveIntensity: 1.6, roughness: 0.85, metalness: 0.05 });
    gothFacades.set(key, m);
  }
  return m;
};
let GM: ReturnType<typeof makeGothMats> | null = null;
const makeGothMats = () => {
  const st = stoneTex("#4A464C").clone();
  st.repeat.set(3, 1);
  st.needsUpdate = true;
  return {
    stone: new THREE.MeshStandardMaterial({ map: st, bumpMap: st, bumpScale: 1.5, color: "#B8B0B4", roughness: 0.88 }),
    stoneD: new THREE.MeshStandardMaterial({ color: "#2A282E", roughness: 0.9 }),
    roof: new THREE.MeshStandardMaterial({ color: "#1E1E24", roughness: 0.6, metalness: 0.3 }),
    copper: new THREE.MeshStandardMaterial({ color: "#2E4A44", roughness: 0.55, metalness: 0.5 }),
    tar: new THREE.MeshStandardMaterial({ color: "#26242A", roughness: 0.95 }),
    iron: new THREE.MeshStandardMaterial({ color: "#2A2A30", roughness: 0.5, metalness: 0.7 }),
    street: new THREE.MeshStandardMaterial({ color: "#100E12", roughness: 1 }),
  };
};
export const gothMats = () => (GM ??= makeGothMats());

type GTower = { x: number; z: number; w: number; d: number; h: number; kind: number; spire: number; ry: number; mast: boolean };
export const STREET_Y = -70;
/** A gothic tower: a stone shaft with lit windows, a setback, and a steep pyramid spire with a needle. */
const GothTower: React.FC<{ t: GTower; blink: number }> = ({ t, blink }) => {
  const M = gothMats();
  const h1 = t.h * 0.78;
  const h2 = t.h - h1;
  const w2 = t.w * 0.68;
  const d2 = t.d * 0.68;
  return (
    <group position={[t.x, STREET_Y, t.z]} rotation={[0, t.ry, 0]}>
      <mesh position={[0, h1 / 2, 0]} geometry={rbox(t.w, h1, t.d, 0.15)} material={gothFacade(t.kind, t.w, h1)} castShadow receiveShadow />
      <mesh position={[0, h1 + 0.3, 0]} geometry={rbox(t.w + 0.6, 0.6, t.d + 0.6, 0.08)} material={M.stoneD} />
      <mesh position={[0, h1 + h2 / 2, 0]} geometry={rbox(w2, h2, d2, 0.12)} material={gothFacade(t.kind, w2, h2)} castShadow />
      <mesh position={[0, t.h + 0.3, 0]} geometry={rbox(w2 + 0.5, 0.6, d2 + 0.5, 0.08)} material={M.stoneD} />
      {/* corner pinnacles on the setback */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`p${sx}${sz}`} position={[(sx * t.w) / 2.2, h1 + 2.2, (sz * t.d) / 2.2]} rotation={[0, Math.PI / 4, 0]} material={M.stoneD}>
            <coneGeometry args={[0.7, 4.4, 4]} />
          </mesh>
        )),
      )}
      {t.spire > 0 ? (
        <>
          <mesh position={[0, t.h + 0.6 + t.spire / 2, 0]} rotation={[0, Math.PI / 4, 0]} material={M.copper} castShadow>
            <coneGeometry args={[Math.min(w2, d2) * 0.66, t.spire, 4]} />
          </mesh>
          <mesh position={[0, t.h + 0.6 + t.spire + 2.5, 0]} material={M.iron}>
            <cylinderGeometry args={[0.06, 0.16, 5, 6]} />
          </mesh>
        </>
      ) : null}
      {t.mast ? <Flare at={[0, t.h + 0.6 + t.spire + 5.3, 0]} size={2.4} color="#FF4A3A" power={2.4} k={blink} /> : null}
    </group>
  );
};

/** A crouching stone gargoyle on a plinth, facing +z (out over the street, toward the camera), wings folded. */
export const Gargoyle: React.FC<{ at: V3; ry?: number; s?: number }> = ({ at, ry = 0, s = 1 }) => {
  const M = gothMats();
  const wing = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(-0.1, 0.55);
    sh.lineTo(-0.32, 0.78);
    sh.lineTo(-0.3, 0.52);
    sh.lineTo(-0.48, 0.62);
    sh.lineTo(-0.4, 0.32);
    sh.lineTo(-0.56, 0.36);
    sh.lineTo(-0.36, 0.02);
    sh.closePath();
    return new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
  }, []);
  return (
    <group position={at} rotation={[0, ry, 0]} scale={s}>
      <mesh position={[0, 0.15, 0]} geometry={rbox(0.7, 0.3, 0.7, 0.04)} material={M.stone} castShadow receiveShadow />
      {/* haunches and body, hunched forward */}
      <mesh position={[0, 0.55, -0.05]} rotation={[0.5, 0, 0]} scale={[0.32, 0.36, 0.28]} material={M.stone} castShadow>
        <sphereGeometry args={[1, 14, 10]} />
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={`hl${sd}`} position={[sd * 0.2, 0.42, -0.02]} scale={[0.13, 0.17, 0.2]} material={M.stone} castShadow>
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
      ))}
      {/* front legs down to the plinth, claws */}
      {[-1, 1].map((sd) => (
        <mesh key={`fl${sd}`} position={[sd * 0.12, 0.47, 0.2]} rotation={[-0.15, 0, sd * 0.08]} geometry={rbox(0.09, 0.36, 0.09, 0.03)} material={M.stone} castShadow />
      ))}
      {/* the head thrust forward: skull, snout, horns, brow */}
      <group position={[0, 0.86, 0.2]} rotation={[0.25, 0, 0]}>
        <mesh scale={[0.16, 0.14, 0.17]} material={M.stone} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
        </mesh>
        <mesh position={[0, -0.04, 0.15]} geometry={rbox(0.15, 0.1, 0.16, 0.04)} material={M.stone} castShadow />
        {[-1, 1].map((sd) => (
          <mesh key={`hn${sd}`} position={[sd * 0.09, 0.14, -0.04]} rotation={[-0.6, 0, sd * -0.45]} material={M.stone} castShadow>
            <coneGeometry args={[0.035, 0.22, 6]} />
          </mesh>
        ))}
        {[-1, 1].map((sd) => (
          <mesh key={`ey${sd}`} position={[sd * 0.06, 0.03, 0.14]} scale={[0.03, 0.02, 0.02]} material={M.stoneD}>
            <sphereGeometry args={[1, 6, 4]} />
          </mesh>
        ))}
      </group>
      {/* folded wings */}
      {[-1, 1].map((sd) => (
        <mesh key={`w${sd}`} geometry={wing} position={[sd * 0.22, 0.6, -0.2]} rotation={[0.35, sd > 0 ? Math.PI + 0.5 : -0.5, 0]} scale={[sd, 1, 1]} material={M.stone} castShadow />
      ))}
    </group>
  );
};

export type GothamProps = {
  frame: number;
  /** 0..1 the bat-signal. */
  signal?: number;
  /** 0..1 lightning in the clouds. */
  flash?: number;
  /** Where the signal lands, and how big. */
  sign?: V3;
  signSize?: number;
  /** false leaves the gargoyle off the parapet (a shot where he runs along it). */
  gargoyle?: boolean;
};
/** Where Batman stands: on the parapet at the corner of a gothic tower, the street far below in front of him (+z). */
export const LEDGE: V3 = [0, 0, 0];
export const Gotham: React.FC<GothamProps> = ({ frame, signal = 1, flash = 0, sign = [-26, 58, -120], signSize = 26, gargoyle = true }) => {
  gothamSky.uniforms.uT.value = frame;
  gothamSky.uniforms.uFlash.value = flash;
  const M = gothMats();
  const towers = useMemo(() => {
    const out: GTower[] = [];
    // placed by direction from the ledge (degrees from -z, straight behind Batman as the camera looks at him)
    const put = (az: number, d: number, w: number, h: number, seed: string, spireP = 0.5, mastP = 0.2) => {
      const a = (az * Math.PI) / 180;
      const sp = random(`${seed}s`) < spireP ? 8 + random(`${seed}sh`) * 16 : 0;
      out.push({ x: Math.sin(a) * d, z: -Math.cos(a) * d, w, d: w * (0.8 + 0.3 * random(`${seed}d`)), h, kind: Math.floor(random(`${seed}k`) * 3), spire: sp, ry: (random(`${seed}r`) - 0.5) * 0.4, mast: random(`${seed}m`) < mastP });
    };
    // the sky round the signal stays open: towers in that direction are kept low enough not to cover it
    const SIG_AZ = (Math.atan2(sign[0], -sign[2]) * 180) / Math.PI;
    const open = (az: number) => Math.abs(az - SIG_AZ) < 26;
    // the far skyline all round
    for (let i = 0; i < 64; i++) {
      const az = -180 + (360 * i) / 64 + (random(`gs-a${i}`) - 0.5) * 3;
      const d = 110 + random(`gs-d${i}`) * 110;
      put(az, d, 12 + random(`gs-w${i}`) * 12, open(az) ? 62 + random(`gs-h${i}`) * 26 : 60 + random(`gs-h${i}`) * 75, `gs${i}`, 0.45, 0.25);
    }
    // a middle ring, tall behind Batman on either side of the signal so they frame it
    for (let i = 0; i < 26; i++) {
      const az = -180 + (360 * i) / 26 + (random(`gm-a${i}`) - 0.5) * 6;
      const back = Math.abs(az) < 75;
      const d = 52 + random(`gm-d${i}`) * 40;
      put(az, d, 11 + random(`gm-w${i}`) * 8, open(az) ? 60 + random(`gm-h${i}`) * 14 : (back ? 92 : 60) + random(`gm-h${i}`) * 40, `gm${i}`, 0.6, 0.3);
    }
    // near neighbours across the street (in front of Batman, behind the camera) and either side
    [
      [150, 30, 13, 72],
      [-150, 32, 12, 66],
      [118, 26, 11, 64],
      [-112, 28, 12, 76],
      [36, 30, 10, 96],
      [-40, 34, 12, 104],
    ].forEach(([az, d, w, h], i) => put(az, d, w, h, `gn${i}`, 0.5, 0.2));
    return out;
  }, [sign[0], sign[2]]);
  const blink = (i: number) => (Math.floor(frame / 18 + i * 0.7) % 2) * 0.9;
  const lamp: V3 = [-20, -12, -62];
  // our tower: the stone parapet we stand on, the roof behind it (-z), the facade dropping to the street in front (+z)
  const TW = 14;
  const TD = 12;
  return (
    <>
      <mesh geometry={SKY_GEO} material={gothamSky} />
      <SkyEnv material={frozenSky(gothamSky)} name="gotham" intensity={0.5} />
      <hemisphereLight args={["#46507A", "#2A1E1A", 0.35]} />
      {/* moonlight from behind and to the right: a cold rim on everything */}
      <directionalLight position={[34, 40, -80]} intensity={2.2} color="#A8BCFF" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-12, 12, 12, -12, 1, 160]} />
      </directionalLight>
      {/* the city's amber glow from below and in front */}
      <directionalLight position={[-10, -6, 40]} intensity={0.6} color="#FFA060" />
      {/* lightning */}
      <directionalLight position={[-20, 60, -40]} intensity={9 * flash} color="#C8D4FF" />
      {/* the street far below: wet dark tarmac and a grid of streetlights */}
      <mesh position={[0, STREET_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.street}>
        <planeGeometry args={[600, 600]} />
      </mesh>
      {Array.from({ length: 16 }, (_, i) => (
        <Flare key={`sl${i}`} at={[(i % 2 ? 1 : -1) * 9 + 30 * Math.floor(i / 8), STREET_Y + 6, 14 + (i % 8) * 8]} size={4} color="#FFB060" power={2.2} k={0.6} />
      ))}
      <group position={[0, 0, -(TD / 2 - 0.4)]}>
        <mesh position={[0, -1.25, 0]} geometry={rbox(TW, 0.3, TD, 0.04)} material={M.tar} receiveShadow />
        <mesh position={[0, (STREET_Y - 1.1) / 2 - 0.9, 0]} geometry={rbox(TW, -STREET_Y - 1.1, TD, 0.1)} material={gothFacade(1, TW, 70)} receiveShadow />
      </group>
      {/* the parapet: a heavy stone ledge with a moulded cap, Batman stands on its top (y = 0) */}
      <mesh position={[0, -0.62, 0]} geometry={rbox(TW, 1.24, 0.8, 0.04)} material={M.stone} castShadow receiveShadow />
      <mesh position={[0, -0.06, 0]} geometry={rbox(TW + 0.2, 0.12, 0.96, 0.03)} material={M.stoneD} castShadow receiveShadow />
      <mesh position={[0, -1.55, 0.1]} geometry={rbox(TW + 0.3, 0.3, 1.0, 0.04)} material={M.stoneD} castShadow receiveShadow />
      {/* a pinnacle at the corner, and the gargoyle at the far end */}
      <group position={[-2.3, 0, 0]}>
        <mesh position={[0, 0.9, 0]} geometry={rbox(0.6, 1.8, 0.6, 0.04)} material={M.stone} castShadow receiveShadow />
        <mesh position={[0, 1.86, 0]} geometry={rbox(0.74, 0.14, 0.74, 0.03)} material={M.stoneD} castShadow />
        <mesh position={[0, 2.75, 0]} rotation={[0, Math.PI / 4, 0]} material={M.stone} castShadow>
          <coneGeometry args={[0.42, 1.7, 4]} />
        </mesh>
        <mesh position={[0, 3.7, 0]} material={M.stoneD}>
          <sphereGeometry args={[0.1, 8, 6]} />
        </mesh>
      </group>
      {gargoyle ? <Gargoyle at={[2.6, 0, 0.05]} ry={-0.2} s={1.2} /> : null}
      {/* the roof behind: a stair hut and a water tower, dark against the sky */}
      <group position={[3.6, -1.1, -6.5]}>
        <mesh position={[0, 1.4, 0]} geometry={rbox(2.6, 2.8, 2.4, 0.06)} material={M.stone} castShadow receiveShadow />
        <mesh position={[0, 2.95, 0]} rotation={[0, Math.PI / 4, 0]} material={M.roof} castShadow>
          <coneGeometry args={[2.0, 1.2, 4]} />
        </mesh>
      </group>
      {towers.map((t, i) => (
        <GothTower key={`gt${i}`} t={t} blink={blink(i)} />
      ))}
      {/* the police roof with the signal lamp, behind and to the left */}
      <mesh position={[lamp[0], (STREET_Y + lamp[1] - 1.9) / 2, lamp[2]]} geometry={rbox(16, lamp[1] - 1.9 - STREET_Y, 14, 0.1)} material={gothFacade(2, 16, 58)} />
      <BatSignal lamp={lamp} sign={sign} size={signSize} k={signal} frame={frame} />
      {/* haze drifting between the towers */}
      {[[-40, -20, -90, 60], [50, -26, -110, 70], [0, -40, -160, 90], [-70, -30, 60, 60], [60, -34, 80, 70]].map(([x, y, z, s], i) => (
        <Puff key={`hz${i}`} at={[x + 4 * Math.sin(frame * 0.004 + i), y, z]} size={s} color="#2A2228" k={0.35} />
      ))}
    </>
  );
};

// ================================================================== the Batcave
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const batPath = (g: CanvasRenderingContext2D, cx: number, cy: number, s: number) => {
  g.beginPath();
  BAT_SIGN.forEach(([x, y], i) => (i ? g.lineTo(cx + x * s, cy - y * s) : g.moveTo(cx + x * s, cy - y * s)));
  g.closePath();
};
/** The Batcomputer's screens: a dark blue grid with a city map, data, a bat in the corner. `kind` varies the layout. */
const screenTex = (kind: number) =>
  canvasTex(768, 432, (g) => {
    const R = (k: string) => random(`scr${kind}-${k}`);
    g.fillStyle = "#04101C";
    g.fillRect(0, 0, 768, 432);
    g.strokeStyle = "rgba(40,140,220,0.25)";
    g.lineWidth = 1;
    for (let x = 0; x < 768; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 432);
      g.stroke();
    }
    for (let y = 0; y < 432; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(768, y);
      g.stroke();
    }
    if (kind === 0) {
      // the city map: blocks, a river, a red mark
      g.strokeStyle = "#3AC8FF";
      g.lineWidth = 2;
      for (let i = 0; i < 70; i++) {
        const x = 40 + R(`bx${i}`) * 520;
        const y = 30 + R(`by${i}`) * 360;
        g.strokeRect(x, y, 14 + R(`bw${i}`) * 40, 10 + R(`bh${i}`) * 34);
      }
      g.strokeStyle = "#2A7AC8";
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(0, 300);
      g.bezierCurveTo(200, 250, 300, 420, 620, 330);
      g.stroke();
      g.fillStyle = "#FF3A3A";
      g.beginPath();
      g.arc(372, 170, 12, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#FF3A3A";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(372, 170, 30, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#0A2236";
      g.fillRect(600, 20, 150, 392);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = i % 4 === 0 ? "#FFC83A" : "#3AC8FF";
        g.fillRect(612, 36 + i * 27, 30 + R(`d${i}`) * 96, 9);
      }
    } else {
      // a file: a portrait box, bars of text, a waveform
      g.fillStyle = "#0A2236";
      g.fillRect(30, 30, 220, 270);
      g.strokeStyle = "#3AC8FF";
      g.lineWidth = 3;
      g.strokeRect(30, 30, 220, 270);
      g.fillStyle = kind === 1 ? "#3EAE4A" : "#C83A3A";
      g.beginPath();
      g.arc(140, 140, 62, 0, Math.PI * 2);
      g.fill();
      g.fillRect(70, 200, 140, 100);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = i === 0 ? "#FFFFFF" : "#3AC8FF";
        g.fillRect(290, 44 + i * 30, 90 + R(`t${i}`) * 340, i === 0 ? 16 : 9);
      }
      g.strokeStyle = "#FFC83A";
      g.lineWidth = 3;
      g.beginPath();
      for (let x = 0; x <= 708; x += 6) {
        const y = 370 + Math.sin(x * 0.05 + kind) * 18 * R(`w${Math.floor(x / 60)}`) + Math.sin(x * 0.21) * 6;
        if (x === 0) g.moveTo(30 + x, y);
        else g.lineTo(30 + x, y);
      }
      g.stroke();
    }
    g.fillStyle = "#3AC8FF";
    batPath(g, 712, 396, 34);
    g.fill();
  });
/** The Robin suit on its stand in the memorial case (a flat painted figure, no head: a neck stump). */
const robinTex = () =>
  canvasTex(512, 1024, (g) => {
    const ink = "#14101A";
    const line = (draw: () => void, fill: string, lw = 7) => {
      g.beginPath();
      draw();
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = lw;
      g.strokeStyle = ink;
      g.lineJoin = "round";
      g.stroke();
    };
    // the stand: a pole and a round foot
    line(() => g.rect(244, 640, 24, 330), "#2A2A32");
    line(() => g.ellipse(256, 975, 110, 26, 0, 0, Math.PI * 2), "#3A3A44");
    // the yellow cape hanging behind (black lining at its edge)
    line(() => {
      g.moveTo(150, 190);
      g.lineTo(362, 190);
      g.lineTo(420, 700);
      g.lineTo(92, 700);
    }, "#F2C230");
    line(() => {
      g.moveTo(96, 690);
      g.lineTo(416, 690);
      g.lineTo(420, 700);
      g.lineTo(92, 700);
    }, "#1A1A1A", 4);
    // the neck stump of the form
    line(() => g.rect(226, 120, 60, 80), "#C8C0B8");
    // short green sleeves
    line(() => {
      g.moveTo(140, 210);
      g.lineTo(90, 330);
      g.lineTo(150, 352);
      g.lineTo(180, 270);
    }, "#2E8A3A");
    line(() => {
      g.moveTo(372, 210);
      g.lineTo(422, 330);
      g.lineTo(362, 352);
      g.lineTo(332, 270);
    }, "#2E8A3A");
    // the red tunic, laced down the front
    line(() => {
      g.moveTo(150, 196);
      g.lineTo(362, 196);
      g.lineTo(352, 520);
      g.lineTo(160, 520);
    }, "#C82A2A");
    g.strokeStyle = "#7A1414";
    g.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(244, 230 + i * 36);
      g.lineTo(268, 248 + i * 36);
      g.moveTo(268, 230 + i * 36);
      g.lineTo(244, 248 + i * 36);
      g.stroke();
    }
    // the belt and the green trunks
    line(() => g.rect(158, 500, 196, 34), "#E0B030");
    line(() => {
      g.moveTo(160, 534);
      g.lineTo(352, 534);
      g.lineTo(340, 620);
      g.lineTo(256, 650);
      g.lineTo(172, 620);
    }, "#2E8A3A");
    // the R in its circle on the chest
    line(() => g.arc(196, 280, 34, 0, Math.PI * 2), "#F2C230", 6);
    g.fillStyle = "#14101A";
    g.font = "bold 50px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("R", 197, 283);
    // the mask hung at the collar
    line(() => {
      g.moveTo(206, 150);
      g.quadraticCurveTo(256, 130, 306, 150);
      g.lineTo(296, 176);
      g.quadraticCurveTo(256, 160, 216, 176);
    }, "#14101A", 3);
  });
let CV: ReturnType<typeof makeCaveMats> | null = null;
const makeCaveMats = () => {
  const plate = canvasTex(256, 256, (g) => {
    g.fillStyle = "#4A4E58";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#22252C";
    g.lineWidth = 4;
    g.strokeRect(2, 2, 252, 252);
    g.strokeStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < 40; i++) {
      const x = random(`pl-x${i}`) * 256;
      const y = random(`pl-y${i}`) * 256;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 8, y - 8);
      g.stroke();
    }
  });
  plate.wrapS = plate.wrapT = THREE.RepeatWrapping;
  plate.repeat.set(7, 5);
  return {
    rock: new THREE.MeshStandardMaterial({ color: "#4E505C", roughness: 0.95, flatShading: true, side: THREE.BackSide }),
    rockF: new THREE.MeshStandardMaterial({ color: "#464854", roughness: 0.95, flatShading: true }),
    ground: new THREE.MeshStandardMaterial({ color: "#1C1D24", roughness: 0.9 }),
    deck: new THREE.MeshStandardMaterial({ map: plate, color: "#9098A8", roughness: 0.42, metalness: 0.55 }),
    steel: new THREE.MeshStandardMaterial({ color: "#4A4E5A", roughness: 0.35, metalness: 0.75 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#B8C4D8", roughness: 0.22, metalness: 0.9 }),
    panel: new THREE.MeshStandardMaterial({ color: "#26303E", roughness: 0.4, metalness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: "#16171C", roughness: 0.6, metalness: 0.4 }),
    led: new THREE.MeshBasicMaterial({ color: new THREE.Color("#3AC8FF").multiplyScalar(1.3), toneMapped: false }),
    gold: new THREE.MeshPhysicalMaterial({ color: "#E8B448", metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
    wood: new THREE.MeshStandardMaterial({ color: "#2A1E18", roughness: 0.55 }),
    leather: new THREE.MeshStandardMaterial({ color: "#8A3022", roughness: 0.45 }),
    tape: new THREE.MeshStandardMaterial({ color: "#B8B0A0", roughness: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#D8ECFF", transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false }),
    car: new THREE.MeshPhysicalMaterial({ color: "#121318", metalness: 0.7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 }),
    tire: new THREE.MeshStandardMaterial({ color: "#0A0A0C", roughness: 0.85 }),
    batBlack: new THREE.MeshBasicMaterial({ color: "#040406", side: THREE.DoubleSide }),
    scr: [0, 1, 2].map((k) => new THREE.MeshBasicMaterial({ map: screenTex(k), toneMapped: false })),
    robin: new THREE.MeshStandardMaterial({ map: robinTex(), transparent: true, alphaTest: 0.05, roughness: 0.7, side: THREE.DoubleSide }),
  };
};
export const caveMats = () => (CV ??= makeCaveMats());

let caveGeo: THREE.BufferGeometry | null = null;
/** The cave: a lumpy dome of rock round everything, open to the dark at the back. */
const getCaveGeo = () => {
  if (caveGeo) return caveGeo;
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 6);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = fbm2(x * 3 + 7, z * 3 + y * 2, 4) - 0.5;
    const k = 1 + 0.35 * n;
    p.setXYZ(i, x * 24 * k, Math.max(-0.2, y) * 12 * k + (y < 0 ? 0 : 0), z * 18 * k);
  }
  g = g.toNonIndexed();
  g.computeVertexNormals();
  caveGeo = g;
  return g;
};
// a small deterministic value noise for the rock (the same one the Moon set uses)
const fr = (x: number) => x - Math.floor(x);
const hh = (x: number, y: number) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const vn2 = (x: number, y: number) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hh(ix, iy);
  const b = hh(ix + 1, iy);
  const c = hh(ix, iy + 1);
  const d = hh(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
const fbm2 = (x: number, y: number, oct = 4) => {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vn2(x, y);
    n += a;
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return s / n;
};
let stalGeo: THREE.BufferGeometry | null = null;
const getStal = () => (stalGeo ??= (() => {
  const g = new THREE.ConeGeometry(1, 1, 7, 3);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + 0.4 * hh(i * 0.37, 3.1);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  return ng;
})());
type Stal = { at: V3; r: number; h: number; down: boolean };
const STALS: Stal[] = (() => {
  const out: Stal[] = [];
  for (let i = 0; i < 46; i++) {
    const x = (random(`st-x${i}`) - 0.5) * 34;
    const z = -16 + random(`st-z${i}`) * 18;
    const down = i < 30;
    if (!down && Math.abs(x) < 8 && z > -8) continue;
    const h = down ? 1.5 + random(`st-h${i}`) * 4 : 1 + random(`st-h${i}`) * 3.5;
    out.push({ at: [x, down ? 9.5 - random(`st-y${i}`) * 2 : 0, z], r: down ? 0.25 + random(`st-r${i}`) * 0.5 : 0.35 + random(`st-r${i}`) * 0.6, h, down });
  }
  return out;
})();

/** A batarang: the bat cut from steel plate. Flat in x/y, facing +z. */
let batarangGeo: THREE.BufferGeometry | null = null;
export const getBatarang = () => {
  if (batarangGeo) return batarangGeo;
  const sh = new THREE.Shape();
  BAT_SIGN.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
  g.translate(0, 0, -0.02);
  batarangGeo = g;
  return g;
};
let batGeo: THREE.BufferGeometry | null = null;
const getBatShape = () => {
  if (batGeo) return batGeo;
  const sh = new THREE.Shape();
  BAT_SIGN.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  sh.closePath();
  batGeo = new THREE.ShapeGeometry(sh);
  return batGeo;
};

/** The Batmobile, side profile extruded: long low nose, the cockpit, two tall fins. Faces +x. */
let carGeo: { body: THREE.BufferGeometry; fin: THREE.BufferGeometry; canopy: THREE.BufferGeometry } | null = null;
const getCar = () => {
  if (carGeo) return carGeo;
  const s = new THREE.Shape();
  s.moveTo(2.7, 0.35);
  s.lineTo(2.8, 0.55);
  s.lineTo(1.4, 0.72);
  s.lineTo(0.5, 0.95);
  s.lineTo(-0.6, 1.0);
  s.lineTo(-1.5, 0.92);
  s.lineTo(-2.6, 0.85);
  s.lineTo(-2.75, 0.4);
  s.lineTo(-2.5, 0.22);
  s.lineTo(2.5, 0.22);
  s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  body.translate(0, 0, -0.95);
  const f = new THREE.Shape();
  f.moveTo(-0.6, 0.9);
  f.lineTo(-2.5, 1.85);
  f.lineTo(-2.2, 0.9);
  f.closePath();
  const fin = new THREE.ExtrudeGeometry(f, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
  const c = new THREE.Shape();
  c.moveTo(0.9, 0.9);
  c.quadraticCurveTo(0.1, 1.45, -0.9, 1.0);
  c.closePath();
  const canopy = new THREE.ExtrudeGeometry(c, { depth: 1.0, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  canopy.translate(0, 0, -0.5);
  carGeo = { body, fin, canopy };
  return carGeo;
};
const Batmobile: React.FC<{ at: V3; ry: number; frame: number }> = ({ at, ry, frame }) => {
  const M = caveMats();
  const G = getCar();
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <mesh geometry={G.body} material={M.car} castShadow receiveShadow />
      <mesh geometry={G.canopy} material={M.dark} castShadow />
      {[-0.62, 0.56].map((z) => (
        <mesh key={z} geometry={G.fin} position={[0, 0, z]} material={M.car} castShadow />
      ))}
      {[[1.8, 1], [1.8, -1], [-1.7, 1], [-1.7, -1]].map(([x, sd], i) => (
        <mesh key={i} position={[x, 0.45, sd * 0.98]} rotation={[Math.PI / 2, 0, 0]} material={M.tire} castShadow>
          <cylinderGeometry args={[0.45, 0.45, 0.42, 20]} />
        </mesh>
      ))}
      <Flare at={[-2.85, 0.6, 0]} size={0.9 + 0.1 * Math.sin(frame * 1.3)} color="#FF8A3A" power={2.4} k={0.7} />
      {[-0.6, 0.6].map((z) => (
        <Flare key={z} at={[2.86, 0.48, z]} size={0.4} color="#E8F0FF" power={2.6} k={0.6} />
      ))}
    </group>
  );
};
/** The heavy bag on its chain. `swing` is its angle (radians, + toward +x), pivoting at the top of the chain. */
export const HEAVY_BAG: V3 = [2.35, 4.4, -0.5];
const HeavyBag: React.FC<{ swing: number }> = ({ swing }) => {
  const M = caveMats();
  return (
    <group position={HEAVY_BAG} rotation={[0, 0, swing]}>
      <mesh position={[0, -0.6, 0]} material={M.steel}>
        <cylinderGeometry args={[0.025, 0.025, 1.2, 6]} />
      </mesh>
      <mesh position={[0, -2.15, 0]} material={M.leather} castShadow receiveShadow>
        <capsuleGeometry args={[0.34, 1.3, 6, 16]} />
      </mesh>
      {[-1.6, -2.7].map((y) => (
        <mesh key={y} position={[0, y, 0]} material={M.tape}>
          <cylinderGeometry args={[0.345, 0.345, 0.12, 16]} />
        </mesh>
      ))}
    </group>
  );
};
export const ROBIN_CASE: V3 = [-5.4, 0, -4.6];
export const GOLD_AT: V3 = [-4.3, 0, -0.9];
export const RACK_AT: V3 = [-1.3, 0, -2.6];
export type BatcaveProps = {
  frame: number;
  /** Heavy-bag swing (radians). */
  swing?: number;
  /** 0..1 the spotlight on the memorial case. */
  spot?: number;
  /** 0..1 the work lights (the cave is darker for the memorial). */
  lights?: number;
  /** false leaves the heavy bag out (a shot staged under it). */
  bag?: boolean;
  /** true once he has taken the top right batarang off the rack. */
  taken?: boolean;
};
/** The Batcave: rock all round, a steel deck, the Batcomputer, gold, the gadget wall, the heavy bag, the car, the memorial case. */
export const Batcave: React.FC<BatcaveProps> = ({ frame, swing = 0, spot = 0.5, lights = 1, bag = true, taken = false }) => {
  const M = caveMats();
  const fl = 0.92 + 0.08 * Math.sin(frame * 0.6) * Math.sin(frame * 0.23 + 1);
  const bats = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ c: [(random(`bt-x${i}`) - 0.5) * 18, 6 + random(`bt-y${i}`) * 3, -10 + random(`bt-z${i}`) * 6] as V3, r: 2 + random(`bt-r${i}`) * 4, sp: 0.02 + random(`bt-s${i}`) * 0.025, ph: random(`bt-p${i}`) * 6.28, s: 0.22 + random(`bt-k${i}`) * 0.12 })), []);
  return (
    <>
      <hemisphereLight args={["#4A5A8A", "#141420", 0.75 * lights + 0.2]} />
      {/* a cold light from high up (the cave mouth), casting the shadows */}
      <directionalLight position={[-6, 14, 9]} intensity={2.3 * lights} color="#9AB0FF" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.04}>
        <orthographicCamera attach="shadow-camera" args={[-12, 12, 12, -12, 1, 50]} />
      </directionalLight>
      <directionalLight position={[8, 5, 6]} intensity={0.5 * lights} color="#6A80C8" />
      {/* the Batcomputer's glow */}
      <pointLight position={[0.6, 3, -4.6]} color="#3AA8FF" intensity={34 * fl * lights} distance={14} decay={1.6} />
      {/* blue light washing the rock high up, a warm work light over the training corner */}
      <pointLight position={[-2, 8.5, -6]} color="#5A78C8" intensity={60 * lights} distance={26} decay={1.4} />
      <pointLight position={[-9, 3.5, -9]} color="#4A68B8" intensity={30 * lights} distance={14} decay={1.5} />
      <pointLight position={[10, 4, -9]} color="#4A68B8" intensity={30 * lights} distance={14} decay={1.5} />
      <pointLight position={[2.2, 5.2, 2.2]} color="#FFE2C0" intensity={22 * lights} distance={9} decay={1.6} />
      <mesh geometry={getCaveGeo()} material={M.rock} position={[0, 0, -4]} receiveShadow />
      <mesh position={[0, -0.02, -4]} rotation={[-Math.PI / 2, 0, 0]} material={M.ground} receiveShadow>
        <planeGeometry args={[60, 50]} />
      </mesh>
      {STALS.map((s, i) => (
        <mesh key={`sl${i}`} geometry={getStal()} position={[s.at[0], s.at[1] + (s.down ? -s.h / 2 : s.h / 2), s.at[2]]} rotation={[s.down ? Math.PI : 0, i, 0]} scale={[s.r, s.h, s.r]} material={M.rockF} castShadow receiveShadow />
      ))}
      {/* the steel deck */}
      <mesh position={[0, 0.06, -2.2]} geometry={rbox(15, 0.12, 9, 0.03)} material={M.deck} receiveShadow />
      {[-1, 1].map((sd) => (
        <mesh key={`dk${sd}`} position={[sd * 7.5, 0.07, -2.2]} geometry={rbox(0.08, 0.1, 9, 0.02)} material={M.led} />
      ))}
      {/* the Batcomputer: a console and a curved wall of screens */}
      <group position={[0.6, 0.12, -6.2]}>
        <mesh position={[0, 0.5, 0.6]} geometry={rbox(4.2, 1.0, 1.0, 0.06)} material={M.dark} castShadow receiveShadow />
        <mesh position={[0, 1.02, 0.75]} rotation={[-0.4, 0, 0]} geometry={rbox(3.8, 0.06, 0.6, 0.02)} material={M.steel} />
        <mesh position={[0, 2.9, 0]} geometry={rbox(3.5, 2.1, 0.14, 0.04)} material={M.dark} castShadow />
        <mesh position={[0, 2.9, 0.08]} material={M.scr[0]}>
          <planeGeometry args={[3.3, 1.86]} />
        </mesh>
        {[-1, 1].map((sd) => (
          <group key={`sc${sd}`} position={[sd * 2.75, 2.75, 0.45]} rotation={[0, -sd * 0.42, 0]}>
            <mesh geometry={rbox(2.1, 1.4, 0.12, 0.04)} material={M.dark} castShadow />
            <mesh position={[0, 0, 0.07]} material={M.scr[sd > 0 ? 2 : 1]}>
              <planeGeometry args={[1.95, 1.24]} />
            </mesh>
          </group>
        ))}
        {[-1.2, 0, 1.2].map((x) => (
          <group key={`ss${x}`} position={[x, 4.45, 0.05]}>
            <mesh geometry={rbox(1.1, 0.66, 0.1, 0.03)} material={M.dark} />
            <mesh position={[0, 0, 0.06]} material={M.scr[x === 0 ? 1 : 2]}>
              <planeGeometry args={[1.0, 0.56]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 1.4, 0]} geometry={rbox(0.3, 2.6, 0.3, 0.04)} material={M.steel} />
      </group>
      {/* the gold: bars stacked on a dark table, a warm light on them */}
      <group position={GOLD_AT}>
        <mesh position={[0, 0.95, 0]} geometry={rbox(1.8, 0.1, 1.1, 0.03)} material={M.wood} castShadow receiveShadow />
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`tl${sx}${sz}`} position={[sx * 0.8, 0.45, sz * 0.45]} geometry={rbox(0.08, 0.9, 0.08, 0.02)} material={M.dark} />))}
        {[0, 1, 2, 3].flatMap((row) =>
          Array.from({ length: 4 - row }, (_, i) => {
            const n = 4 - row;
            const rot = row % 2 === 1;
            return [0, 1].map((dz) => (
              <mesh key={`gb${row}-${i}-${dz}`} position={[(i - (n - 1) / 2) * 0.36, 1.06 + row * 0.11, (dz - 0.5) * 0.2 + (rot ? 0.02 : 0)]} geometry={rbox(0.32, 0.1, 0.17, 0.02)} material={M.gold} castShadow receiveShadow />
            ));
          }),
        )}
        <pointLight position={[0.3, 2.4, 1.2]} color="#FFC870" intensity={10 * lights} distance={5} decay={1.6} />
      </group>
      {/* the gadget wall: a lit panel of batarangs and a grapple gun */}
      <group position={RACK_AT}>
        <mesh position={[0, 1.75, 0]} geometry={rbox(2.5, 2.7, 0.16, 0.04)} material={M.panel} castShadow receiveShadow />
        <Flare at={[0, 1.9, -0.25]} size={3.2} color="#3A9AFF" power={0.8} k={0.22 * lights} />
        {[[-1.28, 1.75, 0.1, 2.7], [1.28, 1.75, 0.1, 2.7]].map(([x, y, ww, hh2], i) => (
          <mesh key={`le${i}`} position={[x, y, 0.06]} geometry={rbox(ww * 0.4, hh2, 0.04, 0.01)} material={M.led} />
        ))}
        {Array.from({ length: 6 }, (_, i) => {
          const x = (i % 3 - 1) * 0.72;
          const y = 2.55 - Math.floor(i / 3) * 0.62;
          return taken && i === 2 ? null : <mesh key={`br${i}`} geometry={getBatarang()} position={[x, y, 0.12]} scale={0.33} material={M.chrome} castShadow />;
        })}
        {/* the grapple gun */}
        <group position={[0, 1.1, 0.16]} rotation={[0, 0, 0.12]}>
          <mesh geometry={rbox(0.62, 0.16, 0.12, 0.03)} material={M.steel} />
          <mesh position={[-0.2, -0.16, 0]} rotation={[0, 0, -0.25]} geometry={rbox(0.1, 0.28, 0.1, 0.02)} material={M.dark} />
          <mesh position={[0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={M.dark}>
            <cylinderGeometry args={[0.05, 0.07, 0.22, 10]} />
          </mesh>
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[0.56, sd * 0.05, 0]} rotation={[0, 0, -Math.PI / 2 + sd * 0.6]} material={M.steel}>
              <coneGeometry args={[0.025, 0.14, 4]} />
            </mesh>
          ))}
        </group>
        <pointLight position={[0, 2.4, 1.6]} color="#CFE8FF" intensity={14 * lights} distance={5} decay={1.6} />
      </group>
      {/* the training corner: a beam overhead and the heavy bag */}
      <mesh position={[HEAVY_BAG[0], HEAVY_BAG[1] + 0.12, HEAVY_BAG[2]]} geometry={rbox(0.24, 0.24, 6, 0.02)} material={M.steel} castShadow />
      {bag ? <HeavyBag swing={swing} /> : null}
      <Batmobile at={[7.2, 0.12, -6.4]} ry={-0.75} frame={frame} />
      <pointLight position={[7, 4.5, -3.5]} color="#8AA0FF" intensity={16 * lights} distance={9} decay={1.6} />
      {/* the memorial case: the suit on its stand behind glass, a spotlight from above */}
      <group position={ROBIN_CASE}>
        <mesh position={[0, 0.3, 0]} geometry={rbox(1.5, 0.6, 1.1, 0.04)} material={M.dark} castShadow receiveShadow />
        <mesh position={[0, 0.66, 0]} geometry={rbox(1.6, 0.12, 1.2, 0.02)} material={M.steel} />
        <mesh position={[0, 1.88, 0]} material={M.robin}>
          <planeGeometry args={[1.18, 2.36]} />
        </mesh>
        <mesh position={[0, 1.95, 0]} geometry={rbox(1.5, 2.5, 1.0, 0.02)} material={M.glass} renderOrder={6} />
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`ce${sx}${sz}`} position={[sx * 0.74, 1.95, sz * 0.49]} geometry={rbox(0.03, 2.5, 0.03, 0.01)} material={M.steel} />))}
        <mesh position={[0, 3.24, 0]} geometry={rbox(1.6, 0.1, 1.1, 0.02)} material={M.steel} />
        <pointLight position={[0, 4.2, 1.1]} color="#FFE6C0" intensity={34 * spot} distance={6.5} decay={1.6} />
        <Flare at={[0, 6.3, 1.5]} size={0.8} color="#FFE6C0" power={2.4} k={0.8 * spot} />
      </group>
      {/* bats circling up in the dark */}
      {bats.map((b, i) => {
        const a = frame * b.sp + b.ph;
        const flap = Math.abs(Math.cos(frame * 0.55 + b.ph * 3));
        return (
          <mesh key={`bat${i}`} geometry={getBatShape()} material={M.batBlack} position={[b.c[0] + Math.cos(a) * b.r, b.c[1] + 0.4 * Math.sin(a * 2), b.c[2] + Math.sin(a) * b.r * 0.5]} rotation={[0.3, -a, 0.2 * Math.sin(a)]} scale={[b.s * (0.3 + 0.7 * flap), b.s, b.s]} />
        );
      })}
    </>
  );
};

// ================================================================== the doctor's office
/** A knee X-ray (front view): femur, kneecap, tibia and fibula, the joint space almost gone. Name and side marker. */
const xrayTex = () =>
  canvasTex(512, 680, (g) => {
    g.fillStyle = "#08111E";
    g.fillRect(0, 0, 512, 680);
    const glow = (draw: () => void, a = 0.85) => {
      g.save();
      g.shadowColor = "rgba(190,215,240,0.9)";
      g.shadowBlur = 18;
      g.fillStyle = `rgba(200,220,240,${a})`;
      g.beginPath();
      draw();
      g.fill();
      g.restore();
    };
    // the femur, flaring into its two condyles
    glow(() => {
      g.moveTo(200, 0);
      g.lineTo(306, 0);
      g.bezierCurveTo(312, 160, 340, 250, 372, 300);
      g.bezierCurveTo(392, 330, 380, 352, 340, 352);
      g.bezierCurveTo(300, 352, 272, 338, 256, 330);
      g.bezierCurveTo(240, 338, 212, 352, 172, 352);
      g.bezierCurveTo(132, 352, 120, 330, 140, 300);
      g.bezierCurveTo(172, 250, 196, 160, 200, 0);
    });
    // the kneecap, faint over the femur
    glow(() => g.ellipse(262, 292, 54, 64, 0, 0, Math.PI * 2), 0.35);
    // the tibia: the plateau right up against the femur (no gap), then the shaft
    glow(() => {
      g.moveTo(136, 358);
      g.bezierCurveTo(200, 352, 320, 352, 380, 358);
      g.bezierCurveTo(390, 380, 370, 410, 330, 440);
      g.bezierCurveTo(310, 520, 306, 600, 304, 680);
      g.lineTo(224, 680);
      g.bezierCurveTo(222, 600, 216, 520, 196, 440);
      g.bezierCurveTo(150, 410, 128, 380, 136, 358);
    });
    // the fibula
    glow(() => {
      g.ellipse(392, 420, 26, 22, 0, 0, Math.PI * 2);
      g.moveTo(380, 430);
      g.lineTo(404, 430);
      g.lineTo(386, 680);
      g.lineTo(366, 680);
    }, 0.7);
    // the dark marrow lines down the shafts
    g.strokeStyle = "rgba(20,40,70,0.5)";
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(253, 0);
    g.lineTo(256, 230);
    g.moveTo(262, 470);
    g.lineTo(264, 680);
    g.stroke();
    // name, side marker
    g.fillStyle = "#E8F0FF";
    g.font = "bold 30px sans-serif";
    g.fillText("WAYNE, B.", 24, 44);
    g.font = "bold 44px sans-serif";
    g.fillText("R", 450, 650);
  });
let CL: ReturnType<typeof makeClinicMats> | null = null;
const makeClinicMats = () => {
  const tiles = canvasTex(256, 256, (g) => {
    g.fillStyle = "#C8CCCC";
    g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const k = 0.94 + random(`tl${i}${j}`) * 0.08;
        g.fillStyle = `rgb(${Math.round(196 * k)}, ${Math.round(202 * k)}, ${Math.round(200 * k)})`;
        g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
      }
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(5, 4);
  return {
    floor: new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.35 }),
    wall: new THREE.MeshStandardMaterial({ color: "#A8C4BE", roughness: 0.85 }),
    wallLo: new THREE.MeshStandardMaterial({ color: "#6E8C88", roughness: 0.7 }),
    white: new THREE.MeshStandardMaterial({ color: "#E8ECEE", roughness: 0.45 }),
    pad: new THREE.MeshStandardMaterial({ color: "#2E6A6E", roughness: 0.5 }),
    paper: new THREE.MeshStandardMaterial({ color: "#F4F4F0", roughness: 0.9 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#C0C8D0", roughness: 0.2, metalness: 0.9 }),
    box: new THREE.MeshBasicMaterial({ color: new THREE.Color("#EAF4FF").multiplyScalar(1.15), toneMapped: false }),
    film: new THREE.MeshBasicMaterial({ map: xrayTex(), toneMapped: false }),
    sky: new THREE.MeshBasicMaterial({ color: new THREE.Color("#CFE4FF").multiplyScalar(1.1), toneMapped: false }),
    slat: new THREE.MeshStandardMaterial({ color: "#E0E4E6", roughness: 0.6 }),
    red: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FF2A2A").multiplyScalar(2), toneMapped: false, transparent: true }),
  };
};
export const clinicMats = () => (CL ??= makeClinicMats());
/** Where the knee joint is on the X-ray film (world), for the red ring. */
export const XRAY_AT: V3 = [0.3, 2.35, -1.86];
export const XRAY_JOINT: V3 = [0.3, 2.35 + ((340 - 355) / 680) * 1.28, -1.83];
/** A doctor's office in daylight: tiled floor, a pale green wall with the lightbox, an exam bed, a window with blinds. */
export const Clinic: React.FC<{ frame: number; ring?: number }> = ({ frame, ring = 0 }) => {
  const M = clinicMats();
  M.red.opacity = Math.min(1, ring);
  return (
    <>
      <hemisphereLight args={["#E8F0FF", "#6A6A60", 0.9]} />
      <directionalLight position={[-8, 6, 4]} intensity={2.0} color="#FFF4E0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-6, 6, 6, -6, 1, 30]} />
      </directionalLight>
      <pointLight position={[0.4, 3.6, 1.0]} color="#F4F8FF" intensity={26} distance={9} decay={1.5} />
      <mesh position={[0, -0.05, 0]} geometry={rbox(10, 0.1, 8, 0.02)} material={M.floor} receiveShadow />
      {/* back wall: a darker band below the dado rail */}
      <mesh position={[0, 2.2, -2.05]} geometry={rbox(10, 4.4, 0.2, 0.02)} material={M.wall} receiveShadow />
      <mesh position={[0, 0.5, -1.93]} geometry={rbox(10, 1.0, 0.04, 0.01)} material={M.wallLo} receiveShadow />
      <mesh position={[0, 1.02, -1.92]} geometry={rbox(10, 0.06, 0.06, 0.01)} material={M.white} />
      {/* the lightbox with the film */}
      <group position={[XRAY_AT[0], XRAY_AT[1], -1.92]}>
        <mesh geometry={rbox(1.15, 1.5, 0.1, 0.03)} material={M.white} castShadow />
        <mesh position={[0, 0, 0.055]} material={M.box}>
          <planeGeometry args={[1.0, 1.36]} />
        </mesh>
        <mesh position={[0, 0, 0.065]} material={M.film}>
          <planeGeometry args={[0.96, 1.28]} />
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.3, 0.62, 0.08]} geometry={rbox(0.12, 0.05, 0.03, 0.01)} material={M.chrome} />
        ))}
        <mesh position={[0, ((340 - 355) / 680) * 1.28, 0.075]} material={M.red}>
          <ringGeometry args={[0.2 + 0.03 * Math.sin(frame * 0.5), 0.24 + 0.03 * Math.sin(frame * 0.5), 40]} />
        </mesh>
      </group>
      <Flare at={[XRAY_AT[0], XRAY_AT[1], -1.6]} size={2.6} color="#DDEEFF" power={0.8} k={0.3} />
      {/* the left wall with a window and its blinds, daylight behind */}
      <mesh position={[-4.6, 2.2, 0]} geometry={rbox(0.2, 4.4, 8, 0.02)} material={M.wall} receiveShadow />
      <group position={[-4.48, 2.2, -0.2]}>
        <mesh rotation={[0, Math.PI / 2, 0]} material={M.sky}>
          <planeGeometry args={[2.2, 1.8]} />
        </mesh>
        {Array.from({ length: 11 }, (_, i) => (
          <mesh key={i} position={[0.06, -0.85 + i * 0.17, 0]} rotation={[0.5, 0, 0]} geometry={rbox(0.04, 0.07, 2.2, 0.01)} material={M.slat} />
        ))}
      </group>
      <mesh position={[4.6, 2.2, 0]} geometry={rbox(0.2, 4.4, 8, 0.02)} material={M.wall} receiveShadow />
      {/* the exam bed with its paper */}
      <group position={[-2.7, 0, -1.0]}>
        <mesh position={[0, 0.4, 0]} geometry={rbox(0.8, 0.8, 1.9, 0.04)} material={M.white} castShadow receiveShadow />
        <mesh position={[0, 0.88, 0]} geometry={rbox(0.86, 0.16, 1.96, 0.06)} material={M.pad} castShadow receiveShadow />
        <mesh position={[0, 0.965, 0.1]} geometry={rbox(0.6, 0.01, 1.7, 0.003)} material={M.paper} />
      </group>
      {/* a cabinet with a few jars */}
      <group position={[3.4, 0, -1.6]}>
        <mesh position={[0, 0.5, 0]} geometry={rbox(1.4, 1.0, 0.6, 0.03)} material={M.white} castShadow receiveShadow />
        {[-0.4, -0.1, 0.25].map((x, i) => (
          <mesh key={i} position={[x, 1.12, 0]} material={M.chrome} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 0.22 + i * 0.04, 12]} />
          </mesh>
        ))}
      </group>
    </>
  );
};

// ================================================================== the gala
let GA: ReturnType<typeof makeGalaMats> | null = null;
const makeGalaMats = () => {
  const marble = canvasTex(512, 512, (g) => {
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const dark = (i + j) % 2 === 1;
        g.fillStyle = dark ? "#2A2228" : "#E8DCC8";
        g.fillRect(i * 128, j * 128, 128, 128);
        g.strokeStyle = dark ? "rgba(120,100,110,0.35)" : "rgba(150,130,110,0.35)";
        g.lineWidth = 2;
        for (let q = 0; q < 3; q++) {
          g.beginPath();
          const x0 = i * 128 + random(`mb${i}${j}${q}`) * 128;
          g.moveTo(x0, j * 128);
          g.bezierCurveTo(x0 + 30, j * 128 + 40, x0 - 30, j * 128 + 80, x0 + 10, j * 128 + 128);
          g.stroke();
        }
      }
  });
  marble.wrapS = marble.wrapT = THREE.RepeatWrapping;
  marble.repeat.set(4, 4);
  const night = canvasTex(256, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, "#0A0E22");
    gr.addColorStop(0.7, "#1A1E3A");
    gr.addColorStop(1, "#3A2A2A");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + random(`ns${i}`) * 0.6})`;
      g.fillRect(random(`nx${i}`) * 256, random(`ny${i}`) * 300, 2, 2);
    }
    // the skyline at the bottom
    g.fillStyle = "#07080E";
    for (let i = 0; i < 9; i++) {
      const w = 20 + random(`kw${i}`) * 30;
      const h = 60 + random(`kh${i}`) * 120;
      const x = i * 30 - 10;
      g.fillRect(x, 512 - h, w, h);
      g.fillStyle = "#FFC060";
      for (let q = 0; q < 6; q++) if (random(`kl${i}${q}`) < 0.5) g.fillRect(x + 4 + (q % 2) * 10, 512 - h + 10 + Math.floor(q / 2) * 16, 4, 6);
      g.fillStyle = "#07080E";
    }
  });
  return {
    floor: new THREE.MeshPhysicalMaterial({ map: marble, roughness: 0.12, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08 }),
    wall: new THREE.MeshStandardMaterial({ color: "#D8C4A0", roughness: 0.7 }),
    panel: new THREE.MeshStandardMaterial({ color: "#C4AC84", roughness: 0.6 }),
    gold: new THREE.MeshStandardMaterial({ color: "#D8A840", roughness: 0.28, metalness: 1 }),
    marbleW: new THREE.MeshStandardMaterial({ color: "#F0E8DC", roughness: 0.3 }),
    cloth: new THREE.MeshStandardMaterial({ color: "#F4F0EA", roughness: 0.8 }),
    drape: new THREE.MeshStandardMaterial({ color: "#6A1420", roughness: 0.7 }),
    crystal: new THREE.MeshPhysicalMaterial({ color: "#FFF4E0", roughness: 0.05, metalness: 0.2, emissive: new THREE.Color("#FFD890"), emissiveIntensity: 0.6 }),
    night: new THREE.MeshBasicMaterial({ map: night, toneMapped: false }),
    glassG: new THREE.MeshPhysicalMaterial({ color: "#2A4A2A", roughness: 0.1, metalness: 0.3, clearcoat: 1 }),
    foil: new THREE.MeshStandardMaterial({ color: "#D8B048", roughness: 0.3, metalness: 0.9 }),
    cork: new THREE.MeshStandardMaterial({ color: "#C89A5A", roughness: 0.8 }),
  };
};
export const galaMats = () => (GA ??= makeGalaMats());
const Chandelier: React.FC<{ at: V3; frame: number; seed: string }> = ({ at, frame, seed }) => {
  const M = galaMats();
  const drops = useMemo(() => Array.from({ length: 24 }, (_, i) => ({ a: (i / 24) * Math.PI * 2, y: -0.15 - random(`${seed}d${i}`) * 0.45 })), [seed]);
  const fl = 0.9 + 0.1 * Math.sin(frame * 0.8 + at[0]);
  return (
    <group position={at}>
      <mesh position={[0, 1.2, 0]} material={M.gold}>
        <cylinderGeometry args={[0.02, 0.02, 2.4, 6]} />
      </mesh>
      <mesh material={M.gold} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.75, 0.05, 8, 32]} />
      </mesh>
      <mesh position={[0, 0.25, 0]} material={M.gold} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.45, 0.04, 8, 28]} />
      </mesh>
      {drops.map((d, i) => (
        <mesh key={i} position={[Math.cos(d.a) * 0.72, d.y, Math.sin(d.a) * 0.72]} material={M.crystal}>
          <octahedronGeometry args={[0.05, 0]} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <Flare key={`c${i}`} at={[Math.cos(a) * 0.75, 0.14, Math.sin(a) * 0.75]} size={0.32 * fl} color="#FFD890" power={2.6} k={0.85} />;
      })}
      <Flare at={[0, -0.05, 0]} size={2.6} color="#FFC870" power={0.7} k={0.35} />
      <pointLight position={[0, -0.2, 0]} color="#FFC880" intensity={22 * fl} distance={11} decay={1.5} />
    </group>
  );
};
/** Where the window with the signal is (the middle window on the back wall). */
export const GALA_WINDOW: V3 = [1.6, 3.0, -5.2];
/** The bat-signal seen through that window: high in the clear glass, above the skyline. */
export const GALA_SIGNAL: V3 = [1.6, 3.95, -5.25];
/** A ballroom at night: marble floor, cream and gold walls, tall windows on the city, two chandeliers, dressed tables. */
export const Gala: React.FC<{ frame: number; signal?: number }> = ({ frame, signal = 0 }) => {
  const M = galaMats();
  const sigMat = useMemo(() => new THREE.MeshBasicMaterial({ map: getSignTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false }), []);
  sigMat.color.setRGB(1.8 * signal, 1.7 * signal, 1.4 * signal);
  return (
    <>
      <hemisphereLight args={["#FFE8C8", "#4A3020", 0.55]} />
      <directionalLight position={[4, 9, 6]} intensity={1.2} color="#FFE0B0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 8, -8, 1, 40]} />
      </directionalLight>
      <mesh position={[0, -0.05, -1]} geometry={rbox(20, 0.1, 16, 0.02)} material={M.floor} receiveShadow />
      {/* the back wall: panels, three tall windows on the night, gold mouldings */}
      <mesh position={[0, 3.5, -5.45]} geometry={rbox(20, 7, 0.3, 0.02)} material={M.wall} receiveShadow />
      {[-4.6, -1.5, GALA_WINDOW[0], 4.7].map((x, i) =>
        i === 1 ? null : (
          <group key={`w${i}`} position={[x, 3.0, -5.28]}>
            <mesh position={[0, 0, 0.02]} material={M.night}>
              <planeGeometry args={[1.6, 3.6]} />
            </mesh>
            <mesh position={[0, 1.8, 0.02]} rotation={[0, 0, 0]} material={M.night}>
              <circleGeometry args={[0.8, 24, 0, Math.PI]} />
            </mesh>
            {/* the signal's window has clear glass (no bars across the sky) */}
            {x === GALA_WINDOW[0] ? null : <mesh position={[0, 0, 0.06]} geometry={rbox(0.06, 3.6, 0.05, 0.01)} material={M.gold} />}
            {x === GALA_WINDOW[0] ? null : <mesh position={[0, 0.4, 0.06]} geometry={rbox(1.6, 0.05, 0.05, 0.01)} material={M.gold} />}
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[sd * 0.86, 0, 0.08]} geometry={rbox(0.14, 3.7, 0.12, 0.02)} material={M.gold} />
            ))}
            <mesh position={[0, -1.85, 0.1]} geometry={rbox(1.9, 0.12, 0.2, 0.02)} material={M.gold} />
            {[-1, 1].map((sd) => (
              <mesh key={`dr${sd}`} position={[sd * 1.15, 0.2, 0.2]} geometry={rbox(0.4, 4.4, 0.12, 0.05)} material={M.drape} castShadow />
            ))}
          </group>
        ),
      )}
      {/* the bat-signal in the sky, whole and centred in the middle window (flat on the glass, so no angle hides part of it) */}
      <mesh position={GALA_SIGNAL} material={sigMat} renderOrder={2}>
        <planeGeometry args={[1.3, 1.3]} />
      </mesh>
      <Flare at={add3(GALA_SIGNAL, [0, 0, 0.04])} size={2.2} color="#FFD890" power={0.6} k={0.4 * signal} />
      {/* columns */}
      {[-6.4, 6.4].map((x) => (
        <group key={`col${x}`} position={[x, 0, -3.8]}>
          <mesh position={[0, 3.4, 0]} material={M.marbleW} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.48, 6.8, 20]} />
          </mesh>
          <mesh position={[0, 6.9, 0]} geometry={rbox(1.2, 0.3, 1.2, 0.04)} material={M.gold} />
          <mesh position={[0, 0.15, 0]} geometry={rbox(1.2, 0.3, 1.2, 0.04)} material={M.marbleW} />
        </group>
      ))}
      <mesh position={[0, 6.9, -5.2]} geometry={rbox(20, 0.3, 0.5, 0.04)} material={M.gold} />
      {/* dressed round tables with candles */}
      {[[-4.2, -2.6], [4.4, -2.2], [-2.6, -4.2], [3.0, -4.4]].map(([x, z], i) => (
        <group key={`tb${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.42, 0]} material={M.cloth} castShadow receiveShadow>
            <cylinderGeometry args={[0.75, 0.82, 0.84, 24]} />
          </mesh>
          <mesh position={[0, 0.86, 0]} material={M.cloth}>
            <cylinderGeometry args={[0.8, 0.8, 0.04, 24]} />
          </mesh>
          <Flare at={[0, 1.08, 0]} size={0.3} color="#FFD890" power={2.4} k={0.8} />
        </group>
      ))}
      <Chandelier at={[-2.6, 5.4, -2.0]} frame={frame} seed="ch1" />
      <Chandelier at={[3.0, 5.6, -2.6]} frame={frame} seed="ch2" />
    </>
  );
};
/** A champagne bottle, neck up at `tilt` (radians from vertical, + toward +x); the cork leaves it at `pop` (frames since). */
export const Bottle: React.FC<{ at: V3; tilt: number; pop: number }> = ({ at, tilt, pop }) => {
  const M = galaMats();
  const out = pop >= 0;
  const cx = Math.sin(tilt) * (0.57 + (out ? pop * 0.18 : 0));
  const cy = Math.cos(tilt) * (0.57 + (out ? pop * 0.18 : 0)) - (out ? 0.004 * pop * pop : 0);
  return (
    <group position={at}>
      <group rotation={[0, 0, -tilt]}>
        <mesh position={[0, 0.0, 0]} material={M.glassG} castShadow>
          <cylinderGeometry args={[0.085, 0.09, 0.42, 16]} />
        </mesh>
        <mesh position={[0, 0.28, 0]} material={M.glassG}>
          <cylinderGeometry args={[0.03, 0.085, 0.16, 16]} />
        </mesh>
        <mesh position={[0, 0.44, 0]} material={M.foil}>
          <cylinderGeometry args={[0.032, 0.032, 0.18, 12]} />
        </mesh>
        <mesh position={[0, 0.02, 0.0]} material={M.foil}>
          <cylinderGeometry args={[0.092, 0.092, 0.12, 16]} />
        </mesh>
      </group>
      {pop < 22 ? (
        <mesh position={[cx, cy, 0.05]} rotation={[0, 0, pop * 0.7]} material={M.cork}>
          <cylinderGeometry args={[0.04, 0.035, 0.07, 10]} />
        </mesh>
      ) : null}
    </group>
  );
};

// ================================================================== Arkham Asylum in a storm
/** A still copy of an animated sky (no lightning, clouds at rest) for the environment bake. SkyEnv bakes once per
 *  browser tab, so baking the live sky froze whatever flash that tab saw first, and the reflections flickered
 *  between frames rendered by different tabs. */
const frozen = new Map<THREE.ShaderMaterial, THREE.ShaderMaterial>();
const frozenSky = (m: THREE.ShaderMaterial) => {
  let f = frozen.get(m);
  if (!f) {
    f = m.clone();
    for (const k of Object.keys(f.uniforms)) if (typeof f.uniforms[k].value === "number") f.uniforms[k].value = 0;
    frozen.set(m, f);
  }
  return f;
};
export const stormSky = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uFlash: { value: 0 } },
  vertexShader: VSKY,
  fragmentShader: `uniform float uT; uniform float uFlash; varying vec3 vP; ${NOISE}
    void main() {
      vec3 d = normalize(vP);
      float y = d.y;
      vec3 c = mix(vec3(0.1, 0.12, 0.12), vec3(0.025, 0.035, 0.05), smoothstep(-0.02, 0.5, y));
      vec2 q = d.xz / max(0.06, y + 0.1) * 1.1 + vec2(uT * 0.006, uT * 0.002);
      float cl = smoothstep(0.35, 0.75, fbm(q * 0.9));
      c = mix(c, vec3(0.13, 0.15, 0.16), cl * 0.8 * smoothstep(-0.02, 0.08, y));
      c += vec3(0.6, 0.7, 0.95) * uFlash * (0.2 + 1.2 * cl) * smoothstep(-0.05, 0.25, y);
      c = y < 0.0 ? vec3(0.03, 0.035, 0.04) : c;
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});
let roofGeo: THREE.BufferGeometry | null = null;
/** A pitched roof, 1 x 1 x 1 (ridge along x), scaled to each block. */
const getRoof = () => (roofGeo ??= (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0, 1);
  s.lineTo(0.5, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  g.rotateY(Math.PI / 2);
  return g;
})());
let signGateTex: THREE.CanvasTexture | null = null;
const getGateSign = () =>
  (signGateTex ??= canvasTex(1024, 160, (g) => {
    g.clearRect(0, 0, 1024, 160);
    g.font = "bold 112px Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 10;
    g.strokeStyle = "#0A0A0C";
    g.strokeText("ARKHAM ASYLUM", 512, 84);
    g.fillStyle = "#C8C4B8";
    g.fillText("ARKHAM ASYLUM", 512, 84);
  }));
let AK: ReturnType<typeof makeArkMats> | null = null;
const makeArkMats = () => {
  const st = stoneTex("#4A4A48").clone();
  st.repeat.set(4, 1);
  st.needsUpdate = true;
  return {
    stone: new THREE.MeshStandardMaterial({ map: st, bumpMap: st, bumpScale: 1.5, color: "#A8A8A0", roughness: 0.9 }),
    slate: new THREE.MeshStandardMaterial({ color: "#22242C", roughness: 0.7, metalness: 0.2 }),
    iron: new THREE.MeshStandardMaterial({ color: "#1A1C22", roughness: 0.4, metalness: 0.8 }),
    road: new THREE.MeshPhysicalMaterial({ color: "#16181C", roughness: 0.18, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1 }),
    grass: new THREE.MeshStandardMaterial({ color: "#1C241C", roughness: 1 }),
    sign: new THREE.MeshStandardMaterial({ map: getGateSign(), transparent: true, alphaTest: 0.2, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }),
    clock: new THREE.MeshBasicMaterial({ color: new THREE.Color("#E8E0A8").multiplyScalar(1.3), toneMapped: false }),
  };
};
export const arkMats = () => (AK ??= makeArkMats());
/** An iron gate leaf: bars with spikes between two rails, hinged at x = 0, reaching toward +x (`w` wide). */
const GateLeaf: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const M = arkMats();
  const n = 9;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const x = 0.08 + (i / (n - 1)) * (w - 0.16);
        const hh = h + 0.25 * Math.sin((i / (n - 1)) * Math.PI);
        return (
          <React.Fragment key={i}>
            <mesh position={[x, hh / 2, 0]} material={M.iron} castShadow>
              <cylinderGeometry args={[0.028, 0.028, hh, 6]} />
            </mesh>
            <mesh position={[x, hh + 0.08, 0]} material={M.iron}>
              <coneGeometry args={[0.05, 0.18, 4]} />
            </mesh>
          </React.Fragment>
        );
      })}
      {[0.35, h * 0.55, h - 0.15].map((y) => (
        <mesh key={y} position={[w / 2, y, 0]} geometry={rbox(w, 0.08, 0.06, 0.01)} material={M.iron} />
      ))}
    </>
  );
};
export const GATE_Z = -6;
/** Arkham Asylum on its hill: a gothic block with a tower and wings, the perimeter wall, the gate under its iron sign, searchlights. */
export const Arkham: React.FC<{ frame: number; flash?: number; open?: number }> = ({ frame, flash = 0, open = 0 }) => {
  stormSky.uniforms.uT.value = frame;
  stormSky.uniforms.uFlash.value = flash;
  const M = arkMats();
  const G = gothMats();
  const GW = 3.4;
  const sweep = (i: number) => 0.6 * Math.sin(frame * 0.035 + i * 2.1);
  const towers: V3[] = [[-11, 0, GATE_Z - 0.5], [11, 0, GATE_Z - 0.5]];
  return (
    <>
      <mesh geometry={SKY_GEO} material={stormSky} />
      <SkyEnv material={frozenSky(stormSky)} name="storm" intensity={0.45} />
      <hemisphereLight args={["#5A6A80", "#14161A", 0.5]} />
      <directionalLight position={[-12, 18, -20]} intensity={1.6} color="#9AB4D8" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-16, 16, 16, -16, 1, 80]} />
      </directionalLight>
      <directionalLight position={[6, 8, 14]} intensity={0.55} color="#7A8AA8" />
      {/* a cold lamp in front of the gate, so the bars and the sign catch the light */}
      <pointLight position={[0.5, 4.2, GATE_Z + 3.5]} color="#C8D8FF" intensity={16} distance={10} decay={1.5} />
      <directionalLight position={[-10, 40, -30]} intensity={12 * flash} color="#D0DCFF" />
      {/* the ground: grass on the hill, the wet road up to the gate */}
      <mesh position={[0, -0.02, -20]} rotation={[-Math.PI / 2, 0, 0]} material={M.grass} receiveShadow>
        <planeGeometry args={[200, 120]} />
      </mesh>
      <mesh position={[0, 0.0, 4.25]} rotation={[-Math.PI / 2, 0, 0]} material={M.road} receiveShadow>
        <planeGeometry args={[GW + 1.2, 21.5]} />
      </mesh>
      <mesh position={[0, -0.008, GATE_Z - 8]} rotation={[-Math.PI / 2, 0, 0]} material={M.road} receiveShadow>
        <planeGeometry args={[GW, 16]} />
      </mesh>
      {/* the wall either side of the gate */}
      {[-1, 1].map((sd) => (
        <mesh key={`wl${sd}`} position={[sd * (GW / 2 + 0.45 + 9), 1.6, GATE_Z]} geometry={rbox(18, 3.2, 0.7, 0.04)} material={M.stone} castShadow receiveShadow />
      ))}
      {[-1, 1].map((sd) => (
        <group key={`pl${sd}`} position={[sd * (GW / 2 + 0.45), 0, GATE_Z]}>
          <mesh position={[0, 2.2, 0]} geometry={rbox(0.9, 4.4, 0.9, 0.04)} material={M.stone} castShadow receiveShadow />
          <mesh position={[0, 4.5, 0]} geometry={rbox(1.1, 0.2, 1.1, 0.03)} material={G.stoneD} />
          <mesh position={[0, 5.15, 0]} rotation={[0, Math.PI / 4, 0]} material={M.stone} castShadow>
            <coneGeometry args={[0.6, 1.1, 4]} />
          </mesh>
          <Flare at={[sd * -0.1, 3.7, 0.55]} size={0.55} color="#FFD890" power={2.4} k={0.8} />
          <pointLight position={[0, 3.7, 1.0]} color="#FFC880" intensity={6} distance={6} decay={1.6} />
        </group>
      ))}
      {/* the iron arch and its sign */}
      <group position={[0, 4.4, GATE_Z]}>
        <mesh material={M.iron} rotation={[0, 0, 0]}>
          <torusGeometry args={[GW / 2 + 0.45, 0.06, 6, 40, Math.PI]} />
        </mesh>
        <mesh position={[0, 0.8, 0]} material={M.sign}>
          <planeGeometry args={[3.8, 0.6]} />
        </mesh>
        <mesh position={[0, 0.48, 0]} geometry={rbox(4.0, 0.06, 0.06, 0.01)} material={M.iron} />
        <mesh position={[0, 1.12, 0]} geometry={rbox(4.0, 0.06, 0.06, 0.01)} material={M.iron} />
      </group>
      {/* the two gate leaves, swinging out toward us as `open` goes to 1 */}
      <group position={[-GW / 2, 0, GATE_Z]} rotation={[0, -open * 1.25, 0]}>
        <GateLeaf w={GW / 2} h={3.4} />
      </group>
      <group position={[GW / 2, 0, GATE_Z]} rotation={[0, Math.PI + open * 1.25, 0]}>
        <GateLeaf w={GW / 2} h={3.4} />
      </group>
      {/* the asylum itself, up the hill */}
      <group position={[0, 0, -30]}>
        <mesh position={[0, 5, 0]} geometry={rbox(18, 10, 7, 0.1)} material={gothFacade(1, 18, 10)} castShadow receiveShadow />
        <mesh position={[0, 10, 0]} scale={[18.4, 3.2, 7.4]} geometry={getRoof()} material={M.slate} castShadow />
        {[-1, 1].map((sd) => (
          <group key={`wg${sd}`} position={[sd * 13, 0, 2]}>
            <mesh position={[0, 4, 0]} geometry={rbox(9, 8, 6, 0.1)} material={gothFacade(0, 9, 8)} castShadow receiveShadow />
            <mesh position={[0, 8, 0]} scale={[9.4, 2.6, 6.4]} geometry={getRoof()} material={M.slate} castShadow />
            <mesh position={[sd * 2.5, 10.4, 0]} geometry={rbox(0.8, 2.4, 0.8, 0.03)} material={M.stone} />
          </group>
        ))}
        {/* the central tower with its clock and a steep spire */}
        <mesh position={[0, 9, 3.6]} geometry={rbox(4, 18, 4, 0.08)} material={gothFacade(2, 9, 36)} castShadow />
        <mesh position={[0, 15.2, 5.62]} material={M.clock}>
          <circleGeometry args={[1.1, 32]} />
        </mesh>
        <mesh position={[0, 21.5, 3.6]} rotation={[0, Math.PI / 4, 0]} material={M.slate} castShadow>
          <coneGeometry args={[3.0, 7, 4]} />
        </mesh>
        <mesh position={[0, 26, 3.6]} material={M.iron}>
          <cylinderGeometry args={[0.05, 0.12, 2.5, 6]} />
        </mesh>
      </group>
      {/* searchlight towers at the corners, their beams sweeping the sky */}
      {towers.map((p, i) => {
        const top = add3(p, [0, 7.4, 0]);
        const a = sweep(i);
        const to = add3(top, [Math.sin(a) * 30 - Math.sign(p[0]) * 10, 34, -18 + Math.cos(a) * 8]);
        return (
          <React.Fragment key={`sw${i}`}>
            {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`lg${sx}${sz}`} position={[p[0] + sx * 0.6, 3.6, p[2] + sz * 0.6]} geometry={rbox(0.1, 7.2, 0.1, 0.02)} material={M.iron} castShadow />))}
            <mesh position={[p[0], 7.25, p[2]]} geometry={rbox(1.8, 0.2, 1.8, 0.03)} material={M.iron} />
            <Flare at={top} size={1.4} color="#E8F0FF" power={2.6} k={0.85} />
            <LightBeam from={top} to={to} r0={0.35} r1={4.5} color="#DDE8FF" k={0.12} top={0.1} />
          </React.Fragment>
        );
      })}
      {/* trees, black against the sky */}
      {[[-16, -12], [-20, -18], [17, -13], [22, -20], [-8, -16], [9, -17]].map(([x, z], i) => (
        <group key={`tr${i}`} position={[x, 0, z]}>
          <mesh position={[0, 2.2, 0]} material={G.stoneD}>
            <cylinderGeometry args={[0.12, 0.22, 4.4, 6]} />
          </mesh>
          {[0, 1, 2].map((b) => (
            <mesh key={b} position={[0.6 * Math.cos(b * 2.1 + i), 3.6 + b * 0.5, 0.6 * Math.sin(b * 2.1 + i)]} rotation={[0.3 * Math.sin(b + i), b * 2.1 + i, 0.9]} material={G.stoneD}>
              <cylinderGeometry args={[0.04, 0.09, 1.8, 5]} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
};
