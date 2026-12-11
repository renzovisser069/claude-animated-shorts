// Sphinx nose myth. Retention rules: frame 0 = cannonball in flight at the face; loop ending returns to that framing.
// World: Giza plateau (photo look). Sphinx at the origin facing +z (face ~z 17, nose ~y 16), Khafre pyramid behind.
import WORDS from "./words.json";
import LINES from "./lines.json";
import { makeCues, smooth, clamp01, easeOut } from "../../engine/cues";
import { V3, ShotBase, move, orbit, makeCamera, finishShots } from "../../engine/camera";
import { handheld } from "../../engine/handheld";

export const { cue: C, lineStart: L, lineEnd: LE, total: TOTAL } = makeCues(WORDS, LINES);

// ---------------- places ----------------
export const FACE: V3 = [0, 15.9, 17.2];           // nose tip
export const CANNON: V3 = [6, 0, 96];
export const MUZZLE: V3 = [5.8, 1.25, 93.6];
export const SOLDIERS: V3[] = [[7.6, 0, 97.4], [5.4, 0, 97.6], [8.0, 0, 96.0]];
export const NORDEN: V3 = [-6.2, 0, 51.8];
export const NAP: V3 = [12, 0, 70];
export const MAQ: V3 = [-5, 0, 58];
export const FARMERS: V3[] = [[-3.0, 0, 34.2], [-1.1, 0, 35.0], [1.1, 0, 34.6], [2.9, 0, 35.2], [0, 0, 36.6]];
export const SAIM: V3 = [5, 0, 40];
export const SAIM_UP: V3 = [1.5, 13.4, 17.0];       // on the lappet, beside the nose
export const EXPERTS: V3[] = [[-1.0, 0, 33.6], [1.1, 0, 34.0]];
export const HEAD_C: V3 = [0, 15, 14];

// ---------------- the cannonball + the nose ----------------
/** ball position (null = not in flight). Flight 1: frame 2 -> near the face, frozen before impact at the end of line 0.
 *  Flight 2 (the story, "Boom"): hits the nose. */
export const ballAt = (f: number): V3 | null => {
  const fly = (f0: number, f1: number, stopAt = 1) => { const u = Math.min(stopAt, clamp01((f - f0) / (f1 - f0)));
    return [MUZZLE[0] + (FACE[0] - MUZZLE[0]) * u, MUZZLE[1] + (FACE[1] - MUZZLE[1]) * u + 9 * Math.sin(Math.PI * u), MUZZLE[2] + (FACE[2] + 0.6 - MUZZLE[2]) * u] as V3; };
  if (f < L(1)) return fly(2, L(1) + 30, 0.92);                     // hangs just before the face ("MYTH?")
  if (f >= C("boom") - 26 && f < C("boom")) return fly(C("boom") - 26, C("boom"));
  return null;
};
/** nose: visible + fall offset. Myth (lines 0-2): on until "Boom" knocks it off; "One problem": it rewinds back on and
 *  then simply is not there (1737); 1378 (lines 9-11): on until "chisel". */
export const noseAt = (f: number) => {
  const fall = (f0: number) => { const n = Math.max(0, f - f0); return { on: true, dy: -Math.min(16, 0.5 * 0.035 * n * n), rot: n * 0.12, dz: 0.04 * n }; };
  if (f < C("boom")) return { on: true, dy: 0, rot: 0, dz: 0 };
  if (f < L(3)) return fall(C("boom"));
  if (f < L(3) + 18) { const k = 1 - smooth((f - L(3)) / 18); const ff = fall(C("boom")); return { on: true, dy: ff.dy * k, rot: ff.rot * k, dz: ff.dz * k }; } // rewind
  if (f < L(4)) return { on: true, dy: 0, rot: 0, dz: 0 };
  if (f >= L(9) && f < C("chisel")) return { on: true, dy: 0, rot: 0, dz: 0 };
  if (f >= C("chisel") && f < L(12)) return fall(C("chisel"));
  return { on: false, dy: 0, rot: 0, dz: 0 };
};
export const hitAt = () => C("boom");

// ---------------- shots ----------------
export type Shot = ShotBase;
const day = "day" as const;
const START: [V3, V3] = [[8.6, 2.1, 104], [0, 13.5, 17]];
const PRE: Omit<Shot, "id" | "b">[] = [
  // frame 0: behind the cannon, the ball already in the air, push toward the face
  { a: 0, light: day, scene: "c", rig: move(START[0], START[1], [7.6, 3.2, 88], [0.4, 14.8, 17], 40, 30), dof: { cInf: 0 } },
  { a: C("culprit"), light: day, scene: "s", whipIn: 1, rig: move([3.4, 15.2, 31], [0, 15.8, 17], [2.0, 15.6, 27], [0, 15.9, 17], 42, 38), dof: { cInf: 0 } },
  // "Everyone loves the story": soldiers at the cannon, then BOOM, the nose flies
  { a: L(2), light: day, scene: "c", rig: move([11.6, 1.7, 104.2], [6.4, 1.3, 96.6], [11.0, 1.7, 103.2], [6.4, 1.3, 96.6], 50, 48), dof: { cInf: 0 },
    subjects: () => SOLDIERS.map((p) => [p[0], 1.4, p[2]] as V3) },
  { a: C("soldiers"), light: day, scene: "c", punch: 1, rig: move([10.2, 1.6, 99.6], [7.6, 1.4, 97.4], [9.8, 1.6, 99.1], [7.6, 1.4, 97.4], 42, 38), dof: { cInf: 8, focus: () => [7.6, 1.4, 97.4] } },
  { a: C("boom"), light: day, scene: "s", punch: 1, rig: move([-28, 11, 40], [0, 13, 16], [-25, 12, 36], [0, 12.5, 16], 46, 44), dof: { cInf: 0 } },
  // "One problem." rewind on the face
  { a: L(3), light: day, scene: "s", whipIn: 1, rig: move([2.4, 16.2, 26.5], [0, 15.6, 17], [1.8, 16.0, 25], [0, 15.6, 17], 40, 38), dof: { cInf: 0 } },
  // 1737: Norden sketches a noseless Sphinx
  { a: L(4), light: day, scene: "n", rig: move([-5.4, 1.4, 55.4], [-5.2, 6, 30], [-5.6, 1.5, 54.6], [-5.0, 6.8, 30], 54, 52), dof: { cInf: 0 },
    subjects: () => [[NORDEN[0], 1.1, NORDEN[2]]] },
  { a: C("drew"), light: day, scene: "n", punch: 1, rig: move([-5.3, 1.55, 54.2], [-6.2, 1.1, 51.8], [-5.6, 1.5, 53.6], [-6.2, 1.1, 51.8], 42, 38), dof: { cInf: 8, focus: () => [NORDEN[0], 1.1, NORDEN[2]] } },
  // sixty years before Napoleon ... already GONE
  { a: L(5), light: day, scene: "s", rig: move([4.5, 13.6, 36], [0, 15.6, 17], [2.2, 15.2, 27], [0, 15.8, 17], 44, 40), dof: { cInf: 0 } },
  { a: C("gone"), light: day, scene: "s", punch: 1, rig: move([1.6, 16.2, 28], [0, 15.6, 17], [1.2, 16.1, 26], [0, 15.6, 17], 44, 40), dof: { cInf: 0 } },
  // Napoleon, ten miles away, confused
  { a: L(6), light: day, scene: "p", whipIn: 1, rig: move([13.2, 1.6, 66.2], [12, 1.6, 70], [13.0, 1.6, 66.9], [12, 1.6, 70], 44, 40), dof: { cInf: 10, focus: () => [NAP[0], 1.5, NAP[2]] },
    subjects: () => [[NAP[0], 1.5, NAP[2]]] },
  // "So who did it?" slow eerie orbit round the head
  { a: L(7), light: day, scene: "s", rig: orbit(HEAD_C, 20, 17.5, 140, 205, 15.4, 44), dof: { cInf: 0 } },
  // al-Maqrizi writes
  { a: L(8), light: day, scene: "m", rig: move([-4.6, 1.1, 61.4], [-5, 1.0, 58], [-4.75, 1.1, 60.8], [-5, 1.0, 58], 42, 38), dof: { cInf: 10, focus: () => [MAQ[0], 1.0, MAQ[2]] },
    subjects: () => [[MAQ[0], 1.0, MAQ[2]]] },
  // 1378: farmers with offerings at the paws
  { a: L(9), light: day, scene: "f", rig: move([3, 2.6, 47.5], [0, 1.8, 34], [2.4, 2.7, 45.5], [0, 2.0, 34], 58, 56), dof: { cInf: 0 },
    subjects: () => FARMERS.map((p) => [p[0], 1.1, p[2]] as V3) },
  { a: C("offerings"), light: day, scene: "f", rig: orbit([0, 0, 35], 6.5, 1.8, 160, 205, 1.0, 50), dof: { cInf: 0 } },
  { a: C("harvests"), light: day, scene: "f", punch: 1, rig: move([0.2, 1.3, 39.4], [0, 1.0, 36.6], [0.15, 1.25, 38.8], [0, 1.0, 36.6], 42, 38), dof: { cInf: 8, focus: () => [0, 1.0, 36.6] } },
  // Saim al-Dahr, furious
  { a: L(10), light: day, scene: "f", whipIn: 1, rig: move([5.6, 1.6, 44.2], [5, 1.6, 40], [5.4, 1.6, 43.2], [5, 1.6, 40], 46, 42), dof: { cInf: 10, focus: () => [SAIM[0], 1.6, SAIM[2]] },
    subjects: () => [[SAIM[0], 1.5, SAIM[2]]] },
  { a: C("furious"), light: day, scene: "f", punch: 1, rig: move([5.25, 1.65, 42.1], [5, 1.65, 40], [5.2, 1.65, 41.7], [5, 1.65, 40], 40, 36), dof: { cInf: 10, focus: () => [SAIM[0], 1.6, SAIM[2]] } },
  // he climbs up with a chisel ... the nose drops
  { a: L(11), light: day, scene: "s", rig: move([7.2, 13.6, 27], [0.8, 14.8, 17.2], [5.6, 14.4, 24.6], [0.8, 15.0, 17.2], 42, 40), dof: { cInf: 0 } },
  { a: C("chisel"), light: day, scene: "s", punch: 1, rig: move([3.4, 15.4, 22.6], [0.4, 15.2, 17.2], [3.0, 15.2, 21.8], [0.4, 14.6, 17.2], 40, 40), dof: { cInf: 0 } },
  // experts: chisel marks, not cannonball dents
  { a: L(12), light: day, scene: "e", rig: move([0.1, 1.5, 39.8], [0, 1.6, 34], [0.1, 1.5, 38.8], [0, 1.7, 34], 50, 50), dof: { cInf: 0 },
    subjects: () => EXPERTS.map((p) => [p[0], 1.4, p[2]] as V3) },
  { a: C("marks"), light: day, scene: "s", whipIn: 1, rig: move([2.0, 16.0, 28.5], [0, 15.5, 17], [1.6, 15.9, 27], [0, 15.5, 17], 46, 42), dof: { cInf: 0 } },
  // Napoleon: blamed for 200 years
  { a: L(13), light: day, scene: "p", rig: move([12.6, 1.55, 67.0], [12, 1.55, 70], [12.45, 1.55, 67.6], [12, 1.55, 70], 42, 38), dof: { cInf: 10, focus: () => [NAP[0], 1.5, NAP[2]] },
    subjects: () => [[NAP[0], 1.5, NAP[2]]] },
  { a: C("blamed"), light: day, scene: "p", punch: 1, rig: move([12.3, 1.6, 68.2], [12, 1.6, 70], [12.25, 1.6, 68.6], [12, 1.6, 70], 38, 34), dof: { cInf: 10, focus: () => [NAP[0], 1.5, NAP[2]] } },
  // loop: back to the frame-0 composition (ends exactly on it), the cannon fires again into line 0
  { a: L(14), light: day, scene: "c", whipIn: 1, rig: move([9.4, 1.6, 100.4], [6.2, 1.3, 96.4], [9.0, 1.7, 99.8], [6.2, 1.4, 96.4], 44, 40), dof: { cInf: 0 } },
  { a: C("says"), light: day, scene: "c", rig: move([8.0, 2.6, 98], [0.3, 14.2, 17], START[0], START[1], 34, 40), dof: { cInf: 0 } },
];
export const SHOTS = finishShots(PRE, TOTAL) as Shot[];
const CAM = makeCamera(SHOTS);
export const { dofAt, layersAt } = CAM;
export const camAt = handheld(CAM.camAt, SHOTS);
void easeOut;
