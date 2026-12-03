import { useFrame, useThree } from "@react-three/fiber";
import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { InkShape } from "../InkShape";
import { getFlatMaterial } from "../materials";
import { ComicPalette, mixHex } from "../palette";
import { ellipse, Pt, smooth } from "../shapes";
import { ToonMesh } from "../ToonMesh";

type V3 = [number, number, number];

/**
 * Sun, sky and bounce light with real cast shadows. Put it inside a ComicStage whose own key light is
 * turned down. Every toon mesh receives shadows; everything (the character cards too) casts them.
 */
export const SunRig: React.FC<{ from?: V3; color?: string; intensity?: number; sky?: string; bounce?: string; fill?: number; rim?: string; rimFrom?: V3; rimIntensity?: number; target?: V3 }> = ({
  from = [-6, 9, 5],
  color = "#FFE2B0",
  intensity = 1.0,
  sky = "#7C9CFF",
  bounce = "#FF9A5A",
  fill = 0.5,
  rim = "#FF8A3C",
  rimFrom = [-7, 3, -10],
  rimIntensity = 0.55,
  target = [0, 0, -1],
}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const light = useMemo(() => {
    const l = new THREE.DirectionalLight();
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    const c = l.shadow.camera;
    c.left = -13;
    c.right = 13;
    c.top = 13;
    c.bottom = -13;
    c.near = 1;
    c.far = 70;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.03;
    return l;
  }, []);
  useFrame(() => {
    if (!gl.shadowMap.enabled) {
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFShadowMap;
      gl.shadowMap.needsUpdate = true;
    }
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.shadowSet) return;
      m.userData.shadowSet = true;
      const mat = m.material as THREE.Material;
      const big = m.geometry.boundingSphere ?? (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere);
      const far = m.getWorldPosition(new THREE.Vector3()).z < -30;
      m.castShadow = !far && !(mat as THREE.ShaderMaterial).isShaderMaterial && (big?.radius ?? 0) * Math.max(m.scale.x, m.scale.y) < 30;
      m.receiveShadow = (mat as THREE.MeshToonMaterial).isMeshToonMaterial === true;
    });
  }, -2);
  const d = new THREE.Vector3(...from).normalize().multiplyScalar(30);
  light.position.set(target[0] + d.x, target[1] + d.y, target[2] + d.z);
  light.target.position.set(...target);
  light.color.set(color);
  light.intensity = Math.PI * intensity;
  return (
    <>
      <primitive object={light} />
      <primitive object={light.target} />
      <hemisphereLight args={[sky, bounce, Math.PI * fill]} />
      <directionalLight position={rimFrom} intensity={Math.PI * rimIntensity} color={rim} />
    </>
  );
};

const cloudShape = (w: number, h: number, seed: string): Pt[] => {
  const n = 9;
  const top: Pt[] = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return [(t - 0.5) * w, h * (0.35 + 0.65 * Math.sin(Math.PI * t) * (0.6 + 0.4 * random(`${seed}-${i}`)))] as Pt;
  });
  return smooth([[-w / 2, 0], ...top, [w / 2, 0], [w * 0.3, -h * 0.25], [-w * 0.3, -h * 0.25]], 2);
};

export type CentralCityProps = {
  palette: ComicPalette;
  boil?: number;
  frame?: number;
  outline?: number;
};

/**
 * Central City at golden hour, built to be moved through: a dressed rooftop (water tower, stair hut,
 * AC units, vents, skylight, antenna, dish, parapets, pipes) with the middle and the front left clear for
 * the action and the cameras, neighbouring roofs, and a skyline in three depth layers. Roof floor is y = 0.
 */
export const CentralCity: React.FC<CentralCityProps> = ({ palette: p, boil = 0, frame = 0, outline = 0.045 }) => {
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const T = (props: React.ComponentProps<typeof ToonMesh>) => <ToonMesh outlineWidth={outline} boil={boil} {...props} />;
  const flat = (color: string, position: V3, scale: V3, rotation?: V3, shade = 1) => <mesh geometry={plane} material={getFlatMaterial(color, shade)} position={position} scale={scale} rotation={rotation} />;

  const towers = useMemo(
    () =>
      Array.from({ length: 38 }, (_, i) => {
        const r = (k: string) => random(`cc-${k}-${i}`);
        const layer = i % 3; // 0 near, 1 middle, 2 far
        const z = [-13, -22, -34][layer] - r("z") * 7;
        const x = (r("x") - 0.5) * [36, 50, 70][layer];
        const w = 2.4 + r("w") * 3;
        const sunGap = x < -6 && x > -20 ? -5 : 0; // keep the skyline low in front of the sun
        const top = [-8, -4, 0][layer] + r("h") * [8, 11, 13][layer] + sunGap;
        return { x, z, w, d: 2.6 + r("d") * 2.4, top, layer, kind: Math.floor(r("k") * 6), cols: 2 + Math.floor(r("c") * 2) };
      }),
    [],
  );
  const wall = [p.stoneDark, p.far, mixHex(p.far, p.sky, 0.45)];
  const trim = mixHex(p.stone, "#FFFFFF", 0.25);
  const metal = "#8E97B8";
  const metalDark = "#5C648A";
  const rust = "#C46A3C";
  const blink = Math.floor(frame / 15) % 2 === 0;

  return (
    <group>
      {/* ---- sky: deep blue down to a hot horizon, a low sun with a halo, clouds lit from below */}
      {flat(p.sky, [0, 34, -64], [260, 60, 1], undefined, 0.92)}
      {flat(mixHex(p.sky, "#B24A9C", 0.55), [0, 9, -63.8], [260, 12, 1], undefined, 0.95)}
      {flat("#C8508C", [0, 3, -63.6], [260, 7, 1], undefined, 0.97)}
      {flat(mixHex(p.skyGlow, "#FF6A3C", 0.35), [0, -1.5, -63.4], [260, 6, 1])}
      {flat(p.skyGlow, [0, -12, -63.2], [260, 18, 1])}
      <group position={[-13, 0.5, -62]}>
        <InkShape pts={ellipse(0, 0, 7.5, 7.5, 40)} fill={mixHex(p.skyGlow, "#FF6A3C", 0.2)} ink={0} seed="halo2" />
        <InkShape pts={ellipse(0, 0, 5.2, 5.2, 36)} fill={mixHex(p.skyGlow, "#FFE9A0", 0.5)} ink={0} z={0.02} seed="halo1" />
        <InkShape pts={ellipse(0, 0, 3.3, 3.3, 36)} fill={p.moon} ink={0.14} boil={boil} boilAmp={0.03} z={0.04} seed="sun" />
        <InkShape pts={ellipse(0, 0, 2.5, 2.5, 30)} fill="#FFFBE0" ink={0} z={0.06} />
      </group>
      {(
        [
          [-22, 19, -58, 20, 3.4],
          [14, 24, -59, 26, 4.2],
          [-2, 14, -60, 15, 2.4],
          [26, 12, -57, 14, 2.2],
          [-30, 9, -61, 16, 2],
        ] as number[][]
      ).map(([x, y, z, w, h], i) => (
        <group key={i} position={[x + Math.sin(frame / 240 + i) * 0.4, y, z]}>
          <InkShape pts={cloudShape(w, h, `cc-cl${i}`)} fill={p.cloud} ink={0.14} boil={boil} boilAmp={0.03} shade={0.9} seed={`cl${i}`} />
          <InkShape pts={cloudShape(w * 0.86, h * 0.42, `cc-clu${i}`).map(([a, b]) => [a, b - h * 0.14] as Pt)} fill={mixHex(p.cloud, "#FFE29A", 0.55)} ink={0} z={0.03} seed={`clu${i}`} />
        </group>
      ))}

      {/* ---- skyline: three layers, each building with a crown and a grid of windows */}
      {towers.map((t, i) => {
        const c = wall[t.layer];
        const ow = outline * (1 + -t.z / 16);
        return (
          <group key={i} position={[t.x, 0, t.z]}>
            <T shape="box" args={[t.w, 46, t.d]} color={c} outlineWidth={ow} position={[0, t.top - 23, 0]} />
            {t.kind === 0 ? <T shape="box" args={[t.w * 0.6, 3, t.d * 0.6]} color={c} outlineWidth={ow} position={[0, t.top + 1.5, 0]} /> : null}
            {t.kind === 0 ? <T shape="cylinder" args={[0.07, 0.07, 3.5, 5]} color={metalDark} outlineWidth={ow * 0.6} position={[0, t.top + 4.7, 0]} /> : null}
            {t.kind === 1 ? <T shape="cone" args={[t.w * 0.5, 3.2, 4]} color={p.roof} outlineWidth={ow} position={[0, t.top + 1.6, 0]} rotation={[0, Math.PI / 4, 0]} /> : null}
            {t.kind === 2 ? <T shape="cylinder" args={[0.55, 0.55, 1.1, 8]} color={rust} outlineWidth={ow} position={[t.w * 0.2, t.top + 1.0, 0]} /> : null}
            {t.kind === 3 ? <T shape="box" args={[t.w * 1.06, 0.4, t.d * 1.06]} color={mixHex(c, "#FFFFFF", 0.2)} outlineWidth={ow} position={[0, t.top + 0.2, 0]} /> : null}
            {Array.from({ length: t.cols * 5 }, (_, k) => {
              const col = k % t.cols;
              const row = Math.floor(k / t.cols);
              if (random(`ccw-${i}-${k}`) < 0.3) return null;
              return <mesh key={k} geometry={plane} material={getFlatMaterial(random(`ccc-${i}-${k}`) > 0.75 ? "#FFFFFF" : p.window, 1)} position={[((col + 0.5) / t.cols - 0.5) * (t.w - 0.7), t.top - 1.1 - row * 1.35, t.d / 2 + 0.03]} scale={[(t.w - 0.9) / t.cols - 0.25, 0.62, 1]} />;
            })}
          </group>
        );
      })}

      {/* ---- neighbouring roofs just behind ours, a little lower, with their own clutter */}
      {(
        [
          [-12, -1.6, -10.5, 8, 7],
          [10.5, -0.6, -11, 9, 6],
          [0.5, -3.2, -12.5, 7, 5],
        ] as number[][]
      ).map(([x, top, z, w, d], i) => (
        <group key={i} position={[x, top, z]}>
          <T shape="box" args={[w, 30, d]} color={wall[0]} position={[0, -15, 0]} />
          <T shape="box" args={[w + 0.3, 0.35, d + 0.3]} color={trim} position={[0, 0.17, 0]} />
          <T shape="box" args={[1.6, 1.0, 1.2]} color={metal} position={[-w * 0.2, 0.85, 0]} />
          <T shape="cylinder" args={[0.7, 0.7, 1.3, 9]} color={rust} position={[w * 0.25, 1.9, 0.4]} />
          <T shape="cone" args={[0.85, 0.7, 9]} color={p.roof} position={[w * 0.25, 2.9, 0.4]} />
          {[-0.4, 0.4].map((lx) => (
            <T key={lx} shape="box" args={[0.1, 1.3, 0.1]} color={metalDark} outlineWidth={outline * 0.6} position={[w * 0.25 + lx, 0.65, 0.4]} />
          ))}
        </group>
      ))}
      {/* a billboard with his emblem on the roof to the left */}
      <group position={[-11.5, 1.2, -8.4]} rotation={[0, 0.35, 0]}>
        {[-1.6, 1.6].map((lx) => (
          <T key={lx} shape="box" args={[0.16, 2.4, 0.16]} color={metalDark} position={[lx, -0.4, 0]} />
        ))}
        <T shape="box" args={[4.6, 2.6, 0.25]} color="#D8262B" position={[0, 2.1, 0]} />
        <group position={[0, 2.1, 0.14]}>
          <InkShape pts={ellipse(0, 0, 0.95, 0.95, 28)} fill="#FFFFFF" ink={0.06} seed="bb-disc" />
          <InkShape pts={[[0.24, 0.8], [-0.52, -0.1], [-0.1, -0.1], [-0.32, -0.8], [0.52, 0.18], [0.08, 0.18]]} fill="#FFCB2E" ink={0.05} z={0.02} seed="bb-bolt" />
        </group>
      </group>

      {/* ---- our roof */}
      <T shape="box" args={[18, 0.6, 14]} color={p.stone} position={[0, -0.3, 0]} />
      {[-6, -4, -2, 0, 2, 4, 6].map((z) => (
        <mesh key={`gz${z}`} geometry={plane} material={getFlatMaterial(p.stoneDark, 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, z]} scale={[18, 0.06, 1]} />
      ))}
      {[-8, -6, -4, -2, 0, 2, 4, 6, 8].map((x) => (
        <mesh key={`gx${x}`} geometry={plane} material={getFlatMaterial(p.stoneDark, 0.6)} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, 0]} scale={[0.06, 14, 1]} />
      ))}
      {/* parapets with a pale coping, back and both sides (the front stays open for the camera) */}
      <T shape="box" args={[18.4, 0.7, 0.45]} color={p.stoneDark} position={[0, 0.35, -6.9]} />
      <T shape="box" args={[18.6, 0.14, 0.62]} color={trim} position={[0, 0.77, -6.9]} />
      {[-9, 9].map((x) => (
        <group key={x}>
          <T shape="box" args={[0.45, 0.7, 14]} color={p.stoneDark} position={[x, 0.35, 0]} />
          <T shape="box" args={[0.62, 0.14, 14.2]} color={trim} position={[x, 0.77, 0]} />
        </group>
      ))}
      {/* a pipe run along the back wall */}
      <T shape="cylinder" args={[0.09, 0.09, 12, 6]} color={rust} outlineWidth={outline * 0.7} position={[1, 0.28, -6.45]} rotation={[0, 0, Math.PI / 2]} />

      {/* water tower, back left */}
      <group position={[-5.4, 0, -4.6]}>
        {[-0.7, 0.7].map((x) => [-0.7, 0.7].map((z) => <T key={`${x}${z}`} shape="box" args={[0.14, 2.2, 0.14]} color={metalDark} outlineWidth={outline * 0.7} position={[x, 1.1, z]} />))}
        <T shape="box" args={[1.7, 0.1, 0.1]} color={metalDark} outlineWidth={outline * 0.6} position={[0, 1.2, 0.7]} rotation={[0, 0, 0.5]} />
        <T shape="box" args={[1.7, 0.1, 0.1]} color={metalDark} outlineWidth={outline * 0.6} position={[0, 1.2, 0.7]} rotation={[0, 0, -0.5]} />
        <T shape="box" args={[1.9, 0.16, 1.9]} color={metalDark} position={[0, 2.25, 0]} />
        <T shape="cylinder" args={[1.05, 1.05, 2.0, 12]} color={rust} position={[0, 3.35, 0]} />
        {[2.75, 3.35, 3.95].map((y) => (
          <T key={y} shape="cylinder" args={[1.09, 1.09, 0.1, 12]} color="#8A4426" outlineWidth={0} position={[0, y, 0]} />
        ))}
        <T shape="cone" args={[1.25, 1.0, 12]} color={p.roof} position={[0, 4.85, 0]} />
      </group>

      {/* stair hut with a lit doorway, back right */}
      <group position={[5.6, 0, -4.7]}>
        <T shape="box" args={[2.6, 2.4, 2.2]} color={mixHex(p.stone, rust, 0.35)} position={[0, 1.2, 0]} />
        <T shape="box" args={[2.9, 0.2, 2.5]} color={trim} position={[0, 2.5, 0]} rotation={[0.12, 0, 0]} />
        {flat("#2A2140", [-0.35, 0.98, 1.11], [0.9, 1.9, 1])}
        {flat(p.window, [-0.35, 1.5, 1.115], [0.5, 0.45, 1])}
        <T shape="sphere" args={[0.12, 8, 6]} color="#FFF3B0" outlineWidth={outline * 0.6} position={[-0.35, 2.15, 1.2]} />
        <pointLight position={[-0.35, 2.0, 1.8]} color="#FFC870" intensity={6} distance={5} />
      </group>

      {/* AC units along the right side, one on the left */}
      {(
        [
          [7.2, -1.4, 0],
          [7.2, 1.0, 0],
          [-7.3, 0.8, Math.PI],
        ] as number[][]
      ).map(([x, z, ry], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, ry, 0]}>
          {[-0.5, 0.5].map((lx) => (
            <T key={lx} shape="box" args={[0.12, 0.2, 0.9]} color={metalDark} outlineWidth={outline * 0.6} position={[lx, 0.1, 0]} />
          ))}
          <T shape="box" args={[1.4, 0.9, 1.1]} color={metal} position={[0, 0.65, 0]} />
          <T shape="cylinder" args={[0.36, 0.36, 0.12, 10]} color={metalDark} position={[0, 1.16, 0]} />
          {[0.42, 0.6, 0.78].map((y) => flat(metalDark, [-0.705, y, 0], [0.9, 0.07, 1], [0, -Math.PI / 2, 0]))}
        </group>
      ))}

      {/* vents: a mushroom vent and a bent duct */}
      <group position={[-7.2, 0, -2.6]}>
        <T shape="cylinder" args={[0.22, 0.22, 1.2, 8]} color={metal} position={[0, 0.6, 0]} />
        <T shape="cone" args={[0.48, 0.34, 8]} color={metalDark} position={[0, 1.36, 0]} />
      </group>
      <group position={[3.2, 0, -6.0]}>
        <T shape="cylinder" args={[0.3, 0.3, 1.5, 8]} color={metal} position={[0, 0.75, 0]} />
        <T shape="sphere" args={[0.32, 8, 6]} color={metal} position={[0, 1.5, 0]} />
        <T shape="cylinder" args={[0.3, 0.3, 0.9, 8]} color={metal} position={[0, 1.5, 0.45]} rotation={[Math.PI / 2, 0, 0]} />
      </group>

      {/* skylight glowing from the room below, front left */}
      <group position={[-6.6, 0, 3.8]}>
        <T shape="box" args={[2.0, 0.4, 1.5]} color={p.stoneDark} position={[0, 0.2, 0]} />
        {flat("#FFE9A0", [0, 0.41, 0], [1.7, 1.2, 1], [-Math.PI / 2, 0, 0])}
        {flat(p.stoneDark, [0, 0.415, 0], [0.07, 1.2, 1], [-Math.PI / 2, 0, 0])}
        {flat(p.stoneDark, [0, 0.415, 0], [1.7, 0.07, 1], [-Math.PI / 2, 0, 0])}
        <pointLight position={[0, 1.2, 0]} color="#FFD98A" intensity={4} distance={4} />
      </group>

      {/* antenna mast with a blinking light, and a dish */}
      <group position={[7.9, 0, -6.0]}>
        <T shape="cylinder" args={[0.06, 0.09, 5.6, 6]} color={metalDark} outlineWidth={outline * 0.7} position={[0, 2.8, 0]} />
        {[3.2, 4.0, 4.8].map((y, i) => (
          <T key={y} shape="box" args={[1.3 - i * 0.35, 0.06, 0.06]} color={metalDark} outlineWidth={outline * 0.5} position={[0, y, 0]} />
        ))}
        <T shape="sphere" args={[0.13, 8, 6]} color={blink ? "#FF3B30" : "#7A1A1A"} outlineWidth={outline * 0.6} position={[0, 5.7, 0]} />
      </group>
      <group position={[-8.0, 0, -6.0]}>
        <T shape="cylinder" args={[0.07, 0.07, 1.4, 6]} color={metalDark} outlineWidth={outline * 0.7} position={[0, 0.7, 0]} />
        <T shape="cone" args={[0.75, 0.4, 14]} color={trim} position={[0.1, 1.6, 0.2]} rotation={[-2.1, 0, -0.3]} />
      </group>
    </group>
  );
};
