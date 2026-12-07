// Shot list of the demo short. Copy this folder to start a new short: change places, the PRE list and the cues.
import WORDS from "./words.json";
import LINES from "./lines.json";
import { makeCues } from "../../engine/cues";
import { V3, ShotBase, move, orbit, drone, makeCamera, finishShots } from "../../engine/camera";

export const { cue: C, lineStart: L, total: TOTAL } = makeCues(WORDS, LINES);
// ---- places ----
export const TREE: V3 = [0, 0, 20];
export const KID: V3 = [-2.2, 0, 16.6];
export const ROAD_Z = 34;
// ---- shots ----
export type Shot = ShotBase & { gust?: number };
const PRE: Omit<Shot, "id" | "b">[] = [
  // drone flight: high over the far meadow, sweeping down to the kid under the tree
  { a: 0, light: "day", scene: "meadow", rig: drone([-34, 16, -36], [-24, 9, -14], [-10, 3.2, 2], [-3.4, 1.55, 11.8], [0, 3, 20], [-2.2, 1.3, 16.6], 46, 40, 0.06), dof: { cInf: 0 } },
  // "farmer": a close look, slow push
  { a: C("farmer"), light: "day", scene: "meadow", punch: 1, rig: move([-1.4, 1.25, 14.3], [-2.2, 1.3, 16.6], [-1.6, 1.25, 14.9], [-2.2, 1.32, 16.6], 38, 34), dof: { cInf: 12, focus: () => [-2.2, 1.35, 16.6] }, subjects: () => [[-2.2, 1.3, 16.6]] },
  // "And he is about to lose his hat": whip in, low orbit, the wind picks up
  { a: L(1), light: "day", scene: "meadow", whipIn: 1, gust: L(1), rig: orbit(KID, 3.6, 0.9, -40, 25, 1.2, 40, 0.05), dof: { cInf: 9, focus: () => [-2.2, 1.3, 16.6] }, subjects: () => [[-2.2, 1.3, 16.6]] },
];
export const SHOTS = finishShots(PRE, TOTAL) as Shot[];
export const { camAt, dofAt, layersAt } = makeCamera(SHOTS);
