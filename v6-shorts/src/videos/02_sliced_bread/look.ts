// Light story: day street, lamp-lit workshop for the machine beats, golden hour for the ban.
import type {Tod} from '../../engine/look/look';
import {SHOT_REAL as R} from './timeline';
export const TOD: [number, Tod][] = [[0, 'workshop'], [R.laugh, 'day'], [R.broke, 'workshop'], [R.harder, 'day'], [R.ban, 'golden'], [R.end, 'day']];
export const INTERIOR = {shots: ['hook', 'otto', 'broke'], centre: [12, 0.9] as [number, number], pool: [12.4, 0, 0.6] as [number, number, number],
  lamp: [11.7, 2.3, -0.4] as [number, number, number], lampPt: [11.7, 2.25, -0.4] as [number, number, number], cool: [12, 2.2, 3.0] as [number, number, number], warm: [12, 2.7, 0.6] as [number, number, number]};
export const MOOD = (_f: number) => 0;
