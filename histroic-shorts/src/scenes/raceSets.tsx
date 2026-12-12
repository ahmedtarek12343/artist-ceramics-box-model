import React, { useEffect, useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { Flare, SkyEnv } from "../comic3d/CineStage";
import { taperedTube, V3 } from "../comic3d/InkTube";
import { Bucket, cloudSky, Kit, SKY_GEO, std, Sun } from "./nycSets";

// The road the Flash and Superman race on. The runners stay near x = 0 and the world travels past them:
// `scroll` is how many metres they have covered. The road and ground are textures that slide; everything
// standing beside the road is one merged module that repeats, so a pole that leaves on the left comes back
// on the right. The runners face +x; the camera stands on the +z side, so all the scenery is on the -z side.
//   city   : First Avenue by the United Nations, a sunny day (the charity race)
//   desert : a highway across open country (the rematch)
//   storm  : the same highway under a lightning storm at dusk (the chase)

export type RaceLook = "city" | "desert" | "storm";
const BALL = new THREE.SphereGeometry(1, 10, 7);
const BOXG = new THREE.BoxGeometry(1, 1, 1);
const CONE = new THREE.ConeGeometry(1, 1, 10);
const mod = (a: number, n: number) => ((a % n) + n) % n;

// ------------------------------------------------------------------ textures
const ROAD_LEN = 12;
const ROAD_W = 9;
const roadTex = (kind: "city" | "plain", wet: boolean) => {
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 512;
  const g = cv.getContext("2d")!;
  g.fillStyle = wet ? "#2C2C3A" : kind === "city" ? "#4A4C56" : "#55545A";
  g.fillRect(0, 0, 1024, 512);
  // grit, and the long streaks tyres leave
  for (let i = 0; i < 2600; i++) {
    const v = random(`rg${i}`);
    g.fillStyle = v > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)";
    g.fillRect(random(`rx${i}`) * 1024, random(`ry${i}`) * 512, 2 + 3 * random(`rw${i}`), 2);
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = "rgba(0,0,0,0.06)";
    g.fillRect(0, 60 + random(`rs${i}`) * 392, 1024, 3 + 8 * random(`rt${i}`));
  }
  // patches
  for (let i = 0; i < 5; i++) {
    g.fillStyle = "rgba(0,0,0,0.10)";
    g.fillRect(random(`px${i}`) * 900, 40 + random(`py${i}`) * 380, 60 + 90 * random(`pw${i}`), 30 + 40 * random(`ph${i}`));
  }
  // paint: solid edges, the middle marked the American way
  g.fillStyle = "#EDEDE6";
  g.fillRect(0, 26, 1024, 9);
  g.fillRect(0, 477, 1024, 9);
  if (kind === "plain") {
    g.fillStyle = "#F2C230";
    g.fillRect(0, 246, 1024, 7);
    g.fillRect(0, 259, 1024, 7);
  } else {
    g.fillStyle = "#EDEDE6";
    // (two lanes each way: a dashed line between them, a double line in the middle)
    for (const y of [140, 365]) for (const x of [40, 552]) g.fillRect(x, y, 256, 8);
    g.fillStyle = "#F2C230";
    g.fillRect(0, 247, 1024, 6);
    g.fillRect(0, 259, 1024, 6);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.repeat.set(480 / ROAD_LEN, 1);
  return t;
};
const GROUND_LEN = 40;
const groundTex = (a: string, b: string, c: string) => {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 512;
  const g = cv.getContext("2d")!;
  g.fillStyle = a;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = i % 3 ? b : c;
    g.globalAlpha = 0.1 + 0.25 * random(`ga${i}`);
    const x = random(`gx${i}`) * 512;
    const y = random(`gy${i}`) * 512;
    const r = 6 + 34 * random(`gr${i}`);
    for (const dx of [-512, 0, 512])
      for (const dy of [-512, 0, 512]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, r * 1.8, r * 0.7, 0, 0, Math.PI * 2);
        g.fill();
      }
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.repeat.set(900 / GROUND_LEN, 900 / GROUND_LEN);
  return t;
};
const bannerTex = () => {
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 420;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#F6F2E6";
  g.fillRect(0, 0, 1024, 420);
  g.fillStyle = "#C8202A";
  g.fillRect(0, 0, 1024, 34);
  g.fillRect(0, 386, 1024, 34);
  g.fillStyle = "#1B2F6E";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "900 168px Arial Black, Arial, sans-serif";
  g.fillText("CHARITY", 512, 130);
  g.fillStyle = "#C8202A";
  g.fillText("RACE", 512, 290);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
/** Streaks that wind round the storm's funnel. */
const funnelTex = () => {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#000000";
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 46; i++) {
    const x = random(`fx${i}`) * 512;
    const w = 6 + 30 * random(`fw${i}`);
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    const a = 0.25 + 0.6 * random(`fa${i}`);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.5, `rgba(255,255,255,${a})`);
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.setTransform(1, 0, -0.9, 1, 0, 0);
    for (const dx of [-512, 0, 512]) g.fillRect(x + dx + 120, 0, w, 256);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  // fade to nothing at the top and bottom edges
  const fade = g.createLinearGradient(0, 0, 0, 256);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(0.2, "rgba(0,0,0,0)");
  fade.addColorStop(0.85, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 512, 256);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  return t;
};

// ------------------------------------------------------------------ what stands beside the road
const PLAIN_P = 60;
const buildPlain = (cactus: boolean) => {
  const k = new Kit();
  // gravel shoulders
  k.box("matte", 30, 0.012, -5.2, 60, 0.024, 1.5, "#B8A07C");
  k.box("matte", 30, 0.012, 5.2, 60, 0.024, 1.5, "#B8A07C");
  for (let i = 0; i < 4; i++) {
    // telegraph poles, three wires sagging between them
    const x = 7.5 + 15 * i;
    k.cyl("matte", x, 4, -8, 0.12, 8, "#6E4E34");
    k.box("matte", x, 7.35, -8, 0.16, 0.16, 2.3, "#5C4028");
    for (const dz of [-0.95, 0, 0.95]) {
      k.cyl("gloss", x, 7.52, -8 + dz, 0.055, 0.18, "#CFE0DC");
      const pts: [number, number][] = [[0, 7.6], [5, 7.22], [10, 7.22], [15, 7.6]];
      for (let s = 0; s < 3; s++) {
        const [x0, y0] = pts[s];
        const [x1, y1] = pts[s + 1];
        k.add("matte", BOXG, [x + (x0 + x1) / 2, (y0 + y1) / 2, -8 + dz], [Math.hypot(x1 - x0, y1 - y0), 0.03, 0.03], "#20202A", [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    // white marker posts with a red reflector, and a ranch fence further back
    const x = 3 + 6 * i;
    k.box("matte", x, 0.45, -4.75, 0.09, 0.9, 0.05, "#F2F0E8");
    k.box("glow", x, 0.74, -4.72, 0.07, 0.12, 0.02, "#E0281E");
  }
  for (let i = 0; i < 20; i++) {
    const x = 1.5 + 3 * i;
    k.box("matte", x, 0.65, -13.5, 0.14, 1.3, 0.14, "#8A6A48");
  }
  k.box("matte", 30, 1.02, -13.5, 60, 0.1, 0.06, "#9A7852");
  k.box("matte", 30, 0.58, -13.5, 60, 0.1, 0.06, "#9A7852");
  // rocks, scrub and (in the desert) cactus, out to the middle distance
  for (let i = 0; i < 26; i++) {
    const x = random(`rkx${i}`) * 60;
    const z = -16 - 70 * random(`rkz${i}`) ** 1.4;
    const r = 0.35 + 1.5 * random(`rkr${i}`) ** 2;
    k.add("matte", BALL, [x, r * 0.28, z], [r * 1.35, r * 0.7, r], i % 3 ? "#B08A62" : "#9A7450", [0, random(`rka${i}`) * 3, 0]);
  }
  for (let i = 0; i < 30; i++) {
    const x = random(`shx${i}`) * 60;
    const z = -6.6 - 60 * random(`shz${i}`) ** 1.6;
    if (Math.abs(z + 8) < 0.8 || Math.abs(z + 13.5) < 0.8) continue;
    const r = 0.25 + 0.4 * random(`shr${i}`);
    k.add("matte", BALL, [x, r * 0.6, z], [r * 1.2, r * 0.8, r], i % 2 ? "#8E9450" : "#A39A5A");
  }
  if (cactus)
    for (let i = 0; i < 5; i++) {
      const x = 4 + 12 * i + 5 * random(`cx${i}`);
      const z = -18 - 26 * random(`cz${i}`);
      const h = 2.6 + 1.8 * random(`ch${i}`);
      k.cyl("matte", x, h / 2, z, 0.24, h, "#4F7E40");
      k.add("matte", BALL, [x, h, z], [0.24, 0.24, 0.24], "#4F7E40");
      for (const sd of [-1, 1]) {
        if (random(`ca${i}${sd}`) < 0.3) continue;
        const ay = h * (0.4 + 0.2 * random(`cy${i}${sd}`));
        k.cyl("matte", x + sd * 0.42, ay, z, 0.16, 0.7, "#4F7E40", [0, 0, Math.PI / 2]);
        k.cyl("matte", x + sd * 0.72, ay + 0.55, z, 0.16, 1.2, "#4F7E40");
        k.add("matte", BALL, [x + sd * 0.72, ay + 1.15, z], [0.16, 0.16, 0.16], "#4F7E40");
      }
    }
  return k.build();
};
/** Mesas on the horizon: too far to be seen moving, so they stand still. */
const buildMesas = () => {
  const k = new Kit();
  for (let i = 0; i < 12; i++) {
    const x = -420 + 76 * i + 30 * random(`mx${i}`);
    const z = -230 - 110 * random(`mz${i}`);
    const w = 46 + 80 * random(`mw${i}`);
    const h = 16 + 34 * random(`mh${i}`);
    const c = i % 2 ? "#C08A60" : "#B67C56";
    k.box("matte", x, h / 2, z, w, h, 34, c, 0.3 * random(`ma${i}`));
    k.box("matte", x + 4, h + 1.6, z, w * 0.6, 3.2, 24, c, 0.3 * random(`ma${i}`));
    k.add("matte", CONE, [x, h * 0.3, z + 6], [w * 0.78, h * 0.6, 30], "#C89870");
  }
  return k.build();
};
const CITY_P = 48;
const FLAGS: [string, string][] = [["#C8202A", "#FFFFFF"], ["#1B4FB0", "#F2C230"], ["#1E8A4E", "#FFFFFF"], ["#F2C230", "#C8202A"], ["#FFFFFF", "#1B4FB0"], ["#E0701E", "#1E8A4E"], ["#5FA8E0", "#FFFFFF"], ["#C8202A", "#F2C230"]];
const buildCity = () => {
  const k = new Kit();
  // pavements and kerbs on both sides, a hedge and a lawn behind the far one
  for (const sd of [-1, 1]) {
    k.box("matte", 24, 0.075, sd * 7.6, 48, 0.15, 6, "#C9C4BA");
    k.box("matte", 24, 0.09, sd * 4.58, 48, 0.18, 0.26, "#E6E2D8");
  }
  for (let i = 0; i < 16; i++) k.box("matte", 1.5 + 3 * i, 0.152, -7.6, 0.04, 0.004, 6, "#A8A398");
  k.box("matte", 24, 0.5, -10.9, 48, 1.0, 0.8, "#3E7C3A");
  k.box("matte", 24, 0.05, -24, 48, 0.1, 25.6, "#6FAA58");
  // the row of flags outside the United Nations
  for (let i = 0; i < 16; i++) {
    const x = 1.5 + 3 * i;
    const [a, b] = FLAGS[i % FLAGS.length];
    k.cyl("gloss", x, 3.6, -6.5, 0.045, 7.2, "#EEEEF2");
    k.add("gloss", BALL, [x, 7.26, -6.5], [0.09, 0.09, 0.09], "#E0B840");
    k.add("matte", BOXG, [x + 0.78, 6.62, -6.5], [1.5, 0.5, 0.03], a, [0, 0.12, -0.04]);
    k.add("matte", BOXG, [x + 0.78, 6.14, -6.5], [1.5, 0.46, 0.03], b, [0, 0.12, -0.04]);
  }
  // street lamps, bunting strung between them
  for (let i = 0; i < 3; i++) {
    const x = 8 + 16 * i;
    k.cyl("gloss", x, 3.3, -5.1, 0.085, 6.6, "#3A3E4A");
    k.cyl("gloss", x, 0.3, -5.1, 0.16, 0.6, "#3A3E4A");
    k.box("gloss", x, 6.5, -4.4, 0.1, 0.1, 1.5, "#3A3E4A");
    k.box("gloss", x, 6.42, -3.7, 0.3, 0.14, 0.6, "#4A4E5A");
    k.box("glow", x, 6.34, -3.7, 0.22, 0.03, 0.46, "#FFF4D0");
    for (let j = 1; j < 24; j++) {
      const t = j / 24;
      const col = ["#C8202A", "#F2C230", "#1B4FB0", "#FFFFFF", "#1E8A4E"][j % 5];
      k.add("matte", CONE, [x + 16 * t, 5.0 - 0.7 * Math.sin(Math.PI * t), -5.1], [0.2, 0.42, 0.03], col, [Math.PI, 0, 0]);
    }
  }
  // trees on the lawn
  for (let i = 0; i < 3; i++) {
    const x = 6 + 16 * i + 3 * random(`tx${i}`);
    const z = -15 - 4 * random(`tz${i}`);
    k.cyl("matte", x, 1.7, z, 0.26, 3.4, "#6A4A32");
    k.add("matte", BALL, [x, 4.6, z], [2.3, 2.0, 2.3], "#4F9A48");
    k.add("matte", BALL, [x + 1.2, 5.4, z + 0.4], [1.5, 1.3, 1.5], "#5FAA54");
    k.add("matte", BALL, [x - 1.1, 5.2, z - 0.3], [1.4, 1.2, 1.4], "#458A40");
  }
  // office blocks across the lawn: a wall, a band of glass on every floor
  const B: [number, number, number, string][] = [[8, 13, 30, "#D8D2C4"], [24, 12, 44, "#B8C4D0"], [39, 13, 24, "#CDB8A0"]];
  for (const [x, w, h, wall] of B) {
    k.box("matte", x, h / 2, -46, w, h, 12, wall);
    k.box("matte", x, h + 0.4, -46, w + 0.6, 0.8, 12.6, "#EDE8DC");
    for (let f = 0; f < Math.floor((h - 3) / 3.5); f++) k.box("glass", x, 4.4 + 3.5 * f, -39.96, w - 1.4, 1.9, 0.1, "#7FA9DC");
    k.box("gloss", x, 1.6, -39.94, 3.2, 3.2, 0.12, "#2A3444");
  }
  return k.build();
};
/** The United Nations behind the start line: the tall glass slab and the low hall beside it. Its own origin is the start line. */
const buildUN = () => {
  const k = new Kit();
  k.at(15, 0, -31, 0, () => {
    k.box("matte", 0, 44, 0, 34, 88, 10, "#E8E6DE");
    k.box("glass", 0, 45, 5.06, 31.4, 84, 0.1, "#6FB0A8");
    for (let f = 1; f < 22; f++) k.box("matte", 0, 3 + 4 * f, 5.14, 31.4, 0.28, 0.08, "#E8EEEA");
    for (let c = 1; c < 11; c++) k.box("matte", -15.7 + 2.855 * c, 45, 5.14, 0.14, 84, 0.08, "#D0E0DC");
    k.box("matte", 0, 88.8, 0, 34.6, 1.6, 10.6, "#F2F0E8");
  });
  k.at(-26, 0, -27, 0, () => {
    k.box("matte", 0, 6.5, 0, 44, 13, 22, "#E6E2D6");
    k.box("glass", 0, 6.2, 11.06, 40, 8.4, 0.1, "#7FA9DC");
    for (let c = 0; c < 9; c++) k.box("matte", -18 + 4.5 * c, 6.5, 11.14, 0.5, 13, 0.14, "#F2EEE4");
    k.add("matte", BALL, [0, 13, 0], [9, 3.4, 9], "#C8D4D0");
  });
  // the white line, and the banner on its two posts behind the runners
  k.box("matte", 0, 0.008, -1.5, 0.3, 0.012, 5.4, "#F4F4EE");
  for (const sx of [-2.6, 2.6]) {
    k.cyl("gloss", sx, 3.8, -5.6, 0.09, 7.6, "#E8E8EE");
    k.cyl("gloss", sx, 0.2, -5.6, 0.2, 0.4, "#C8C8D0");
  }
  return k.build();
};

// ------------------------------------------------------------------ light
type Look = { sky: THREE.ShaderMaterial; hemi: [string, string, number]; sun: V3; sunColor: string; sunK: number; env: number; mats: Record<Bucket, THREE.Material>; road: THREE.MeshStandardMaterial; ground: THREE.MeshStandardMaterial; roadTex: THREE.Texture; groundTex: THREE.Texture };
const LOOKS: Partial<Record<RaceLook, Look>> = {};
const getLook = (look: RaceLook): Look => {
  const have = LOOKS[look];
  if (have) return have;
  const storm = look === "storm";
  const rt = roadTex(look === "city" ? "city" : "plain", storm);
  const gt = look === "city" ? groundTex("#BEB9AE", "#B2ADA2", "#C8C4BA") : storm ? groundTex("#7A6A62", "#6A5A56", "#8A786C") : groundTex("#DDBE90", "#D0AC7C", "#E8CCA0");
  const glassC = storm ? "#3A4468" : "#8FB6E6";
  const L: Look = {
    sky:
      look === "city"
        ? cloudSky("0.80, 0.90, 1.0", "0.34, 0.62, 0.98", "0.08, 0.34, 0.88", "1.0, 1.0, 1.0", "0.82, 0.88, 0.98", 1)
        : look === "desert"
          ? cloudSky("1.0, 0.88, 0.70", "0.50, 0.72, 0.98", "0.14, 0.40, 0.88", "1.0, 0.97, 0.90", "0.88, 0.80, 0.78", 0.8)
          : cloudSky("1.0, 0.50, 0.24", "0.36, 0.22, 0.52", "0.06, 0.06, 0.18", "0.66, 0.50, 0.78", "0.13, 0.11, 0.27", 1),
    hemi: look === "city" ? ["#C4DCFF", "#A89880", 0.6] : look === "desert" ? ["#FFE8C8", "#C09060", 0.62] : ["#8478D0", "#3A2A40", 0.9],
    sun: look === "city" ? [0.45, 0.72, 0.55] : look === "desert" ? [0.5, 0.58, 0.62] : [0.86, 0.2, 0.32],
    sunColor: look === "city" ? "#FFF2D8" : look === "desert" ? "#FFE6B8" : "#FFA058",
    sunK: storm ? 4.4 : 4.8,
    env: 0.6,
    mats: {
      matte: std("#FFFFFF", 0.9, 0, { vertexColors: true }),
      gloss: std("#FFFFFF", 0.35, 0.3, { vertexColors: true }),
      glass: std(glassC, 0.1, 0.9, { vertexColors: true, envMapIntensity: 1.4 }),
      lit: std(glassC, 0.1, 0.9, { vertexColors: true, envMapIntensity: 1.4 }),
      glow: new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFFFFF").multiplyScalar(storm ? 2.2 : 1.2), vertexColors: true, toneMapped: false }),
    },
    road: std("#FFFFFF", storm ? 0.28 : 0.82, storm ? 0.25 : 0, { map: rt, envMapIntensity: storm ? 1.3 : 0.6 }),
    ground: std("#FFFFFF", 0.95, 0, { map: gt }),
    roadTex: rt,
    groundTex: gt,
  };
  LOOKS[look] = L;
  return L;
};
type Geo = Record<Bucket, THREE.BufferGeometry | null>;
const GEO: { plain?: Geo; cactus?: Geo; city?: Geo; mesas?: Geo; un?: Geo } = {};
const ROAD_GEO = (() => {
  const g = new THREE.PlaneGeometry(480, ROAD_W);
  g.rotateX(-Math.PI / 2);
  return g;
})();
const GROUND_GEO = (() => {
  const g = new THREE.PlaneGeometry(900, 900);
  g.rotateX(-Math.PI / 2);
  return g;
})();
const BUCKETS: Bucket[] = ["matte", "gloss", "glass", "lit", "glow"];
const Buckets: React.FC<{ geo: Geo; M: Record<Bucket, THREE.Material>; position?: V3; shadows?: boolean }> = ({ geo, M, position, shadows = true }) => (
  <group position={position}>
    {BUCKETS.map((b) => (geo[b] ? <mesh key={b} geometry={geo[b]!} material={M[b]} castShadow={shadows && (b === "matte" || b === "gloss")} receiveShadow={b !== "glow"} /> : null))}
  </group>
);

export type RaceWorldProps = {
  look: RaceLook;
  /** Metres run so far: the world has moved this far to the left. */
  scroll: number;
  frame: number;
  /** The middle of the sharp shadows. */
  focus?: V3;
  shadow?: number;
  /** Where the start line (and the United Nations behind it) is, in metres run: it stands at x = start - scroll. City only. */
  start?: number;
  /** The storm's funnel ahead of them: 0 = none, 1 = full. */
  vortex?: number;
  /** Flickers inside the funnel, 0..1 (off unless the shot is about it). */
  bolts?: number;
};
export const RaceWorld: React.FC<RaceWorldProps> = ({ look, scroll, frame, focus = [0, 0, 0], shadow = 13, start, vortex = 1, bolts = 0 }) => {
  const L = getLook(look);
  const city = look === "city";
  const P = city ? CITY_P : PLAIN_P;
  const geo = city ? (GEO.city ??= buildCity()) : look === "desert" ? (GEO.cactus ??= buildPlain(true)) : (GEO.plain ??= buildPlain(false));
  const banner = useMemo(() => new THREE.MeshBasicMaterial({ map: bannerTex(), toneMapped: false, color: new THREE.Color("#FFFFFF").multiplyScalar(0.96) }), []);
  L.roadTex.offset.x = mod(scroll / ROAD_LEN, 1);
  L.groundTex.offset.x = mod(scroll / GROUND_LEN, 1);
  const off = mod(scroll, P);
  const sunAt: V3 = [L.sun[0] * 380, L.sun[1] * 380, L.sun[2] * 380];
  return (
    <>
      <mesh geometry={SKY_GEO} material={L.sky} />
      <SkyEnv material={L.sky} name={`race-${look}`} intensity={L.env} />
      <hemisphereLight args={L.hemi} />
      <Sun dir={L.sun} focus={focus} color={L.sunColor} k={L.sunK} size={shadow} />
      <mesh geometry={GROUND_GEO} material={L.ground} position={[0, -0.03, 0]} receiveShadow />
      <mesh geometry={ROAD_GEO} material={L.road} receiveShadow />
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => (
        <Buckets key={i} geo={geo} M={L.mats} position={[i * P - off, 0, 0]} shadows={Math.abs(i) < 2} />
      ))}
      {city ? null : <Buckets geo={(GEO.mesas ??= buildMesas())} M={L.mats} shadows={false} />}
      {city && start !== undefined ? (
        <group position={[start - scroll, 0, 0]}>
          <Buckets geo={(GEO.un ??= buildUN())} M={L.mats} />
          <mesh position={[0, 6.45, -5.6]} material={banner}>
            <planeGeometry args={[5.0, 2.05]} />
          </mesh>
          <mesh position={[0, 6.45, -5.63]} material={L.mats.matte}>
            <boxGeometry args={[5.2, 2.25, 0.04]} />
          </mesh>
        </group>
      ) : null}
      {look === "storm" ? (
        <>
          <Flare at={sunAt} size={170} color="#FF9A50" power={2.2} k={0.8} />
          <Flare at={sunAt} size={56} color="#FFE0B0" power={3.4} k={0.9} />
          {vortex > 0 ? <Vortex frame={frame} k={vortex} bolts={bolts} /> : null}
        </>
      ) : null}
    </>
  );
};

// ------------------------------------------------------------------ the storm ahead
/** A jagged bolt of light between two points; `seed` redraws it. Brighter than white, so it blooms. */
export const GlowBolt: React.FC<{ from: V3; to: V3; seed: string; radius?: number; color?: string; power?: number; jag?: number; segments?: number; taper?: boolean }> = ({ from, to, seed, radius = 0.05, color = "#FFE24A", power = 2.4, jag = 0.12, segments = 8, taper = true }) => {
  const geo = useMemo(() => {
    const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const len = d.length() || 1;
    const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 * len ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const v = new THREE.Vector3().crossVectors(d, u).normalize();
    const pts: V3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const a = i === 0 || i === segments ? 0 : len * jag * (random(`${seed}a${i}`) * 2 - 1);
      const b = i === 0 || i === segments ? 0 : len * jag * 0.5 * (random(`${seed}b${i}`) * 2 - 1);
      pts.push([from[0] + d.x * t + u.x * a + v.x * b, from[1] + d.y * t + u.y * a + v.y * b, from[2] + d.z * t + u.z * a + v.z * b]);
    }
    return taperedTube(pts, (t) => radius * (taper ? 1 - 0.75 * t : 1), 5);
  }, [from[0], from[1], from[2], to[0], to[1], to[2], seed, radius, jag, segments, taper]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), []);
  mat.color.set(color).multiplyScalar(power);
  return <mesh geometry={geo} material={mat} />;
};
const FUNNEL_AT: V3 = [93, 0, -138];
/** The twister on the horizon: a dark funnel you can see against the dusk, with streaks winding round it.
 *  `bolts` (0..1) puts a few thin violet flickers inside it: only for the shot that is about it. */
/** The funnel's own surface: dusk violet with lighter bands winding round it. */
const funnelBodyTex = () => {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext("2d")!;
  const base = g.createLinearGradient(0, 0, 0, 256);
  base.addColorStop(0, "#3A2C62");
  base.addColorStop(1, "#5E4684");
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 256);
  g.setTransform(1, 0, -0.9, 1, 0, 0);
  for (let i = 0; i < 40; i++) {
    const x = random(`bx${i}`) * 512;
    const w = 8 + 34 * random(`bw${i}`);
    const lite = random(`bl${i}`) > 0.45;
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    const c = lite ? "200,176,244" : "24,16,44";
    gr.addColorStop(0, `rgba(${c},0)`);
    gr.addColorStop(0.5, `rgba(${c},${0.4 + 0.45 * random(`ba${i}`)})`);
    gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr;
    for (const dx of [-512, 0, 512]) g.fillRect(x + dx + 120, 0, w, 256);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(2, 1);
  return t;
};
const Vortex: React.FC<{ frame: number; k: number; bolts: number }> = ({ frame, k, bolts }) => {
  const body = useMemo(() => ({ tex: funnelBodyTex(), mat: new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }), geo: new THREE.CylinderGeometry(31, 5.5, 96, 40, 1, true), cap: new THREE.CylinderGeometry(52, 31, 10, 40, 1, true), debris: new THREE.MeshBasicMaterial({ color: "#1C1230", toneMapped: false, fog: false }) }), []);
  body.mat.map = body.tex;
  body.tex.offset.x = mod(frame * 0.01, 1);
  const layers = useMemo(
    () =>
      [0, 1, 2].map((i) => {
        const t = funnelTex();
        t.repeat.set(3 - i * 0.5, 1);
        return { tex: t, mat: new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(["#9C7CE0", "#7C98E0", "#E0A880"][i]).multiplyScalar(0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }), geo: new THREE.CylinderGeometry(34 - i * 7, 5 + i * 2.5, 96, 40, 1, true) };
      }),
    [],
  );
  const two = Math.floor(frame / 2);
  body.mat.opacity = 0.92 * k;
  return (
    <group position={FUNNEL_AT} scale={0.5}>
      <mesh geometry={body.geo} material={body.mat} position={[0, 48, 0]} />
      <mesh geometry={body.cap} material={body.mat} position={[0, 101, 0]} />
      {layers.map((l, i) => {
        l.tex.offset.x = mod(frame * (0.012 + 0.006 * i) * (i % 2 ? -1 : 1), 1);
        l.mat.opacity = k * (0.3 - i * 0.06);
        return <mesh key={i} geometry={l.geo} material={l.mat} position={[0, 48, 0]} />;
      })}
      {/* what it has picked up, going round */}
      {Array.from({ length: 14 }, (_, i) => {
        const y = 10 + 74 * random(`dy${i}`);
        const rr = 5.5 + (25.5 * y) / 96 + 3 + 7 * random(`dr${i}`);
        const a = i * 0.449 * 2 * Math.PI + frame * (0.045 + 0.03 * random(`ds${i}`));
        return (
          <mesh key={`d${i}`} position={[Math.cos(a) * rr, y, Math.sin(a) * rr]} rotation={[a * 1.3, a * 0.7, a]} material={body.debris}>
            <boxGeometry args={[2.2 + 3.2 * random(`dw${i}`), 0.5, 1.4 + 1.2 * random(`dd${i}`)]} />
          </mesh>
        );
      })}
      <Flare at={[0, 5, 0]} size={30} color="#B890F0" power={0.7 * k} k={0.6} />
      {bolts > 0.05
        ? [0, 1].map((i) => {
            const a = random(`vb${two}-${i}`) * Math.PI * 2;
            if (random(`vo${two}-${i}`) < 0.45) return null;
            return <GlowBolt key={i} from={[Math.cos(a) * 16, 52 + 14 * random(`vh${two}-${i}`), Math.sin(a) * 16]} to={[Math.cos(a + 0.6) * 5, 0, Math.sin(a + 0.6) * 5]} seed={`v${two}-${i}`} radius={0.4} color="#A88CF0" power={1.3 * bolts} jag={0.09} taper={false} />;
          })
        : null}
    </group>
  );
};

// ------------------------------------------------------------------ speed
/** Thin streaks of air whipping past the runners (the world's speed made visible). `v` is metres a frame. */
export const Streaks: React.FC<{ scroll: number; v: number; color?: string; k?: number; count?: number; seed?: string }> = ({ scroll, v, color = "#FFFFFF", k = 0.5, count = 16, seed = "st" }) => {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false }), []);
  mat.color.set(color);
  mat.opacity = k;
  if (k <= 0) return null;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const span = 26;
        const x = mod(random(`${seed}x${i}`) * span - scroll * (1.25 + 0.5 * random(`${seed}s${i}`)), span) - span / 2;
        const near = i % 3 === 0;
        const z = near ? 0.9 + 1.1 * random(`${seed}z${i}`) : -0.9 - 2.4 * random(`${seed}z${i}`);
        // (the ones on the camera's side stay below the chest: nothing crosses a face)
        const y = near ? 0.2 + 1.3 * random(`${seed}y${i}`) : 0.25 + 3.2 * random(`${seed}y${i}`);
        const len = (1.2 + 2.6 * random(`${seed}l${i}`)) * Math.min(1.6, 0.5 + v * 0.5);
        return (
          <mesh key={i} position={[x, y, z]} material={mat}>
            <boxGeometry args={[len, 0.014 + 0.012 * random(`${seed}t${i}`), 0.004]} />
          </mesh>
        );
      })}
    </>
  );
};
