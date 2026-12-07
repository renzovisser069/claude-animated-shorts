// Where things are in our Strasbourg (metres; y up). The square is centred on the origin; the cathedral stands north
// (+z) behind the square's houses; Frau Troffea's lane runs south (-z) from the square; the shrine hill lies far west.
export type V3 = [number, number, number];
export const SQ = 34;                         // the square spans -SQ..SQ in x and z
export const STAGE: V3 = [0, 0, 9];           // wooden stage (9 x 5 m, 0.9 m high), front edge faces -z
export const STAGE_H = 0.9;
export const FOUNTAIN: V3 = [-15, 0, -12];
export const SIGN: V3 = [9, 0, -12];          // the council's decree board
export const LANE_X = 0;                      // Troffea's lane: x in -5..5, z from -SQ down to -110
export const TROFFEA_DOOR: V3 = [-5.5, 0, -63.2]; // her front door (house on the west side of the lane, facing +x)
export const BENCH: V3 = [-24, 0, 4];         // the yawn chain bench (along z, people face +x)
export const CATHEDRAL: V3 = [0, 0, 96];      // west front faces -z (toward the square)
export const HILL: V3 = [-300, 0, 40];        // shrine hill (peak height HILL_H)
export const HILL_H = 26;
export const CHAPEL: V3 = [-300, HILL_H, 40];
