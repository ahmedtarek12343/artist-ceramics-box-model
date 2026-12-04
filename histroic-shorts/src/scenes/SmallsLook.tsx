import React, { useMemo } from "react";
import { AbsoluteFill, random, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Figure, FigureCtx, Look } from "../characters/Figure";
import { CameraShot } from "../comic3d/ComicStage";
import { Casts, Glow, RealStage } from "../comic3d/RealStage";

type V3 = [number, number, number];
const WARM = "#FFB45A";
const SMALLS: Look = { kind: "civ", torso: "#24304F", arm: "#24304F", fore: "#24304F", hand: "#7A4A2E", leg: "#3B3A44", shin: "#3B3A44", foot: "#17131C", skin: "#7A4A2E", hair: "#17110F", hairStyle: "short", build: 0.86 };

/** Text painted on a canvas (ship's name, signs). */
const useLabel = (text: string, color: string, bg: string | null, w = 1024, h = 192) =>
  useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    }
    g.fillStyle = color;
    g.font = `bold ${h * 0.62}px Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text.split("").join(" "), w / 2, h / 2 + 4);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [text, color, bg, w, h]);

/** Rippled normal map for the water. */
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
        const dx = hgt(x + 1, y) - hgt(x - 1, y);
        const dy = hgt(x, y + 1) - hgt(x, y - 1);
        const v = new THREE.Vector3(-dx * 1.6, -dy * 1.6, 1).normalize();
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

/** The captain's straw hat (drawn in head space). */
const strawHat = (c: FigureCtx) => {
  const STRAW = "#E8C56A";
  const el = (cx: number, cy: number, rx: number, ry: number, n = 18) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry] as [number, number]);
  return [
    c.detail(c.H(el(0, 0.4, 0.4, 0.07)), STRAW, "brim", 0.02, 1),
    c.detail(c.H([[-0.2, 0.4], [-0.19, 0.6], [-0.12, 0.66], [0.12, 0.66], [0.19, 0.6], [0.2, 0.4]]), STRAW, "crown", 0.02, 1),
    c.detail(c.H([[-0.2, 0.41], [-0.197, 0.48], [0.197, 0.48], [0.2, 0.41]]), "#2A2338", "band", 0.012),
    c.detail(c.H([[-0.14, 0.6], [-0.1, 0.635], [0.02, 0.64], [-0.02, 0.6]]), c.lite(STRAW, 0.4), "hatshine", 0, 1),
  ];
};
/** Brass buttons and lapels on the captain's coat. */
const coat = (c: FigureCtx) => {
  const sh = c.S.neck;
  const hip = c.S.hip ?? [sh[0], sh[1] - 0.9];
  const at = (t: number, dx: number): [number, number] => [sh[0] + (hip[0] - sh[0]) * t + dx, sh[1] + (hip[1] - sh[1]) * t];
  const dot = (p: [number, number], k: string) => c.detail(Array.from({ length: 8 }, (_, i) => [p[0] + Math.cos(i * 0.785) * 0.026, p[1] + Math.sin(i * 0.785) * 0.026] as [number, number]), "#F2C24A", k, 0.008);
  return [0.3, 0.5, 0.7, 0.9].flatMap((t, i) => [dot(at(t, -0.07), `bl${i}`), dot(at(t, 0.07), `br${i}`)]);
};

export type SmallsLookProps = { shot?: "wide" | "close" };

/** Look test for the "lit 3D set" style: the steamer Planter at night, and Robert Smalls at the wheel. */
export const SmallsLook: React.FC<SmallsLookProps> = ({ shot = "wide" }) => {
  const F = useCurrentFrame();
  const waterN = useWaterNormal();
  waterN.offset.set(F * 0.002, F * 0.0012);
  const nameTex = useLabel("PLANTER", "#FFE2A0", null);
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const cyl = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 28), []);
  const sph = useMemo(() => new THREE.SphereGeometry(1, 24, 16), []);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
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

  const M = {
    hull: <meshStandardMaterial color="#1B1F2B" roughness={0.55} metalness={0.2} />,
    wood: <meshStandardMaterial color="#C9C2B0" roughness={0.8} />,
    deck: <meshStandardMaterial color="#6E5A44" roughness={0.9} />,
    trim: <meshStandardMaterial color="#B5482E" roughness={0.6} />,
    iron: <meshStandardMaterial color="#15161C" roughness={0.45} metalness={0.6} />,
    brass: <meshStandardMaterial color="#C99A3A" roughness={0.3} metalness={0.9} />,
    stone: <meshStandardMaterial color="#3A3F52" roughness={0.95} />,
  };
  const B = (pos: V3, size: V3, mat: React.ReactNode, key?: string) => (
    <mesh key={key} geometry={box} position={pos} scale={size} castShadow receiveShadow>
      {mat}
    </mesh>
  );
  const win = (pos: V3, size: [number, number], ry = 0, lit = 1, key?: string) => (
    <mesh key={key} geometry={plane} position={pos} rotation={[0, ry, 0]} scale={[size[0], size[1], 1]}>
      <meshStandardMaterial color="#1A1410" emissive={WARM} emissiveIntensity={2.4 * lit} />
    </mesh>
  );
  const lantern = (pos: V3, key: string, power = 28) => (
    <group key={key} position={pos}>
      <mesh geometry={cyl} scale={[0.14, 0.34, 0.14]}>
        <meshStandardMaterial color="#2A1A0A" emissive={WARM} emissiveIntensity={5} />
      </mesh>
      <mesh geometry={cyl} position={[0, 0.24, 0]} scale={[0.19, 0.06, 0.19]}>
        {M.iron}
      </mesh>
      <pointLight color={WARM} intensity={power} distance={22} decay={1.6} />
      <Glow at={[0, 0, 0]} size={2.2} color={WARM} k={0.6} />
    </group>
  );

  const D1 = 2.4; // main deck height
  const D2 = D1 + 3.5; // upper deck height
  const ship = (
    <group>
      <mesh geometry={hull} castShadow receiveShadow>
        {M.hull}
      </mesh>
      {/* waterline stripe and deck */}
      {B([0, 1.5, 0], [34.2, 0.22, 7.36], M.trim)}
      {B([-2.5, D1 + 0.06, 0], [29, 0.12, 6.9], M.deck)}
      {/* main cabin with a row of lit windows */}
      {B([-4, D1 + 1.75, 0], [20, 3.3, 5.2], M.wood)}
      {Array.from({ length: 9 }, (_, i) => win([-12.4 + i * 2.1, D1 + 2.0, 2.61], [0.95, 1.3], 0, [1, 1, 0.15, 1, 1, 1, 0.15, 1, 1][i], `w${i}`))}
      {Array.from({ length: 9 }, (_, i) => B([-12.4 + i * 2.1, D1 + 2.0, 2.62], [1.2, 1.55, 0.04], M.trim, `wf${i}`))}
      {Array.from({ length: 9 }, (_, i) => win([-12.4 + i * 2.1, D1 + 2.0, 2.66], [0.95, 1.3], 0, [1, 1, 0.15, 1, 1, 1, 0.15, 1, 1][i], `w2${i}`))}
      {[-10.3, -1.9, 2.3].map((x, i) => (
        <Glow key={i} at={[x, D1 + 2.0, 3.2]} size={6} color={WARM} k={0.32} />
      ))}
      {/* upper deck, rail and posts */}
      {B([-4, D2, 0], [22, 0.22, 6.6], M.deck)}
      {Array.from({ length: 12 }, (_, i) => B([-14.6 + i * 1.93, D1 + 1.75, 3.2], [0.14, 3.3, 0.14], M.wood, `p${i}`))}
      {B([-4, D2 + 0.95, 3.25], [22, 0.1, 0.1], M.wood)}
      {Array.from({ length: 23 }, (_, i) => B([-15 + i, D2 + 0.5, 3.25], [0.07, 0.9, 0.07], M.wood, `r${i}`))}
      {/* pilothouse */}
      {B([4.2, D2 + 0.6, 0], [3.8, 1.1, 3.8], M.wood)}
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => B([4.2 + sx * 1.82, D2 + 2.6, sz * 1.82], [0.16, 3.1, 0.16], M.wood, `ph${sx}${sz}`)))}
      {B([4.2, D2 + 4.25, 0], [4.7, 0.26, 4.7], M.trim)}
      {B([4.2, D2 + 2.2, -1.86], [3.6, 3.9, 0.1], M.wood)}
      {/* the ship's wheel */}
      <group position={[5.3, D2 + 1.75, 0.2]} rotation={[0, Math.PI / 2 - 0.5, F * 0.01]}>
        <mesh castShadow>
          <torusGeometry args={[0.72, 0.07, 10, 28]} />
          {M.brass}
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} geometry={cyl} rotation={[0, 0, (i * Math.PI) / 4]} scale={[0.035, 1.9, 0.035]} castShadow>
            {M.brass}
          </mesh>
        ))}
      </group>
      {lantern([2.9, D2 + 3.75, 1.3], "lp", 30)}
      {/* smokestack and smoke */}
      <mesh geometry={cyl} position={[-2, D2 + 5, 0]} scale={[0.75, 10, 0.75]} castShadow>
        {M.iron}
      </mesh>
      <mesh geometry={cyl} position={[-2, D2 + 9.2, 0]} scale={[0.86, 0.5, 0.86]}>
        {M.trim}
      </mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return <Glow key={i} at={[-2 - t * t * 12 - 0.6 * Math.sin(i * 2.3 + F * 0.02), D2 + 10.8 + t * 7, 0.6 * Math.sin(i * 1.7)]} size={3.2 + t * 7} color="#8FA0D0" k={0.34 - t * 0.24} />;
      })}
      {/* paddle box with the name */}
      <mesh geometry={cyl} position={[-7, D1 + 0.4, 3.0]} rotation={[Math.PI / 2, 0, 0]} scale={[3.6, 1.5, 3.6]} castShadow receiveShadow>
        {M.wood}
      </mesh>
      <mesh geometry={plane} position={[-7, D1 + 2.3, 3.78]} scale={[5.6, 1.05, 1]}>
        <meshStandardMaterial map={nameTex} emissiveMap={nameTex} emissive="#FFD890" emissiveIntensity={1.5} transparent color="#000000" />
      </mesh>
      <Glow at={[-7, D1 + 2.3, 4.1]} size={7} color={WARM} k={0.22} />
      {/* lanterns, flag pole */}
      {lantern([14.5, D1 + 2.2, 0], "lb")}
      {B([14.5, D1 + 1.0, 0], [0.12, 2.1, 0.12], M.iron)}
      {lantern([-15.5, D1 + 2.6, 2.6], "ls", 20)}
      {B([-16.5, D1 + 3, 0], [0.12, 6, 0.12], M.wood)}
    </group>
  );

  const fort = (at: V3, s = 1, key = "f") => (
    <group key={key} position={at} scale={s}>
      {B([0, 4, 0], [46, 9, 14], M.stone)}
      {Array.from({ length: 9 }, (_, i) => B([-20 + i * 5, 9.2, 6.6], [2.6, 1.6, 0.9], M.stone, `m${i}`))}
      {[-14, 0, 14].map((x, i) => (
        <group key={i} position={[x, 10.4, 6]}>
          <mesh geometry={sph} scale={0.5}>
            <meshStandardMaterial color="#000" emissive="#FF8A3A" emissiveIntensity={6} />
          </mesh>
          <Glow at={[0, 0, 0]} size={9} color="#FF8A3A" k={0.7} />
        </group>
      ))}
      {B([8, 15, 0], [0.3, 13, 0.3], M.iron)}
    </group>
  );

  const cam: CameraShot =
    shot === "wide"
      ? { position: [42 + Math.sin(F * 0.01) * 0.6, 6.4, 25], lookAt: [3, 9.2, 0], fov: 52, roll: -2 }
      : { position: [6.9, D2 + 2.55, 5.3], lookAt: [4.75, D2 + 2.3, 0], fov: 38, roll: 1.5 };

  return (
    <AbsoluteFill style={{ background: "#050816" }}>
      <RealStage camera={cam} sky="#070B1E" fog={false} exposure={1.5}>
        <hemisphereLight args={["#6C8AE0", "#101830", 1.1]} />
        <mesh geometry={sph} scale={400}>
          <shaderMaterial side={THREE.BackSide} depthWrite={false} fog={false} vertexShader={"varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"} fragmentShader={"varying vec3 p; void main(){ float h = clamp(p.y, 0.0, 1.0); vec3 c = mix(vec3(0.16, 0.26, 0.52), vec3(0.012, 0.02, 0.07), pow(h, 0.45)); gl_FragColor = vec4(c, 1.0); }"} />
        </mesh>
        {/* the moon is the key light: cool, from behind-left, with soft cast shadows */}
        <directionalLight position={[-50, 36, -20]} intensity={3.4} color="#B9CCFF" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.05}>
          <orthographicCamera attach="shadow-camera" args={[-30, 30, 26, -12, 1, 160]} />
        </directionalLight>
        {/* a faint cool fill from the camera side so the hull reads */}
        <directionalLight position={[40, 14, 30]} intensity={0.9} color="#7C8FD8" />
        <points geometry={stars}>
          <pointsMaterial color="#FFFFFF" size={2.6} sizeAttenuation={false} toneMapped={false} fog={false} />
        </points>
        <mesh geometry={sph} position={[-250, 175, -95]} scale={15}>
          <meshBasicMaterial color="#F4F1DC" toneMapped={false} fog={false} />
        </mesh>
        <Glow at={[-248, 175, -94]} size={130} color="#9FB6FF" k={0.55} />
        {/* water */}
        <mesh geometry={plane} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.9, 0]} scale={[900, 900, 1]} receiveShadow>
          <meshStandardMaterial color="#12285A" roughness={0.2} metalness={0.7} normalMap={waterN} normalScale={new THREE.Vector2(0.4, 0.4)} />
        </mesh>
        {fort([-90, 0, -70], 1.4, "f1")}
        {fort([-40, 0, -190], 1.2, "f2")}
        {ship}
        <Casts>
          <Figure
            pose={{ view: 0, head: -3, armR: [62, 96], armL: [-12, -6], legR: [5, 2], legL: [-5, -2] }}
            look={SMALLS}
            position={[4.3, D2 + 0.12, 0.45]}
            scale={1}
            eyes="angry"
            mouth="flat"
            shadow={false}
            name="smalls"
            over={coat}
            top={strawHat}
          />
        </Casts>
      </RealStage>
      {/* grade: darker corners, a touch of warmth in the middle */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 85% 70% at 50% 48%, rgba(4,4,20,0) 50%, rgba(4,4,20,0.55) 100%)", mixBlendMode: "multiply" }} />
    </AbsoluteFill>
  );
};
