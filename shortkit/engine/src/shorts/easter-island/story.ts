// Easter Island: the walking moai. One island world (photo look). Plateau y = 0 where the action is; hills, the Rano
// Raraku volcano (quarry heads on its slope) to the north (-z), the coast + sea to the south (+z), the ahu row at the coast.
import WORDS from "./words.json";
import LINES from "./lines.json";
import { makeCues, smooth, clamp01 } from "../../engine/cues";
import { V3, ShotBase, move, orbit, drone, follow, makeCamera, finishShots } from "../../engine/camera";

export const { cue: C, lineStart: L, lineEnd: LE, total: TOTAL } = makeCues(WORDS, LINES);
const FPS = 30;

// ---------------- terrain (shared by scene + cast) ----------------
export const SEA_Y = -2.2, COAST_Z = 112;
const VOLC: V3 = [-40, 0, -175];
export const height = (x: number, z: number) => {
  const d = Math.hypot(x, (z - 8) / 1.45), wild = smooth((d - 66) / 55);                     // plateau round the action
  let h = wild * (4 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.017) + 2.2 * Math.sin(x * 0.047 - z * 0.031) + 3);
  const dv = Math.hypot(x - VOLC[0], z - VOLC[2]), cone = clamp01(1 - dv / 95);
  h += 42 * cone ** 1.5 - 14 * clamp01(1 - dv / 28) ** 2;                            // Rano Raraku + crater
  h *= 1 - smooth((z - COAST_Z + 18) / 18) * 0.85;                                   // flatten toward the coast
  h -= 9 * smooth((z - COAST_Z) / 22);                                               // cliffs down into the sea
  return h;
};

// ---------------- places ----------------
export const AHU = { x: 28, z: 98, n: 7, dx: 3.1 };
export const PARO: V3 = [-24, 0, 52], PARO_S = 3;
export const LYING: V3 = [-8, 0, -78];
export const ISL_Q: V3[] = [[-10.2, 0, -75.4], [-6.4, 0, -75.2], [-8.4, 0, -73.9]];
export const ELDER: V3 = [-14, 0, -84];
export const HEADS: [number, number, number][] = [[-30, -104, 1.6], [-22, -110, 1.9], [-38, -112, 1.7], [-14, -116, 2.1], [-46, -106, 1.5], [-6, -108, 1.4]];
export const VISIT: V3[] = [[24.2, 0, 88.6], [25.6, 0, 88.9]];
export const SCI: V3[] = [[-1.5, 0, 1.6], [1.5, 0, 1.9]];
export const FRIDGE: V3 = [22, 0, -22];
export const FALLEN: [number, number, number][] = [[3.2, 64, 0.15], [-3.4, 76, -0.3]];
export const CRITIC: V3 = [11, 0, 30];
export const ROPE_ON = () => C("ropes");

// ---------------- the walk ----------------
// speed (m/s) and step rate (steps/s) through the film; integrated once per frame index
const speedAt = (f: number): [number, number] => {
  if (f < L(9)) return [0, 0];
  if (f < L(13)) return [0.55, 0.9];
  if (f >= L(15) && f < L(16)) return [3.2, 3.0];          // "300 m an hour": time-lapse
  if (f >= L(17)) return [0.6, 1.0];
  return [0.35, 0.7];
};
const ZS: number[] = [0], PH: number[] = [0];
for (let f = 1; f <= TOTAL + 60; f++) { const [v, r] = speedAt(f); ZS.push(ZS[f - 1] + v / FPS); PH.push(PH[f - 1] + r / FPS); }
export const MOAI_H = 3.2, HALF_W = 0.64;
/** the walking moai: base position, roll (sideways rock), yaw (twist), lift (so the low edge stays on the ground) */
export const walkAt = (f: number) => {
  const i = Math.max(0, Math.min(ZS.length - 1, Math.round(f)));
  let z = ZS[i], ph = PH[i], A = speedAt(f)[0] > 0 ? 0.12 : 0;
  if (f >= L(5) && f < L(6)) { ph = (f - L(5)) / FPS * 0.8; A = 0.05 * smooth((f - C("walked")) / 6); } // legend: a first sway
  const s = Math.sin(Math.PI * 2 * ph * 0.5);
  const roll = A * s, yaw = 1.4 * A * Math.sin(Math.PI * 2 * ph * 0.5 + 0.6);
  return { x: 0, z, roll, yaw, lift: HALF_W * Math.abs(Math.sin(roll)) };
};
export const head = (f: number): V3 => { const w = walkAt(f); return [w.x - Math.sin(w.roll) * 2.9, 2.95, w.z]; };
/** rope teams: anchor points relative to the moai base (left, right, back) */
export const TEAMS: [number, number][] = [[-6.5, 3.0], [6.5, 3.0], [0, -6.5]];
/** which team pulls (for the lean of the pullers): sign of the roll */
export const pullSide = (f: number) => Math.sign(walkAt(f).roll);

// ---------------- shots ----------------
export type Shot = ShotBase;
const day = "day" as const;
const W = (f: number): V3 => { const w = walkAt(f); return [w.x, 0, w.z]; };
const AY = height(28, 98);
const PRE: Omit<Shot, "id" | "b">[] = [
  // L0 drone over the hills down to the ahu row, sea behind it
  { a: 0, light: day, scene: "drone", rig: drone([-14, 34, 20], [0, 22, 48], [18, 9, 70], [27, 3.0, 80], [28, 2, 98], [28, 3.2, 98], 50, 46, 0.05), dof: { cInf: 0 } },
  // L1 Paro: low, up the 9.6 m giant; "eighty": punch, tilt to the face
  { a: L(1), light: day, scene: "q", rig: move([-20.5, 0.9, 61], [-24, 4.5, 52], [-20.8, 0.8, 62], [-24, 6, 52], 56, 56), dof: { cInf: 0 }, subjects: () => [[-22.6, 1.3, 55.4]] },
  { a: C("80"), light: day, scene: "q", punch: 1, rig: move([-19.2, 0.7, 64], [-24, 7.6, 52], [-19.4, 0.6, 65], [-24, 8.4, 52], 60, 58), dof: { cInf: 0 } },
  // L2 the lying statue at the quarry, three puzzled islanders
  { a: L(2), light: day, scene: "q", rig: move([-8.3, 1.8, -65.5], [-8.3, 1.0, -77], [-8.3, 1.75, -66.8], [-8.3, 1.0, -77], 54, 52), dof: { cInf: 0 },
    subjects: () => ISL_Q.map((p) => [p[0], 1.3, p[2]] as V3) },
  { a: C("animals"), light: day, scene: "q", whipIn: 1, rig: move([-6.2, 1.4, -71.5], [-8.6, 1.3, -73.8], [-6.6, 1.4, -72.0], [-8.6, 1.3, -73.8], 44, 42), dof: { cInf: 8, focus: () => [-8.6, 1.3, -73.8] },
    subjects: () => [[ISL_Q[2][0], 1.3, ISL_Q[2][2]]] },
  // L3 high flight along the road from the quarry to the coast
  { a: L(3), light: day, scene: "drone", rig: drone([-30, 34, -150], [-18, 32, -90], [-4, 30, -30], [6, 28, 10], [0, 0, -60], [16, 0, 90], 50, 50, 0.04), dof: { cInf: 0 } },
  // L4 the elder tells the legend, quarry heads behind him
  { a: L(4), light: day, scene: "q", rig: move([-13.6, 1.15, -80.6], [-14, 1.0, -84], [-13.75, 1.15, -81.3], [-14, 1.02, -84], 42, 38), dof: { cInf: 10, focus: () => [-14, 1.0, -84] },
    subjects: () => [[ELDER[0], 1.0, ELDER[2]]] },
  // L5 "The statues walked." the stone face, first sway
  { a: L(5), light: day, scene: "w", rig: move([0.9, 1.4, 6.0], [0, 2.4, 0], [0.6, 1.6, 5.0], [0, 2.5, 0], 48, 46), dof: { cInf: 0 } },
  { a: C("walked"), light: day, scene: "w", punch: 1, rig: move([0.4, 2.2, 3.6], [0, 2.7, 0], [0.35, 2.3, 3.2], [0, 2.75, 0], 44, 42), dof: { cInf: 0 } },
  // L6 visitors laugh at the myth (ahu behind)
  { a: L(6), light: day, scene: "c", rig: move([24.9, 1.55, 83.2], [24.9, 1.9, 92], [24.9, 1.5, 84.2], [24.9, 1.9, 92], 46, 44), dof: { cInf: 0 },
    subjects: () => VISIT.map((p) => [p[0], 1.4, p[2]] as V3) },
  // L7 2012: two scientists and their five-ton copy
  { a: L(7), light: day, scene: "w", rig: move([0, 1.7, 9.6], [0, 1.7, 0], [0, 1.7, 8.6], [0, 1.75, 0], 50, 50), dof: { cInf: 0 },
    subjects: () => SCI.map((p) => [p[0], 1.4, p[2]] as V3) },
  // L8 three ropes on the head
  { a: L(8), light: day, scene: "w", rig: move([3.2, 3.6, 3.4], [0, 2.8, 0], [2.7, 3.4, 2.8], [0, 2.85, 0], 46, 44), dof: { cInf: 0 } },
  // L9 the teams pull: wide, then the other side on "right"
  { a: L(9), light: day, scene: "w", rig: move([-13, 4.4, 16], [0, 1.4, 1], [-11.5, 4.0, 14.5], [0, 1.4, 1.5], 52, 52), dof: { cInf: 0 } },
  { a: C("other"), light: day, scene: "w", rig: move([-3, 5.4, 9], [0, 1.6, 1.5], [-2.4, 5.0, 8.2], [0, 1.6, 2], 50, 48), dof: { cInf: 0 } },
  { a: C("right"), light: day, scene: "w", whipIn: 1, rig: move([13, 3.6, 13.5], [0, 1.6, 2], [11.6, 3.3, 12.6], [0, 1.6, 2.5], 52, 50), dof: { cInf: 0 } },
  // L10 the waddle (side follow) ... like a fridge
  { a: L(10), light: day, scene: "w", rig: follow(W, [-4.6, 2.4, 9.5], [0, 1.6, 0.5], 48, 0, [-3.8, 2.2, 8.5]), dof: { cInf: 0 } },
  { a: C("fridge"), light: day, scene: "f", whipIn: 1, rig: move([24.6, 1.45, -16.8], [22, 0.9, -22], [24.2, 1.4, -17.6], [22, 0.9, -21.5], 46, 44), dof: { cInf: 0 },
    subjects: () => [[FRIDGE[0] - 0.9, 1.3, FRIDGE[2]]] },
  // L11 eighteen people, 100 m in 40 minutes: high follow
  { a: L(11), light: day, scene: "drone", rig: follow(W, [9, 10, -9], [0, 1, 7], 50, 0, [7, 12, -12]), dof: { cInf: 0 } },
  // L12 curved base (low), heads leaning forward (tilt up)
  { a: L(12), light: day, scene: "w", rig: follow(W, [2.4, 0.45, 3.2], [0, 0.35, 0], 46, 0, [2.0, 0.5, 2.8]), dof: { cInf: 0 } },
  { a: C("heads"), light: day, scene: "w", punch: 1, rig: follow(W, [2.6, 1.6, 4.4], [0, 2.7, 0], 46, 0, [2.2, 1.9, 4.0]), dof: { cInf: 0 } },
  // L13 fallen statues on the old road, sad islanders
  { a: L(13), light: day, scene: "r", rig: move([7.4, 1.7, 57.5], [2.8, 0.5, 64], [6.8, 1.55, 58.6], [2.8, 0.5, 64.5], 50, 48), dof: { cInf: 0 } },
  { a: C("well"), light: day, scene: "r", rig: move([4.6, 0.9, 61.4], [3.2, 0.45, 64], [4.3, 0.85, 62.0], [3.2, 0.45, 64], 44, 42), dof: { cInf: 0 } },
  { a: C("face"), light: day, scene: "r", rig: move([-0.6, 1.2, 70.2], [-3.4, 0.5, 76], [-0.9, 1.1, 70.8], [-3.4, 0.5, 76], 48, 46), dof: { cInf: 0 } },
  // L14 the road itself: low drone along it
  { a: L(14), light: day, scene: "drone", rig: drone([0, 2.6, 20], [0, 3.4, 34], [0, 4.6, 48], [0, 6, 56], [0, 0.3, 70], [0, 0.3, 92], 50, 48), dof: { cInf: 0 } },
  // L15 300 m an hour: time-lapse follow
  { a: L(15), light: day, scene: "drone", rig: follow(W, [-6, 5, 10], [0, 1.5, 0], 50, 0, [-8, 7, 14]), dof: { cInf: 0 } },
  // L16 the critic
  { a: L(16), light: day, scene: "w", rig: move([11.4, 1.5, 26.4], [11, 1.5, 30], [11.25, 1.5, 27.1], [11, 1.52, 30], 42, 40), dof: { cInf: 10, focus: () => [11, 1.5, 30] },
    subjects: () => [[CRITIC[0], 1.5, CRITIC[2]]] },
  // L17 callback: it walks toward us with its friends
  { a: L(17), light: day, scene: "w", rig: follow(W, [3.5, 1.6, 12], [0, 2.0, 0], 52, 0, [2.5, 1.4, 9]), dof: { cInf: 0 } },
  { a: C("walked", 1), light: day, scene: "w", rig: follow(W, [-5, 2.2, 7], [0, 2.2, 0], 50, 0, [-4, 2.0, 6]), dof: { cInf: 0 } },
  { a: C("friends"), light: day, scene: "w", punch: 1, rig: follow(W, [0, 6, 16], [0, 1.5, 0], 54, 0, [0, 9, 20]), dof: { cInf: 0 } },
  // ---- extra coverage: cuts on words, punches, whips (sorted by start below) ----
  { a: C("giant"), light: day, scene: "c", punch: 1, rig: move([28, 2.2, 85.5], [28, AY + 4.2, 98], [28, 2.6, 87.5], [28, AY + 4.4, 98], 50, 44), dof: { cInf: 0 } },
  { a: C("statues"), light: day, scene: "c", whipIn: 1, rig: move([26, 1.5, 84.5], [27, 1.5, 90.8], [26.5, 1.5, 85.4], [27.2, 1.5, 90.8], 48, 46), dof: { cInf: 0 } },
  { a: C("moved"), light: day, scene: "q", rig: move([-19.6, 1.5, 61], [-23, 1.4, 56], [-20.3, 1.5, 60.1], [-23, 1.45, 56], 46, 42), dof: { cInf: 8, focus: () => [-23, 1.4, 56] } },
  { a: C("cranes"), light: day, scene: "q", whipIn: 1, rig: move([-5.2, 1.35, -72.4], [-6.4, 1.3, -75.2], [-5.5, 1.35, -73.0], [-6.4, 1.3, -75.2], 42, 40), dof: { cInf: 8, focus: () => [-6.4, 1.3, -75.2] } },
  { a: C("simple"), light: day, scene: "q", punch: 1, rig: move([-13.8, 1.05, -82.2], [-14, 1.0, -84], [-13.85, 1.05, -82.7], [-14, 1.0, -84], 40, 36), dof: { cInf: 10, focus: () => [-14, 1.0, -84] } },
  { a: C("myth"), light: day, scene: "c", punch: 1, rig: move([24.0, 1.55, 86.2], [24.2, 1.55, 88.6], [24.05, 1.55, 86.7], [24.2, 1.55, 88.6], 42, 38), dof: { cInf: 10, focus: () => [24.2, 1.5, 88.6] } },
  { a: C("copy"), light: day, scene: "w", rig: orbit([0, 0, 0], 6.8, 2.0, 150, 215, 1.8, 50), dof: { cInf: 0 } },
  { a: C("head"), light: day, scene: "w", punch: 1, rig: move([1.7, 2.1, 3.4], [0, 3.0, 0], [1.3, 2.5, 2.6], [0, 3.05, 0], 42, 38), dof: { cInf: 0 } },
  { a: C("left"), light: day, scene: "w", punch: 1, rig: follow(W, [-1.2, 1.7, 9.8], [-5.5, 1.2, 4], 46), dof: { cInf: 0 } },
  { a: C("left", 1), light: day, scene: "w", whipIn: 1, rig: follow(W, [-2.2, 1.4, 8.4], [-5, 1.3, 3.5], 44), dof: { cInf: 0 } },
  { a: C("left", 2), light: day, scene: "w", punch: 1, rig: follow(W, [0, 2.6, 7.4], [0, 2, 0], 48, 0, [0, 2.2, 6.2]), dof: { cInf: 0 } },
  { a: C("waddle"), light: day, scene: "w", punch: 1, rig: follow(W, [0.9, 0.7, 4.8], [0, 1.4, 0], 52, 0, [0.7, 0.8, 4.2]), dof: { cInf: 0 } },
  { a: C("kitchen"), light: day, scene: "f", punch: 1, rig: move([21.4, 1.4, -18.4], [21.25, 1.3, -21.4], [21.35, 1.4, -18.8], [21.25, 1.3, -21.2], 44, 40), dof: { cInf: 8, focus: () => [21.25, 1.3, -21.3] } },
  { a: C("minutes"), light: day, scene: "w", whipIn: 1, rig: follow(W, [-3, 1.8, 8.4], [-4.2, 1.3, 3.2], 46), dof: { cInf: 0 } },
  { a: C("curved"), light: day, scene: "w", rig: follow(W, [1.3, 0.35, 2.2], [0, 0.25, 0], 50, 0, [1.0, 0.3, 1.8]), dof: { cInf: 0 } },
  { a: C("roads"), light: day, scene: "r", punch: 1, rig: move([1.7, 1.4, 60.0], [1.6, 1.3, 62.8], [1.65, 1.4, 60.5], [1.6, 1.3, 62.8], 42, 38), dof: { cInf: 8, focus: () => [1.6, 1.3, 62.8] } },
  { a: C("hour"), light: day, scene: "w", whipIn: 1, rig: follow(W, [6, 3, -4], [0, 1.5, 2], 50, 0, [7, 4, 4]), dof: { cInf: 0 } },
  { a: C("stunt"), light: day, scene: "w", punch: 1, rig: move([11.15, 1.6, 28.1], [11, 1.6, 30], [11.12, 1.6, 28.5], [11, 1.6, 30], 40, 36), dof: { cInf: 10, focus: () => [11, 1.6, 30] } },
  { a: C("first"), light: day, scene: "w", rig: follow(W, [3, 1.5, 9.2], [4.5, 1.3, 3], 44), dof: { cInf: 0 } },
];
PRE.sort((x, y) => (x.a as number) - (y.a as number));
export const SHOTS = finishShots(PRE, TOTAL) as Shot[];
const CAM = makeCamera(SHOTS);
export const { dofAt, layersAt } = CAM;
/** + a light handheld drift on every ground shot (drone shots stay smooth) */
export const camAt = (id: number, f: number) => {
  const c = CAM.camAt(id, f), s = SHOTS[id - 1];
  if (s.scene.includes("drone")) return c;
  const k = 0.035;
  return { ...c, pos: [c.pos[0] + k * Math.sin(f * 0.21 + id), c.pos[1] + 0.7 * k * Math.sin(f * 0.17 + 2 * id), c.pos[2] + k * Math.sin(f * 0.13 + 3 * id)] as V3,
    look: [c.look[0] + 0.05 * Math.sin(f * 0.11 + 1.7 * id), c.look[1] + 0.035 * Math.sin(f * 0.15 + id), c.look[2]] as V3 };
};
