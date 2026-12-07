import { random } from "remotion";
import * as THREE from "three";

// Painted surface textures for the lit sets, drawn once on a canvas with seeded randomness (deterministic renders).
// Each comes back as a colour map that can also serve as a bump map, so boards, shingles and blades catch the light.

const cache = new Map<string, THREE.CanvasTexture>();
const make = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: (k: string) => number) => void, repeat: [number, number] = [1, 1]) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  draw(g, (k) => random(`${key}-${k}`));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
};
const hsl = (h: number, s: number, l: number) => `hsl(${h}, ${s}%, ${l}%)`;

/** Meadow grass: a base green broken up by patches and thousands of short blades. */
export const grassTex = (repeat = 40) =>
  make(
    `grass${repeat}`,
    512,
    512,
    (g, r) => {
      g.fillStyle = hsl(78, 34, 40);
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = hsl(70 + r(`ph${i}`) * 22, 30 + r(`ps${i}`) * 14, 32 + r(`pl${i}`) * 14);
        g.globalAlpha = 0.35;
        g.beginPath();
        g.ellipse(r(`px${i}`) * 512, r(`py${i}`) * 512, 20 + r(`pr${i}`) * 60, 14 + r(`pq${i}`) * 40, r(`pa${i}`) * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 6000; i++) {
        const x = r(`bx${i}`) * 512;
        const y = r(`by${i}`) * 512;
        const l = 3 + r(`bl${i}`) * 7;
        g.strokeStyle = hsl(66 + r(`bh${i}`) * 26, 32 + r(`bs${i}`) * 20, 26 + r(`bv${i}`) * 30);
        g.lineWidth = 1 + r(`bw${i}`);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r(`bd${i}`) - 0.5) * 3, y - l);
        g.stroke();
      }
    },
    [repeat, repeat],
  );

/** Packed earth for the path: browns, small stones, tyre-worn streaks. */
export const dirtTex = () =>
  make(
    "dirt",
    256,
    512,
    (g, r) => {
      g.fillStyle = "#A9845A";
      g.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = hsl(28 + r(`h${i}`) * 10, 28 + r(`s${i}`) * 16, 34 + r(`l${i}`) * 26);
        g.globalAlpha = 0.5;
        const s = 1 + r(`z${i}`) * 4;
        g.fillRect(r(`x${i}`) * 256, r(`y${i}`) * 512, s, s * 0.7);
      }
      g.globalAlpha = 0.18;
      g.fillStyle = "#5A4028";
      g.fillRect(52, 0, 30, 512);
      g.fillRect(174, 0, 30, 512);
      g.globalAlpha = 1;
    },
    [1, 2],
  );

/** Painted lap siding: horizontal boards, each with a shadow line under its lip and faint grain. */
export const sidingTex = (base = "#E8DCC8") =>
  make(
    `siding${base}`,
    256,
    256,
    (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      const n = 8;
      for (let i = 0; i < n; i++) {
        const y = (i * 256) / n;
        const grd = g.createLinearGradient(0, y, 0, y + 256 / n);
        grd.addColorStop(0, "rgba(255,255,255,0.10)");
        grd.addColorStop(0.85, "rgba(0,0,0,0.0)");
        grd.addColorStop(0.9, "rgba(40,28,20,0.30)");
        grd.addColorStop(1, "rgba(40,28,20,0.45)");
        g.fillStyle = grd;
        g.fillRect(0, y, 256, 256 / n);
        for (let k = 0; k < 6; k++) {
          g.strokeStyle = "rgba(90,70,50,0.06)";
          g.beginPath();
          const yy = y + 4 + r(`g${i}${k}`) * 22;
          g.moveTo(0, yy);
          g.bezierCurveTo(80, yy + 2, 170, yy - 2, 256, yy);
          g.stroke();
        }
      }
    },
    [4, 2.2],
  );

/** Asphalt shingles in staggered rows. */
export const shingleTex = (base = "#6A2E2A") =>
  make(
    `shingle${base}`,
    256,
    256,
    (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      const rows = 10;
      const h = 256 / rows;
      for (let j = 0; j < rows; j++) {
        const off = (j % 2) * 16;
        for (let i = -1; i < 9; i++) {
          const k = 0.82 + r(`v${j}${i}`) * 0.3;
          g.fillStyle = `rgba(${Math.round(106 * k)}, ${Math.round(46 * k)}, ${Math.round(42 * k)}, 1)`;
          g.fillRect(i * 32 + off + 1, j * h + 1, 30, h - 2);
        }
        g.fillStyle = "rgba(20,8,8,0.55)";
        g.fillRect(0, (j + 1) * h - 3, 256, 3);
      }
    },
    [3, 2],
  );

/** Weathered planks with grain, for porches, posts and fences. */
export const plankTex = (base = "#8A6440") =>
  make(
    `plank${base}`,
    256,
    256,
    (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const x = (i * 256) / n;
        const k = 0.85 + r(`k${i}`) * 0.3;
        g.fillStyle = `rgba(${Math.round(138 * k)}, ${Math.round(100 * k)}, ${Math.round(64 * k)}, 1)`;
        g.fillRect(x + 1, 0, 256 / n - 2, 256);
        for (let q = 0; q < 14; q++) {
          g.strokeStyle = `rgba(60,38,20,${0.08 + r(`a${i}${q}`) * 0.12})`;
          g.lineWidth = 1;
          const xx = x + 3 + r(`x${i}${q}`) * (256 / n - 6);
          g.beginPath();
          g.moveTo(xx, 0);
          g.bezierCurveTo(xx + 3, 80, xx - 3, 170, xx + 1, 256);
          g.stroke();
        }
        g.fillStyle = "rgba(30,18,10,0.6)";
        g.fillRect(x, 0, 1.5, 256);
      }
    },
    [1, 1],
  );

/** Rough cut stone blocks for castle halls. */
export const stoneTex = (base = "#3A3A44") =>
  make(
    `stone${base}`,
    256,
    256,
    (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 256);
      const rows = 6;
      const h = 256 / rows;
      for (let j = 0; j < rows; j++) {
        const off = (j % 2) * 32;
        for (let i = -1; i < 5; i++) {
          const k = 0.8 + r(`v${j}${i}`) * 0.35;
          g.fillStyle = `rgba(${Math.round(58 * k)}, ${Math.round(58 * k)}, ${Math.round(68 * k)}, 1)`;
          g.fillRect(i * 64 + off + 2, j * h + 2, 60, h - 4);
          for (let q = 0; q < 30; q++) {
            g.fillStyle = `rgba(0,0,0,${r(`d${j}${i}${q}`) * 0.12})`;
            g.fillRect(i * 64 + off + 2 + r(`x${j}${i}${q}`) * 58, j * h + 2 + r(`y${j}${i}${q}`) * (h - 6), 3, 2);
          }
        }
      }
    },
    [2, 2],
  );

/** A city facade: dark panels with a grid of windows, some lit. Use as both map and emissive map (lit windows glow). */
export const windowTex = (seed: string, lit = 0.45, base = "#2A2E3A", warm = "#FFD08A") =>
  make(
    `win${seed}${lit}${base}`,
    256,
    512,
    (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 256, 512);
      const cols = 6;
      const rows = 16;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const on = r(`o${i}-${j}`) < lit;
          g.fillStyle = on ? warm : "#11141C";
          g.globalAlpha = on ? 0.7 + r(`b${i}-${j}`) * 0.3 : 1;
          g.fillRect(10 + i * 41, 8 + j * 31.5, 26, 20);
        }
      g.globalAlpha = 1;
    },
    [1, 1],
  );

/** The same facade with only the lit windows (black elsewhere): the emissive map that goes with windowTex. */
export const windowGlowTex = (seed: string, lit = 0.45, warm = "#FFD08A", base = "#2A2E3A") =>
  make(
    `wing${seed}${lit}${base}`,
    256,
    512,
    (g) => {
      g.fillStyle = "#000000";
      g.fillRect(0, 0, 256, 512);
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 6; i++) {
          // same draws as windowTex, so the same windows light up
          const on = random(`win${seed}${lit}${base}-o${i}-${j}`) < lit;
          if (!on) continue;
          g.fillStyle = warm;
          g.fillRect(10 + i * 41, 8 + j * 31.5, 26, 20);
        }
    },
    [1, 1],
  );

/** A chessboard: 8 x 8 ivory and walnut squares inside a dark frame. */
export const checkerTex = () =>
  make("checker", 512, 512, (g, r) => {
    g.fillStyle = "#2A1A12";
    g.fillRect(0, 0, 512, 512);
    const m = 24;
    const s = (512 - 2 * m) / 8;
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        const light = (i + j) % 2 === 0;
        const k = 0.94 + r(`k${i}${j}`) * 0.1;
        g.fillStyle = light ? `rgb(${Math.round(232 * k)}, ${Math.round(214 * k)}, ${Math.round(178 * k)})` : `rgb(${Math.round(110 * k)}, ${Math.round(70 * k)}, ${Math.round(42 * k)})`;
        g.fillRect(m + i * s, m + j * s, s, s);
      }
    g.strokeStyle = "#C8A060";
    g.lineWidth = 3;
    g.strokeRect(m - 2, m - 2, 512 - 2 * m + 4, 512 - 2 * m + 4);
  });

/** Shelves of books: rows of spines in leather colours, some with gold bands, dark gaps between the shelves. */
export const booksTex = () =>
  make(
    "books",
    512,
    512,
    (g, r) => {
      g.fillStyle = "#1E140E";
      g.fillRect(0, 0, 512, 512);
      const cols = ["#6A1E1E", "#2A3A5A", "#3A4A2A", "#5A3A1E", "#7A5A2A", "#2A2A2A", "#4A2A3A", "#8A6A4A"];
      const rows = 4;
      const rh = 512 / rows;
      for (let j = 0; j < rows; j++) {
        let x = 4;
        let i = 0;
        while (x < 508) {
          const w = 10 + r(`w${j}-${i}`) * 16;
          const h = rh * (0.68 + r(`h${j}-${i}`) * 0.22);
          const y = (j + 1) * rh - 10 - h;
          g.fillStyle = cols[Math.floor(r(`c${j}-${i}`) * cols.length)];
          g.fillRect(x, y, w - 1.5, h);
          g.fillStyle = "rgba(255,255,255,0.08)";
          g.fillRect(x + 1, y, 2, h);
          if (r(`g${j}-${i}`) > 0.5) {
            g.fillStyle = "#C8A050";
            g.fillRect(x, y + h * 0.15, w - 1.5, 2);
            g.fillRect(x, y + h * 0.8, w - 1.5, 2);
          }
          x += w;
          i++;
        }
        g.fillStyle = "#4A3020";
        g.fillRect(0, (j + 1) * rh - 10, 512, 10);
      }
    },
    [3, 1],
  );
