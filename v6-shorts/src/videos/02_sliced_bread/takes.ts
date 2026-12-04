// Camera: one continuous take per beat; cuts only at place / time changes.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
export const PROPS: Props = {
  machine: [[13.0, 0.8, -0.2], 0.7], blades: [[13.0, 1.05, -0.2], 0.42],
  table: [[2.4, 0.95, 6.1], 0.95], loaves: [[2.4, 0.98, 6.2], 0.5], toaster: [[3.0, 1.0, 6.2], 0.3], sign: [[2.4, 1.55, 5.8], 0.55],
  paper: [[-0.1, 1.55, 7.2], 0.5],
};
const BK = ['man', 'rancher', 'shopper2'];
export const TAKES: Take[] = [
  {name: 'hook', why: 'workshop: inventor + machine, push in to the blades on "ruin bread"', keys: [
    K(R.hook, 'pos:12.5,1.0,0,0.8', 'MCU', -4, 5, 64, {push: 1.05}),
    K(T('hook', 'ruin'), 'prop:blades', 'MCU', 6, 8, 46, {move: 'dolly', lead: 0.3, dur: 0.9, push: 1.1})]},
  {name: 'otto', why: 'same room: travel back to Otto', keys: [K(R.otto, 'magee', 'MS', -4, 4, 50, {push: 1.07})]},
  {name: 'laugh', why: 'cut to the street: three bakers laugh at him', keys: [
    K(R.laugh, [...BK, 'magee'], 'FS', 8, 7, 44, {push: 1.04}),
    K(T('laugh', 'Sliced'), BK, 'MS', -12, 4, 40, {move: 'arc', lead: 0.25, dur: 0.7, push: 1.05})]},
  {name: 'doors', why: 'follow Otto walking away', keys: [K(R.doors, 'magee', 'FS', 24, 8, 44, {push: 1.04})]},
  {name: 'frank', why: 'Frank says yes', keys: [
    K(R.frank, ['magee', 'goldman'], 'FS', -14, 7, 44, {push: 1.03}),
    K(T('frank', 'Frank'), 'goldman', 'MS', -8, 4, 40, {move: 'arc', lead: 0.3, dur: 0.8, push: 1.05})]},
  {name: 'shelf', why: 'first sliced loaves', keys: [
    K(R.shelf, ['goldman', 'prop:table'], 'FS', 12, 9, 42, {push: 1.04}),
    K(T('shelf', 'sliced'), 'prop:loaves', 'MCU', 6, 14, 38, {move: 'dolly', lead: 0.3, dur: 0.8, push: 1.08})]},
  {name: 'broke', why: 'machine shakes apart', keys: [
    K(R.broke, 'pos:12.5,1.0,0,0.8', 'MCU', -4, 5, 64, {push: 1.04}),
    K(T('broke', 'six'), 'magee', 'MS', -4, 3, 50, {move: 'arc', lead: 0.2, dur: 0.6, push: 1.05})]},
  {name: 'harder', why: 'cut: bakers laugh harder', keys: [K(R.harder, BK, 'MS', -18, 5, 48, {push: 1.07})]},
  {name: 'love', why: 'customers love it', keys: [
    K(R.love, ['woman', 'prop:table', 'kid'], 'FS', -8, 9, 44, {push: 1.03}),
    K(T('love', 'Toast'), 'prop:toaster', 'MCU', -6, 10, 38, {move: 'dolly', lead: 0.25, dur: 0.6, push: 1.06}),
    K(T('love', 'Sandwiches'), 'kid', 'MS', 14, 4, 40, {move: 'arc', lead: 0.2, dur: 0.7, push: 1.05})]},
  {name: 'america', why: 'wide: the whole street', keys: [K(R.america, 'pos:1,1.2,7,2.0', 'FS', 24, 12, 52, {push: 1.08})]},
  {name: 'ban', why: 'the ban', keys: [
    K(R.ban, ['preacher', 'prop:table', 'cop'], 'FS', -10, 7, 44, {push: 1.03}),
    K(T('ban', 'banned'), 'prop:sign', 'MCU', 6, 4, 38, {move: 'dolly', lead: 0.25, dur: 0.6, push: 1.06}),
    K(T('ban', 'save'), ['preacher', 'cop'], 'FS', 10, 5, 42, {move: 'pullpush', dur: 0.8, push: 1.04})]},
  {name: 'letter', why: 'furious housewives', keys: [
    K(R.letter, ['shopper', 'woman', 'grandma'], 'FS', -12, 5, 42, {push: 1.04}),
    K(T('letter', 'newspaper'), ['shopper', 'prop:paper'], 'MS', 6, 3, 38, {move: 'arc', lead: 0.3, dur: 0.7, push: 1.06})]},
  {name: 'lift', why: 'ban lifted', keys: [K(R.lift, ['shopper', 'prop:table', 'kid'], 'FS', 10, 8, 44, {push: 1.05})]},
  {name: 'end', why: 'Otto, loaf, wink', keys: [
    K(R.end, 'magee', 'MS', -10, 4, 40, {push: 1.04}),
    K(T('end', 'best'), 'magee', 'MCU', 6, 3, 38, {move: 'arc', lead: 0.3, dur: 0.8, push: 1.08})]},
];
export const KICKS: Kick[] = [{t: T('broke', 'pieces'), a: 0.5, z: 0.04}, {t: T('ban', 'banned'), a: 0.5, z: 0.04}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
