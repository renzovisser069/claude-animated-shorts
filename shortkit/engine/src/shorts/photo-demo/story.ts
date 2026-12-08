// Photo-look demo shots (cues from the demo-meadow voice lines).
import WORDS from "./words.json";
import LINES from "./lines.json";
import { makeCues } from "../../engine/cues";
import { V3, ShotBase, move, orbit, drone, makeCamera, finishShots } from "../../engine/camera";
export const { cue: C, lineStart: L, total: TOTAL } = makeCues(WORDS, LINES);
export const TANK: V3 = [3, 0, 20];
export const GI: V3 = [-1.2, 0, 15.6];
export const ROAD_Z = 34;
const PRE: Omit<ShotBase, "id" | "b">[] = [
  { a: 0, light: "day", scene: "drone", rig: drone([-30, 14, -30], [-20, 8, -10], [-8, 3, 4], [-4, 1.7, 9.5], [3, 1, 20], [1, 1.4, 18], 46, 42, 0.05), dof: { cInf: 0 } },
  { a: C("farmer"), light: "day", scene: "m", punch: 1, rig: move([-0.6, 1.3, 12.6], [-1.2, 1.35, 15.6], [-0.7, 1.3, 13.2], [-1.2, 1.38, 15.6], 40, 36), dof: { cInf: 10, focus: () => [-1.2, 1.4, 15.6] }, subjects: () => [[-1.2, 1.4, 15.6]] },
  { a: L(1), light: "day", scene: "m", whipIn: 1, rig: orbit(TANK, 8.5, 1.4, -70, -20, 1.4, 44), dof: { cInf: 0 } },
];
export const SHOTS = finishShots(PRE, TOTAL) as ShotBase[];
export const { camAt, dofAt, layersAt } = makeCamera(SHOTS);
