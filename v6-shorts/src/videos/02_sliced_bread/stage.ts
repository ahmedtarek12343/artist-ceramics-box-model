// Sliced bread (Otto Rohwedder, 1928): who / what is where per frame.
import {TOTAL, shotAt, W, cl, type V3} from '../../engine/core/clock';
import {autoGaze, pathAt, carOn} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
export {TOTAL, shotAt};
/** story props state (drawn by props.tsx) */
export type Bread = {
  machine?: {p: V3; run: number; cut: number; shake: number; broke: number};   // cut 0..1 loaf through the blades, broke 0..1 parts fly
  table?: {loaves: number; banned: number; toast: number; noticeOff: number};  // loaves 0..1 pop-in, banned 0..1 notice slam, toast 0..1 pop
  loaf?: {p: V3; sliced: boolean};                                             // a loaf carried next to a hand
  paper?: {p: V3; k: number};                                                  // newspaper pop 0..1
};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number; bread: Bread};
export const MACHINE: V3 = [13.0, 0, -0.2], TABLE: V3 = [2.4, 0, 6.1];
const BAKERS: [PersonP['who'], V3][] = [['man', [-9.2, 0, 6.3]], ['rancher', [-8.3, 0, 6.7]], ['shopper2', [-7.4, 0, 6.3]]];
export function stage(f: number): Stage {
  const s = shotAt(f), lf = s.lf, P: PersonP[] = [], K: CarP[] = [], Mt: MeterP[] = [], B: Bread = {};
  K.push({p: [9.4, 0, 9.45], ry: Math.PI, col: '#2f4f6a'}, {p: [-12.5, 0, 9.45], ry: Math.PI, col: '#a8443a'});
  const up = (w: string, d = 12) => cl((lf - W(s.name, w)) / d);
  switch (s.name) {
    case 'hook': {
      P.push({who: 'magee', p: [11.9, 0, 0.3], ...seq(lf, [[0, 'present', 'proud'], [W('hook', 'ruin'), 'idle', 'smirk'], [W('hook', 'Cut'), 'point', 'grin']]), dir: 1, gaze: [13, 1, -0.2]});
      B.machine = {p: MACHINE, run: 1, cut: cl((lf - W('hook', 'Cut')) / 45), shake: 0, broke: 0}; break; }
    case 'otto':
      P.push({who: 'magee', p: [11.9, 0, 0.3], ...seq(lf, [[0, 'wave', 'happy'], [W('otto', "wasn't"), 'shrug', 'smirk'], [W('otto', 'jeweler'), 'proud', 'proud']]), gaze: 'cam'});
      B.machine = {p: MACHINE, run: 1, cut: 1, shake: 0, broke: 0}; break;
    case 'laugh': {
      const q1 = W('laugh', 'Sliced'), q2 = W('laugh', 'Nobody');
      P.push({who: 'magee', p: [-5.7, 0, 6.7], ...seq(lf, [[0, 'present', 'happy'], [q1, 'idle', 'worried'], [q2, 'slump', 'sad']]), dir: -1});
      B.loaf = {p: [-6.25, 1.02, 6.75], sliced: true};
      P.push({who: 'man', p: BAKERS[0][1], ...seq(lf, [[0, 'cross', 'smug'], [12, 'point', 'grin']]), talk: lf >= q1 && lf < q2 - 8, dir: 1});
      P.push({who: 'rancher', p: BAKERS[1][1], ...seq(lf, [[0, 'idle', 'smirk'], [14, 'cheer', 'grin']]), dir: 1});
      P.push({who: 'shopper2', p: BAKERS[2][1], ...seq(lf, [[0, 'cross', 'smug'], [q2, 'point', 'grin']]), talk: lf >= q2, dir: 1}); break; }
    case 'doors': {
      const [x, z] = pathAt([[0, -5.7, 6.7], [s.len, -1.6, 7.0]], lf);
      P.push({who: 'magee', p: [x, 0, z], act: 'tiredWalk', expr: 'sad', dir: 1});
      B.loaf = {p: [x + 0.42, 0.95, z + 0.05], sliced: true};
      for (const [who, p] of BAKERS) P.push({who, p, act: 'cross', expr: 'smug', dir: 1}); break; }
    case 'frank': {
      const y = W('frank', 'yes');
      P.push({who: 'magee', p: [-0.9, 0, 7.0], ...seq(lf, [[0, 'tired', 'sad'], [y, 'idle', 'surprised'], [W('frank', 'Frank'), 'cheer', 'happy']]), dir: 1});
      B.loaf = {p: [-0.48, 0.95, 7.05], sliced: true};
      P.push({who: 'goldman', p: [0.7, 0, 6.3], ...seq(lf, [[0, 'wave', 'happy'], [W('frank', 'Frank'), 'present', 'proud']]), dir: -1}); break; }
    case 'shelf': {
      B.table = {loaves: up('first', 14), banned: 0, toast: 0, noticeOff: 0};
      P.push({who: 'goldman', p: [0.8, 0, 6.4], ...seq(lf, [[0, 'idle', 'happy'], [W('shelf', 'first'), 'present', 'proud']]), dir: 1});
      P.push({who: 'magee', p: [4.1, 0, 6.6], ...seq(lf, [[0, 'idle', 'happy'], [W('shelf', 'shelf'), 'cheer', 'grin']]), dir: -1}); break; }
    case 'broke': {
      const a = W('broke', 'shook'), b = W('broke', 'pieces');
      P.push({who: 'magee', p: [11.9, 0, 0.3], ...seq(lf, [[0, 'idle', 'worried'], [a, 'idle', 'shock'], [b + 12, 'slump', 'sad']]), dir: 1, gaze: [13, 0.8, -0.2]});
      B.machine = {p: MACHINE, run: lf < b ? 1 : 0, cut: 1, shake: cl((lf - a) / 20) * (lf < b ? 1 : 0), broke: cl((lf - b) / 26)}; break; }
    case 'harder':
      BAKERS.forEach(([who, p], i) => P.push({who, p, ...seq(lf, [[0, i === 1 ? 'point' : 'cheer', 'grin'], [30 + i * 6, i === 1 ? 'cheer' : 'point', 'grin']]), talk: true, dir: 1})); break;
    case 'love': {
      const t = W('love', 'Toast'), c = W('love', 'Sandwiches');
      B.table = {loaves: 1, banned: 0, toast: cl((lf - t) / 8), noticeOff: 0};
      P.push({who: 'woman', p: [0.8, 0, 6.5], ...seq(lf, [[0, 'point', 'happy'], [t, 'cheer', 'grin']]), dir: 1});
      P.push({who: 'grandma', p: [-0.4, 0, 6.2], ...seq(lf, [[0, 'idle', 'happy'], [t + 10, 'cheer', 'happy']]), dir: 1});
      P.push({who: 'kid', p: [4.0, 0, 6.6], ...seq(lf, [[0, 'idle', 'happy'], [c, 'bounce', 'grin']]), dir: -1});
      B.loaf = {p: [3.7, 0.72, 6.65], sliced: true};
      P.push({who: 'youngwoman', p: [4.8, 0, 7.2], ...seq(lf, [[0, 'idle', 'happy'], [c + 8, 'cheer', 'grin']]), dir: -1}); break; }
    case 'america': {
      B.table = {loaves: 1, banned: 0, toast: 0, noticeOff: 0};
      const walk = (who: PersonP['who'], x0: number, x1: number, z: number) => { const [x, zz] = pathAt([[0, x0, z], [s.len, x1, z]], lf); B; P.push({who, p: [x, 0, zz], act: 'walk', expr: 'happy', dir: x1 > x0 ? 1 : -1}); };
      walk('woman', -3.2, -0.6, 7.3); walk('youngman', 6.4, 4.2, 7.5); walk('grandma', -7.5, -6.0, 6.6);
      P.push({who: 'goldman', p: [0.8, 0, 6.4], act: 'wave', expr: 'happy', dir: 1}); P.push({who: 'kid', p: [3.9, 0, 6.8], act: 'bounce', expr: 'grin', dir: -1});
      P.push({who: 'youngwoman', p: [-9.5, 0, 6.9], act: 'cheer', expr: 'happy', dir: 1}); P.push({who: 'shopper', p: [7.6, 0, 6.6], act: 'wave', expr: 'happy', dir: -1});
      K.push(carOn([[0, -16, 11.7], [s.len, 6, 11.7]], lf, '#c8a03a', 0)); break; }
    case 'ban': {
      const b = W('ban', 'banned');
      B.table = {loaves: 1 - cl((lf - b - 4) / 10), banned: cl((lf - b) / 7), toast: 0, noticeOff: 0};
      P.push({who: 'preacher', p: [0.7, 0, 6.5], ...seq(lf, [[0, 'idle', 'angry'], [b - 6, 'point', 'angry'], [W('ban', 'save'), 'cross', 'smug']]), dir: 1});
      P.push({who: 'cop', p: [4.1, 0, 6.6], ...seq(lf, [[0, 'idle', 'angry'], [b + 6, 'cross', 'angry']]), dir: -1});
      P.push({who: 'goldman', p: [-0.6, 0, 7.2], ...seq(lf, [[0, 'idle', 'worried'], [b, 'slump', 'shock']]), dir: 1}); break; }
    case 'letter': {
      const n = W('letter', 'newspaper');
      B.table = {loaves: 0, banned: 1, toast: 0, noticeOff: 0};
      P.push({who: 'shopper', p: [-1.2, 0, 7.2], ...seq(lf, [[0, 'flex', 'rage'], [W('letter', 'One'), 'point', 'angry'], [n, 'present', 'angry']]), talk: lf > W('letter', 'One'), gaze: 'cam'});
      B.paper = {p: [-0.1, 1.55, 7.2], k: cl((lf - n) / 8)};
      P.push({who: 'woman', p: [-2.6, 0, 6.6], ...seq(lf, [[0, 'cross', 'angry'], [40, 'flex', 'rage']]), dir: 1});
      P.push({who: 'grandma', p: [-3.5, 0, 7.1], ...seq(lf, [[0, 'cross', 'angry'], [60, 'point', 'angry']]), dir: 1}); break; }
    case 'lift': {
      const l = W('lift', 'lasted');
      B.table = {loaves: cl((lf - l - 8) / 10), banned: 1, toast: 0, noticeOff: cl((lf - l) / 14)};
      P.push({who: 'shopper', p: [0.7, 0, 6.6], ...seq(lf, [[0, 'idle', 'angry'], [l, 'cheer', 'grin']]), dir: 1});
      P.push({who: 'woman', p: [-0.1, 0, 7.2], ...seq(lf, [[0, 'idle', 'angry'], [l + 5, 'cheer', 'happy']]), dir: 1});
      P.push({who: 'kid', p: [4.0, 0, 6.6], ...seq(lf, [[0, 'idle', 'sad'], [l + 3, 'bounce', 'grin']]), dir: -1});
      P.push({who: 'grandma', p: [4.8, 0, 7.2], ...seq(lf, [[0, 'idle', 'sad'], [l + 8, 'cheer', 'happy']]), dir: -1}); break; }
    case 'end': {
      B.table = {loaves: 1, banned: 0, toast: 0, noticeOff: 1};
      P.push({who: 'magee', p: [0.6, 0, 7.0], ...seq(lf, [[0, 'present', 'happy'], [W('end', 'best'), 'proud', 'proud'], [W('end', 'stupid'), 'wink', 'wink']]), gaze: 'cam'});
      B.loaf = {p: [1.05, 1.0, 7.05], sliced: true}; break; }
  }
  autoGaze(P, Mt);
  return {people: P, carts: [], extra: [], cars: K, meters: Mt, things: {}, clock: 9 + f / 30 / 120, nStoryCars: 2, bread: B};
}
