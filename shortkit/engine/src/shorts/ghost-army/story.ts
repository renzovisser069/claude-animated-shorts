// Ghost Army (1944-45): shot list on word cues. Zones of one world:
// A Normandy field + road (origin) | B depot of inflatables (x 40..90) | C dusk speaker truck + radio (x -70, z -10)
// D café (x -70, z 40) | E the Rhine: dummy divisions z 86..104, river z 110..172, German guns z 180 | F real crossing x 200.
import WORDS from "./words.json";
import LINES from "./lines.json";
import { makeCues, smooth, easeOut, clamp01 } from "../../engine/cues";
import { V3, ShotBase, move, orbit, drone, makeCamera, finishShots } from "../../engine/camera";

export const { cue: C, lineStart: L, lineEnd: LE, total: TOTAL } = makeCues(WORDS, LINES);

// ---- places ----
export const TANK_A: V3 = [0, 0, 0];
export const ROAD_Z = -9;
export const SOLD: V3[] = [[-1.9, 0, -1.5], [1.9, 0, -1.5], [-1.9, 0, 1.5], [1.9, 0, 1.5]];
export const FR1: V3 = [-4.2, 0, -9.3], FR2: V3 = [-2.5, 0, -8.7];
export const LIFT = 1.05;
export const INF_T: V3 = [48, 0, 10], INF_TR: V3 = [60, 0, 11], INF_C: V3 = [68, 0, 9];
export const LEAD_B: V3 = [52, 0, 4];
export const DEPOT_ROWS = { x0: 44, dx: 10, nx: 5, z0: 22, dz: 9, nz: 3 };
export const SPK: V3 = [-70, 0, -10], RADIO: V3 = [-62, 0, -4];
export const CAFE = { x0: -77, x1: -63, z: 40, h: 7.5 };
export const GEN: V3 = [-72.5, 0, 36.6], SPY: V3 = [-66.4, 0, 36.2];
export const RIVER = { z0: 110, z1: 172, x0: -260, x1: 320 };
export const ROWS = { x0: -36, dx: 8, nx: 10, z0: 86, dz: 5.7, nz: 4 };
export const DUD: V3 = [4, 0, 86 + 3 * 5.7];
export const GUNS: V3[] = [[-14, 0, 181], [0, 0, 180], [14, 0, 181]];
export const GERS: V3[] = [[-11.5, 0, 182.5], [2.6, 0, 181.8], [16.4, 0, 182.6]];
export const BOATS: V3[] = [[193, 0, 0], [200, 0, 0], [207, 0, 0], [214, 0, 0]];
export const LEAD_R: V3 = [-6, 0, 80];
export const MEDAL: V3[] = [[50.8, 0, 3], [52, 0, 3.2], [53.3, 0, 3], [54.5, 0, 2.8]];

// ---- timing helpers (shared by scene + cast) ----
export const ramp = (f: number, a: number, n: number) => smooth((f - a) / n);
/** the Normandy tank: height, yaw, wobble, deflation */
export const tankA = (f: number) => {
  let y = 0, yaw = 0, wob = 0, flat = 0;
  if (f < L(17)) {
    y = LIFT * easeOut((f - C("lift")) / 18) * (f >= C("lift") ? 1 : 0) * (1 - ramp(f, L(3), Math.max(8, C("rubber") - L(3))));
    yaw = 0.35 * ramp(f, C("lift") + 10, 80) - 0.1 * ramp(f, L(3), 30);
    if (f >= C("rubber")) { const n = f - C("rubber"); wob = Math.exp(-n / 18) * Math.sin(n * 0.7); }
  } else {
    y = LIFT * easeOut((f - L(17)) / 16);
    flat = ramp(f, C("leak") + 4, 26);
    if (f >= C("leak")) { const n = f - C("leak"); wob = 0.6 * Math.exp(-n / 10) * Math.sin(n * 1.3); }
  }
  return { y, yaw, wob, flat };
};
export const bikeX = (f: number) => -15 + (FR1[0] + 15) * smooth(f / Math.max(1, C("watched")));
/** inflation 0..1 of the demo pieces and the depot rows (deflating again for "secret") */
export const infT = (f: number) => ramp(f, C("blew"), 26);
export const infTR = (f: number) => ramp(f, C("trucks"), 24);
export const infC = (f: number) => ramp(f, C("cannons"), 22);
export const depotInf = (f: number) => (f < L(15) ? 1 : 1 - 0.85 * ramp(f, L(15) + 8, Math.max(30, L(16) - L(15) - 8)));
export const gunAim = (f: number) => ramp(f, C("aimed") - 6, 22);
export const dudFlat = (f: number) => ramp(f, C("balloons") + 10, 26);
export const boatZ = (f: number, i: number) => 106 + 70 * clamp01((f - L(12) - i * 14) / Math.max(60, L(16) - L(12)));

// ---- shots ----
export type Shot = ShotBase;
const day = "day" as const, gold = "golden" as const;
const PRE: Omit<Shot, "id" | "b">[] = [
  // 0: drone over the field down to the road: two Frenchmen pedal in, the tank + 4 GIs behind
  { a: 0, light: day, scene: "A-drone", rig: drone([-26, 16, -34], [-16, 8, -26], [-9, 2.6, -18], [-5.6, 1.6, -15.2], [0, 0.5, 0], [-2.2, 1.2, -6], 46, 44, 0.05), dof: { cInf: 0 } },
  // "watched": reverse angle, the two cyclists staring at us
  { a: C("watched"), light: day, scene: "A", rig: move([-3.3, 1.5, -1.6], [-3.35, 1.35, -9], [-3.35, 1.5, -2.8], [-3.35, 1.38, -9], 46, 44), dof: { cInf: 10, focus: () => [-3.3, 1.4, -9] },
    subjects: () => [[FR1[0], 1.4, FR1[2]], [FR2[0], 1.4, FR2[2]]] },
  // "lift": low wide, the tank goes up over their heads
  { a: C("lift"), light: day, scene: "A", punch: 1, rig: move([0.4, 0.55, -10.5], [0, 2.1, 0], [0.2, 0.75, -9.2], [0, 2.4, 0], 56, 52), dof: { cInf: 0 },
    subjects: () => [[-1.9, 1.6, -1.5], [1.9, 1.6, -1.5]] },
  // "bare": close, one GI's fists under the steel belly
  { a: C("bare"), light: day, scene: "A", whipIn: 1, rig: move([-3.7, 1.0, -5.6], [-1.9, 1.55, -1.5], [-3.4, 1.05, -5.0], [-1.9, 1.6, -1.5], 46, 44), dof: { cInf: 10, focus: () => [-1.9, 1.6, -1.5] },
    subjects: () => [[-1.9, 1.5, -1.5]] },
  // L2 "One soldier just shrugged": GI grins toward the road
  { a: L(2), light: day, scene: "A", rig: move([-3.4, 1.5, -5.4], [-1.9, 1.55, -1.5], [-3.0, 1.5, -4.7], [-1.9, 1.58, -1.5], 40, 38), dof: { cInf: 10, focus: () => [-1.9, 1.5, -1.5] },
    subjects: () => [[-1.9, 1.5, -1.5]] },
  // L3 "They weren't.": the tank comes down
  { a: L(3), light: day, scene: "A", rig: move([-6.5, 2.4, -10.5], [0.8, 1.1, 0], [-5.4, 2.0, -9.4], [0.8, 1.0, 0], 50, 48), dof: { cInf: 0 },
    subjects: () => [[-1.9, 1.5, -1.5], [1.9, 1.5, -1.5]] },
  // "rubber": poke, the whole tank wobbles like a jelly
  { a: C("rubber"), light: day, scene: "A", punch: 1, rig: move([2.6, 1.35, -5.8], [1.5, 1.25, -1.3], [2.35, 1.3, -5.0], [1.5, 1.25, -1.3], 44, 42), dof: { cInf: 8, focus: () => [1.2, 1.2, -1.3] },
    subjects: () => [[1.9, 1.5, -1.5]] },
  // L4 drone: lift off, fly to the depot of the Ghost Army
  { a: L(4), light: day, scene: "B-drone", rig: drone([1.5, 2.6, -7], [14, 17, -18], [38, 18, -22], [53, 5.5, -9], [8, 3, 4], [60, 1.5, 14], 46, 44, -0.08), dof: { cInf: 0 } },
  // L5 the lead artist: "Pretend to be a much bigger army"
  { a: L(5), light: day, scene: "B", rig: move([52.6, 1.5, 0.9], [52, 1.5, 4], [52.4, 1.5, 1.6], [52, 1.52, 4], 42, 38), dof: { cInf: 10, focus: () => [52, 1.5, 4] },
    subjects: () => [[52, 1.5, 4]] },
  // "blew": a flat tarp swells into a tank
  { a: C("blew"), light: day, scene: "B", punch: 1, rig: move([43.6, 0.9, 3.4], [48, 1.2, 10], [44.4, 1.1, 4.4], [48, 1.3, 10], 50, 46), dof: { cInf: 0 }, subjects: () => [[46, 1.4, 7.6]] },
  { a: C("trucks"), light: day, scene: "B", whipIn: 1, rig: move([56.4, 1.4, 4.6], [60, 1.3, 11], [57.2, 1.5, 5.4], [60, 1.4, 11], 48, 46), dof: { cInf: 0 }, subjects: () => [[59, 1.4, 8.2]] },
  { a: C("cannons"), light: day, scene: "B", punch: 1, rig: move([64.6, 1.3, 3.8], [67.4, 1.0, 8.4], [65.2, 1.35, 4.6], [67.4, 1.0, 8.4], 46, 44), dof: { cInf: 0 }, subjects: () => [[67, 1.4, 7.2]] },
  { a: C("fields"), light: day, scene: "B-drone", rig: drone([60, 2.5, 2], [62, 7, -4], [66, 12, -10], [70, 15, -14], [64, 1, 12], [66, 0, 26], 46, 48), dof: { cInf: 0 } },
  // L7 dusk: the speaker truck, sound rings pouring out
  { a: L(7), light: day, scene: "C", sunAz: 155, sunEl: 13, rig: move([-75, 1.1, -1.5], [-70, 2.4, -10], [-73.6, 1.5, -2.6], [-70, 2.6, -10], 48, 44), dof: { cInf: 0 } },
  { a: C("engines"), light: day, scene: "C", sunAz: 155, sunEl: 13, rig: orbit(SPK, 10, 2.4, 205, 160, 2.2, 46), dof: { cInf: 0 } },
  // L8 the radio man
  { a: L(8), light: day, scene: "C", sunAz: 155, sunEl: 13, whipIn: 1, rig: move([-62.5, 1.25, -7.4], [-62, 1.05, -4], [-62.3, 1.2, -6.6], [-62, 1.05, -4], 40, 38), dof: { cInf: 10, focus: () => [-62, 1.1, -4] },
    subjects: () => [[-62, 1.1, -4]] },
  // L9 the café: wide, the general, the spy
  { a: L(9), light: day, scene: "D", rig: move([-69.4, 1.8, 22.5], [-69.4, 1.8, 38], [-69.4, 1.7, 24], [-69.4, 1.7, 38], 58, 56), dof: { cInf: 0 },
    subjects: () => [[GEN[0], 1.5, GEN[2]], [SPY[0], 1.1, SPY[2]]] },
  { a: C("loudly"), light: day, scene: "D", punch: 1, rig: move([-72.1, 1.6, 33.4], [-72.5, 1.6, 36.6], [-72.2, 1.6, 34.0], [-72.5, 1.62, 36.6], 42, 40), dof: { cInf: 10, focus: () => [-72.5, 1.6, 36.6] },
    subjects: () => [[GEN[0], 1.55, GEN[2]]] },
  { a: C("spies"), light: day, scene: "D", whipIn: 1, rig: move([-66.0, 1.15, 33.3], [-66.4, 1.05, 36.2], [-66.1, 1.15, 33.9], [-66.4, 1.05, 36.2], 42, 40), dof: { cInf: 10, focus: () => [-66.4, 1.1, 36.2] },
    subjects: () => [[SPY[0], 1.1, SPY[2]]] },
  // L10 the Rhine: big drone reveal
  { a: L(10), light: day, scene: "E-drone", rig: drone([-30, 22, 40], [-20, 20, 62], [-8, 16, 74], [0, 12, 78], [0, 0, 120], [0, 0, 150], 50, 48), dof: { cInf: 0 } },
  // L11 low pass over the rubber divisions, then up on "divisions"
  { a: L(11), light: day, scene: "E", rig: move([-34, 3.4, 74], [-12, 1.0, 98], [-18, 3.6, 75], [4, 1.0, 98], 46, 44), dof: { cInf: 0 } },
  { a: C("faked"), light: day, scene: "E", rig: move([-6, 3.0, 78], [10, 1.0, 98], [2, 3.4, 77], [16, 1.0, 98], 46, 44), dof: { cInf: 0 } },
  { a: C("divisions"), light: day, scene: "E", punch: 1, rig: move([0, 9, 68], [0, 0, 100], [0, 20, 60], [0, 0, 104], 50, 50), dof: { cInf: 0 } },
  // L12 the German bank: guns swing toward the balloons
  { a: L(12), light: day, scene: "E", rig: move([-19, 1.8, 175.6], [-10, 1.3, 182], [-18, 1.8, 176.6], [-10.5, 1.3, 182], 48, 46), dof: { cInf: 0 },
    subjects: () => [[GERS[0][0], 1.5, GERS[0][2]]] },
  { a: C("aimed"), light: day, scene: "E", punch: 1, rig: move([5.8, 1.4, 184.6], [1.4, 1.1, 180.4], [5.2, 1.35, 184.0], [1.4, 1.1, 180.4], 46, 44), dof: { cInf: 8, focus: () => [0, 1.0, 179.6] },
    subjects: () => [[GERS[1][0], 1.5, GERS[1][2]]] },
  { a: C("balloons"), light: day, scene: "E", whipIn: 1, rig: move([8.5, 1.6, 95.5], [4, 1.2, DUD[2]], [7.6, 1.5, 96.6], [4, 1.1, DUD[2]], 44, 42), dof: { cInf: 0 } },
  // L13 the real army crossing somewhere else
  { a: L(13), light: day, scene: "F-drone", rig: drone([182, 9, 92], [186, 7, 100], [190, 5, 106], [192, 4, 110], [203, 0.5, 130], [204, 0.5, 138], 46, 44, 0.05), dof: { cInf: 0 } },
  // L14 the magic trick: one hand waves, the other works
  { a: L(14), light: day, scene: "E", rig: move([-5.7, 1.5, 76.6], [-6, 1.6, 80], [-5.85, 1.5, 77.3], [-6, 1.62, 80], 40, 38), dof: { cInf: 10, focus: () => [-6, 1.6, 80] },
    subjects: () => [[-6, 1.5, 80]] },
  { a: C("while"), light: day, scene: "F", whipIn: 1, rig: move([189, 1.4, 122], [201, 0.8, 140], [191, 1.4, 125], [202, 0.8, 145], 44, 42), dof: { cInf: 0 } },
  // L15 top secret: the depot deflates, the stamp slams down
  { a: L(15), light: day, scene: "B", rig: move([55, 3.2, -6], [62, 0.8, 22], [56, 2.7, -2.5], [62, 0.8, 22], 48, 46), dof: { cInf: 0 } },
  { a: C("secret"), light: day, scene: "B", punch: 1, rig: move([58, 2.2, 4], [62, 0.8, 22], [58.6, 2.0, 6.5], [62, 0.8, 22], 46, 44), dof: { cInf: 0 } },
  // L16 the medal
  { a: L(16), light: day, scene: "B", rig: move([52.8, 1.6, -6.5], [52.8, 1.4, 3], [52.8, 1.55, -5.2], [52.8, 1.42, 3], 58, 56), dof: { cInf: 8, focus: () => [52, 1.4, 3.2] },
    subjects: () => [[MEDAL[0][0], 1.5, 3], [MEDAL[3][0], 1.5, 2.7]] },
  { a: C("medal"), light: day, scene: "B", punch: 1, rig: move([52.1, 1.4, 0.9], [52, 1.3, 3.2], [52.1, 1.4, 1.3], [52, 1.32, 3.2], 40, 38), dof: { cInf: 10, focus: () => [52, 1.3, 3.2] },
    subjects: () => [[52, 1.4, 3.2]] },
  // L17 callback: four men lift a tank again ... the leak
  { a: L(17), light: day, scene: "A", rig: move([-1.6, 1.7, -15], [0, 2.0, 0], [-1.3, 1.7, -13.6], [0, 2.1, 0], 54, 54), dof: { cInf: 0 },
    subjects: () => [[-1.9, 1.5, -1.5], [1.9, 1.5, -1.5]] },
  { a: C("leak"), light: day, scene: "A", punch: 1, rig: move([0.6, 1.0, -9.6], [0, 2.0, 0], [0.5, 1.1, -8.8], [0, 2.0, 0], 60, 58), dof: { cInf: 0 },
    subjects: () => [[-1.9, 1.5, -1.5], [1.9, 1.5, -1.5]] },
];
export const SHOTS = finishShots(PRE, TOTAL) as Shot[];
export const { camAt, dofAt, layersAt } = makeCamera(SHOTS);
