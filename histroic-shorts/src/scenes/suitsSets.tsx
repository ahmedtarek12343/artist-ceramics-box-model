import React from "react";
import { random } from "remotion";
import * as THREE from "three";
import { Flare, SkyEnv } from "../comic3d/CineStage";
import { V3 } from "../comic3d/InkTube";
import { LightBeam } from "./batSets";
import { rbox } from "./surviveSets";

// Sets and props for "Spider-Man's weirdest suits": Reed Richards' lab in the Baxter Building, a warehouse at night.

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
const glow = (hex: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });

// ================================================================== the lab
/** Where Spider-Man stands to be scanned (the middle of the pad). */
export const PAD_AT: V3 = [0, 0.12, 0];
export const MONITOR_AT: V3 = [1.75, 2.45, -2.84];
export const TUBE_AT: V3 = [-1.85, 0, -1.75];
export const FOUR_AT: V3 = [0, 4.55, -2.86];
/** The folding screen Peter hides behind (its middle panel), in the bag scene. */
export const FOLD_AT: V3 = [1.25, 0, -0.35];

const heart = (g: CanvasRenderingContext2D, x0: number, y0: number, w: number, amp: number, beats: number, color: string) => {
  g.strokeStyle = color;
  g.lineWidth = 7;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(x0, y0);
  const step = w / beats;
  for (let i = 0; i < beats; i++) {
    const x = x0 + i * step;
    g.lineTo(x + step * 0.3, y0);
    g.lineTo(x + step * 0.4, y0 - amp * 0.25);
    g.lineTo(x + step * 0.5, y0 + amp * 0.35);
    g.lineTo(x + step * 0.6, y0 - amp);
    g.lineTo(x + step * 0.72, y0 + amp * 0.5);
    g.lineTo(x + step * 0.8, y0);
    g.lineTo(x + step, y0);
  }
  g.stroke();
};
/** The scan on Reed's monitor. alive false: one heartbeat, still analysing. alive true: two life signs, in red. */
const scanTex = (alive: boolean) =>
  canvasTex(700, 420, (g) => {
    g.fillStyle = alive ? "#2A0608" : "#04121E";
    g.fillRect(0, 0, 700, 420);
    g.strokeStyle = alive ? "rgba(255,80,70,0.18)" : "rgba(80,200,255,0.16)";
    g.lineWidth = 2;
    for (let x = 0; x <= 700; x += 50) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 420);
      g.stroke();
    }
    for (let y = 0; y <= 420; y += 50) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(700, y);
      g.stroke();
    }
    const main = alive ? "#FF4A3A" : "#5AD8FF";
    // the figure being scanned: head, body, arms, legs
    g.fillStyle = alive ? "#0A0A12" : "rgba(90,216,255,0.35)";
    g.strokeStyle = main;
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(120, 92, 34, 42, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(84, 150);
    g.lineTo(156, 150);
    g.lineTo(190, 268);
    g.lineTo(168, 276);
    g.lineTo(150, 214);
    g.lineTo(148, 300);
    g.lineTo(160, 396);
    g.lineTo(128, 396);
    g.lineTo(120, 316);
    g.lineTo(112, 396);
    g.lineTo(80, 396);
    g.lineTo(92, 300);
    g.lineTo(90, 214);
    g.lineTo(72, 276);
    g.lineTo(50, 268);
    g.closePath();
    g.fill();
    g.stroke();
    if (alive) {
      g.fillStyle = "#FFFFFF";
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(120 + s * 14, 90, 11, 6, s * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.font = "bold 46px sans-serif";
    g.fillStyle = main;
    g.fillText(alive ? "LIFE SIGNS: 2" : "SCANNING...", 250, 76);
    heart(g, 250, 180, 410, 52, 3, main);
    if (alive) heart(g, 250, 320, 410, 60, 5, "#FFFFFF");
    else {
      g.strokeStyle = "rgba(90,216,255,0.4)";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(250, 320);
      g.lineTo(660, 320);
      g.stroke();
    }
    g.font = "bold 28px sans-serif";
    g.fillStyle = alive ? "#FFB0A8" : "#9AE6FF";
    g.fillText("HOST", 250, 128);
    g.fillText("SUIT", 250, 266);
  });
let LB: ReturnType<typeof makeLabMats> | null = null;
const makeLabMats = () => {
  const tiles = canvasTex(256, 256, (g) => {
    g.fillStyle = "#59647C";
    g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        const k = 0.94 + random(`lt${i}${j}`) * 0.1;
        g.fillStyle = `rgb(${Math.round(150 * k)}, ${Math.round(164 * k)}, ${Math.round(190 * k)})`;
        g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      }
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(6, 5);
  const panels = canvasTex(512, 256, (g) => {
    g.fillStyle = "#3F4C68";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#27304A";
    g.lineWidth = 5;
    for (let x = 0; x <= 512; x += 128) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(512, 128);
    g.stroke();
    g.fillStyle = "#4C5A7A";
    for (let i = 0; i < 4; i++) g.fillRect(i * 128 + 14, 16, 100, 8);
  });
  panels.wrapS = panels.wrapT = THREE.RepeatWrapping;
  panels.repeat.set(3, 2);
  const four = canvasTex(512, 512, (g) => {
    g.fillStyle = "#F4F6FF";
    g.beginPath();
    g.arc(256, 256, 250, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#2A5AB0";
    g.lineWidth = 34;
    g.beginPath();
    g.arc(256, 256, 214, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 50;
    g.lineJoin = "miter";
    g.beginPath();
    g.moveTo(300, 400);
    g.lineTo(300, 110);
    g.lineTo(140, 300);
    g.lineTo(372, 300);
    g.stroke();
  });
  return {
    floor: new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.28, metalness: 0.15 }),
    wall: new THREE.MeshStandardMaterial({ map: panels, roughness: 0.7 }),
    trim: new THREE.MeshStandardMaterial({ color: "#232B40", roughness: 0.5, metalness: 0.3 }),
    steel: new THREE.MeshStandardMaterial({ color: "#AEB8CC", roughness: 0.28, metalness: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: "#1C2232", roughness: 0.45, metalness: 0.4 }),
    desk: new THREE.MeshStandardMaterial({ color: "#D8DEEA", roughness: 0.4 }),
    cyan: glow("#48D8FF", 1.9),
    red: glow("#FF3A2A", 2.1),
    four: new THREE.MeshBasicMaterial({ map: four, transparent: true, toneMapped: false }),
    scan: new THREE.MeshBasicMaterial({ map: scanTex(false), toneMapped: false }),
    scanAlive: new THREE.MeshBasicMaterial({ map: scanTex(true), toneMapped: false }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#BFE8FF", roughness: 0.05, metalness: 0, transparent: true, opacity: 0.075, depthWrite: false, side: THREE.DoubleSide }), // thin: two layers of it turned the black suit inside grey
    glassHi: new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.35, depthWrite: false }),
    goo: new THREE.MeshStandardMaterial({ color: "#07080F", roughness: 0.3, metalness: 0, envMapIntensity: 0.3 }), // black, with small wet highlights (it read as grey with the sky mirrored in it)
    eye: new THREE.MeshBasicMaterial({ color: "#F4F6FF", toneMapped: false, side: THREE.DoubleSide }),
    mouth: new THREE.MeshBasicMaterial({ color: "#0A0810", toneMapped: false, side: THREE.DoubleSide }),
    cloth: new THREE.MeshStandardMaterial({ color: "#E2DAC6", roughness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ color: "#6A4A32", roughness: 0.7 }),
    suit: new THREE.MeshStandardMaterial({ color: "#4A8AD8", roughness: 0.8 }),
    suitDk: new THREE.MeshStandardMaterial({ color: "#1E3A6A", roughness: 0.8 }),
    white: new THREE.MeshStandardMaterial({ color: "#F4F4FA", roughness: 0.7 }),
    btnA: glow("#FFD24A", 1.5),
    btnB: glow("#5AFF9A", 1.4),
  };
};
export const labMats = () => (LB ??= makeLabMats());

// ---- the dressed lab ("rich"): daylight from high windows, pale panelled walls, a glossy floor, pipes, lamps, racks
const makeRichMats = () => {
  const wall = canvasTex(1024, 512, (g) => {
    g.fillStyle = "#AEBEDA";
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 8; i++) {
      const k = 0.96 + random(`rw${i}`) * 0.07;
      g.fillStyle = `rgb(${Math.round(176 * k)}, ${Math.round(194 * k)}, ${Math.round(226 * k)})`;
      g.fillRect(i * 128 + 4, 4, 120, 400);
      g.fillStyle = "rgba(255,255,255,0.5)";
      g.fillRect(i * 128 + 4, 4, 120, 5);
      g.fillStyle = "#8E9CB8";
      for (const [x, y] of [[12, 14], [116, 14], [12, 392], [116, 392]]) g.fillRect(i * 128 + x - 3, y - 3, 6, 6);
      if (i % 3 === 1) {
        g.fillStyle = "#93A2BE";
        for (let v = 0; v < 5; v++) g.fillRect(i * 128 + 30, 300 + v * 14, 68, 6);
      }
    }
    g.fillStyle = "#2A5AB0";
    g.fillRect(0, 236, 1024, 14);
    g.fillStyle = "#F4F6FF";
    g.fillRect(0, 250, 1024, 4);
    g.fillStyle = "#6E7C9C";
    g.fillRect(0, 408, 1024, 104);
    for (let x = -40; x < 1024; x += 56) {
      g.fillStyle = "#F2B818";
      g.beginPath();
      g.moveTo(x, 430);
      g.lineTo(x + 28, 430);
      g.lineTo(x + 46, 408);
      g.lineTo(x + 18, 408);
      g.fill();
    }
    g.fillStyle = "#23283A";
    g.fillRect(0, 430, 1024, 5);
  });
  wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
  wall.repeat.set(1.6, 1);
  const floor = canvasTex(256, 256, (g) => {
    g.fillStyle = "#5E6A88";
    g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        const k = 0.95 + random(`rf${i}${j}`) * 0.08;
        g.fillStyle = `rgb(${Math.round(150 * k)}, ${Math.round(166 * k)}, ${Math.round(198 * k)})`;
        g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      }
  });
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
  floor.repeat.set(6, 5);
  // (drawn large: the last shot goes right up to it. The middle of the upper middle pane, u 0.5 / v 0.24, is open sky)
  const win = canvasTex(2048, 1600, (g) => {
    const W = 2048, H = 1600;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, "#2468DC");
    gr.addColorStop(0.5, "#4E90EA");
    gr.addColorStop(1, "#BFE0FF");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    const cloud = (cx: number, cy: number, r: number) => {
      g.fillStyle = "rgba(255,255,255,0.95)";
      for (const [dx, dy, q] of [[-1.1, 0.12, 0.62], [-0.35, -0.28, 0.9], [0.5, -0.1, 0.75], [1.2, 0.16, 0.5]]) {
        g.beginPath();
        g.ellipse(cx + dx * r, cy + dy * r, q * r, q * r * 0.62, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillRect(cx - 1.5 * r, cy + 0.1 * r, 3 * r, 0.36 * r);
    };
    cloud(180, 300, 120); // left pane
    cloud(1850, 420, 130); // right pane
    cloud(560, 640, 80); // low in the middle pane, to one side
    cloud(1380, 900, 110); // below the bar
    const tower = (x: number, y: number, w2: number, c: string, dark: string) => {
      g.fillStyle = c;
      g.fillRect(x, y, w2, H - y);
      g.fillStyle = dark;
      g.fillRect(x + w2 * 0.78, y, w2 * 0.22, H - y); // its shaded side
      g.fillStyle = "rgba(24,44,88,0.55)";
      for (let yy = y + 36; yy < H; yy += 62) for (let xx = x + 26; xx < x + w2 * 0.74 - 30; xx += 56) g.fillRect(xx, yy, 30, 38);
      g.strokeStyle = "#1A1E2E";
      g.lineWidth = 8;
      g.strokeRect(x, y, w2, H - y + 20);
    };
    tower(700, 1010, 300, "#9DB6D6", "#7F99BC"); // far ones first
    tower(1500, 1080, 260, "#B9C2CE", "#98A2B0");
    tower(90, 1040, 420, "#D8C8A8", "#B8A888");
    tower(1020, 1150, 440, "#C9CED6", "#A6ACB8");
    tower(1680, 960, 368, "#C2553A", "#9C4230");
    tower(460, 1230, 330, "#7FA9DC", "#6288BC");
  });
  const ring = canvasTex(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    for (let i = 0; i < 28; i++) {
      g.strokeStyle = i % 2 ? "#23283A" : "#F2B818";
      g.lineWidth = 30;
      g.beginPath();
      g.arc(256, 256, 232, (i * Math.PI) / 14, ((i + 1) * Math.PI) / 14 + 0.004);
      g.stroke();
    }
  });
  const std = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return {
    wall: new THREE.MeshStandardMaterial({ map: wall, roughness: 0.6, metalness: 0.05 }),
    floor: new THREE.MeshStandardMaterial({ map: floor, roughness: 0.16, metalness: 0.2, envMapIntensity: 1.1 }),
    win: new THREE.MeshBasicMaterial({ map: win, toneMapped: false, color: new THREE.Color("#FFFFFF").multiplyScalar(1.25) }),
    ring: new THREE.MeshBasicMaterial({ map: ring, transparent: true, depthWrite: false }),
    frame: std("#F2F5FA", 0.5, 0.1),
    yellow: std("#F2B818", 0.4, 0.2),
    red: std("#D83028", 0.4, 0.1),
    rack: std("#2E3650", 0.5, 0.4),
    chrome: std("#DDE4F0", 0.12, 1.0),
    cable: std("#1E2230", 0.6),
    cableO: std("#E87A1E", 0.55),
    shade: std("#39425C", 0.5, 0.5),
    lampOn: glow("#FFF4D8", 2.4),
    liqA: glow("#5AFF9A", 1.5),
    liqB: glow("#FF5AC8", 1.5),
    liqC: glow("#FFB02A", 1.6),
    ledA: glow("#48D8FF", 1.8),
    ledB: glow("#5AFF9A", 1.6),
    ledC: glow("#FF5A4A", 1.8),
  };
};
let RM: ReturnType<typeof makeRichMats> | null = null;
const richMats = () => (RM ??= makeRichMats());
const LAB_ENV = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec3 vP; void main() { float y = vP.y; vec3 c = mix(vec3(0.34, 0.4, 0.56), vec3(0.72, 0.8, 0.96), smoothstep(-0.2, 0.5, y)); c = mix(c, vec3(1.7, 1.75, 1.9), smoothstep(0.82, 0.97, y)); c += vec3(1.2, 1.3, 1.6) * smoothstep(0.9, 0.99, -vP.z) * smoothstep(0.0, 0.3, y); gl_FragColor = vec4(c, 1.0); }`,
  side: THREE.BackSide,
});
const tube = (pts: V3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 40, r, 7);
const CABLES = [
  tube([[0.9, 0.04, -0.2], [1.5, 0.04, -0.9], [1.3, 0.04, -1.6], [1.9, 0.04, -2.0]], 0.035),
  tube([[-0.95, 0.04, 0.1], [-1.9, 0.04, 0.5], [-2.6, 0.04, -0.4], [-2.4, 0.04, -1.5]], 0.03),
  tube([[0.6, 0.04, -0.75], [0.2, 0.04, -1.7], [-0.6, 0.04, -2.2], [-1.3, 0.04, -2.1]], 0.04),
];
const CONE_SHADE = new THREE.ConeGeometry(0.42, 0.34, 20, 1, true);
/** Everything the dressed lab adds to the bare one. */
const LabDress: React.FC<{ frame: number; alarm: number }> = ({ frame, alarm }) => {
  const R = richMats();
  const M = labMats();
  const led = (i: number) => ((Math.floor(frame / 7) + i * 3) % 5 === 0 ? R.ledC : i % 2 ? R.ledA : R.ledB);
  return (
    <>
      <SkyEnv material={LAB_ENV} name="lab-rich" intensity={0.8} />
      {/* high windows either side of the 4: the sky over Manhattan, and the light coming down from them */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 3.15, 4.55, -2.88]}>
          <mesh geometry={rbox(2.9, 2.3, 0.1, 0.03)} material={R.frame} />
          <mesh position={[0, 0, 0.06]} material={R.win}>
            <planeGeometry args={[2.66, 2.06]} />
          </mesh>
          {[-0.44, 0.44].map((x) => (
            <mesh key={x} position={[x * 2, 0, 0.08]} geometry={rbox(0.07, 2.1, 0.05, 0.01)} material={R.frame} />
          ))}
          <mesh position={[0, 0, 0.08]} geometry={rbox(2.7, 0.07, 0.05, 0.01)} material={R.frame} />
          <LightBeam from={[0, 0, 0.1]} to={[sd * -0.6, -4.5, 3.6]} r0={1.2} r1={2.2} color="#DCEBFF" k={alarm > 0.5 ? 0.03 : 0.065} />
        </group>
      ))}
      {/* a yellow pipe along the wall, a red valve on it, brackets */}
      <mesh position={[0, 3.28, -2.78]} rotation={[0, 0, Math.PI / 2]} material={R.yellow} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 12.6, 12]} />
      </mesh>
      {[-4.2, -2.4, 2.9, 4.4].map((x) => (
        <mesh key={x} position={[x, 3.28, -2.8]} geometry={rbox(0.1, 0.24, 0.16, 0.02)} material={M.steel} />
      ))}
      <group position={[-0.95, 3.28, -2.66]}>
        <mesh rotation={[0, 0, 0]} material={R.red}>
          <torusGeometry args={[0.17, 0.03, 8, 20]} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]} geometry={rbox(0.32, 0.03, 0.03, 0.01)} material={R.red} />
        ))}
      </group>
      {/* a server rack left of the tube, shelves of glowing flasks and a fire extinguisher right of the console */}
      <group position={[-3.75, 0, -2.5]}>
        <mesh position={[0, 1.4, 0]} geometry={rbox(1.5, 2.8, 0.6, 0.04)} material={R.rack} castShadow receiveShadow />
        {[0, 1, 2, 3, 4, 5].map((r) =>
          [0, 1, 2, 3, 4].map((c2) => <mesh key={`${r}${c2}`} position={[-0.5 + c2 * 0.25, 0.5 + r * 0.4, 0.31]} geometry={rbox(0.09, 0.06, 0.02, 0.01)} material={led(r * 5 + c2)} />),
        )}
        {[0.7, 1.5, 2.3].map((y) => (
          <mesh key={y} position={[0, y, 0.305]} geometry={rbox(1.3, 0.03, 0.02, 0.005)} material={M.steel} />
        ))}
      </group>
      <group position={[3.9, 0, -2.62]}>
        {[1.2, 1.9, 2.6].map((y, r) => (
          <React.Fragment key={y}>
            <mesh position={[0, y, 0]} geometry={rbox(1.5, 0.06, 0.4, 0.01)} material={R.frame} castShadow />
            {[-0.5, -0.15, 0.2, 0.52].map((x, i) => (
              <group key={x} position={[x, y + 0.03, 0.02]}>
                <mesh position={[0, 0.1 + 0.03 * ((i + r) % 3), 0]} material={[R.liqA, R.liqB, R.liqC][(i + r) % 3]}>
                  <cylinderGeometry args={[0.07, 0.085, 0.2 + 0.06 * ((i + r) % 3), 12]} />
                </mesh>
                <mesh position={[0, 0.2, 0]} material={M.glass}>
                  <cylinderGeometry args={[0.05, 0.095, 0.4, 12, 1, true]} />
                </mesh>
              </group>
            ))}
          </React.Fragment>
        ))}
      </group>
      <group position={[2.98, 1.15, -2.74]}>
        <mesh material={R.red} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.5, 14]} />
        </mesh>
        <mesh position={[0, 0.3, 0]} material={R.rack}>
          <cylinderGeometry args={[0.035, 0.05, 0.12, 8]} />
        </mesh>
      </group>
      {/* hanging lamps */}
      {[-2.7, 2.7].map((x) => (
        <group key={x} position={[x, 5.35, 0.4]}>
          <mesh position={[0, 0.9, 0]} material={R.cable}>
            <cylinderGeometry args={[0.015, 0.015, 1.5, 5]} />
          </mesh>
          <mesh geometry={CONE_SHADE} material={R.shade} castShadow />
          <mesh position={[0, -0.15, 0]} rotation={[Math.PI / 2, 0, 0]} material={R.lampOn}>
            <circleGeometry args={[0.36, 20]} />
          </mesh>
          <Flare at={[0, -0.2, 0]} size={2.2} color="#FFF0D0" power={1.3} k={0.5} />
        </group>
      ))}
      {/* hazard ring round the scanner, cables across the floor, chrome rails by the tube */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={R.ring}>
        <planeGeometry args={[3.3, 3.3]} />
      </mesh>
      {CABLES.map((g, i) => (
        <mesh key={i} geometry={g} material={i === 1 ? R.cableO : R.cable} castShadow />
      ))}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[TUBE_AT[0] + sd * 0.95, 0, TUBE_AT[2] + 0.55]}>
          <mesh position={[0, 0.5, 0]} material={R.chrome} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 1.0, 8]} />
          </mesh>
          <mesh position={[0, 1.02, 0]} material={R.yellow}>
            <sphereGeometry args={[0.06, 10, 8]} />
          </mesh>
        </group>
      ))}
    </>
  );
};
const SPHERE = new THREE.SphereGeometry(1, 28, 20);
const EYE_SHAPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.12);
  s.quadraticCurveTo(-0.1, 0.42, 0.55, 0.36);
  s.quadraticCurveTo(0.3, -0.2, -0.5, -0.12);
  return new THREE.ShapeGeometry(s, 10);
})();

/** A wide grin of teeth (x -1..1): the white band of the smile, and the jagged line where the teeth meet. */
const smileY = (x: number) => 0.34 * x * x - 0.2;
const GRIN_BAND = (() => {
  const s = new THREE.Shape();
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const x = -1 + (2 * i) / N;
    const y = smileY(x) + 0.17 * (1 - x * x) + 0.015;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = N; i >= 0; i--) {
    const x = -1 + (2 * i) / N;
    s.lineTo(x, smileY(x) - 0.17 * (1 - x * x) - 0.015);
  }
  return new THREE.ShapeGeometry(s);
})();
const GRIN_TEETH = (() => {
  const s = new THREE.Shape();
  const N = 22;
  const zig = (i: number) => {
    const x = -0.96 + (1.92 * i) / N;
    return [x, smileY(x) + (i % 2 ? 0.11 : -0.11) * (1 - x * x * 0.8)];
  };
  for (let i = 0; i <= N; i++) {
    const [x, y] = zig(i);
    if (i === 0) s.moveTo(x, y + 0.016);
    else s.lineTo(x, y + 0.016);
  }
  for (let i = N; i >= 0; i--) {
    const [x, y] = zig(i);
    s.lineTo(x, y - 0.016);
  }
  return new THREE.ShapeGeometry(s);
})();

/** One smooth body for the goo: a puddle on the floor that narrows to a neck and swells into a head (y 0 = floor, 1 = crown; head radius 0.68). */
const GOO_PROF: [number, number][] = [[0.0, 0], [1.0, 0.0], [1.02, 0.02], [0.95, 0.06], [0.83, 0.14], [0.72, 0.28], [0.64, 0.44], [0.61, 0.58], [0.64, 0.7], [0.68, 0.8], [0.63, 0.9], [0.47, 0.965], [0.22, 0.995], [0.0, 1.0]];
/** The body at scale k, no wider anywhere than `lim` (the glass): where it would be, it stands up the inside of the tube as a column. */
const gooBody = (k: number, lim: number) => {
  // a slumped mound of goo with barely a neck (a real waist made it a bell, or an alien's head)
  const soft = (x: number) => (x <= lim - 0.07 ? x : lim - 0.07 * Math.exp(-(x - (lim - 0.07)) / 0.07));
  const curve = new THREE.SplineCurve(GOO_PROF.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.LatheGeometry(curve.getPoints(40).map((v) => new THREE.Vector2(soft(Math.max(0, v.x) * k), v.y)), 40);
  g.computeVertexNormals();
  return g;
};
/** The inside of the containment tube's glass (its radius is 0.58), less a little air. */
const GOO_MAX = 0.53;
/** A round tube along a curve with a radius that changes along it. The ring is carried from point to point (parallel transport),
 *  so a tube that turns from sideways to straight up does not twist or pinch. Closed with a rounded tip. */
const smoothTube = (P: THREE.Vector3[], radius: (t: number) => number, radial = 14) => {
  const n = P.length;
  const pos: number[] = [];
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  T.copy(P[1]).sub(P[0]).normalize();
  N.set(0, 1, 0);
  if (Math.abs(T.y) > 0.9) N.set(1, 0, 0);
  N.sub(T.clone().multiplyScalar(N.dot(T))).normalize();
  for (let i = 0; i < n; i++) {
    T.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
    N.sub(T.clone().multiplyScalar(N.dot(T))).normalize();
    B.crossVectors(T, N).normalize();
    const r = Math.max(0.0015, radius(i / (n - 1)));
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a) * r;
      const d = Math.sin(a) * r;
      pos.push(P[i].x + c * N.x + d * B.x, P[i].y + c * N.y + d * B.y, P[i].z + c * N.z + d * B.z);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      idx.push(a, a + radial, b, b, a + radial, b + radial);
    }
  }
  const tip = pos.length / 3;
  const e = P[n - 1].clone().add(T.clone().multiplyScalar(radius(1) * 1.2));
  pos.push(e.x, e.y, e.z);
  for (let j = 0; j < radial; j++) idx.push(tip, (n - 1) * radial + ((j + 1) % radial), (n - 1) * radial + j);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
/** A tendril: thick where it leaves the body, a fine tip feeling its way up the glass. */
const GooArm: React.FC<{ pts: V3[]; r: number; mat: THREE.Material }> = ({ pts, r, mat }) => {
  const key = pts.map((q) => q.map((v) => v.toFixed(3)).join(",")).join(";") + r.toFixed(3);
  const geo = React.useMemo(() => {
    const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    return smoothTube(c.getPoints(26), (t) => r * (1 - 0.84 * t ** 0.8), 14);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mat} />;
};

/** The suit, off him and alive: a glossy black mass with white eyes, rearing up off the floor of the tube and feeling along the glass.
 *  `at` is the middle of its head; `floor` is how far below that the floor is. `slam` 0..1 throws it forward (+z) at the glass.
 *  `grin` 0..1 opens a mouth full of teeth under the eyes and sharpens them. */
export const Goo: React.FC<{ at: V3; frame: number; r?: number; floor?: number; slam?: number; look?: [number, number]; grin?: number }> = ({ at, frame, r = 0.4, floor = 0.83, slam = 0, look = [0, 0], grin = 0 }) => {
  const M = labMats();
  const w = (a: number, b: number) => Math.sin(frame * a + b);
  const k = r / 0.68; // the body's unit head radius is 0.68
  const landed = floor <= 0.95 ? 1 : 0; // (by where it is, not by its size: grown for the grin, it used to count as falling and lose its tendrils)
  const tall = landed ? floor + r : 1.3; // still falling: a drop with a short tail; landed: it stands on the floor
  const sx = 1 + 0.05 * w(0.31, 0) + 0.14 * slam;
  const sz = 1 + 0.05 * w(0.36, 4) - 0.16 * slam;
  const lim = GOO_MAX / Math.max(sx, sz); // squashed against the glass it spreads, but only as far as the glass
  const bodyKey = k.toFixed(3) + "/" + lim.toFixed(3);
  const body = React.useMemo(() => gooBody(k, lim), [bodyKey]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => body.dispose(), [body]);
  const lean = 0.15 * slam * Math.min(1, (0.58 - r) / 0.22) + 0.02 * w(0.17, 1); // as far as the glass and no further (at 0.26 its brow came through the tube for a frame)
  // tendrils: from the neck, out and up to the glass (never across the eyes: they go to the sides and the back)
  const arms = [-58, 54, 100, -104, 150, -152].map((deg, i) => {
    const a = ((deg + 8 * w(0.11, i * 2.3)) * Math.PI) / 180;
    const dir: [number, number] = [Math.sin(a), Math.cos(a)];
    const reach = Math.min(0.49, r * (1.3 + 0.12 * w(0.21, i * 1.7) + 0.1 * slam)); // on the glass, never through it
    const climb = [1.9, 2.6, 1.1, 3.0, 2.2, 1.5][i] * r; // how far up (or down) the glass it has felt its way
    const y0 = -r * (0.6 + 0.25 * (i % 3));
    const y3 = y0 + climb * (0.8 + 0.2 * w(0.14, i * 3.1));
    const sway = (q: number) => 0.03 * w(0.2, i * 1.3 + q * 2.4);
    return [
      [dir[0] * r * 0.45, y0, dir[1] * r * 0.45],
      [dir[0] * reach * 0.8, y0 - 0.03, dir[1] * reach * 0.8],
      [dir[0] * reach + dir[1] * sway(1), y0 + (y3 - y0) * 0.35, dir[1] * reach - dir[0] * sway(1)],
      [dir[0] * reach + dir[1] * sway(2), y0 + (y3 - y0) * 0.7, dir[1] * reach - dir[0] * sway(2)],
      [dir[0] * reach + dir[1] * sway(3), y3, dir[1] * reach - dir[0] * sway(3)],
    ] as V3[];
  });
  return (
    <group position={[at[0], at[1] - floor, at[2]]}>
      {/* the tendrils hold on to the glass where they are (they do not lunge with the body, or they would come through it) */}
      <group position={[0, floor, 0]}>{landed ? arms.map((pts, i) => <GooArm key={i} pts={pts} r={r * (0.2 - 0.012 * i)} mat={M.goo} />) : null}</group>
      {/* the body leans from the floor, so the head goes to the glass and the puddle stays put */}
      <group rotation={[lean, 0, 0.035 * w(0.23, 0)]}>
        <mesh geometry={body} material={M.goo} position={[0, floor + r - tall, 0]} scale={[sx, tall, sz]} castShadow />
        <group position={[0, floor, 0]}>
          {/* lumps where it has pooled round its own foot */}
          {landed ? [[0.3, 0.22, 0.2], [-0.34, 0.1, 0.16], [0.05, -0.36, 0.18]].map(([x, z, q], i) => {
            const d = Math.hypot(x, z);
            const out = Math.min(d * k * 1.6, GOO_MAX - q * 1.25) / d; // inside the glass, like the rest of it
            return <mesh key={i} geometry={SPHERE} material={M.goo} position={[x * out, -floor + 0.03, z * out]} scale={[q * 1.1 * (1 + 0.1 * w(0.2, i)), q * 0.5, q * 1.1]} />;
          }) : null}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={EYE_SHAPE} material={M.eye} position={[s * r * (0.43 + 0.06 * grin) + look[0] * r * 0.1, r * (0.3 + 0.1 * grin) + look[1] * r * 0.1, r * (1.07 - 0.15 * slam)]} rotation={[0, s * 0.34, s * 0.22 * grin]} scale={[s * r * (0.78 + 0.22 * grin), r * 0.78 * (1 + 0.4 * slam + 0.25 * grin), 1]} />
      ))}
      {grin > 0.02 ? (
        <group position={[look[0] * r * 0.06, -r * 0.22, r * (1.02 - 0.15 * slam)]} scale={[r * 0.82 * (0.4 + 0.6 * grin), r * 0.82 * grin, 1]}>
          <mesh geometry={GRIN_BAND} material={M.eye} />
          <mesh geometry={GRIN_TEETH} material={M.mouth} position={[0, 0, 0.004]} />
        </group>
      ) : null}
        </group>
      </group>
    </group>
  );
};

export type LabProps = {
  frame: number;
  /** The scanning ring's height over the pad, 0 (down) .. 1 (top). */
  scan?: number;
  /** 0 = scanning in blue, 1 = the alarm: red light, two life signs on the monitor. */
  alarm?: number;
  /** Anything in the containment tube? 0 none .. 1 the suit, locked in. */
  goo?: number;
  gooSlam?: number;
  gooLook?: [number, number];
  /** How high the goo sits in the tube (it drops in from the top), how big it is, and its grin (0..1). */
  gooY?: number;
  gooR?: number;
  gooGrin?: number;
  /** The folding screen stands in the room (the bag scene). */
  fold?: boolean;
  /** The scanner (pad, pylons, ring) is in the room. */
  scanner?: boolean;
  /** The dressed lab: daylight, pale walls, pipes, racks, lamps (the bare one stays as older videos used it). */
  rich?: boolean;
};
/** Reed Richards' lab: steel-blue walls with the 4 over them, a scanner pad and ring, the monitor over a console, a
 *  containment tube. The cast stands along x between -2 and 2, the camera looks at it from +z. */
export const Lab: React.FC<LabProps> = ({ frame, scan = 0, alarm = 0, goo = 0, gooSlam = 0, gooLook, gooY = 1.25, gooR = 0.36, gooGrin = 0, fold = false, scanner = true, rich = false }) => {
  const M = labMats();
  const R = rich ? richMats() : null;
  const strip = alarm > 0.5 ? M.red : M.cyan;
  const pulse = 0.75 + 0.25 * Math.sin(frame * 0.5);
  const ringY = 0.35 + 2.85 * scan;
  return (
    <>
      {rich ? <LabDress frame={frame} alarm={alarm} /> : null}
      <hemisphereLight args={rich ? ["#E4EEFF", "#6E7894", alarm > 0.5 ? 0.45 : 0.56] : ["#DCE8FF", "#3A4256", 0.85]} />
      <directionalLight position={[-6, 9, 7]} intensity={rich ? 2.7 : 1.9} color="#FFF6EA" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-7, 7, 7, -7, 1, 30]} />
      </directionalLight>
      <pointLight position={[0, 3.4, 1.2]} color={alarm > 0.5 ? "#FF5A4A" : "#8AE0FF"} intensity={alarm > 0.5 ? 22 * pulse : 12} distance={10} decay={1.5} />
      <mesh position={[0, -0.05, 0]} geometry={rbox(13, 0.1, 9, 0.02)} material={R ? R.floor : M.floor} receiveShadow />
      <mesh position={[0, 3.2, -3.0]} geometry={rbox(13, 6.6, 0.2, 0.02)} material={R ? R.wall : M.wall} receiveShadow />
      <mesh position={[0, 0.2, -2.88]} geometry={rbox(13, 0.4, 0.08, 0.01)} material={M.trim} />
      {[-1, 1].map((sd) => (
        <React.Fragment key={sd}>
          <mesh position={[sd * 5.2, 3.2, 0]} geometry={rbox(0.2, 6.6, 9, 0.02)} material={R ? R.wall : M.wall} receiveShadow />
          <mesh position={[sd * 3.55, 2.9, -2.86]} geometry={rbox(0.12, 4.6, 0.05, 0.02)} material={strip} />
        </React.Fragment>
      ))}
      {/* the 4 over the room */}
      <mesh position={FOUR_AT} material={M.four}>
        <circleGeometry args={[0.95, 48]} />
      </mesh>
      <mesh position={[FOUR_AT[0], FOUR_AT[1], FOUR_AT[2] - 0.03]} material={M.trim}>
        <circleGeometry args={[1.08, 48]} />
      </mesh>
      {/* the monitor and its console */}
      <mesh position={[MONITOR_AT[0], MONITOR_AT[1], MONITOR_AT[2] - 0.02]} geometry={rbox(2.0, 1.28, 0.12, 0.04)} material={M.dark} castShadow />
      <mesh position={[MONITOR_AT[0], MONITOR_AT[1], MONITOR_AT[2] + 0.05]} material={alarm > 0.5 ? M.scanAlive : M.scan}>
        <planeGeometry args={[1.82, 1.09]} />
      </mesh>
      <Flare at={[MONITOR_AT[0], MONITOR_AT[1], MONITOR_AT[2] + 0.4]} size={2.6} color={alarm > 0.5 ? "#FF6A5A" : "#7ADCFF"} power={0.9} k={0.28 * (alarm > 0.5 ? pulse : 1)} />
      <group position={[MONITOR_AT[0], 0, -2.35]}>
        <mesh position={[0, 0.5, 0]} geometry={rbox(2.1, 1.0, 0.75, 0.04)} material={M.desk} castShadow receiveShadow />
        <mesh position={[0, 1.04, 0.05]} rotation={[-0.35, 0, 0]} geometry={rbox(2.0, 0.08, 0.7, 0.02)} material={M.dark} castShadow />
        {[-0.7, -0.42, -0.14, 0.14, 0.42, 0.7].map((x, i) => (
          <mesh key={i} position={[x, 1.1 + (i % 2) * 0.05, 0.08 - (i % 2) * 0.16]} rotation={[-0.35, 0, 0]} geometry={rbox(0.12, 0.04, 0.12, 0.01)} material={(Math.floor(frame / 9) + i) % 3 === 0 ? M.btnA : i % 2 ? M.btnB : M.cyan} />
        ))}
      </group>
      {/* the scanner: a pad on the floor, two pylons, the ring that runs up and down */}
      {scanner ? (
        <>
          <mesh position={[0, 0.06, 0]} material={M.steel} castShadow receiveShadow>
            <cylinderGeometry args={[0.95, 1.05, 0.12, 40]} />
          </mesh>
          <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]} material={strip}>
            <ringGeometry args={[0.78, 0.86, 48]} />
          </mesh>
          {[-1, 1].map((sd) => (
            <group key={sd} position={[sd * 1.16, 0, -0.55]}>
              <mesh position={[0, 1.75, 0]} geometry={rbox(0.16, 3.5, 0.16, 0.03)} material={M.steel} castShadow />
              <mesh position={[-sd * 0.085, 1.75, 0]} geometry={rbox(0.02, 3.2, 0.06, 0.005)} material={strip} />
            </group>
          ))}
          <mesh position={[0, ringY, -0.1]} rotation={[Math.PI / 2, 0, 0]} material={strip}>
            <torusGeometry args={[1.12, 0.04, 8, 56]} />
          </mesh>
          <Flare at={[0, ringY, 0.9]} size={2.4} color={alarm > 0.5 ? "#FF5A4A" : "#6ADCFF"} power={1.1} k={0.32} />
        </>
      ) : null}
      {/* the containment tube */}
      <group position={TUBE_AT}>
        <mesh position={[0, 0.2, 0]} material={M.steel} castShadow receiveShadow>
          <cylinderGeometry args={[0.66, 0.72, 0.4, 32]} />
        </mesh>
        <mesh position={[0, 2.95, 0]} material={M.steel} castShadow>
          <cylinderGeometry args={[0.7, 0.62, 0.34, 32]} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} material={goo > 0.5 ? M.red : M.cyan}>
          <ringGeometry args={[0.5, 0.57, 40]} />
        </mesh>
        {goo > 0 ? <Goo at={[0, gooY, 0]} floor={gooY - 0.42} frame={frame} r={gooR * Math.min(1, goo)} slam={gooSlam} look={gooLook} grin={gooGrin} /> : null}
        <mesh position={[0, 1.6, 0]} material={M.glass} renderOrder={5}>
          <cylinderGeometry args={[0.58, 0.58, 2.4, 36, 1, true]} />
        </mesh>
        <mesh position={[-0.3, 1.7, 0.5]} rotation={[0, -0.5, 0]} material={M.glassHi} renderOrder={6}>
          <planeGeometry args={[0.07, 1.9]} />
        </mesh>
      </group>
      {/* the folding screen: three cloth panels in wooden frames */}
      {fold ? (
        <group position={FOLD_AT}>
          {[-1, 0, 1].map((i) => (
            <group key={i} position={[i * 0.9, 0, i === 0 ? 0 : 0.16]} rotation={[0, -i * 0.36, 0]}>
              <mesh position={[0, 1.5, 0]} geometry={rbox(0.94, 2.9, 0.05, 0.02)} material={M.cloth} castShadow receiveShadow />
              {[-1, 1].map((sd) => (
                <mesh key={sd} position={[sd * 0.46, 1.5, 0]} geometry={rbox(0.06, 3.0, 0.08, 0.02)} material={M.wood} castShadow />
              ))}
              <mesh position={[0, 2.97, 0]} geometry={rbox(0.98, 0.07, 0.08, 0.02)} material={M.wood} />
              <mesh position={[0, 0.06, 0]} geometry={rbox(0.98, 0.07, 0.08, 0.02)} material={M.wood} />
            </group>
          ))}
        </group>
      ) : null}
    </>
  );
};

/** A spare Fantastic Four suit, folded: blue with the white collar and a strip of the dark belt showing. */
export const SuitBundle: React.FC<{ at: V3; rot?: V3; s?: number }> = ({ at, rot = [0, 0, 0], s = 1 }) => {
  const M = labMats();
  return (
    <group position={at} rotation={rot} scale={s}>
      <mesh geometry={rbox(0.56, 0.16, 0.42, 0.05)} material={M.suit} castShadow />
      <mesh position={[0, 0.085, 0.12]} geometry={rbox(0.3, 0.03, 0.1, 0.012)} material={M.white} />
      <mesh position={[0, 0.085, -0.1]} geometry={rbox(0.57, 0.02, 0.08, 0.008)} material={M.suitDk} />
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.four}>
        <circleGeometry args={[0.085, 20]} />
      </mesh>
    </group>
  );
};

let BAGM: { paper: THREE.MeshStandardMaterial; face: THREE.MeshStandardMaterial } | null = null;
const bagMats = () =>
  (BAGM ??= {
    paper: new THREE.MeshStandardMaterial({ color: "#C89A5C", roughness: 0.95 }),
    face: new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: canvasTex(256, 330, (g) => {
        g.fillStyle = "#C89A5C";
        g.fillRect(0, 0, 256, 330);
        g.fillStyle = "#2C1C12";
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(128 + s * 52, 150, 30, 26, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = "#8E6534";
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(10, 34);
        g.lineTo(246, 30);
        g.moveTo(40, 250);
        g.lineTo(90, 270);
        g.lineTo(150, 252);
        g.stroke();
      }),
    }),
  });
/** The paper bag, in the hand: mouth down, two eye holes already cut. */
export const PaperBag: React.FC<{ at: V3; rot?: V3; s?: number }> = ({ at, rot = [0, 0, 0], s = 1 }) => {
  const M = bagMats();
  return (
    <group position={at} rotation={rot} scale={s}>
      <mesh geometry={rbox(0.46, 0.6, 0.3, 0.012)} material={M.paper} castShadow />
      <mesh position={[0, 0, 0.152]} material={M.face}>
        <planeGeometry args={[0.44, 0.58]} />
      </mesh>
    </group>
  );
};

// ================================================================== the warehouse
let WH: ReturnType<typeof makeWareMats> | null = null;
const makeWareMats = () => {
  const brick = canvasTex(512, 256, (g) => {
    g.fillStyle = "#2A2024";
    g.fillRect(0, 0, 512, 256);
    for (let j = 0; j < 8; j++)
      for (let i = -1; i < 8; i++) {
        const k = 0.8 + random(`bk${i}${j}`) * 0.4;
        g.fillStyle = `rgb(${Math.round(112 * k)}, ${Math.round(62 * k)}, ${Math.round(56 * k)})`;
        g.fillRect(i * 64 + (j % 2) * 32 + 3, j * 32 + 3, 58, 26);
      }
  });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  brick.repeat.set(5, 4);
  const planks = canvasTex(256, 256, (g) => {
    g.fillStyle = "#8A6238";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#4A3018";
    g.lineWidth = 6;
    for (let y = 0; y <= 256; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    g.lineWidth = 16;
    g.strokeRect(8, 8, 240, 240);
    g.beginPath();
    g.moveTo(8, 8);
    g.lineTo(248, 248);
    g.stroke();
  });
  return {
    floor: new THREE.MeshStandardMaterial({ color: "#4C4C56", roughness: 0.75 }),
    brick: new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 }),
    crate: new THREE.MeshStandardMaterial({ map: planks, roughness: 0.8 }),
    drum: new THREE.MeshStandardMaterial({ color: "#3A5A6A", roughness: 0.5, metalness: 0.5 }),
    iron: new THREE.MeshStandardMaterial({ color: "#22242C", roughness: 0.5, metalness: 0.6 }),
    bulb: glow("#FFE2A0", 2.4),
    moon: glow("#6A8AD8", 0.9),
  };
};
export const wareMats = () => (WH ??= makeWareMats());
export const LAMP_AT: V3 = [0.2, 5.0, 0.2];
/** A warehouse at night: brick wall, crates and drums, one hanging lamp. `flash` lights it from the left (gunfire off screen). */
export const Warehouse: React.FC<{ frame: number; flash?: number }> = ({ frame, flash = 0 }) => {
  const M = wareMats();
  const sway = 0.03 * Math.sin(frame * 0.05);
  return (
    <>
      <hemisphereLight args={["#6A7AB8", "#1A1418", 0.55]} />
      <directionalLight position={[5, 7, 8]} intensity={0.7} color="#8AA0E0" />
      <spotLight position={LAMP_AT} angle={0.62} penumbra={0.6} intensity={150} distance={14} decay={1.6} color="#FFD9A0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} target-position={[0, 0, 0.2]} />
      <pointLight position={[-6, 2.2, 2.5]} color="#FFB060" intensity={90 * flash} distance={16} decay={1.5} />
      <mesh position={[0, -0.05, 0]} geometry={rbox(16, 0.1, 11, 0.02)} material={M.floor} receiveShadow />
      <mesh position={[0, 3.6, -2.9]} geometry={rbox(16, 7.4, 0.3, 0.02)} material={M.brick} receiveShadow />
      {/* a high window with the night in it */}
      <mesh position={[-1.9, 4.5, -2.72]} geometry={rbox(1.7, 1.2, 0.08, 0.02)} material={M.iron} />
      <mesh position={[-1.9, 4.5, -2.67]} material={M.moon}>
        <planeGeometry args={[1.5, 1.0]} />
      </mesh>
      {[-0.375, 0, 0.375].map((x) => (
        <mesh key={x} position={[-1.9 + x, 4.5, -2.65]} geometry={rbox(0.04, 1.0, 0.03, 0.005)} material={M.iron} />
      ))}
      {/* crates and drums along the wall */}
      {(
        [
          [-2.55, 0.55, -1.7, 1.1, 0.1],
          [-1.5, 0.45, -1.95, 0.9, -0.15],
          [-2.3, 1.5, -1.8, 0.8, 0.3],
          [2.5, 0.6, -1.8, 1.2, -0.2],
        ] as number[][]
      ).map(([x, y, z, s, ry], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, ry, 0]} geometry={rbox(s, s, s, 0.02)} material={M.crate} castShadow receiveShadow />
      ))}
      {[[1.45, -2.1], [3.35, -1.2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.55, z]} material={M.drum} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.38, 1.1, 20]} />
        </mesh>
      ))}
      {/* the lamp */}
      <group position={[LAMP_AT[0], LAMP_AT[1], LAMP_AT[2]]} rotation={[0, 0, sway]}>
        <mesh position={[0, 1.2, 0]} material={M.iron}>
          <cylinderGeometry args={[0.015, 0.015, 2.4, 5]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} material={M.iron}>
          <coneGeometry args={[0.42, 0.3, 20, 1, true]} />
        </mesh>
        <mesh position={[0, -0.06, 0]} geometry={SPHERE} material={M.bulb} scale={0.1} />
      </group>
      <LightBeam from={[LAMP_AT[0], LAMP_AT[1] - 0.1, LAMP_AT[2]]} to={[LAMP_AT[0], 0, LAMP_AT[2]]} r0={0.3} r1={3.0} color="#FFE2B0" k={0.22} />
      <Flare at={[LAMP_AT[0], LAMP_AT[1] - 0.06, LAMP_AT[2] + 0.2]} size={1.6} color="#FFE2A0" power={1.4} k={0.6} />
    </>
  );
};
