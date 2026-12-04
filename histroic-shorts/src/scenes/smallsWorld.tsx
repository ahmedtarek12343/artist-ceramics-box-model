import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { mixHex } from "../comic3d/palette";
import { Glow } from "../comic3d/RealStage";

export type V3 = [number, number, number];
export const WARM = "#FFB45A";
/** Deck heights on the Planter. */
export const D1 = 2.4;
export const D2 = D1 + 3.5;

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 28);
const SPH = new THREE.SphereGeometry(1, 24, 16);
const PLANE = new THREE.PlaneGeometry(1, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const std = (color: string, roughness = 0.8, metalness = 0) => <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />;
export const M = {
  hull: std("#1B1F2B", 0.55, 0.2),
  wood: std("#C9C2B0"),
  deck: std("#6E5A44", 0.9),
  trim: std("#B5482E", 0.6),
  iron: std("#15161C", 0.45, 0.6),
  brass: std("#C99A3A", 0.3, 0.9),
  stone: std("#3A3F52", 0.95),
  plank: std("#7A5C3E", 0.9),
  white: std("#F2EFE6", 0.7),
  navy: std("#1E2A4A", 0.6, 0.2),
};
export const Box: React.FC<{ at: V3; size: V3; mat: React.ReactNode; rot?: V3 }> = ({ at, size, mat, rot }) => (
  <mesh geometry={BOX} position={at} scale={size} rotation={rot} castShadow receiveShadow>
    {mat}
  </mesh>
);
export const Cyl: React.FC<{ at: V3; r: number; h: number; mat: React.ReactNode; rot?: V3 }> = ({ at, r, h, mat, rot }) => (
  <mesh geometry={CYL} position={at} scale={[r, h, r]} rotation={rot} castShadow receiveShadow>
    {mat}
  </mesh>
);

/** Text or a simple flag painted on a canvas. */
const useCanvas = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number, key: string) =>
  useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
export const useLabel = (text: string, color: string, bg: string | null = null, font = "Georgia, serif") =>
  useCanvas(
    (g, w, h) => {
      if (bg) {
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
      }
      g.fillStyle = color;
      g.font = `bold ${h * 0.6}px ${font}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text.split("").join(" "), w / 2, h / 2 + 4);
    },
    1024,
    192,
    `${text}${color}${bg}`,
  );

const useWaterNormal = () =>
  useMemo(() => {
    const n = 128;
    const d = new Uint8Array(n * n * 4);
    const hgt = (x: number, y: number) => {
      const u = (x / n) * Math.PI * 2;
      const v = (y / n) * Math.PI * 2;
      return 0.5 * Math.sin(u * 3 + Math.sin(v * 2) * 1.3) + 0.35 * Math.sin(v * 5 + u * 2) + 0.2 * Math.sin((u + v) * 9);
    };
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = new THREE.Vector3(-(hgt(x + 1, y) - hgt(x - 1, y)) * 1.6, -(hgt(x, y + 1) - hgt(x, y - 1)) * 1.6, 1).normalize();
        d.set([Math.round((v.x * 0.5 + 0.5) * 255), Math.round((v.y * 0.5 + 0.5) * 255), Math.round((v.z * 0.5 + 0.5) * 255), 255], (y * n + x) * 4);
      }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(150, 150);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }, []);

const SKY_VS = "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const SKY_FS = "uniform vec3 top; uniform vec3 hor; varying vec3 p; void main(){ float h = clamp(p.y, 0.0, 1.0); gl_FragColor = vec4(mix(hor, top, pow(h, 0.45)), 1.0);\n#include <colorspace_fragment>\n}";
const Sky: React.FC<{ top: string; horizon: string }> = ({ top, horizon }) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } } }), []);
  (mat.uniforms.top.value as THREE.Color).set(top);
  (mat.uniforms.hor.value as THREE.Color).set(horizon);
  return <mesh geometry={SPH} scale={400} material={mat} />;
};

/** The harbour at night: sky, stars, moon, water and the lights. `dawn` 0..1 brings the sunrise. `speed` scrolls the water. */
export const Harbor: React.FC<{ F: number; dawn?: number; speed?: number }> = ({ F, dawn = 0, speed = 1 }) => {
  const waterN = useWaterNormal();
  waterN.offset.set(F * 0.004 * speed, F * 0.0012);
  const stars = useMemo(() => {
    const n = 1600;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = random(`sa${i}`) * Math.PI * 2;
      const e = random(`se${i}`) ** 0.7 * 1.35 + 0.03;
      p.set([Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  const d = dawn;
  return (
    <>
      <Sky top={mixHex("#0A1238", "#3A66B8", d)} horizon={mixHex("#3A5CB0", "#FFB98A", d)} />
      <hemisphereLight args={[mixHex("#6C8AE0", "#CFE0FF", d), mixHex("#101830", "#5A4A50", d), lerp(1.1, 1.7, d)]} />
      <directionalLight position={[lerp(-50, 60, d), lerp(36, 20, d), lerp(-20, -34, d)]} intensity={lerp(3.4, 4.4, d)} color={mixHex("#B9CCFF", "#FFC48A", d)} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-34, 34, 28, -14, 1, 200]} />
      </directionalLight>
      <directionalLight position={[40, 14, 30]} intensity={lerp(0.9, 1.3, d)} color={mixHex("#7C8FD8", "#FFE2C8", d)} />
      {d < 0.95 ? (
        <points geometry={stars}>
          <pointsMaterial color="#FFFFFF" size={2.6} sizeAttenuation={false} toneMapped={false} fog={false} transparent opacity={1 - d} />
        </points>
      ) : null}
      {d < 0.7 ? (
        <>
          <mesh geometry={SPH} position={[-250, 175, -95]} scale={15}>
            <meshBasicMaterial color={mixHex("#F4F1DC", "#8FA8E0", d)} toneMapped={false} fog={false} />
          </mesh>
          <Glow at={[-248, 175, -94]} size={130} color="#9FB6FF" k={0.55 * (1 - d)} />
        </>
      ) : null}
      {d > 0.05 ? (
        <>
          <Glow at={[230, 8 + d * 26, -250]} size={260} color="#FF9A4A" k={0.7 * d} />
          <Glow at={[230, 8 + d * 26, -249]} size={70} color="#FFE9B0" k={d} />
        </>
      ) : null}
      <mesh geometry={PLANE} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.9, 0]} scale={[900, 900, 1]} receiveShadow>
        <meshStandardMaterial color={mixHex("#12285A", "#3E62A0", d)} roughness={0.2} metalness={0.7} normalMap={waterN} normalScale={new THREE.Vector2(0.4, 0.4)} />
      </mesh>
    </>
  );
};

/** Daylight on land (the house, the Capitol). */
export const Daylight: React.FC = () => (
  <>
    <Sky top="#2F74D6" horizon="#CFE8FF" />
    <hemisphereLight args={["#DCEBFF", "#6A7A4A", 1.9]} />
    <directionalLight position={[-30, 46, 34]} intensity={4.6} color="#FFF1D6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.05}>
      <orthographicCamera attach="shadow-camera" args={[-34, 34, 34, -14, 1, 200]} />
    </directionalLight>
    <mesh geometry={PLANE} rotation={[-Math.PI / 2, 0, 0]} scale={[900, 900, 1]} receiveShadow>
      {std("#5F9E4C", 0.95)}
    </mesh>
    {[[-60, 60, -200, 50], [40, 75, -230, 70], [110, 50, -190, 44]].map(([x, y, z, s], i) => (
      <Glow key={i} at={[x, y, z]} size={s} color="#FFFFFF" k={0.5} />
    ))}
  </>
);

export const Lantern: React.FC<{ at: V3; power?: number; on?: number; color?: string }> = ({ at, power = 28, on = 1, color = WARM }) => (
  <group position={at}>
    <mesh geometry={CYL} scale={[0.14, 0.34, 0.14]}>
      <meshStandardMaterial color="#2A1A0A" emissive={color} emissiveIntensity={5 * on} />
    </mesh>
    <Cyl at={[0, 0.24, 0]} r={0.19} h={0.06} mat={M.iron} />
    <pointLight color={color} intensity={power * on} distance={22} decay={1.6} />
    <Glow at={[0, 0, 0]} size={2.2} color={color} k={0.6 * on} />
  </group>
);

/** A soft puff of smoke or steam. */
export const Puffs: React.FC<{ at: V3; F: number; k?: number; color?: string; n?: number; drift?: number }> = ({ at, F, k = 1, color = "#8FA0D0", n = 9, drift = 12 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const t = (i / n + F * 0.006) % 1;
      return <Glow key={i} at={[at[0] - t * t * drift - 0.6 * Math.sin(i * 2.3), at[1] + t * 7, at[2] + 0.6 * Math.sin(i * 1.7)]} size={3.2 + t * 7} color={color} k={(0.36 - t * 0.3) * k} />;
    })}
  </>
);

export type PlanterProps = {
  F: number;
  /** 0..1 cabin windows lit. */
  lit?: number;
  /** 0..1 pilothouse lantern. */
  lamp?: number;
  smoke?: number;
  /** 0..1 white steam from the whistle. */
  steam?: number;
  /** 0 = the flag flies, 1 = pulled down. */
  flagDown?: number;
  /** 0..1 the white sheet goes up. */
  sheet?: number;
  /** A real straw hat resting in the pilothouse. */
  hat3d?: boolean;
  children?: React.ReactNode;
};

/** The steamer Planter, bow toward +x. Characters go in as children, in ship coordinates. */
export const Planter: React.FC<PlanterProps> = ({ F, lit = 1, lamp = 1, smoke = 1, steam = 0, flagDown = 0, sheet = 0, hat3d = false, children }) => {
  const nameTex = useLabel("PLANTER", "#FFE2A0");
  const flagTex = useCanvas(
    (g, w, h) => {
      g.fillStyle = "#A8242A";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#F2EFE6";
      g.fillRect(0, h * 0.36, w, h * 0.28);
      g.fillStyle = "#24346A";
      g.fillRect(0, 0, w * 0.4, h * 0.62);
    },
    256,
    160,
    "flag",
  );
  const hull = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-17, -3.6);
    s.lineTo(11, -3.6);
    s.quadraticCurveTo(17, -2.4, 20, 0);
    s.quadraticCurveTo(17, 2.4, 11, 3.6);
    s.lineTo(-17, 3.6);
    s.quadraticCurveTo(-19, 0, -17, -3.6);
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2, curveSegments: 16 });
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const WL = [1, 1, 0.15, 1, 1, 1, 0.15, 1, 1];
  const wave = Math.sin(F * 0.2) * 0.12;
  const POLE = 9;
  return (
    <group>
      <mesh geometry={hull} castShadow receiveShadow>
        {M.hull}
      </mesh>
      <Box at={[0, 1.5, 0]} size={[34.2, 0.22, 7.36]} mat={M.trim} />
      <Box at={[-2.5, D1 + 0.06, 0]} size={[29, 0.12, 6.9]} mat={M.deck} />
      {/* planks on the bow deck, crates, barrels, a coil of rope */}
      {Array.from({ length: 7 }, (_, i) => (
        <Box key={i} at={[14, D1 + 0.02, -2.4 + i * 0.8]} size={[9, 0.06, 0.72]} mat={i % 2 ? M.deck : M.plank} />
      ))}
      <Box at={[8.6, D1 + 0.6, -1.9]} size={[1.2, 1.2, 1.2]} mat={M.plank} />
      <Box at={[8.9, D1 + 1.6, -1.8]} size={[0.9, 0.8, 0.9]} mat={M.deck} rot={[0, 0.4, 0]} />
      <Cyl at={[10.4, D1 + 0.7, -2.2]} r={0.55} h={1.4} mat={M.plank} />
      <Cyl at={[10.4, D1 + 0.7, -2.2]} r={0.57} h={0.12} mat={M.iron} />
      <mesh position={[16.2, D1 + 0.2, -1.4]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.5, 0.16, 8, 20]} />
        {std("#B89A62", 0.95)}
      </mesh>
      {/* main cabin */}
      <Box at={[-4, D1 + 1.75, 0]} size={[20, 3.3, 5.2]} mat={M.wood} />
      {WL.map((k, i) => (
        <React.Fragment key={i}>
          <Box at={[-12.4 + i * 2.1, D1 + 2.0, 2.62]} size={[1.2, 1.55, 0.04]} mat={M.trim} />
          <mesh geometry={PLANE} position={[-12.4 + i * 2.1, D1 + 2.0, 2.66]} scale={[0.95, 1.3, 1]}>
            <meshStandardMaterial color="#1A1410" emissive={WARM} emissiveIntensity={2.4 * k * lit} />
          </mesh>
        </React.Fragment>
      ))}
      {[-10.3, -1.9, 2.3].map((x, i) => (
        <Glow key={i} at={[x, D1 + 2.0, 3.2]} size={6} color={WARM} k={0.32 * lit} />
      ))}
      <Box at={[-4, D2, 0]} size={[22, 0.22, 6.6]} mat={M.deck} />
      {Array.from({ length: 12 }, (_, i) => (
        <Box key={i} at={[-14.6 + i * 1.93, D1 + 1.75, 3.2]} size={[0.14, 3.3, 0.14]} mat={M.wood} />
      ))}
      <Box at={[-4, D2 + 0.95, 3.25]} size={[22, 0.1, 0.1]} mat={M.wood} />
      {Array.from({ length: 23 }, (_, i) => (
        <Box key={i} at={[-15 + i, D2 + 0.5, 3.25]} size={[0.07, 0.9, 0.07]} mat={M.wood} />
      ))}
      {/* pilothouse */}
      <Box at={[4.2, D2 + 0.6, 0]} size={[3.8, 1.1, 3.8]} mat={M.wood} />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Box key={`${sx}${sz}`} at={[4.2 + sx * 1.82, D2 + 2.6, sz * 1.82]} size={[0.16, 3.1, 0.16]} mat={M.wood} />))}
      <Box at={[4.2, D2 + 4.25, 0]} size={[4.7, 0.26, 4.7]} mat={M.trim} />
      <Box at={[4.2, D2 + 2.2, -1.86]} size={[3.6, 3.9, 0.1]} mat={M.wood} />
      <group position={[5.3, D2 + 1.75, 0.2]} rotation={[0, Math.PI / 2 - 0.5, Math.sin(F * 0.05) * 0.25]}>
        <mesh castShadow>
          <torusGeometry args={[0.72, 0.07, 10, 28]} />
          {M.brass}
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} geometry={CYL} rotation={[0, 0, (i * Math.PI) / 4]} scale={[0.035, 1.9, 0.035]} castShadow>
            {M.brass}
          </mesh>
        ))}
      </group>
      <Lantern at={[2.9, D2 + 3.75, 1.3]} power={30} on={lamp} />
      {hat3d ? (
        <group position={[3.45, D2 + 1.16, 0.9]} rotation={[0.05, 0.3, 0.04]}>
          <Cyl at={[0, 0.03, 0]} r={0.78} h={0.06} mat={std("#E3BE62", 0.85)} />
          <Cyl at={[0, 0.3, 0]} r={0.4} h={0.5} mat={std("#E8C56A", 0.85)} />
          <Cyl at={[0, 0.14, 0]} r={0.415} h={0.16} mat={std("#2A2338", 0.6)} />
        </group>
      ) : null}
      {/* smokestack */}
      <Cyl at={[-2, D2 + 5, 0]} r={0.75} h={10} mat={M.iron} />
      <Cyl at={[-2, D2 + 9.2, 0]} r={0.86} h={0.5} mat={M.trim} />
      {smoke > 0.02 ? <Puffs at={[-2, D2 + 10.8, 0]} F={F} k={smoke} /> : null}
      {smoke > 0.5 ? <Glow at={[-2, D2 + 10.3, 0]} size={3} color="#FF8A3A" k={0.5 * smoke} /> : null}
      {steam > 0.02 ? <Puffs at={[0.4, D2 + 6.4, 0]} F={F * 3} k={steam * 1.6} color="#FFFFFF" n={6} drift={3} /> : null}
      <Cyl at={[0.4, D2 + 5.4, 0]} r={0.1} h={1.6} mat={M.brass} />
      {/* paddle box with the name */}
      <mesh geometry={CYL} position={[-7, D1 + 0.4, 3.0]} rotation={[Math.PI / 2, 0, 0]} scale={[3.6, 1.5, 3.6]} castShadow receiveShadow>
        {M.wood}
      </mesh>
      <mesh geometry={PLANE} position={[-7, D1 + 2.3, 3.78]} scale={[5.6, 1.05, 1]}>
        <meshStandardMaterial map={nameTex} emissiveMap={nameTex} emissive="#FFD890" emissiveIntensity={1.5} transparent color="#000000" />
      </mesh>
      <Glow at={[-7, D1 + 2.3, 4.1]} size={7} color={WARM} k={0.22} />
      <Lantern at={[14.5, D1 + 2.9, 0]} power={60} />
      <Box at={[14.5, D1 + 1.35, 0]} size={[0.12, 2.8, 0.12]} mat={M.iron} />
      <Lantern at={[-15.5, D1 + 2.6, 2.6]} power={20} />
      {/* stern pole: the flag comes down, the sheet goes up */}
      <Box at={[-16.5, D1 + POLE / 2, 0]} size={[0.14, POLE, 0.14]} mat={M.wood} />
      {flagDown < 0.98 ? (
        <mesh geometry={PLANE} position={[-15.1, D1 + lerp(POLE - 0.9, 0.6, flagDown), 0.02]} rotation={[0, wave, 0]} scale={[2.8, 1.7, 1]} castShadow>
          <meshStandardMaterial map={flagTex} side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
      ) : null}
      {sheet > 0.02 ? (
        <mesh geometry={PLANE} position={[-14.9, D1 + lerp(0.8, POLE - 1.1, sheet), 0.02]} rotation={[0, wave, 0.03]} scale={[3.2, 2.1, 1]} castShadow>
          <meshStandardMaterial color="#FFFFFF" emissive="#FFF4E0" emissiveIntensity={0.35} side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
      ) : null}
      {sheet > 0.5 ? <Glow at={[-14.9, D1 + POLE - 1.1, 0.4]} size={8} color="#FFF1D0" k={0.3 * sheet} /> : null}
      {children}
    </group>
  );
};

/** A stone fort with torches. `threat` 0..1 lights its cannons. */
export const Fort: React.FC<{ at: V3; s?: number; threat?: number }> = ({ at, s = 1, threat = 0 }) => (
  <group position={at} scale={s}>
    <Box at={[0, 4, 0]} size={[46, 9, 14]} mat={M.stone} />
    {Array.from({ length: 9 }, (_, i) => (
      <Box key={i} at={[-20 + i * 5, 9.2, 6.6]} size={[2.6, 1.6, 0.9]} mat={M.stone} />
    ))}
    {[-15, -5, 5, 15].map((x, i) => (
      <group key={i} position={[x, 5.2, 7]}>
        <Box at={[0, 0, 0.02]} size={[2.2, 1.6, 0.1]} mat={std("#0A0B12", 1)} />
        <Cyl at={[0, 0, 0.8]} r={0.42} h={2.2} mat={M.iron} rot={[Math.PI / 2, 0, 0]} />
        {threat > 0.02 ? <Glow at={[0, 0, 2.1]} size={5} color="#FF4A2A" k={0.8 * threat} /> : null}
      </group>
    ))}
    {[-14, 0, 14].map((x, i) => (
      <group key={i} position={[x, 10.4, 6]}>
        <mesh geometry={SPH} scale={0.5}>
          <meshStandardMaterial color="#000" emissive="#FF8A3A" emissiveIntensity={6} />
        </mesh>
        <pointLight color="#FF8A3A" intensity={40} distance={26} decay={1.6} />
        <Glow at={[0, 0, 0]} size={9} color="#FF8A3A" k={0.7} />
      </group>
    ))}
    <Box at={[8, 15, 0]} size={[0.3, 13, 0.3]} mat={M.iron} />
  </group>
);

/** A wharf with a lamp post and cargo. Its top is level with the Planter's deck. */
export const Dock: React.FC<{ at: V3 }> = ({ at }) => (
  <group position={at}>
    <Box at={[3, D1 - 0.15, 0]} size={[13, 0.3, 9]} mat={M.plank} />
    {Array.from({ length: 13 }, (_, i) => (
      <Box key={i} at={[-3 + i, D1 + 0.01, 0]} size={[0.06, 0.02, 9]} mat={M.deck} />
    ))}
    {[-3, 3, 9].flatMap((x) => [-4, 4].map((z) => <Cyl key={`${x}${z}`} at={[x, 0.9, z]} r={0.3} h={3.4} mat={M.deck} />))}
    <Box at={[6.5, D1 + 2, -3]} size={[0.16, 4, 0.16]} mat={M.iron} />
    <Lantern at={[6.5, D1 + 4.1, -3]} power={70} />
    <Box at={[7.6, D1 + 0.7, -2.2]} size={[1.4, 1.4, 1.4]} mat={M.plank} />
    <Box at={[8.1, D1 + 0.5, 1.6]} size={[1, 1, 1]} mat={M.deck} rot={[0, 0.5, 0]} />
    <Cyl at={[5.2, D1 + 0.7, -3.2]} r={0.55} h={1.4} mat={M.plank} />
  </group>
);

/** A Union gunboat, bow toward -x, with a deck gun. `aim` 0..1 lowers the barrel onto its target. */
export const UnionShip: React.FC<{ F: number; aim?: number; children?: React.ReactNode }> = ({ F, aim = 0, children }) => {
  const flagTex = useCanvas(
    (g, w, h) => {
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i % 2 ? "#F2EFE6" : "#B8242C";
        g.fillRect(0, (i * h) / 7, w, h / 7 + 1);
      }
      g.fillStyle = "#24346A";
      g.fillRect(0, 0, w * 0.42, h * 0.57);
    },
    256,
    160,
    "usflag",
  );
  return (
    <group>
      <Box at={[2, 1.2, 0]} size={[30, 2.6, 8]} mat={M.navy} />
      <Box at={[-14.5, 1.2, 0]} size={[5.6, 2.6, 5.6]} mat={M.navy} rot={[0, Math.PI / 4, 0]} />
      <Box at={[2, 2.2, 0]} size={[30.2, 0.25, 8.1]} mat={M.white} />
      <Box at={[2, D1 + 0.05, 0]} size={[29, 0.12, 7.4]} mat={M.plank} />
      <Box at={[8, D1 + 1.5, -0.5]} size={[8, 2.9, 4.4]} mat={M.white} />
      {[0, 1, 2].map((i) => (
        <mesh key={i} geometry={PLANE} position={[5.4 + i * 2.6, D1 + 1.8, 1.72]} scale={[1, 1.2, 1]}>
          <meshStandardMaterial color="#1A1410" emissive={WARM} emissiveIntensity={2.2} />
        </mesh>
      ))}
      <Cyl at={[6, D1 + 7, -0.5]} r={0.16} h={11} mat={M.wood} />
      <mesh geometry={PLANE} position={[7.6, D1 + 11.3, -0.5]} rotation={[0, Math.sin(F * 0.2) * 0.12, 0]} scale={[3, 1.8, 1]}>
        <meshStandardMaterial map={flagTex} side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
      {/* the deck gun on its carriage */}
      <group position={[-7.5, D1 + 0.9, 0.4]}>
        <Box at={[0.6, -0.35, 0]} size={[2.6, 0.7, 1.5]} mat={M.plank} />
        {[-0.5, 1.6].flatMap((x) => [-0.85, 0.85].map((z) => <Cyl key={`${x}${z}`} at={[x, -0.5, z]} r={0.42} h={0.18} mat={M.iron} rot={[Math.PI / 2, 0, 0]} />))}
        <group rotation={[0, 0, lerp(-0.35, 0.04, aim)]}>
          <Cyl at={[-1.4, 0.35, 0]} r={0.42} h={4.4} mat={M.iron} rot={[0, 0, Math.PI / 2]} />
          <Cyl at={[-3.5, 0.35, 0]} r={0.5} h={0.3} mat={M.iron} rot={[0, 0, Math.PI / 2]} />
        </group>
      </group>
      <Lantern at={[-2, D1 + 3, -2.6]} power={50} />
      <Box at={[-2, D1 + 1.4, -2.6]} size={[0.12, 2.9, 0.12]} mat={M.iron} />
      {children}
    </group>
  );
};

/** The big white house in Beaufort. */
export const House: React.FC<{ sold?: number }> = ({ sold = 0 }) => {
  const soldTex = useLabel("SOLD", "#FFFFFF", "#B8242C", "Arial, sans-serif");
  return (
    <group position={[0, 0, -9]}>
      <Box at={[0, 5, 0]} size={[18, 10, 9]} mat={M.white} />
      <Box at={[0, 10.6, 0]} size={[20, 1.2, 11]} mat={std("#5A4A52", 0.8)} />
      <Box at={[0, 12, 0]} size={[14, 1.8, 7]} mat={std("#5A4A52", 0.8)} />
      <Box at={[0, 0.5, 6]} size={[19, 1, 4]} mat={std("#D8D2C4", 0.9)} />
      <Box at={[0, 5.4, 6]} size={[19, 0.4, 4]} mat={M.white} />
      {[-8.5, -4.2, 4.2, 8.5].map((x) => (
        <Cyl key={x} at={[x, 5.2, 7.6]} r={0.42} h={9.6} mat={M.white} />
      ))}
      {[-6, 6].flatMap((x) => [2.6, 7.6].map((y) => <Box key={`${x}${y}`} at={[x, y, 4.56]} size={[2.2, 2.8, 0.1]} mat={std("#3A5A7A", 0.3, 0.4)} />))}
      {[-6, 6].flatMap((x) => [2.6, 7.6].flatMap((y) => [-1, 1].map((s) => <Box key={`${x}${y}${s}`} at={[x + s * 1.5, y, 4.6]} size={[0.7, 2.8, 0.1]} mat={std("#2E5A44", 0.8)} />)))}
      <Box at={[0, 2.8, 4.56]} size={[2.4, 4.4, 0.1]} mat={std("#5A3A22", 0.7)} />
      {[0, 1, 2].map((i) => (
        <Box key={i} at={[0, 0.2 + i * 0.28, 8.6 - i * 0.5]} size={[6, 0.28, 1]} mat={std("#D8D2C4", 0.9)} />
      ))}
      {[-15, 15].map((x) => (
        <group key={x} position={[x, 0, 2]}>
          <Cyl at={[0, 3, 0]} r={0.5} h={6} mat={std("#5A4030", 0.9)} />
          <mesh geometry={SPH} position={[0, 8, 0]} scale={[4.2, 3.6, 4.2]} castShadow>
            {std("#3E7A3A", 0.95)}
          </mesh>
        </group>
      ))}
      {sold > 0.02 ? (
        <group position={[4.2, 0, 13.5]} scale={sold}>
          <Box at={[0, 1.2, 0]} size={[0.16, 2.4, 0.16]} mat={M.plank} />
          <mesh geometry={PLANE} position={[0, 2.7, 0.02]} scale={[3.2, 1.1, 1]} castShadow>
            <meshStandardMaterial map={soldTex} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
};

/** The Capitol: a dome, columns, steps and a podium. */
export const Capitol: React.FC = () => (
  <group position={[0, 0, -12]}>
    <Box at={[0, 4.5, 0]} size={[34, 9, 10]} mat={M.white} />
    <Box at={[0, 9.4, 1]} size={[20, 1, 12]} mat={M.white} />
    {Array.from({ length: 8 }, (_, i) => (
      <Cyl key={i} at={[-8.4 + i * 2.4, 4.6, 6.2]} r={0.5} h={8.6} mat={M.white} />
    ))}
    <Cyl at={[0, 12.5, 0]} r={5.4} h={5.4} mat={M.white} />
    {Array.from({ length: 14 }, (_, i) => (
      <Cyl key={i} at={[Math.cos((i / 14) * Math.PI * 2) * 5.6, 12.5, Math.sin((i / 14) * Math.PI * 2) * 5.6]} r={0.26} h={5.2} mat={std("#E2DED2", 0.7)} />
    ))}
    <mesh geometry={SPH} position={[0, 15.2, 0]} scale={[5.2, 6.2, 5.2]} castShadow>
      {M.white}
    </mesh>
    <Cyl at={[0, 22, 0]} r={0.9} h={2.4} mat={M.white} />
    <mesh geometry={SPH} position={[0, 23.6, 0]} scale={0.7}>
      {M.brass}
    </mesh>
    {[0, 1, 2, 3].map((i) => (
      <Box key={i} at={[0, 0.2 + i * 0.36, 9.6 - i * 0.7]} size={[22, 0.36, 1.4]} mat={std("#D8D2C4", 0.9)} />
    ))}
    {/* podium */}
    <Box at={[0, 1.1, 15.4]} size={[1.9, 2.2, 1.1]} mat={std("#5A3A22", 0.6)} />
    <Box at={[0, 2.26, 15.4]} size={[2.2, 0.14, 1.3]} mat={std("#3A2414", 0.6)} />
    <mesh geometry={SPH} position={[0, 1.3, 15.97]} scale={[0.42, 0.42, 0.05]}>
      {M.brass}
    </mesh>
  </group>
);
