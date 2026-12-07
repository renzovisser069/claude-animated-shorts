// Outfit library (our own cast designs). Add new ones here; a short picks from them.
import { Outfit, SKINS, DIGGER, MAJOR, farmer, KID, PARENT, RIFLEMAN, OFFICER, soldier } from "./toon";
export { DIGGER, MAJOR, farmer, KID, PARENT, RIFLEMAN, OFFICER, soldier };
// ---- medieval (Strasbourg 1518) ----
export const TROFFEA: Outfit = { jacket: "#2f6a4a", pants: "#4a3a30", boots: "#5a3b2a", dress: "#3f8a5a", hat: "coif", skin: "#ffe2c2" };
export const TROFFEA_RED: Outfit = { ...TROFFEA, boots: "#d42a32" };
export const WOMAN = [0, 1, 2, 3, 4].map((v): Outfit => ({ jacket: ["#8c3b4a", "#2f4f8a", "#8a6a2a", "#5a3d8a", "#4d6a2a"][v], pants: "#4a3a30", boots: "#4a3426",
  dress: ["#b5553f", "#3f6fb5", "#c9a24a", "#7b5ac9", "#5d7a3a"][v], hat: "coif", skin: SKINS[v % 4] }));
export const MAN = [0, 1, 2, 3, 4, 5].map((v): Outfit => ({ jacket: ["#8c3b4a", "#3f6fb5", "#5d7a3a", "#b5653f", "#2f5f6a", "#7a5a3a"][v], pants: ["#3b3f52", "#5b4a3a"][v % 2],
  boots: "#4a3426", hat: "flatcap", cap: ["#2e2a36", "#8c2a35", "#2f4f6a", "#5a3b2a"][v % 4], hair: ["#f4f1ea", "#e8c45a", "#c0353a"][v % 3], skin: SKINS[(v + 2) % 4],
  moustache: v % 3 === 1 ? "#4a3426" : undefined }));
export const DOCTOR = [0, 1, 2].map((v): Outfit => ({ jacket: "#26232b", pants: "#26232b", boots: "#1d1b22", dress: "#2b2731", hat: "flatcap", cap: "#1d1b22", hair: "#26232b",
  moustache: ["#8a8a8a", "#4a3426", "#cfcfcf"][v], skin: SKINS[v], build: v === 1 ? "stout" : "adult" }));
export const COUNCIL: Outfit = { jacket: "#8c2a35", pants: "#3b2a30", boots: "#2a1e1a", dress: "#8c2a35", hat: "flatcap", cap: "#1d1b22", hair: "#f4f1ea", buttons: "#e8c45a",
  sash: "#e8c45a", moustache: "#4a3020", build: "stout", skin: "#f5c9a0" };
export const PIPER: Outfit = { jacket: "#d9a441", pants: "#3b3f52", boots: "#4a3426", hat: "flatcap", cap: "#b5332f", hair: "#f4f1ea", skin: "#ecd0b6" };
export const DRUMMER: Outfit = { jacket: "#3f6fb5", pants: "#5b4a3a", boots: "#4a3426", hat: "flatcap", cap: "#2e2a36", hair: "#e8c45a", skin: "#c99067", moustache: "#2a201a" };
export const PRO = [0, 1].map((v): Outfit => (v ? { jacket: "#f0c02c", pants: "#3b3f52", boots: "#e2453c", hat: "flatcap", cap: "#e2453c", hair: "#2f8a4f", skin: "#f5c9a0" }
  : { jacket: "#e2453c", pants: "#4a3a30", boots: "#f0c02c", dress: "#e2453c", hat: "coif", skin: "#ecd0b6" }));
export const townie = (i: number): [Outfit, string] => (i % 2 ? [WOMAN[i % 5], `w${i % 5}`] : [MAN[i % 6], `m${i % 6}`]);

// ---- modern (countryside / town) ----
export const MODERN = [0, 1, 2, 3, 4, 5].map((v): Outfit => ({ jacket: ["#2f7fd0", "#e2453c", "#3f9a5a", "#f0b82c", "#7b5ac9", "#2f5f6a"][v], pants: ["#2f3a5a", "#5b4a3a", "#3b3f52"][v % 3],
  boots: ["#f4f1ea", "#2a2a30", "#8a5a34"][v % 3], hat: v % 2 ? "hair" : "cap", hair: ["#5a3b2a", "#2a201a", "#c98a4a"][v % 3], cap: ["#f0c02c", "#2f7fd0", "#e2453c"][v % 3], skin: SKINS[v % 4] }));
/** our own kid lead for countryside stories: yellow cap, purple tee, jeans (not anyone else's character) */
export const LEAD_KID: Outfit = { jacket: "#7b4fc9", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#f0c02c", build: "kid", skin: "#f5c9a0" };
