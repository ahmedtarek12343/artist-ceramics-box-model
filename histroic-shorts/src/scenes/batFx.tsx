import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { Flare } from "../comic3d/CineStage";
import { V3 } from "../comic3d/InkTube";

// Effects for "Why everyone wants to be Batman": comic pain marks, a ring of dust on the floor, dust in a light beam.

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const painTex: THREE.CanvasTexture[] = [];
/** The comic "it hurts" mark: jagged red strokes thrown out round a point, inked. Two drawings, swapped on twos. */
const getPainTex = (v: number) =>
  (painTex[v] ??= canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    const n = 8;
    for (const pass of [0, 1]) {
      for (let i = 0; i < n; i++) {
        const r = (s: string) => random(`pain${v}-${i}-${s}`);
        const a = ((i + 0.5 * (r("a") - 0.5)) / n) * Math.PI * 2;
        const r0 = 46 + 14 * r("r0");
        const r1 = 98 + 24 * r("r1");
        const ux = Math.cos(a);
        const uy = Math.sin(a);
        // a lightning-bolt zigzag from r0 out to r1
        const pts: [number, number][] = [];
        for (let k = 0; k <= 3; k++) {
          const rr = r0 + ((r1 - r0) * k) / 3;
          const side = k % 2 === 0 ? 0 : (k === 1 ? 1 : -1) * (9 + 5 * r(`z${k}`));
          pts.push([128 + ux * rr - uy * side, 128 + uy * rr + ux * side]);
        }
        g.beginPath();
        pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.lineCap = "round";
        g.lineJoin = "round";
        g.strokeStyle = pass === 0 ? "#14101A" : i % 3 === 0 ? "#FFD0C0" : "#FF3A2A";
        g.lineWidth = pass === 0 ? 17 : 9;
        g.stroke();
      }
    }
  }));

/** Where it hurts: a red glow and jagged pain strokes that pop out at `start`, throb, and fade after `life` frames. */
export const PainMark: React.FC<{ frame: number; start: number; at: V3; size?: number; life?: number }> = ({ frame, start, at, size = 0.7, life = 18 }) => {
  const mats = useMemo(() => [0, 1].map((v) => new THREE.SpriteMaterial({ map: getPainTex(v), depthWrite: false, depthTest: false, transparent: true, toneMapped: false, fog: false })), []);
  const f = frame - start;
  if (f < 0 || f > life) return null;
  const pop = f < 3 ? 0.5 + 0.6 * (f / 3) : 1.1 - 0.1 * Math.min(1, (f - 3) / 3);
  const fade = f > life - 6 ? (life - f) / 6 : 1;
  const throb = 1 + 0.08 * Math.sin(f * 1.3);
  const m = mats[Math.floor(frame / 2) % 2];
  m.opacity = fade;
  const s = size * pop * throb;
  return (
    <>
      <Flare at={at} size={size * 1.6 * pop} color="#FF2A1A" power={2.2} k={0.75 * fade} />
      <sprite position={at} scale={[s, s, 1]} material={m} renderOrder={5} />
    </>
  );
};

/** A ring of dust thrown out along the floor from a hard landing. */
export const FloorRing: React.FC<{ frame: number; start: number; at: V3; size?: number; life?: number; color?: string }> = ({ frame, start, at, size = 2.2, life = 16, color = "#9AA0B8" }) => {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), [color]);
  const f = frame - start;
  if (f < 0 || f > life) return null;
  const q = f / life;
  const r = size * (0.15 + 0.85 * (1 - (1 - q) ** 3));
  mat.opacity = 0.32 * (1 - q) ** 1.5;
  return (
    <mesh position={[at[0], at[1] + 0.02, at[2]]} rotation={[-Math.PI / 2, 0, 0]} scale={[r, r, r]} material={mat}>
      <ringGeometry args={[0.86, 1, 48]} />
    </mesh>
  );
};

/** Dust thrown up from the floor: soft puffs that rise, spread and thin out. */
export const DustCloud: React.FC<{ frame: number; start: number; at: V3; size?: number; life?: number; color?: string; count?: number; seed?: string }> = ({ frame, start, at, size = 1, life = 26, color = "#8E94A8", count = 9, seed = "dc" }) => {
  const f = frame - start;
  if (f < 0 || f > life) return null;
  const q = f / life;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const r = (s: string) => random(`${seed}-${i}-${s}`);
        const a = r("a") * Math.PI * 2;
        const v = (0.6 + 0.8 * r("v")) * size;
        const out = v * (0.15 + 0.85 * (1 - (1 - q) ** 2.5));
        const p: V3 = [at[0] + Math.cos(a) * out * 1.4, at[1] + 0.15 * size + (0.25 + 0.5 * r("y")) * size * q, at[2] + Math.sin(a) * out * 0.6];
        const s = size * (0.7 + 0.9 * r("s")) * (0.6 + 0.8 * q);
        return <DustPuff key={i} at={p} size={s} color={color} k={0.55 * (1 - q) ** 1.3} />;
      })}
    </>
  );
};
const DustPuff: React.FC<{ at: V3; size: number; color: string; k: number }> = ({ at, size, color, k }) => {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: getPuffTex(), depthWrite: false, transparent: true, toneMapped: false, fog: false }), []);
  mat.color.set(color);
  mat.opacity = k;
  return <sprite position={at} scale={[size, size, 1]} material={mat} />;
};
let puffTex: THREE.CanvasTexture | null = null;
/** A cloudy blob (soft lumps, not a perfect disc). */
const getPuffTex = () =>
  (puffTex ??= canvasTex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 7; i++) {
      const x = 64 + (random(`pf-x${i}`) - 0.5) * 50;
      const y = 64 + (random(`pf-y${i}`) - 0.5) * 40;
      const r = 22 + random(`pf-r${i}`) * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(255,255,255,0.55)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }));

/** Dust hanging in a beam of light: specks that drift slowly and twinkle. */
export const Motes: React.FC<{ frame: number; at: V3; size?: [number, number, number]; count?: number; color?: string; seed?: string }> = ({ frame, at, size = [1.2, 2, 1], count = 26, color = "#FFE8C0", seed = "mt" }) => (
  <>
    {Array.from({ length: count }, (_, i) => {
      const r = (s: string) => random(`${seed}-${i}-${s}`);
      const t = frame * (0.004 + 0.004 * r("sp"));
      const p: V3 = [at[0] + (r("x") - 0.5) * size[0] + 0.15 * Math.sin(t * 6 + i), at[1] + (((r("y") + t) % 1) - 0.5) * size[1], at[2] + (r("z") - 0.5) * size[2] + 0.1 * Math.cos(t * 5 + i)];
      const tw = 0.5 + 0.5 * Math.sin(frame * (0.1 + 0.1 * r("tw")) + i);
      return <Flare key={i} at={p} size={0.05 + 0.05 * r("s")} color={color} power={2.4} k={0.35 + 0.5 * tw} />;
    })}
  </>
);
