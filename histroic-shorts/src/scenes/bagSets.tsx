import React from "react";
import * as THREE from "three";
import { Flare } from "../comic3d/CineStage";
import { InkTube, V3 } from "../comic3d/InkTube";
import { LightBeam } from "./batSets";
import { rbox } from "./surviveSets";

// Sets and props for "Spider-Man and the paper bag": Peter's bedroom at dawn, the sonic blaster, the sign on his back.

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
const std = (color: string, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const glow = (hex: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
const SPH = new THREE.SphereGeometry(1, 24, 16);
const EYE = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.12);
  s.quadraticCurveTo(-0.1, 0.42, 0.55, 0.36);
  s.quadraticCurveTo(0.3, -0.2, -0.5, -0.12);
  return new THREE.ShapeGeometry(s, 10);
})();

// ================================================================== the bedroom
const makeBedMats = () => {
  const dawn = canvasTex(32, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#5468B8");
    gr.addColorStop(0.55, "#E890A0");
    gr.addColorStop(1, "#FFC078");
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 256);
  });
  const face = canvasTex(256, 256, (g) => {
    g.fillStyle = "#FBF6E8";
    g.beginPath();
    g.arc(128, 128, 126, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#1A1420";
    g.lineCap = "round";
    g.lineWidth = 10;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98);
      g.lineTo(128 + Math.sin(a) * 112, 128 - Math.cos(a) * 112);
      g.stroke();
    }
    // seven o'clock
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(128 + Math.sin((7 / 12) * Math.PI * 2) * 60, 128 - Math.cos((7 / 12) * Math.PI * 2) * 60);
    g.stroke();
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(128, 128 - 92);
    g.stroke();
  });
  const spider = canvasTex(256, 256, (g) => {
    g.strokeStyle = "#F4F6FF";
    g.fillStyle = "#F4F6FF";
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = 16;
    g.beginPath();
    g.ellipse(128, 120, 20, 34, 0, 0, Math.PI * 2);
    g.fill();
    for (const s of [-1, 1]) {
      for (const [dy, ex, ey] of [[-22, 96, -66], [-8, 110, -20], [8, 110, 40], [22, 92, 92]] as number[][]) {
        g.beginPath();
        g.moveTo(128 + s * 14, 120 + dy);
        g.lineTo(128 + s * ex * 0.62, 120 + dy + (ey - dy) * 0.35);
        g.lineTo(128 + s * ex, 120 + ey);
        g.stroke();
      }
    }
  });
  const boards = canvasTex(256, 256, (g) => {
    g.fillStyle = "#6A4E3A";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#3E2C20";
    g.lineWidth = 4;
    for (let x = 0; x <= 256; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
  });
  boards.wrapS = boards.wrapT = THREE.RepeatWrapping;
  boards.repeat.set(4, 4);
  return {
    wall: std("#46507A", 0.9),
    floor: new THREE.MeshStandardMaterial({ map: boards, roughness: 0.7 }),
    wood: std("#5A3E2A", 0.7),
    woodDk: std("#3E2A1E", 0.7),
    sheet: std("#E4E0DA", 0.9),
    pillow: std("#F4F2EE", 0.9),
    blanket: std("#B8423A", 0.9),
    hair: std("#4A3020", 0.8),
    skin: std("#E8B48C", 0.7),
    clock: std("#D8402A", 0.35, 0.5),
    bell: std("#E0C068", 0.3, 0.8),
    iron: std("#22242C", 0.5, 0.6),
    face: new THREE.MeshBasicMaterial({ map: face, toneMapped: false }),
    dawn: new THREE.MeshBasicMaterial({ map: dawn, toneMapped: false }),
    suit: std("#0E101E", 0.3, 0.3),
    eye: new THREE.MeshBasicMaterial({ color: "#F4F6FF", toneMapped: false, side: THREE.DoubleSide }),
    spider: new THREE.MeshBasicMaterial({ map: spider, transparent: true, toneMapped: false }),
  };
};
let BM: ReturnType<typeof makeBedMats> | null = null;
const bedMats = () => (BM ??= makeBedMats());

/** The alarm clock on the nightstand. */
export const CLOCK_AT: V3 = [1.22, 0.98, -1.5];
/** The chair with the black suit over it, and the suit's eyes. */
export const CHAIR_AT: V3 = [-0.55, 0, 1.35];
export const SUIT_EYES_AT: V3 = [-0.6, 1.7, 1.25];
/** Where his arm comes out from under the blanket. */
export const BED_SHOULDER: V3 = [0.4, 0.84, -1.28];

export type BedroomProps = {
  frame: number;
  /** 0..1: the alarm is ringing (the clock rattles). */
  ring?: number;
  /** His hand, out from under the blanket (world space); null keeps the arm in bed. */
  hand?: V3 | null;
  /** 0..1: the clock squashed under the slap. */
  slap?: number;
  /** The suit's eyes: 0 shut .. 1 open, and where they look. */
  eyeOpen?: number;
  eyeLook?: [number, number];
};
/** Peter's bedroom at dawn: the bed runs away from us to a window, a nightstand with an alarm clock on the right,
 *  and near us on the left a chair with the black suit thrown over it. The camera looks from +z. */
export const Bedroom: React.FC<BedroomProps> = ({ frame, ring = 0, hand = null, slap = 0, eyeOpen = 0, eyeLook = [0, 0] }) => {
  const M = bedMats();
  const br = Math.sin(frame * 0.07);
  const rattle = ring * 0.14 * Math.sin(frame * 2.7);
  const elbow: V3 | null = hand ? [(BED_SHOULDER[0] + hand[0]) / 2 - 0.05, Math.max(BED_SHOULDER[1], hand[1]) + 0.22, (BED_SHOULDER[2] + hand[2]) / 2 + 0.12] : null;
  return (
    <>
      <hemisphereLight args={["#8A9AD8", "#2A2030", 0.75]} />
      <directionalLight position={[-4, 5, 6]} intensity={0.9} color="#B8C4F0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} />
      <pointLight position={[0, 2.6, -1.5]} color="#FFB07A" intensity={26} distance={9} decay={1.6} />
      <pointLight position={[-1.6, 2.2, 1.4]} color="#8AA8FF" intensity={10} distance={5} decay={1.6} />
      <mesh position={[0, -0.05, 0]} geometry={rbox(9, 0.1, 8, 0.02)} material={M.floor} receiveShadow />
      <mesh position={[0, 3, -2.3]} geometry={rbox(9, 6.4, 0.2, 0.02)} material={M.wall} receiveShadow />
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 3.4, 3, 0]} geometry={rbox(0.2, 6.4, 8, 0.02)} material={M.wall} receiveShadow />
      ))}
      {/* the window over the bed: first light */}
      <mesh position={[0, 2.85, -2.2]} geometry={rbox(1.8, 1.6, 0.1, 0.02)} material={M.woodDk} />
      <mesh position={[0, 2.85, -2.13]} material={M.dawn}>
        <planeGeometry args={[1.56, 1.36]} />
      </mesh>
      <mesh position={[0, 2.85, -2.11]} geometry={rbox(0.05, 1.36, 0.03, 0.005)} material={M.woodDk} />
      <mesh position={[0, 2.85, -2.11]} geometry={rbox(1.56, 0.05, 0.03, 0.005)} material={M.woodDk} />
      <LightBeam from={[0, 2.85, -2.05]} to={[0.1, 0.5, 0.6]} r0={0.7} r1={1.7} color="#FFC8A0" k={0.13} />
      <Flare at={[0, 2.85, -1.9]} size={3.2} color="#FFC090" power={1.0} k={0.35} />
      {/* the bed */}
      <mesh position={[0, 0.8, -2.12]} geometry={rbox(1.95, 1.2, 0.12, 0.03)} material={M.wood} castShadow />
      <mesh position={[0, 0.24, -0.75]} geometry={rbox(1.85, 0.34, 2.75, 0.03)} material={M.woodDk} castShadow receiveShadow />
      <mesh position={[0, 0.52, -0.75]} geometry={rbox(1.74, 0.24, 2.64, 0.06)} material={M.sheet} receiveShadow />
      <mesh position={[0, 0.72, -1.75]} geometry={rbox(1.15, 0.2, 0.5, 0.08)} material={M.pillow} castShadow />
      <mesh position={[0, 0.67, -0.25]} geometry={rbox(1.8, 0.16, 1.8, 0.07)} material={M.blanket} castShadow receiveShadow />
      {/* him, under the blanket: only his hair shows */}
      <mesh geometry={SPH} material={M.blanket} position={[0, 0.78, -0.6]} scale={[0.44, 0.27 + 0.012 * br, 0.95]} castShadow />
      <mesh geometry={SPH} material={M.blanket} position={[0, 0.8, -1.3]} scale={[0.52, 0.25 + 0.012 * br, 0.36]} castShadow />
      <mesh geometry={SPH} material={M.hair} position={[0.02, 0.88, -1.62]} scale={[0.2, 0.15, 0.2]} />
      {hand && elbow ? (
        <>
          <InkTube pts={[BED_SHOULDER, elbow, hand]} radius={0.07} color="#E8B48C" outlineWidth={0.014} />
          <mesh geometry={SPH} material={M.skin} position={hand} scale={[0.1, 0.075, 0.1]} castShadow />
        </>
      ) : null}
      {/* the nightstand and the alarm clock */}
      <mesh position={[1.25, 0.37, -1.55]} geometry={rbox(0.66, 0.74, 0.55, 0.03)} material={M.wood} castShadow receiveShadow />
      <mesh position={[1.25, 0.5, -1.27]} geometry={rbox(0.5, 0.2, 0.02, 0.008)} material={M.woodDk} />
      <group position={CLOCK_AT} rotation={[0, -0.25, rattle]} scale={[1 + 0.22 * slap, 1 - 0.3 * slap, 1]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={M.clock} castShadow>
          <cylinderGeometry args={[0.21, 0.21, 0.13, 28]} />
        </mesh>
        <mesh position={[0, 0, 0.068]} material={M.face}>
          <circleGeometry args={[0.175, 28]} />
        </mesh>
        {[-1, 1].map((sd) => (
          <React.Fragment key={sd}>
            <mesh geometry={SPH} material={M.bell} position={[sd * 0.13, 0.22, 0]} scale={[0.085, 0.07, 0.085]} />
            <mesh position={[sd * 0.12, -0.21, 0]} rotation={[0, 0, sd * 0.4]} geometry={rbox(0.03, 0.1, 0.03, 0.01)} material={M.iron} />
          </React.Fragment>
        ))}
        <mesh position={[ring * 0.06 * Math.sin(frame * 2.7), 0.29, 0]} geometry={rbox(0.04, 0.07, 0.04, 0.01)} material={M.iron} />
      </group>
      {ring > 0.5
        ? [-1, 1].map((sd) =>
            [0, 1].map((j) => {
              const r = 0.3 + 0.1 * j + 0.03 * ((frame + j) % 2);
              const a0 = sd > 0 ? -0.5 : Math.PI - 0.5;
              return <InkTube key={`${sd}${j}`} pts={[0, 1, 2].map((q) => [CLOCK_AT[0] + Math.cos(a0 + q * 0.5) * r, CLOCK_AT[1] + 0.1 + Math.sin(a0 + q * 0.5) * r, CLOCK_AT[2] + 0.1] as V3)} radius={0.012} color="#FFF4C8" outlineWidth={0.006} />;
            }),
          )
        : null}
      {/* the chair, and the black suit thrown over it */}
      <group position={CHAIR_AT} rotation={[0, 0.45, 0]}>
        <mesh position={[0, 0.62, 0]} geometry={rbox(0.62, 0.07, 0.6, 0.02)} material={M.wood} castShadow />
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => (
          <mesh key={i} position={[a * 0.26, b < 0 ? 0.72 : 0.3, b * 0.25]} geometry={rbox(0.06, b < 0 ? 1.44 : 0.6, 0.06, 0.015)} material={M.wood} castShadow />
        ))}
        <mesh position={[0, 1.2, -0.25]} geometry={rbox(0.58, 0.5, 0.05, 0.015)} material={M.wood} />
        {/* the body of the suit over the back, arms and legs hanging */}
        <mesh position={[0, 1.2, -0.2]} geometry={rbox(0.66, 0.74, 0.14, 0.06)} material={M.suit} castShadow />
        <mesh position={[0, 1.22, -0.12]} material={M.spider}>
          <planeGeometry args={[0.56, 0.56]} />
        </mesh>
        {[-1, 1].map((sd) => (
          <React.Fragment key={sd}>
            <InkTube pts={[[sd * 0.3, 1.5, -0.18], [sd * 0.39, 1.0, -0.1], [sd * 0.36, 0.52, -0.06]]} radius={0.06} color="#0E101E" outlineWidth={0.012} outlineColor="#2C3458" />
            <InkTube pts={[[sd * 0.13, 0.86, -0.12], [sd * 0.15, 0.68, 0.3], [sd * 0.16, 0.16, 0.36]]} radius={0.07} color="#0E101E" outlineWidth={0.012} outlineColor="#2C3458" />
          </React.Fragment>
        ))}
        {/* the mask, flopped over the top of the chair: its eyes are not as empty as they should be */}
        <group position={[0.02, 1.67, -0.16]} rotation={[0, -0.45, -0.2]}>
          <mesh geometry={SPH} material={M.suit} scale={[0.21, 0.24, 0.19]} castShadow />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={EYE} material={M.eye} position={[s * 0.085 + eyeLook[0] * 0.02, 0.03 + eyeLook[1] * 0.015, 0.185]} rotation={[0, s * 0.3, 0]} scale={[s * 0.15, 0.15 * Math.max(0.08, eyeOpen), 1]} />
          ))}
        </group>
      </group>
    </>
  );
};

// ================================================================== props
let SIGN: THREE.MeshBasicMaterial | null = null;
const signMat = () =>
  (SIGN ??= new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    map: canvasTex(512, 360, (g) => {
      g.fillStyle = "#FBF4DC";
      g.strokeStyle = "#1A1420";
      g.lineWidth = 12;
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(20, 40);
      g.lineTo(492, 30);
      g.lineTo(486, 336);
      g.lineTo(28, 344);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = "#1A1420";
      g.font = "900 150px Impact, 'Arial Black', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.save();
      g.translate(256, 120);
      g.rotate(-0.04);
      g.fillText("KICK", 0, 0);
      g.restore();
      g.save();
      g.translate(256, 258);
      g.rotate(0.03);
      g.fillText("ME", 0, 0);
      g.restore();
      // the tape
      g.fillStyle = "rgba(214, 222, 236, 0.92)";
      g.strokeStyle = "#1A1420";
      g.lineWidth = 6;
      for (const [x, r] of [[70, -0.5], [442, 0.5]] as number[][]) {
        g.save();
        g.translate(x, 40);
        g.rotate(r);
        g.fillRect(-46, -20, 92, 40);
        g.strokeRect(-46, -20, 92, 40);
        g.restore();
      }
    }),
  }));
/** The paper sign taped to his back. `at` is its top edge (where the tape is); it hangs from there and flaps by `flap`. */
export const KickSign: React.FC<{ at: V3; flap?: number; s?: number; ry?: number }> = ({ at, flap = 0, s = 1, ry = 0 }) => (
  <group position={at} rotation={[0, ry, flap]} scale={s}>
    <mesh position={[0, -0.19, 0]} material={signMat()} castShadow>
      <planeGeometry args={[0.54, 0.38]} />
    </mesh>
  </group>
);

let GUN: { body: THREE.Material; dark: THREE.Material; tip: THREE.Material } | null = null;
const gunMats = () => (GUN ??= { body: std("#DCE2EE", 0.5, 0.1), dark: std("#3A4664", 0.5, 0.1), tip: glow("#7AE8FF", 2.2) });
/** Reed's sonic blaster: a stubby gun with a dish at the front. It points along -x; `fire` lights the emitter. */
export const SonicGun: React.FC<{ at: V3; rot?: number; fire?: number; s?: number }> = ({ at, rot = 0, fire = 0, s = 1 }) => {
  const M = gunMats();
  return (
    <group position={at} rotation={[0, 0, rot]} scale={s}>
      <mesh position={[0.02, -0.12, 0]} rotation={[0, 0, 0.2]} geometry={rbox(0.09, 0.22, 0.09, 0.02)} material={M.dark} castShadow />
      <mesh position={[-0.1, 0.02, 0]} geometry={rbox(0.44, 0.15, 0.13, 0.04)} material={M.body} castShadow />
      <mesh position={[-0.02, 0.12, 0]} geometry={rbox(0.2, 0.06, 0.07, 0.02)} material={M.dark} />
      <mesh position={[-0.42, 0.02, 0]} rotation={[0, 0, -Math.PI / 2]} material={M.body} castShadow>
        <coneGeometry args={[0.2, 0.2, 24, 1, true]} />
      </mesh>
      <mesh geometry={SPH} material={M.tip} position={[-0.38, 0.02, 0]} scale={0.05 + 0.03 * fire} />
      {fire > 0.05 ? <Flare at={[-0.5, 0.02, 0.1]} size={1.2 + 0.5 * fire} color="#7AE8FF" power={1.6} k={0.7 * fire} /> : null}
    </group>
  );
};

const RING_MATS: THREE.MeshBasicMaterial[] = [];
const TORUS = new THREE.TorusGeometry(1, 0.045, 8, 48);
/** Rings of sound running from the blaster to its target (along x), growing as they go. */
export const SoundRings: React.FC<{ from: V3; to: V3; frame: number; start: number; end: number; n?: number; period?: number }> = ({ from, to, frame, start, end, n = 5, period = 14 }) => {
  if (frame < start || frame >= end + period) return null;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const born = start + Math.floor((frame - start - (i * period) / n) / period) * period + (i * period) / n;
        if (born < start || born > end) return null;
        const u = (frame - born) / period;
        if (u < 0 || u >= 1) return null;
        const m = (RING_MATS[i] ??= new THREE.MeshBasicMaterial({ color: new THREE.Color("#8AEAFF").multiplyScalar(1.8), transparent: true, toneMapped: false, depthWrite: false }));
        m.opacity = 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7;
        const r = 0.14 + 0.62 * u;
        return <mesh key={i} geometry={TORUS} material={m} position={[from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u]} rotation={[0, Math.PI / 2, 0]} scale={[r, r, r]} />;
      })}
    </>
  );
};

const Z_MATS: THREE.MeshBasicMaterial[] = [];
let Z_TEX: THREE.Texture | null = null;
/** Z z z drifting up from a sleeper's head. */
export const Zzz: React.FC<{ at: V3; frame: number; dir?: number }> = ({ at, frame, dir = 1 }) => {
  Z_TEX ??= canvasTex(128, 128, (g) => {
    g.font = "900 120px Impact, 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 18;
    g.strokeStyle = "#0C0A12";
    g.strokeText("Z", 64, 68);
    g.fillStyle = "#FFFFFF";
    g.fillText("Z", 64, 68);
  });
  return (
    <>
      {[0, 1, 2].map((i) => {
        const p = (((frame / 30 + i / 3) % 1) + 1) % 1;
        const m = (Z_MATS[i] ??= new THREE.MeshBasicMaterial({ map: Z_TEX!, transparent: true, toneMapped: false, depthWrite: false }));
        m.opacity = Math.sin(Math.PI * p) ** 0.6;
        const s = 0.22 + 0.34 * p;
        return (
          <mesh key={i} material={m} position={[at[0] + dir * (0.3 + 0.7 * p), at[1] + 0.25 + 1.0 * p, at[2] + 0.05]} rotation={[0, 0, -dir * 0.25]} scale={[s, s, 1]} renderOrder={20}>
            <planeGeometry args={[1, 1]} />
          </mesh>
        );
      })}
    </>
  );
};
