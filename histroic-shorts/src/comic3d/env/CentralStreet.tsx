import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { InkShape } from "../InkShape";
import { getFlatMaterial } from "../materials";
import { ComicPalette, mixHex } from "../palette";
import { ellipse, Pt, smooth } from "../shapes";
import { ToonMesh } from "../ToonMesh";

type V3 = [number, number, number];

const NEON = ["#FF3B6B", "#35E0D0", "#FFD23C", "#FF7AD9"];

const cloudShape = (w: number, h: number, seed: string): Pt[] => {
  const n = 9;
  const top: Pt[] = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return [(t - 0.5) * w, h * (0.35 + 0.65 * Math.sin(Math.PI * t) * (0.6 + 0.4 * random(`${seed}-${i}`)))] as Pt;
  });
  return smooth([[-w / 2, 0], ...top, [w / 2, 0], [w * 0.3, -h * 0.25], [-w * 0.3, -h * 0.25]], 2);
};

export type CentralStreetProps = {
  palette: ComicPalette;
  boil?: number;
  frame?: number;
  outline?: number;
  /** Daylight: no stars, searchlights, lamp or neon light, and the disc in the sky is the sun. */
  day?: boolean;
};

/**
 * Central City at night, at street level: a wet crossroads with the action zone clear (x -6..6, z -6.5..9)
 * and, straight behind it, an avenue running away to a glowing skyline. In 9:16 only what sits near the
 * centre line is ever on screen, so the depth is all on that line: crosswalk, traffic light, lamps, parked
 * cars, neon blade signs and two rows of lit buildings closing on one vanishing point. Street is y = 0.
 */
export const CentralStreet: React.FC<CentralStreetProps> = ({ palette: p, boil = 0, frame = 0, outline = 0.045, day = false }) => {
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const T = (props: React.ComponentProps<typeof ToonMesh>) => <ToonMesh outlineWidth={outline} boil={boil} {...props} />;
  const flat = (color: string, position: V3, scale: V3, rotation?: V3, shade = 1, key?: string) => <mesh key={key} geometry={plane} material={getFlatMaterial(color, shade)} position={position} scale={scale} rotation={rotation} />;
  const HALF = 5.2; // the avenue's facades stand at x = +-HALF
  const KERB = 3.9;
  const asphalt = p.stone;
  const seam = mixHex(p.stone, p.stoneDark, 0.6);
  const walk = mixHex(p.stone, "#FFFFFF", 0.2);
  const metalDark = mixHex(p.stoneDark, "#000000", 0.35);
  const glass = mixHex(p.window, "#FFFFFF", 0.35);
  const blink = Math.floor(frame / 15) % 2 === 0;
  /** A soft streak of light lying on the wet road. */
  const wet = (color: string, x: number, z: number, len: number, wd = 0.34, shade = 0.62, key?: string) => (
    <group key={key ?? `${x}${z}`} position={[x, 0.014, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <InkShape pts={ellipse(0, 0, wd * 0.6, len * 0.7, 18)} fill={mixHex(color, asphalt, 0.55)} ink={0} shade={shade} seed="wet" />
    </group>
  );


  const blocks = useMemo(() => {
    const out: { sd: 1 | -1; z0: number; d: number; h: number; tone: number; i: number }[] = [];
    for (const sd of [-1, 1] as const) {
      let z = -8;
      for (let i = 0; i < 7; i++) {
        const r = (k: string) => random(`cs-${k}-${sd}-${i}`);
        const d = 5 + r("d") * 3;
        out.push({ sd, z0: z, d, h: 9 + r("h") * 11 + (i === 0 ? 2 : 0), tone: r("t"), i });
        z -= d + (r("g") < 0.3 ? 1.3 : 0.12);
      }
    }
    return out;
  }, []);
  const skyline = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => {
        const r = (k: string) => random(`csk-${k}-${i}`);
        return { x: (i - 12.5) * 3.4 + (r("x") - 0.5) * 2, z: -58 - r("z") * 9, w: 2.6 + r("w") * 2.6, top: 9 + r("h") * 20, crown: Math.floor(r("c") * 3) };
      }),
    [],
  );
  const stars = useMemo(() => Array.from({ length: 34 }, (_, i) => [(random(`st-x-${i}`) - 0.5) * 70, 16 + random(`st-y-${i}`) * 34, 0.1 + random(`st-s-${i}`) * 0.16] as V3), []);

  const car = (x: number, z: number, color: string, key: string) => (
    <group key={key} position={[x, 0, z]}>
      <T shape="box" args={[1.7, 0.62, 3.8]} color={color} position={[0, 0.62, 0]} />
      <T shape="box" args={[1.5, 0.56, 1.9]} color={mixHex(color, "#FFFFFF", 0.12)} position={[0, 1.2, -0.15]} />
      {flat("#1B2A5C", [0, 1.22, 0.81], [1.22, 0.36, 1])}
      {flat("#9FE8F0", [-0.3, 1.26, 0.815], [0.34, 0.1, 1], [0, 0, 0.5])}
      {[-0.6, 0.6].map((lx) => flat("#FF3B30", [lx, 0.72, 1.91], [0.34, 0.16, 1], undefined, 1, `tl${lx}`))}
      {flat("#FFFFFF", [0, 0.5, 1.91], [0.5, 0.14, 1])}
      {[-0.86, 0.86].map((lx) => [-1.2, 1.2].map((lz) => <T key={`${lx}${lz}`} shape="cylinder" args={[0.34, 0.34, 0.24, 10]} color="#17163E" outlineWidth={outline * 0.7} position={[lx, 0.34, lz]} rotation={[0, 0, Math.PI / 2]} />))}
    </group>
  );
  const lamp = (x: number, z: number, lit: boolean, key: string) => {
    const sd = x < 0 ? 1 : -1; // the arm reaches toward the road
    return (
      <group key={key} position={[x, 0, z]}>
        <T shape="cylinder" args={[0.13, 0.17, 0.5, 8]} color={metalDark} position={[0, 0.25, 0]} />
        <T shape="cylinder" args={[0.06, 0.08, 5.4, 6]} color={metalDark} outlineWidth={outline * 0.7} position={[0, 2.7, 0]} />
        <T shape="box" args={[1.3, 0.09, 0.09]} color={metalDark} outlineWidth={outline * 0.6} position={[sd * 0.6, 5.4, 0]} />
        <T shape="box" args={[0.62, 0.16, 0.3]} color={metalDark} position={[sd * 1.2, 5.3, 0]} />
        <T shape="sphere" args={[0.17, 8, 6]} color="#FFF3B0" outlineWidth={outline * 0.5} position={[sd * 1.2, 5.16, 0]} />
        {lit && !day ? <pointLight position={[sd * 1.2, 4.6, 0.4]} color="#FFC870" intensity={14} distance={9} decay={1.5} /> : null}
      </group>
    );
  };
  /** A neon blade sign hanging over the pavement, face on to the camera. */
  const blade = (sd: 1 | -1, z: number, y: number, hgt: number, color: string, key: string) => (
    <group key={key} position={[sd * (HALF - 0.62), y, z]}>
      <T shape="box" args={[0.95, hgt, 0.16]} color={metalDark} outlineWidth={outline * 0.8} />
      {flat(color, [0, 0, 0.09], [0.78, hgt - 0.18, 1])}
      {Array.from({ length: Math.max(2, Math.round(hgt / 0.62)) }, (_, k) => flat(mixHex(color, "#FFFFFF", 0.75), [0, ((k + 0.5) / Math.max(2, Math.round(hgt / 0.62)) - 0.5) * (hgt - 0.5), 0.1], [0.5 - 0.14 * (k % 2), 0.3, 1], undefined, 1, `b${k}`))}
      <T shape="box" args={[0.5, 0.07, 0.07]} color={metalDark} outlineWidth={0} position={[sd * 0.5, hgt * 0.3, 0]} />
    </group>
  );

  return (
    <group>
      {/* ---- sky: night blue falling to a teal city glow, stars, a big moon, clouds lit from below, two searchlights */}
      {flat(p.sky, [0, 40, -80], [300, 70, 1], undefined, 0.8)}
      {flat(mixHex(p.sky, p.skyGlow, 0.16), [0, 17, -79.8], [300, 12, 1], undefined, 0.86)}
      {flat(mixHex(p.sky, p.skyGlow, 0.34), [0, 10, -79.6], [300, 8, 1], undefined, 0.9)}
      {flat(mixHex(p.sky, p.skyGlow, 0.56), [0, 5, -79.4], [300, 6, 1], undefined, 0.95)}
      {flat(mixHex(p.sky, p.skyGlow, 0.8), [0, 1, -79.2], [300, 5, 1])}
      {flat(p.skyGlow, [0, -8, -79], [300, 16, 1])}
      {day ? null : stars.map(([x, y, s], i) => flat(i % 5 ? "#DCE6FF" : p.flash, [x, y, -78.5], [s * 2, s * 2, 1], [0, 0, Math.PI / 4], 1, `s${i}`))}
      {(day ? [] : [-1, 1]).map((sd) => (
        <group key={sd} position={[sd * 11, -2, -77]} rotation={[0, 0, sd * (-0.32 + 0.1 * Math.sin(frame / 50 + sd))]}>
          <InkShape pts={[[-0.3, 0], [0.3, 0], [3.4, 44], [-3.4, 44]]} fill={mixHex(p.sky, p.skyGlow, 0.3)} ink={0} shade={0.85} seed={`beam${sd}`} />
        </group>
      ))}
      <group position={[7.5, 23, -76]}>
        <InkShape pts={ellipse(0, 0, 8.2, 8.2, 40)} fill={mixHex(p.sky, p.moon, 0.14)} ink={0} seed="halo2" />
        <InkShape pts={ellipse(0, 0, 6.2, 6.2, 36)} fill={mixHex(p.sky, p.moon, 0.3)} ink={0} z={0.02} seed="halo1" />
        <InkShape pts={ellipse(0, 0, 4.6, 4.6, 36)} fill={p.moon} ink={0.16} boil={boil} boilAmp={0.03} z={0.04} seed="moon" />
        {day ? null : <InkShape pts={ellipse(-1.3, 1.1, 1.0, 0.8, 14)} fill={mixHex(p.moon, p.sky, 0.2)} ink={0} z={0.06} />}
        {day ? null : <InkShape pts={ellipse(1.2, -1.4, 0.7, 0.55, 12)} fill={mixHex(p.moon, p.sky, 0.2)} ink={0} z={0.06} />}
        {day ? null : <InkShape pts={ellipse(1.6, 1.5, 0.4, 0.34, 10)} fill={mixHex(p.moon, p.sky, 0.16)} ink={0} z={0.06} />}
      </group>
      {(
        [
          [-16, 27, -74, 24, 3.6],
          [10, 15, -75, 20, 2.8],
          [-6, 12, -76, 16, 2.2],
          [24, 30, -73, 18, 3],
          [-28, 13, -75, 16, 2.2],
        ] as number[][]
      ).map(([x, y, z, w, h], i) => (
        <group key={i} position={[x + Math.sin(frame / 240 + i) * 0.5, y, z]}>
          <InkShape pts={cloudShape(w, h, `cs-cl${i}`)} fill={p.cloud} ink={0.16} boil={boil} boilAmp={0.03} shade={0.75} seed={`cl${i}`} />
          <InkShape pts={cloudShape(w * 0.86, h * 0.42, `cs-clu${i}`).map(([a, b]) => [a, b - h * 0.14] as Pt)} fill={mixHex(p.cloud, p.skyGlow, 0.45)} ink={0} z={0.03} seed={`clu${i}`} />
        </group>
      ))}

      {/* ---- the skyline at the end of the avenue, with one landmark tower on the centre line */}
      {skyline.map((t, i) => {
        const c = mixHex(p.far, p.skyGlow, 0.18 + 0.2 * random(`csk-c-${i}`));
        const ow = outline * 4;
        return (
          <group key={i} position={[t.x, 0, t.z]}>
            <T shape="box" args={[t.w, t.top, 3]} color={c} outlineWidth={ow} position={[0, t.top / 2, 0]} />
            {t.crown === 0 ? <T shape="box" args={[t.w * 0.55, 2.4, 2]} color={c} outlineWidth={ow} position={[0, t.top + 1.2, 0]} /> : null}
            {t.crown === 1 ? <T shape="cone" args={[t.w * 0.5, 3, 4]} color={c} outlineWidth={ow} position={[0, t.top + 1.5, 0]} rotation={[0, Math.PI / 4, 0]} /> : null}
            {Array.from({ length: 12 }, (_, k) => (random(`cskw-${i}-${k}`) < 0.45 ? null : flat(k % 5 ? p.window : "#FFFFFF", [((k % 2) - 0.5) * t.w * 0.5, t.top - 1.4 - Math.floor(k / 2) * 1.7, 1.53], [t.w * 0.3, 0.8, 1], undefined, 1, `w${k}`)))}
          </group>
        );
      })}
      <group position={[-1.2, 0, -56]}>
        <T shape="box" args={[5, 30, 4]} color={mixHex(p.far, p.sky, 0.25)} outlineWidth={outline * 4} position={[0, 15, 0]} />
        <T shape="box" args={[3.4, 6, 3]} color={mixHex(p.far, p.sky, 0.25)} outlineWidth={outline * 4} position={[0, 33, 0]} />
        <T shape="cone" args={[1.6, 5, 4]} color={p.roof} outlineWidth={outline * 4} position={[0, 38.5, 0]} rotation={[0, Math.PI / 4, 0]} />
        <T shape="cylinder" args={[0.1, 0.1, 5, 5]} color={metalDark} outlineWidth={outline * 3} position={[0, 43, 0]} />
        <T shape="sphere" args={[0.4, 8, 6]} color={blink ? "#FF3B30" : "#7A1A1A"} outlineWidth={outline * 3} position={[0, 45.6, 0]} />
        {Array.from({ length: 30 }, (_, k) => (random(`lmw-${k}`) < 0.35 ? null : flat(k % 4 ? p.window : NEON[1], [((k % 3) - 1) * 1.4, 27.5 - Math.floor(k / 3) * 2.4, 2.03], [0.9, 1.2, 1], undefined, 1, `lw${k}`)))}
      </group>

      {/* ---- the road: one dark wet slab, seams, a crosswalk at the mouth of the avenue, lane dashes running away */}
      <T shape="box" args={[90, 0.6, 96]} color={asphalt} outlineWidth={0} position={[0, -0.3, -30]} />
      {[-6, -4, -2, 0, 2, 4, 6, 8].map((z) => flat(seam, [0, 0.01, z], [26, 0.05, 1], [-Math.PI / 2, 0, 0], 0.7, `gz${z}`))}
      {[-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10].map((x) => flat(seam, [x, 0.01, 1], [0.05, 16, 1], [-Math.PI / 2, 0, 0], 0.7, `gx${x}`))}
      {[-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3].map((x) => flat("#E6ECFF", [x, 0.016, -7.3], [0.56, 1.9, 1], [-Math.PI / 2, 0, 0], 0.9, `cw${x}`))}
      {Array.from({ length: 16 }, (_, i) => flat(p.flash, [0, 0.016, -10.6 - i * 3.1], [0.2, 1.7, 1], [-Math.PI / 2, 0, 0], 0.9, `ln${i}`))}
      {/* light lying on the wet road */}
      {wet(mixHex(p.skyGlow, "#FFFFFF", 0.2), 0.9, -22, 20, 0.5, 0.6, "w0")}
      {wet("#FFC870", -3.0, -5.2, 4.2, 0.4, 0.62, "w1")}
      {wet("#FFC870", 3.0, -5.2, 4.2, 0.4, 0.62, "w2")}
      {wet(NEON[0], -2.3, -1.6, 3.4, 0.3, 0.55, "w3")}
      {wet(NEON[1], 2.5, 0.4, 3.8, 0.3, 0.55, "w4")}
      {wet(NEON[3], 0.6, 3.6, 3.0, 0.26, 0.55, "w5")}
      {wet(NEON[0], -1.6, -13, 6, 0.3, 0.55, "w6")}
      {wet(NEON[2], 2.0, -17, 6, 0.3, 0.55, "w7")}
      {/* a manhole */}
      <group position={[1.9, 0.02, 1.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <InkShape pts={ellipse(0, 0, 0.5, 0.5, 18)} fill={seam} ink={0.035} seed="mh" />
        <InkShape pts={ellipse(0, 0, 0.3, 0.3, 14)} fill={asphalt} ink={0.025} z={0.004} seed="mh2" />
      </group>

      {/* ---- pavements: along the avenue and round the two corners */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <T shape="box" args={[HALF - KERB + 0.2, 0.18, 62]} color={walk} outlineWidth={outline * 0.8} position={[sd * (KERB + (HALF - KERB) / 2), 0.09, -39]} />
          <T shape="box" args={[14, 0.18, 1.9]} color={walk} outlineWidth={outline * 0.8} position={[sd * (KERB + 7), 0.09, -7.25]} />
          {/* fire hydrant on one corner, a bin on the other */}
          {sd < 0 ? (
            <group position={[-4.6, 0.18, -6.9]}>
              <T shape="cylinder" args={[0.16, 0.19, 0.62, 8]} color={NEON[0]} position={[0, 0.31, 0]} />
              <T shape="sphere" args={[0.17, 8, 6]} color={NEON[0]} position={[0, 0.66, 0]} />
              <T shape="box" args={[0.5, 0.12, 0.12]} color={NEON[0]} outlineWidth={outline * 0.6} position={[0, 0.42, 0]} />
            </group>
          ) : (
            <group position={[4.7, 0.18, -6.9]}>
              <T shape="cylinder" args={[0.3, 0.25, 0.85, 9]} color={mixHex(p.stoneDark, NEON[1], 0.35)} position={[0, 0.42, 0]} />
              <T shape="cylinder" args={[0.33, 0.33, 0.08, 9]} color={metalDark} position={[0, 0.88, 0]} />
            </group>
          )}
        </group>
      ))}

      {/* ---- two rows of buildings closing on the vanishing point */}
      {blocks.map((b) => {
        const W = 9;
        const c = mixHex(mixHex(p.stoneDark, p.far, 0.1 + 0.35 * b.tone), p.skyGlow, Math.min(0.24, b.i * 0.04));
        const trim = mixHex(c, "#FFFFFF", 0.22);
        const ow = outline * (1 + -b.z0 / 14);
        const zc = b.z0 - b.d / 2;
        const xin = b.sd * (HALF - 0.03);
        const cols = Math.max(2, Math.floor(b.d / 1.35));
        const rows = Math.floor((b.h - 4.4) / 1.55);
        const awn = [p.roof, NEON[1], NEON[2], NEON[3]][(b.i + (b.sd > 0 ? 1 : 0)) % 4];
        return (
          <group key={`${b.sd}${b.i}`}>
            <T shape="box" args={[W, b.h, b.d]} color={c} outlineWidth={ow} position={[b.sd * (HALF + W / 2), b.h / 2, zc]} />
            <T shape="box" args={[W + 0.4, 0.34, b.d + 0.4]} color={trim} outlineWidth={ow} position={[b.sd * (HALF + W / 2), b.h + 0.17, zc]} />
            <T shape="box" args={[0.2, 0.22, b.d + 0.1]} color={trim} outlineWidth={ow * 0.7} position={[b.sd * (HALF - 0.08), 3.45, zc]} />
            {/* windows facing the road */}
            {Array.from({ length: cols * rows }, (_, k) => {
              const col = k % cols;
              const row = Math.floor(k / cols);
              const r = random(`csw-${b.sd}-${b.i}-${k}`);
              const lit = r > 0.6;
              const color = !lit ? mixHex(c, "#000000", 0.3) : r > 0.975 ? NEON[1] : r > 0.95 ? NEON[3] : r > 0.9 ? "#FFFFFF" : p.window;
              return flat(color, [xin, 4.6 + row * 1.55, b.z0 - ((col + 0.5) / cols) * b.d], [(b.d / cols) * 0.62, 0.95, 1], [0, Math.PI / 2, 0], lit ? 1 : 0.6, `w${k}`);
            })}
            {/* a lit shop on the ground floor, under an awning */}
            {flat(mixHex(c, "#000000", 0.4), [xin, 1.7, zc], [b.d * 0.92, 3.2, 1], [0, Math.PI / 2, 0], 0.6)}
            {flat(glass, [b.sd * (HALF - 0.05), 1.55, zc + b.d * 0.12], [b.d * 0.52, 1.9, 1], [0, Math.PI / 2, 0])}
            {flat(mixHex(p.window, "#FF8A3C", 0.4), [b.sd * (HALF - 0.05), 1.3, zc - b.d * 0.3], [0.9, 2.2, 1], [0, Math.PI / 2, 0])}
            <T shape="box" args={[1.0, 0.1, b.d * 0.86]} color={awn} outlineWidth={ow * 0.8} position={[b.sd * (HALF - 0.5), 2.95, zc]} rotation={[0, 0, b.sd * 0.32]} />
            {/* the two corner buildings also face us: a shop front each */}
            {b.i === 0 ? (
              <group position={[b.sd * (HALF + 2.3), 0, b.z0 + 0.03]}>
                {flat(mixHex(c, "#000000", 0.4), [0, 1.7, 0], [4.9, 3.2, 1], undefined, 0.6)}
                {flat(glass, [b.sd * 0.5, 1.6, 0.01], [2.9, 2.0, 1])}
                {flat(mixHex(glass, "#FFFFFF", 0.5), [b.sd * 0.1, 1.9, 0.02], [0.5, 1.3, 1], [0, 0, -0.5])}
                {flat(mixHex(p.window, "#FF8A3C", 0.4), [b.sd * -1.6, 1.3, 0.01], [0.9, 2.2, 1])}
                <T shape="box" args={[4.8, 0.12, 1.1]} color={awn} outlineWidth={outline} position={[0, 3.0, 0.5]} rotation={[0.3, 0, 0]} />
                <T shape="box" args={[3.6, 1.05, 0.2]} color={metalDark} position={[0, 4.3, 0.12]} />
                {flat(b.sd < 0 ? "#D8262B" : NEON[1], [0, 4.3, 0.24], [3.3, 0.8, 1])}
                {b.sd < 0 ? (
                  <group position={[0, 4.3, 0.26]}>
                    <InkShape pts={ellipse(0, 0, 0.34, 0.34, 20)} fill="#FFFFFF" ink={0.03} seed="sg-disc" />
                    <InkShape pts={[[0.09, 0.29], [-0.19, -0.04], [-0.04, -0.04], [-0.12, -0.29], [0.19, 0.06], [0.03, 0.06]]} fill="#FFCB2E" ink={0.025} z={0.01} seed="sg-bolt" />
                  </group>
                ) : (
                  [-1, 0, 1].map((k) => flat("#FFFFFF", [k * 0.9, 4.3, 0.26], [0.6, 0.36, 1], undefined, 1, `sg${k}`))
                )}
                {Array.from({ length: 12 }, (_, k) => {
                  const r = random(`csf-${b.sd}-${k}`);
                  return flat(r > 0.55 ? (r > 0.95 ? NEON[3] : p.window) : mixHex(c, "#000000", 0.3), [((k % 3) - 1) * 1.5, 6.2 + Math.floor(k / 3) * 1.55, 0.01], [0.9, 0.95, 1], undefined, r > 0.55 ? 1 : 0.6, `f${k}`);
                })}
              </group>
            ) : null}
          </group>
        );
      })}
      {blade(-1, -9.4, 6.4, 2.6, NEON[0], "bl0")}
      {blade(1, -11.6, 7.2, 3.0, NEON[1], "bl1")}
      {blade(-1, -16.5, 6.0, 2.2, NEON[2], "bl2")}
      {blade(1, -19.5, 6.6, 2.6, NEON[3], "bl3")}
      {blade(-1, -25, 7.4, 3.0, NEON[1], "bl4")}
      {blade(1, -29, 6.2, 2.4, NEON[0], "bl5")}
      {day ? null : <pointLight position={[-3.6, 5.5, -8.6]} color={NEON[0]} intensity={12} distance={10} decay={1.5} />}
      {day ? null : <pointLight position={[3.6, 5.5, -10.5]} color={NEON[1]} intensity={12} distance={10} decay={1.5} />}

      {/* ---- street furniture on the centre line: lamps, a traffic light over the road, parked cars */}
      {lamp(-4.5, -6.9, true, "l0")}
      {lamp(4.5, -6.9, true, "l1")}
      {lamp(-4.5, -17, false, "l2")}
      {lamp(4.5, -26, false, "l3")}
      {lamp(-4.5, -35, false, "l4")}
      <group position={[4.85, 0, -14.5]}>
        <T shape="cylinder" args={[0.09, 0.12, 6.4, 6]} color={metalDark} outlineWidth={outline * 0.8} position={[0, 3.2, 0]} />
        <T shape="box" args={[3.0, 0.12, 0.12]} color={metalDark} outlineWidth={outline * 0.7} position={[-1.5, 6.3, 0]} />
        <group position={[-2.7, 5.55, 0]}>
          <T shape="box" args={[0.5, 1.35, 0.36]} color={mixHex(p.flash, "#C98A10", 0.3)} />
          {flat("#FF3B30", [0, 0.4, 0.19], [0.28, 0.28, 1], [0, 0, Math.PI / 4])}
          {flat("#6A4A1A", [0, 0, 0.19], [0.28, 0.28, 1], [0, 0, Math.PI / 4])}
          {flat("#1F5A3A", [0, -0.4, 0.19], [0.28, 0.28, 1], [0, 0, Math.PI / 4])}
        </group>
      </group>
      {car(-2.85, -11.8, NEON[1], "c0")}
      {car(2.85, -16.2, "#FFC02E", "c1")}
      {car(-2.85, -22.5, NEON[0], "c2")}
      {car(2.85, -30, mixHex(p.far, "#FFFFFF", 0.3), "c3")}
    </group>
  );
};
