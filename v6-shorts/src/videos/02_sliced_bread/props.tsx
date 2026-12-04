// Story props in the kit style (flat toon materials): slicing machine, loaves, sale table, toaster, BANNED notice, newspaper.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {lookToon} from '../../engine/look/look';
import {drawSign} from '../../engine/look/draw';
import type {Mats} from '../../engine/kits/grocery/store';
import {TABLE, type Bread} from './stage';
type V3 = [number, number, number];
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 20), plane = new THREE.PlaneGeometry(1, 1);
const B: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; g?: THREE.BufferGeometry}> = ({m, p, s, r, g = box}) => <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow receiveShadow />;
const pop = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const useM = () => useMemo(() => ({
  crust: lookToon({color: '#c98838'}), crumb: lookToon({color: '#f6e7c0'}), toast: lookToon({color: '#b9772e'}),
  steel: lookToon({color: '#9aa7b4'}), blade: lookToon({color: '#e4ecf2'}), body: lookToon({color: '#2f6f73'}), bodyD: lookToon({color: '#24484c'}), belt: lookToon({color: '#3a3038'}), brass: lookToon({color: '#d8a83a'}),
  cloth: lookToon({color: '#f4ecd2'}), red: lookToon({color: '#c8432a'}),
  sign: new THREE.MeshBasicMaterial({map: drawSign(['SLICED', 'BREAD'], {bg: '#f2e3c0', fg: '#b2391f'})}),
  banned: new THREE.MeshBasicMaterial({map: drawSign(['SLICED BREAD', 'BANNED'], {bg: '#c8432a', fg: '#fff6e0', border: '#fff6e0'})}),
  paper: new THREE.MeshBasicMaterial({map: drawSign(['THE DAILY NEWS', '"SLICED BREAD', 'KEEPS US SANE"'], {w: 1024, h: 768, bg: '#f1ead8', fg: '#2a2228'})}),
}), []);
type PM = ReturnType<typeof useM>;
/** loaf along x, centre p; sliced = 9 slices with crumb faces showing, fan 0..1 opens them */
export const Loaf: React.FC<{m: PM; p: V3; sliced?: boolean; n?: number; ry?: number; sc?: number}> = ({m, p, sliced, n = 9, ry = 0, sc = 1}) => (
  <group position={p} rotation={[0, ry, 0]} scale={sc}>
    {!sliced ? <><B m={m.crust} p={[0, 0.07, 0]} s={[0.36, 0.14, 0.17]} /><B m={m.crust} g={cyl} p={[0, 0.13, 0]} s={[0.17, 0.36, 0.17]} r={[0, 0, Math.PI / 2]} /></>
      : Array.from({length: n}, (_, i) => { const x = (i - (n - 1) / 2) * 0.043; return <group key={i} position={[x, 0, 0]} rotation={[0, 0, -0.12]}>
        <B m={m.crust} p={[0, 0.07, 0]} s={[0.03, 0.14, 0.17]} /><B m={m.crust} g={cyl} p={[0, 0.13, 0]} s={[0.17, 0.03, 0.17]} r={[0, 0, Math.PI / 2]} />
        <B m={m.crumb} p={[0.002, 0.075, 0]} s={[0.03, 0.12, 0.14]} /><B m={m.crumb} g={cyl} p={[0.002, 0.13, 0]} s={[0.14, 0.03, 0.14]} r={[0, 0, Math.PI / 2]} /></group>; })}
  </group>);
const Machine: React.FC<{m: PM; d: Mats; c: NonNullable<Bread['machine']>; f: number}> = ({m, d, c, f}) => {
  const k = c.broke, g = k * k, sh = c.shake, jx = Math.sin(f * 2.9) * 0.025 * sh, jz = Math.cos(f * 3.7) * 0.02 * sh, jr = Math.sin(f * 2.3) * 0.03 * sh;
  // a part that flies off when the machine breaks: direction v, lands on the floor
  const fly = (p: V3, v: V3, spin = 3): {position: V3; rotation: V3} => ({position: [p[0] + v[0] * k, Math.max(0.06, p[1] + v[1] * k - 2.2 * g * p[1]), p[2] + v[2] * k], rotation: [k * spin, k * spin * 0.7, k * spin * 0.4]});
  const bl = Math.sin(f * 1.9) * 0.05 * c.run, x = -0.75 + 1.5 * c.cut;
  return <group position={[c.p[0] + jx, 0, c.p[2] + jz]} rotation={[0, 0, jr]}>
    {[[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]].map(([lx, lz], i) => <B key={i} m={m.bodyD} p={[lx, 0.36, lz]} s={[0.08, 0.72, 0.08]} />)}
    <B m={m.body} p={[0, 0.72, 0]} s={[1.3, 0.12, 0.72]} /><B m={m.belt} p={[0, 0.79, 0]} s={[1.24, 0.03, 0.4]} /><B m={m.bodyD} p={[0, 0.3, 0]} s={[1.1, 0.05, 0.6]} />
    <group {...fly([0, 0, 0], [0.5, 0.2, 0.9], 0.5)}>
      {[-0.27, 0.27].map((z) => <B key={z} m={m.body} p={[0, 1.12, z]} s={[0.1, 0.72, 0.07]} />)}<B m={m.body} p={[0, 1.5, 0]} s={[0.16, 0.1, 0.66]} /><B m={m.brass} p={[0, 1.5, 0.34]} s={[0.2, 0.14, 0.03]} />
    </group>
    {Array.from({length: 8}, (_, i) => { const z = -0.2 + i * 0.057, o = fly([0, 1.1 + (i % 2 ? bl : -bl), z], [Math.sin(i * 2.4) * 1.1, 0.5 + (i % 3) * 0.3, 0.6 + Math.cos(i * 1.7) * 0.9], 4 + i);
      return <group key={i} {...o}><B m={m.blade} p={[0, 0, 0]} s={[0.05, 0.62, 0.008]} /></group>; })}
    <group {...fly([0.25, 0.5, 0.42], [1.3, 0.9, 1.4], 5)}><group rotation={[Math.PI / 2, f * 0.35 * c.run, 0]}><B m={m.bodyD} g={cyl} p={[0, 0, 0]} s={[0.5, 0.06, 0.5]} /><B m={m.brass} g={cyl} p={[0, 0.02, 0]} s={[0.14, 0.08, 0.14]} /><B m={m.steel} p={[0.14, 0.04, 0]} s={[0.08, 0.03, 0.05]} /></group></group>
    <group {...fly([-0.35, 0.42, 0.4], [-1.2, 0.7, 1.1], 6)}><group rotation={[Math.PI / 2, -f * 0.6 * c.run, 0]}><B m={m.steel} g={cyl} p={[0, 0, 0]} s={[0.24, 0.05, 0.24]} /><B m={m.bodyD} p={[0.07, 0.03, 0]} s={[0.05, 0.02, 0.04]} /></group></group>
    {k === 0 && (c.cut <= 0 ? <Loaf m={m} p={[-0.42, 0.8, 0]} /> : <>
      {x < 0.02 && <group position={[Math.min(x, -0.2) - 0.0, 0.8, 0]}><B m={m.crust} p={[0, 0.07, 0]} s={[Math.max(0.02, Math.min(0.36, -x * 0.5)), 0.14, 0.17]} /></group>}
      <Loaf m={m} p={[Math.max(0.3, x * 0.6 + 0.0), 0.8, 0]} sliced n={Math.max(1, Math.round(9 * Math.min(1, c.cut * 1.3)))} /></>)}
    {k > 0 && Array.from({length: 5}, (_, i) => <group key={i} {...fly([0.3, 0.85, 0], [0.4 + i * 0.25, 0.4, 0.5 + Math.sin(i * 3) * 0.6], 2 + i)}><B m={m.crumb} p={[0, 0, 0]} s={[0.03, 0.13, 0.15]} /></group>)}
    {d && null}
  </group>;
};
const Table: React.FC<{m: PM; d: Mats; c: NonNullable<Bread['table']>; f: number}> = ({m, d, c, f}) => {
  const L = pop(c.loaves), bn = pop(c.banned), off = c.noticeOff, t = pop(c.toast);
  return <group position={TABLE}>
    {[[-0.75, -0.28], [0.75, -0.28], [-0.75, 0.28], [0.75, 0.28]].map(([x, z], i) => <B key={i} m={d.woodD} p={[x, 0.39, z]} s={[0.07, 0.78, 0.07]} />)}
    <B m={d.wood} p={[0, 0.81, 0]} s={[1.7, 0.06, 0.7]} /><B m={m.cloth} p={[0, 0.845, 0]} s={[1.5, 0.012, 0.6]} /><B m={m.red} p={[0, 0.72, 0.352]} s={[1.5, 0.2, 0.012]} />
    {/* sign board on two posts behind the table */}
    {[-0.5, 0.5].map((x) => <B key={x} m={d.woodD} p={[x, 1.2, -0.3]} s={[0.05, 0.8, 0.05]} />)}
    <B m={d.woodD} p={[0, 1.55, -0.3]} s={[1.24, 0.62, 0.04]} /><B m={m.sign} g={plane} p={[0, 1.55, -0.277]} s={[1.16, 0.54, 1]} />
    {bn > 0 && off < 1 && <group position={[0.02 + off * 1.6, 1.55 - off * off * 1.5, -0.25 + off * 0.5]} rotation={[0, 0, -0.07 - off * 2.4]} scale={0.6 + 0.4 * bn + (1 - c.banned) * 0.8}><B m={m.banned} g={plane} p={[0, 0, 0]} s={[1.2, 0.6, 1]} /></group>}
    {L > 0.02 && [[-0.52, 0.02, 0.08], [-0.05, 0.12, -0.06], [-0.3, -0.16, 0.3]].map(([x, z, ry], i) => <Loaf key={i} m={m} p={[x, 0.851, z]} ry={ry} sliced sc={L} />)}
    {L > 0.02 && <Loaf m={m} p={[-0.3, 0.99, 0.02]} ry={0.05} sliced sc={L * 0.95} />}
    {/* toaster */}
    <group position={[0.58, 0.851, 0.08]}><B m={m.steel} p={[0, 0.1, 0]} s={[0.3, 0.2, 0.17]} /><B m={m.belt} p={[0, 0.2, 0]} s={[0.24, 0.012, 0.1]} /><B m={m.brass} p={[0.16, 0.12 - t * 0.04, 0.05]} s={[0.03, 0.03, 0.05]} />
      {[-0.03, 0.03].map((z, i) => <B key={z} m={m.toast} p={[i ? 0.01 : -0.01, 0.13 + t * 0.2 + (c.toast > 0 && c.toast < 1 ? 0 : Math.sin(f * 0.2 + i) * 0.004), z]} s={[0.17, 0.16, 0.022]} />)}</group>
  </group>;
};
export const BreadProps: React.FC<{d: Mats; f: number; b: Bread}> = ({d, f, b}) => {
  const m = useM();
  return <>
    {b.machine && <Machine m={m} d={d} c={b.machine} f={f} />}
    {b.table && <Table m={m} d={d} c={b.table} f={f} />}
    {b.loaf && <Loaf m={m} p={b.loaf.p} sliced={b.loaf.sliced} ry={0.3} sc={0.9} />}
    {b.paper && b.paper.k > 0 && <group position={b.paper.p} rotation={[0, 0, -0.06]} scale={pop(b.paper.k)}><B m={m.cloth} p={[0, 0, -0.01]} s={[0.94, 0.72, 0.012]} /><B m={m.paper} g={plane} p={[0, 0, 0]} s={[0.9, 0.68, 1]} /></group>}
  </>;
};
