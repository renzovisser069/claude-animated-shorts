// Timeline of "The City That Couldn't Stop Dancing". Every cut, reaction and camera punch is tied to a spoken word:
// words.json (Whisper word timings of the final voice) and lines.json (each line's span) drive the cue() table.
// Grammar for this short: a new framing every 1-2 s, whip pans between scenes (fast yaw + motion blur), crash zooms
// and flip kicks on the punch words, continuous camera motion inside every shot (no static hold).
import WORDS from "./words.json";
import LINES from "./lines.json";
import { V3, SQ, STAGE, STAGE_H, FOUNTAIN, SIGN, TROFFEA_DOOR, BENCH, CHAPEL, HILL, HILL_H } from "./places";

export const FPS = 30;
export const D0 = 0;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };

// ---------------- cues ----------------
type W = { word: string; start: number; end: number };
const WS = (WORDS as W[]).map((w) => ({ ...w, key: w.word.toLowerCase().replace(/[^a-z0-9]/g, "") }));
const LS = LINES as { line: number; start: number; end: number; emotion: string }[];
const LEAD = 2; // reactions land 0-3 frames before the word
export const lineStart = (li: number) => Math.round(LS[li].start * FPS);
export const lineEnd = (li: number) => Math.round(LS[li].end * FPS);
/** frame of the n-th spoken occurrence of `word` (minus the reaction lead); falls back to a prefix match */
export const cue = (word: string, n = 0): number => {
  const k = word.toLowerCase().replace(/[^a-z0-9]/g, "");
  let hits = WS.filter((w) => w.key === k);
  if (hits.length <= n) hits = WS.filter((w) => w.key.startsWith(k.slice(0, 4)) || k.startsWith(w.key.slice(0, 4)) && w.key.length > 3);
  const h = hits[Math.min(n, hits.length - 1)];
  if (!h) throw new Error(`cue word not found: ${word}`);
  return Math.max(0, Math.round(h.start * FPS) - LEAD);
};
export const TOTAL = lineEnd(LS.length - 1) + 24;

// ---------------- Troffea's path (pure function of time; cast + camera share it) ----------------
export const troffeaPos = (t: number): V3 => {
  const tStep = cue("steps") / FPS, tDance = cue("dance", 0) / FPS, z0 = TROFFEA_DOOR[2];
  if (t < tStep) return [TROFFEA_DOOR[0] - 0.4, 0, z0];
  if (t < tDance) { const u = smooth((t - tStep) / Math.max(0.4, tDance - tStep)); return [TROFFEA_DOOR[0] - 0.4 + 2.8 * u, 0, z0 + 0.3 * u]; }
  return [-2.6 + 0.6 * Math.sin((t - tDance) * 0.9), 0, z0 + 0.3 + 0.45 * (t - tDance)];
};
export const hillY = (x: number, z: number) => HILL_H * Math.sqrt(Math.max(0, 1 - (Math.hypot(x - HILL[0], z - HILL[2]) / 95) ** 2)) - 0.5;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Scene = "hook" | "doctor" | "lane" | "feet" | "neighbours" | "days" | "week" | "month" | "diagnosis" | "cure" | "council" | "band" | "free"
  | "worse" | "panic" | "stress" | "yawn" | "shrine" | "shoes" | "stopped" | "finale";
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Rig = (f: number, u: number) => Partial<Cam> & { pos: V3; look: V3 };
export type ShotDef = { id: number; a: number; b: number; light: Light; scene: Scene; rig: Rig; dof: { cInf: number; focus?: (f: number) => V3 };
  sunAz?: number; sunEl?: number; stage?: boolean; stageBuild?: number; bunting?: boolean; board?: number; whipIn?: number; punch?: number };

const lerp3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** a continuous move from framing A to framing B across the whole shot (eased), optional fov + roll ramps */
const move = (pA: V3, lA: V3, pB: V3, lB: V3, fovA = 40, fovB = fovA, rollA = 0, rollB = rollA): Rig => (_f, u) => {
  const k = glide(u * 0.85 + 0.15 * u * u);
  return { pos: lerp3(pA, pB, k), look: lerp3(lA, lB, k), fov: fovA + (fovB - fovA) * k, roll: rollA + (rollB - rollA) * k };
};
/** an orbit round a point (radius r, height y, from angle a0 to a1, degrees; 0 = from -z) */
const orbit = (c: V3, r: number, y: number, a0: number, a1: number, lookY: number, fov = 40, roll = 0): Rig => (_f, u) => {
  const a = ((a0 + (a1 - a0) * glide(u)) * Math.PI) / 180;
  return { pos: [c[0] + Math.sin(a) * r, y, c[2] - Math.cos(a) * r], look: [c[0], lookY, c[2]], fov, roll };
};
const tpAt = (f: number) => troffeaPos(f / FPS);
const follow = (off: V3, lookOff: V3, fov = 40, roll = 0, offB?: V3): Rig => (f, u) => {
  const p = tpAt(f), o = offB ? lerp3(off, offB, glide(u)) : off;
  return { pos: add(p, o), look: add(p, lookOff), fov, roll };
};

const L = lineStart, E = lineEnd;
const C = cue;
const docBase: V3 = [FOUNTAIN[0] + 4, 0, FOUNTAIN[2] + 3.5];
const stTop = STAGE_H;
const shoeSpot: V3 = [CHAPEL[0] - 0.3, hillY(CHAPEL[0] - 0.3, CHAPEL[2] - 5.2), CHAPEL[2] - 5.2];
const z5 = TROFFEA_DOOR[2] + 5;

type Pre = Omit<ShotDef, "id" | "b">;
const PRE: Pre[] = [
  // 0 hook: crane down into the packed square, then into the madness, then the punch on "stop"
  { a: 0, light: "day", scene: "hook", bunting: true, rig: move([5, 13, -38], [0, 0.5, -6], [2.5, 5, -28], [0, 1.4, -12], 46, 42, 0, -0.04), dof: { cInf: 0 } },
  { a: C("dancing", 0), light: "day", scene: "hook", bunting: true, whipIn: 1, rig: orbit([0.2, 0, -14.2], 3.6, 1.5, -40, 30, 1.5, 40, 0.04), dof: { cInf: 12, focus: () => [0.2, 1.6, -14.2] } },
  { a: C("stop"), light: "day", scene: "hook", bunting: true, punch: 1, rig: move([0.5, 1.9, -16.4], [0.2, 1.95, -14.2], [0.35, 1.95, -15.6], [0.2, 1.95, -14.2], 34, 30, 0.06, -0.04), dof: { cInf: 15, focus: () => [0.2, 1.95, -14.2] } },
  // 1 the doctors' cure
  { a: L(1), light: "day", scene: "doctor", whipIn: 1, rig: move(add(docBase, [-0.9, 1.0, -3.2]), add(docBase, [0, 1.9, 0]), add(docBase, [-0.5, 1.15, -2.4]), add(docBase, [0, 1.95, 0]), 40, 36, -0.05, 0.03), dof: { cInf: 13, focus: () => add(docBase, [0, 1.9, 0]) } },
  { a: C("More", 0), light: "day", scene: "doctor", punch: 1, rig: move(add(docBase, [1.2, 1.8, -5.5]), add(docBase, [0.6, 1.3, 2]), add(docBase, [2.5, 2.6, -8.5]), add(docBase, [0.8, 1.2, 3]), 44, 46, 0.05, -0.03), dof: { cInf: 6 } },
  // 2 whisper: a quiet July morning in the lane; her door; she starts to dance
  { a: L(2), light: "day", scene: "lane", rig: move([1.5, 9, -104], [0, 12, 40], [1.0, 3.5, -86], [-1, 6, 0], 40, 40), dof: { cInf: 0 } },
  { a: C("woman"), light: "day", scene: "lane", rig: move([1.8, 1.65, -57.8], [-5.2, 1.3, -62], [1.3, 1.6, -58.6], [-4.6, 1.3, -62], 40, 38), dof: { cInf: 9, focus: () => [-5.6, 1.5, -62] } },
  { a: C("starts"), light: "day", scene: "lane", rig: follow([2.4, 1.5, 3.2], [0, 1.3, 0], 38, 0.03, [1.6, 1.45, 2.4]), dof: { cInf: 11, focus: (f) => add(tpAt(f), [0, 1.5, 0]) } },
  // 3 fear: her feet; her eerie face; following her up the lane
  { a: L(3), light: "day", scene: "feet", whipIn: 1, rig: follow([2.1, 0.45, 3.4], [0, 0.4, 0], 36, -0.06, [1.6, 0.4, 2.9]), dof: { cInf: 14, focus: (f) => add(tpAt(f), [0, 0.3, 0]) } },
  { a: C("reason"), light: "day", scene: "feet", punch: 1, rig: follow([0.55, 1.95, 1.95], [0, 1.9, 0], 34, 0.09, [0.4, 1.92, 1.6]), dof: { cInf: 15, focus: (f) => add(tpAt(f), [0, 1.9, 0]) } },
  { a: C("keeps"), light: "day", scene: "feet", rig: follow([1.6, 2.3, 7.5], [0, 1.3, 0], 42, -0.03, [2.2, 3.2, 11]), dof: { cInf: 6, focus: (f) => add(tpAt(f), [0, 1.4, 0]) } },
  // 4 the neighbours stare, then laugh
  { a: L(4), light: "day", scene: "neighbours", whipIn: 1, rig: (f, u) => { const p = tpAt(f); return { pos: add(p, [-1.0 + 0.5 * u, 1.7, -3.0]), look: add(p, [6, 1.6, 1.6]), fov: 44 }; }, dof: { cInf: 6 } },
  { a: C("Some", 0), light: "day", scene: "neighbours", punch: 1, rig: (f, u) => { const p = tpAt(f); return { pos: add(p, [1.5, 1.75, -1.6 + 0.6 * u]), look: add(p, [7.2, 1.7, -3]), fov: 38, roll: 0.05 }; }, dof: { cInf: 10, focus: (f) => add(tpAt(f), [7.1, 1.7, -3]) } },
  // 5 days pass: golden, day, golden (same framing, three lights)
  { a: L(5), light: "golden", scene: "days", rig: move([0.5, 1.7, z5 + 4.2], [-1.6, 1.5, z5], [0.2, 1.7, z5 + 3.6], [-1.6, 1.5, z5], 40, 38), dof: { cInf: 10, focus: () => [-1.6, 1.6, z5] } },
  { a: Math.round(L(5) + (E(5) - L(5)) / 3), light: "day", scene: "days", rig: move([-3.0, 1.6, z5 + 3.8], [-1.6, 1.5, z5], [-2.8, 1.6, z5 + 3.2], [-1.6, 1.5, z5], 40, 36, 0.04), dof: { cInf: 10, focus: () => [-1.6, 1.6, z5] } },
  { a: Math.round(L(5) + (2 * (E(5) - L(5))) / 3), light: "golden", scene: "days", punch: 1, rig: move([-1.4, 1.85, z5 + 2.6], [-1.6, 1.8, z5], [-1.5, 1.85, z5 + 2.0], [-1.6, 1.85, z5], 36, 32, -0.06), dof: { cInf: 14, focus: () => [-1.6, 1.85, z5] } },
  // 6 a week: thirty-four behind her (fast pull-back reveal)
  { a: L(6), light: "day", scene: "week", whipIn: 1, rig: move([-0.6, 1.7, z5 + 3.0], [-1.6, 1.5, z5], [0.6, 6.0, z5 + 16], [-0.8, 0.8, z5 - 7], 40, 46, 0.03, -0.02), dof: { cInf: 0 } },
  // 7 a month: four hundred; crane up and roll over the square
  { a: L(7), light: "day", scene: "month", punch: 1, rig: move([0, 3.5, -30], [0, 1.0, -6], [8, 30, -46], [0, 0, 0], 44, 48, -0.05, 0.05), dof: { cInf: 0 } },
  // 8 the diagnosis; crash zoom on "hot blood"
  { a: L(8), light: "day", scene: "diagnosis", whipIn: 1, rig: move(add(docBase, [0.4, 1.4, -6.5]), add(docBase, [0, 1.7, 0]), add(docBase, [0.1, 1.55, -4.8]), add(docBase, [0, 1.8, 0]), 40, 38), dof: { cInf: 9, focus: () => add(docBase, [0, 1.8, -0.3]) } },
  { a: C("hot", 0), light: "day", scene: "diagnosis", punch: 1, rig: move(add(docBase, [0, 2.0, -2.6]), add(docBase, [-0.05, 2.0, -0.3]), add(docBase, [0, 2.02, -2.0]), add(docBase, [-0.05, 2.0, -0.3]), 32, 26, 0.07, -0.05), dof: { cInf: 16, focus: () => add(docBase, [-0.05, 2.0, -0.3]) } },
  // 9 the cure: the doctors dance it out (orbit)
  { a: L(9), light: "day", scene: "cure", whipIn: 1, rig: orbit(docBase, 5.5, 1.8, -50, 20, 1.4, 42, 0.04), dof: { cInf: 7, focus: () => add(docBase, [0, 1.5, 0]) } },
  // 10 the council: decree, the stage goes up, the band marches in
  { a: L(10), light: "day", scene: "council", bunting: true, rig: move([STAGE[0] + 4.4, 1.6, STAGE[2] - 9.4], [STAGE[0] + 3.2, 1.8, STAGE[2] - 6.2], [STAGE[0] + 4.0, 1.7, STAGE[2] - 8.9], [STAGE[0] + 3.2, 1.85, STAGE[2] - 6.2], 38, 36), dof: { cInf: 12, focus: () => [STAGE[0] + 3.2, 1.85, STAGE[2] - 6.2] } },
  { a: C("halls", 0), light: "day", scene: "council", bunting: true, whipIn: 1, rig: move([STAGE[0] - 4, 2.4, STAGE[2] - 16], [STAGE[0] + 2.5, 1.5, STAGE[2] - 6], [STAGE[0] - 2.5, 2.0, STAGE[2] - 14], [STAGE[0] + 2.8, 1.6, STAGE[2] - 6], 42, 40, 0.03), dof: { cInf: 4 } },
  { a: C("stage", 0), light: "day", scene: "council", bunting: true, stage: true, stageBuild: C("stage", 0), punch: 1, rig: move([STAGE[0] + 2.5, 3.6, STAGE[2] - 15], [STAGE[0], 1.0, STAGE[2]], [STAGE[0] + 1.5, 2.8, STAGE[2] - 13.5], [STAGE[0], 1.2, STAGE[2]], 44, 42), dof: { cInf: 0 } },
  { a: C("band", 0), light: "day", scene: "council", bunting: true, stage: true, rig: move([STAGE[0] - 3.5, 1.5, STAGE[2] - 9.8], [STAGE[0] - 5.5, 1.4, STAGE[2] - 4], [STAGE[0] - 2.6, 1.55, STAGE[2] - 9.2], [STAGE[0] - 4.0, 1.45, STAGE[2] - 4], 42, 40, 0.04), dof: { cInf: 8, focus: () => [STAGE[0] - 4.5, 1.5, STAGE[2] - 4.2] } },
  // 11 pipers! drummers! professional dancers!
  { a: L(11), light: "day", scene: "band", bunting: true, stage: true, whipIn: 1, punch: 1, rig: move([STAGE[0] - 2.2, stTop + 1.9, STAGE[2] - 2.6], [STAGE[0] - 2.6, stTop + 1.8, STAGE[2] + 0.6], [STAGE[0] - 2.4, stTop + 1.9, STAGE[2] - 2.0], [STAGE[0] - 2.6, stTop + 1.85, STAGE[2] + 0.6], 36, 32, -0.06), dof: { cInf: 14, focus: () => [STAGE[0] - 2.6, stTop + 1.8, STAGE[2] + 0.6] } },
  { a: C("Drummers", 0), light: "day", scene: "band", bunting: true, stage: true, whipIn: 1, punch: 1, rig: move([STAGE[0] + 3.0, stTop + 1.6, STAGE[2] - 2.4], [STAGE[0] + 2.6, stTop + 1.5, STAGE[2] + 0.8], [STAGE[0] + 2.8, stTop + 1.6, STAGE[2] - 1.8], [STAGE[0] + 2.6, stTop + 1.55, STAGE[2] + 0.8], 36, 32, 0.06), dof: { cInf: 14, focus: () => [STAGE[0] + 2.6, stTop + 1.6, STAGE[2] + 0.8] } },
  { a: C("professional", 0), light: "day", scene: "band", bunting: true, stage: true, whipIn: 1, rig: orbit([STAGE[0], stTop, STAGE[2] - 0.6], 9, 3.2, -30, 25, 1.6, 44, 0.03), dof: { cInf: 5, focus: () => [STAGE[0], stTop + 1.2, STAGE[2] - 0.6] } },
  // 12 luckily, the music was free!
  { a: L(12), light: "day", scene: "free", bunting: true, stage: true, punch: 1, rig: move([STAGE[0] + 3.7, 1.6, STAGE[2] - 9.6], [STAGE[0] + 3.2, 1.9, STAGE[2] - 6.2], [STAGE[0] + 3.5, 1.5, STAGE[2] - 8.9], [STAGE[0] + 3.2, 2.0, STAGE[2] - 6.2], 38, 34, 0.05, -0.05), dof: { cInf: 12, focus: () => [STAGE[0] + 3.2, 1.9, STAGE[2] - 6.2] } },
  { a: C("free", 0), light: "day", scene: "free", bunting: true, stage: true, whipIn: 1, rig: orbit([STAGE[0] + 1, 0, STAGE[2] - 10], 8, 2.6, 160, 200, 1.3, 46, -0.04), dof: { cInf: 0 } },
  // 13 unluckily, it made everything worse (slow sad pull-back)
  { a: L(13), light: "day", scene: "worse", bunting: true, stage: true, rig: move([0, 1.6, -18.5], [0, 0.9, -11], [0, 4.2, -25], [0, 0.6, -10], 40, 44, -0.04, -0.06), dof: { cInf: 6, focus: () => [0, 1, -12] } },
  // 14 more joined; panic; banned!
  { a: L(14), light: "day", scene: "panic", bunting: true, stage: true, whipIn: 1, rig: move([-8, 2.6, -24], [-2, 1.2, -6], [-4, 2.2, -20], [-1, 1.3, -6], 44, 42), dof: { cInf: 0 } },
  { a: C("panicked", 0), light: "day", scene: "panic", bunting: true, stage: true, punch: 1, rig: move([SIGN[0] - 1.2, 1.85, SIGN[2] - 4.4], [SIGN[0] - 1.5, 1.9, SIGN[2] - 1.2], [SIGN[0] - 1.35, 1.9, SIGN[2] - 3.6], [SIGN[0] - 1.5, 1.95, SIGN[2] - 1.2], 34, 30, 0.08, -0.06), dof: { cInf: 14, focus: () => [SIGN[0] - 1.5, 1.9, SIGN[2] - 1.2] } },
  { a: C("banned", 0), light: "day", scene: "panic", bunting: true, stage: true, board: C("banned", 0), punch: 1, rig: move([SIGN[0] - 2.2, 2.1, SIGN[2] - 8.2], [SIGN[0] - 1.0, 1.7, SIGN[2]], [SIGN[0] - 1.8, 2.0, SIGN[2] - 7.2], [SIGN[0] - 0.9, 1.75, SIGN[2]], 44, 42, -0.03), dof: { cInf: 4 } },
  // 15 stress, famine, fear (sad, slow)
  { a: L(15), light: "day", scene: "stress", sunAz: 140, rig: move([-0.6, 1.5, -26], [-1.2, 1.1, -21], [-0.9, 1.4, -24.8], [-1.3, 1.05, -21], 40, 38, 0.02), dof: { cInf: 9, focus: () => [-1.4, 1.1, -21] } },
  { a: C("famine", 0), light: "day", scene: "stress", sunAz: 140, punch: 1, rig: move([-2.7, 1.25, -22.0], [-3.0, 1.0, -20.0], [-2.8, 1.2, -21.6], [-3.0, 1.05, -20.0], 34, 30, -0.04), dof: { cInf: 14, focus: () => [-3.0, 1.05, -20.0] } },
  // 16 like a yawn across a room (pan along the bench)
  { a: L(16), light: "day", scene: "yawn", sunAz: 140, rig: (f, u) => { const z = BENCH[2] - 1 + 5.2 * glide(u); return { pos: [BENCH[0] + 3.3, 1.25, z - 0.6], look: [BENCH[0], 1.15, z], fov: 40, roll: 0.02 }; }, dof: { cInf: 10, focus: (f) => [BENCH[0], 1.15, BENCH[2] - 1 + 5.2 * glide((f - L(16)) / Math.max(1, L(17) - L(16)))] } },
  // 17 the shrine in the hills; the red shoes
  { a: L(17), light: "golden", sunAz: 150, sunEl: 12, scene: "shrine", whipIn: 1, rig: move([CHAPEL[0] + 7, hillY(CHAPEL[0] + 7, CHAPEL[2] - 44) + 2.4, CHAPEL[2] - 44], [CHAPEL[0], CHAPEL[1] + 2, CHAPEL[2]], [CHAPEL[0] + 5, hillY(CHAPEL[0] + 5, CHAPEL[2] - 34) + 3.2, CHAPEL[2] - 34], [CHAPEL[0], CHAPEL[1] + 2, CHAPEL[2]], 42, 40), dof: { cInf: 4 } },
  { a: C("hills", 0), light: "golden", sunAz: 150, sunEl: 12, scene: "shrine", rig: (f, u) => { const z = CHAPEL[2] - 22 + 4 * u, x = CHAPEL[0] - 3.5; return { pos: [x, hillY(x, z) + 1.6, z], look: [CHAPEL[0], hillY(CHAPEL[0], z + 6) + 1.2, z + 6], fov: 40 }; }, dof: { cInf: 6 } },
  { a: C("shoes", 0), light: "golden", sunAz: 150, sunEl: 12, scene: "shoes", punch: 1, rig: move(add(shoeSpot, [0.6, 1.45, -2.8]), add(shoeSpot, [0, 1.35, 0]), add(shoeSpot, [0.4, 1.45, -2.2]), add(shoeSpot, [0, 1.4, 0]), 38, 34), dof: { cInf: 14, focus: () => add(shoeSpot, [0, 1.4, 0]) } },
  // 18 slowly, the dancing stopped (crane back into the sunset)
  { a: L(18), light: "golden", sunAz: 150, sunEl: 12, scene: "stopped", rig: move(add(shoeSpot, [1.2, 1.3, -4.2]), add(shoeSpot, [0, 0.9, 0]), add(shoeSpot, [3.5, 5.0, -16]), add(shoeSpot, [0, 1.2, 0]), 38, 42), dof: { cInf: 6, focus: () => add(shoeSpot, [0, 1.1, 0]) } },
  // 19 the only plague with its own live band
  { a: L(19), light: "day", scene: "finale", bunting: true, stage: true, whipIn: 1, punch: 1, rig: move([0, 2.2, -6], [0, 2.0, STAGE[2]], [0, 2.5, 1.0], [0, 2.3, STAGE[2]], 44, 40, -0.03, 0.03), dof: { cInf: 5, focus: () => [0, 2, STAGE[2] - 0.8] } },
  { a: C("history", 0), light: "day", scene: "finale", bunting: true, stage: true, punch: 1, rig: move([6, 3, -8], [0, 1.5, 2], [10, 22, -34], [0, 0, 2], 46, 50, 0.05, -0.04), dof: { cInf: 0 } },
];
export const SHOTS: ShotDef[] = PRE.map((p, i) => ({ ...p, id: i + 1, b: i + 1 < PRE.length ? PRE[i + 1].a : TOTAL }));
export const FLASH_AT = L(2);
/** crossfades only where the light changes on a place change (whip pans cover the rest) */
export const XFADE: Record<number, number> = {};
SHOTS.forEach((s, i) => { if (i && s.light !== SHOTS[i - 1].light && s.scene !== SHOTS[i - 1].scene) XFADE[s.id] = 8; });
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
const WHIP = 5; // frames of whip at each end of a whip transition
/** kicks: flip-sign image shake on the punch words (decays over 7 f) */
const KICKS: [number, number][] = SHOTS.filter((s) => s.punch).map((s) => [s.a, 0.9]);
export const kickAt = (f: number) => {
  let a = 0;
  for (const [f0, g] of KICKS) { const n = f - f0; if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5; }
  return a;
};
/** whip amount at frame f of shot s: -1..1 (the outgoing shot swings away, the incoming swings in) */
export const whipAt = (s: ShotDef, f: number) => {
  const next = SHOTS[s.id];
  if (next?.whipIn && f >= s.b - WHIP && f < s.b) return ((f - (s.b - WHIP) + 1) / WHIP) ** 2;
  if (s.whipIn && f >= s.a && f < s.a + WHIP) return -(((s.a + WHIP - f) / WHIP) ** 2);
  return 0;
};
export const camAt = (id: number, f: number): Cam => {
  const s = SHOTS[id - 1], u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  const r = s.rig(f, u);
  let c: Cam = { fov: 40, roll: 0, ...r };
  // punch: a quick crash-zoom settle on the cut (fov 15 % tighter over the first 6 frames, then holds the rig)
  if (s.punch && f >= s.a && f < s.a + 8) c = { ...c, fov: c.fov * (1.18 - 0.18 * easeOut((f - s.a) / 8)) };
  const w = whipAt(s, f);
  if (w) {
    const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], yaw = 0.9 * w;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    c = { ...c, look: [c.pos[0] + d[0] * cs - d[2] * sn, c.look[1], c.pos[2] + d[0] * sn + d[2] * cs], roll: c.roll + 0.12 * w };
  }
  const a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const Ld = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1, m = (4 / 640) * Math.tan((c.fov * Math.PI) / 360) * Ld * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.006 };
};
export const dofAt = (id: number, f: number) => {
  const s = SHOTS[id - 1], w = Math.abs(whipAt(s, f));
  return { cInf: s.dof.cInf + 22 * w, focus: s.dof.focus };
};
void SQ;
