// Solids for the checkers. The workshop (x 10..14, z -1.5..3.6) is an open room inside its building shell.
import {townSolids} from '../../engine/kits/downtown/townData';
type Box = [number, number, number, number, number, number, string];
const ws = (b: Box) => !(b[0] < 12 && b[1] > 12 && b[4] < 3 && b[6].startsWith('bldg'));
const STORY: Box[] = [[12.35, 13.65, 0, 1.5, -0.6, 0.2, 'slicing machine'], [1.55, 3.25, 0, 1.0, 5.75, 6.45, 'bread table'], [10.25, 12.55, 0, 0.95, -1.46, -0.74, 'workbench']];
export const SOLIDS: Box[] = [...townSolids().filter(ws)];
export const LOGIC_SOLIDS: Box[] = [...townSolids().filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')).filter(ws), ...STORY];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [];
