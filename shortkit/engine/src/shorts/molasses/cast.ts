// Molasses cast (lively standard): runners fleeing the wave, workers at the tank, people under the El, the owners in
// top hats, the painter on his ladder, neighbours with buckets + a kid licking his finger, people stuck in the cold
// syrup, rescuers (sailors + nurses) wading, a dock worker, a man sniffing the sweet air. HUD words on key beats.
import { Stage, CamInfo, beginStage, fxAt, pop, sweat, q, hh } from "../../engine/cards";
import { Outfit, Expr, Pen, INK } from "../../engine/toon";
import { act, cheer, tears } from "../../engine/life";
import { SHOTS, camAt, C, L, RUNNERS, OWNERS, PAINTER, NEIGHBORS, KID, STUCK, RESCUERS, DOCKER, SNIFFER, stateOf, frontAt, TR, EL_Z } from "./story";

const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067", "#a5683f"];
const TOWN = (v: number): Outfit => ({ jacket: ["#4a4038", "#2f3a4a", "#5a3a2a", "#3a4a3a", "#6a5a4a", "#2a2a30"][v % 6], pants: ["#2e2a28", "#3a3a40", "#4a4036"][v % 3],
  boots: "#1d1b1a", hat: v % 4 === 3 ? "hair" : ["flatcap", "cap", "flatcap"][v % 3] as Outfit["hat"], cap: ["#2a2622", "#3a3430", "#4a3a2a"][v % 3], hair: "#3a2618",
  skin: SK[v % 5], moustache: v % 3 === 0 ? "#3a2a1e" : undefined });
const WORKER = (v: number): Outfit => ({ jacket: ["#3f5a7a", "#5a5040", "#4a3a30"][v % 3], pants: "#3a342e", boots: "#1d1b1a", hat: "cap", cap: "#2a2a2a", skin: SK[(v + 1) % 5], belt: "#5a3a26" });
const OWNER: Outfit = { jacket: "#1e1e24", pants: "#2a2a30", boots: "#141414", hat: "tophat", cap: "#121212", buttons: "#c9a84a", moustache: "#5a4030", build: "stout", skin: "#f5d0a8" };
const PAINT: Outfit = { jacket: "#d8d0c0", pants: "#bdb3a0", boots: "#3a2a1e", hat: "cap", cap: "#e8e0d0", skin: "#ecd0b6" };
const KIDO: Outfit = { jacket: "#8a3a2a", pants: "#3a3f52", boots: "#3a2a1e", hat: "cap", cap: "#2a3a5a", build: "kid", skin: "#ffe2c2" };
const SAILOR: Outfit = { jacket: "#1f2a48", pants: "#1f2a48", boots: "#151515", hat: "cap", cap: "#f2f2f2", buttons: "#e8e0c0", skin: "#f5c9a0" };
const NURSE: Outfit = { jacket: "#e8e4dc", pants: "#2a3040", boots: "#2a2420", hat: "coif", cap: "#ffffff", skin: "#ffe2c2" };

const word = (p: Pen, text: string, k: number, col = "#fff4d6") => {
  const g = p.g, s = 0.55 + 0.45 * k; g.save(); g.translate(512, 150); g.scale(s, s); g.globalAlpha = Math.min(1, k * 1.5);
  g.font = "900 150px Inter, Arial Black, sans-serif"; const fs = Math.min(150, (150 * 880) / g.measureText(text).width);
  g.font = `900 ${fs.toFixed(0)}px Inter, Arial Black, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 26 * fs / 150; g.strokeStyle = INK; g.strokeText(text, 0, 0); g.fillStyle = col; g.fillText(text, 0, 0); g.restore();
};
/** a word card in front of the lens (follows the camera), 80 % of the frame width */
const hudAt = (out: Stage, id: number, f: number, key: string, text: string, k0: number, oy = 0.4, col?: string) => {
  const k = Math.max(0, Math.min(1, k0)); if (k <= 0) return;
  const c = camAt(id, f), dir = c.look.map((v, i) => v - c.pos[i]), n = Math.hypot(...dir), d = 2.2;
  const fw = 2 * d * Math.tan((c.fov * Math.PI) / 360) * (9 / 16), w = 0.8 * fw, fh = fw * 16 / 9;
  fxAt(out, `${key}${q(k, 10)}`, 1024, 300, (p) => word(p, text, k, col), [c.pos[0] + dir[0] / n * d, c.pos[1] + dir[1] / n * d + oy * fh / 1.6, c.pos[2] + dir[2] / n * d], w, w * 0.293);
};
const run = (t: number, i: number) => ({ phase: q((t * 2.6 + hh(i, 3)) % 1, 24) });

export const stage = (id: number, t: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, s = SHOTS[id - 1], st = stateOf(id, f);
  beginStage(s.light, cam.sun);
  const near = (x: number, z: number, r = 45) => Math.hypot(cam.pos.x - x, cam.pos.z - z) < r;
  const to = (x: number, z: number): [number, number] => [cam.pos.x - x, cam.pos.z - z];
  const pin = (n: number) => Math.min(1, Math.max(0, n));

  // ---------------- HUD ----------------
  if (f < L(1)) hudAt(out, id, f, "hook", "WHAT IS THIS WAVE?", 1, 0.55, "#ffd23e");
  if (f >= C("molasses") && f < L(2)) hudAt(out, id, f, "mol", "MOLASSES", pin((f - C("molasses")) / 5), 0.55, "#ffb050");
  if (f >= L(2) && f < C("giant")) hudAt(out, id, f, "y1919", "BOSTON, 1919", pin((f - L(2) - 2) / 6), 0.55);
  if (f >= L(3) && f < C("faster")) hudAt(out, id, f, "gal", "2,300,000 GALLONS", pin((f - L(3) - 2) / 5), 0.55);
  if (f >= C("faster") && f < L(4)) hudAt(out, id, f, "mph", "35 MPH", pin((f - C("faster")) / 5), 0.55, "#ff6a5a");
  if (f >= L(4) && f < L(5)) hudAt(out, id, f, "ft", "25 FEET", pin((f - L(4) - 2) / 5), 0.55);
  if (f >= L(6) && f < L(9)) hudAt(out, id, f, "before", "THE DAY BEFORE", 0.8, 0.62, "#f2e2c0");
  if (f >= L(10) && f < L(11)) hudAt(out, id, f, "days", "4 DAYS", pin((f - L(10) - 4) / 6), 0.55);
  if (f >= C("summer") && f < L(12)) hudAt(out, id, f, "summer", "UNTIL SUMMER", pin((f - C("summer")) / 6), 0.55);

  // ---------------- the wave: runners in the side street ----------------
  if (typeof st === "number" && s.scene === "street") {
    RUNNERS(f).forEach((p, i) => {
      if (Math.hypot(cam.pos.x - p[0], cam.pos.z - p[2]) < 2.2) return;
      const look = i % 3 === 0;   // some look back over their shoulder
      act(out, cam, t, 1 + i, TOWN(i), `run${i}`, p[0], 0, p[2], 0.15 * Math.sin(i), 1,
        { mode: "march", expr: (["terrified", "shock", "terrified", "pained", "shock", "terrified"] as Expr[])[i], ...run(t, i), look: look ? -1 : 0, headTilt: look ? -15 : 8 },
        { hop: 0.25 * Math.abs(Math.sin(t * 8 + i)), lean: 0.14 }, 1.4);
      if (i < 3 && f % 40 < 30) pop(out, f, s.a + 3 + i * 5, "!", [p[0], 2.3, p[2]], 0.45);
      if (i % 2 === 0) sweat(out, t, i, p[0], 0, p[2], cam);
    });
    // the man for scale in the worm's-eye shot (just ahead of the wall)
    if (f >= L(4) && f < L(5)) { const zf = -2 + frontAt(2.6) - (32 - TR);
      act(out, cam, t, 9, TOWN(7), "scale", 0.6, 0, zf + 3.2, 0.2, 1, { mode: "march", expr: "terrified", ...run(t, 9), look: -1 }, { hop: 0.2 * Math.abs(Math.sin(t * 8)), lean: 0.16 }, 1.4); }
  }
  // ---------------- the tank yard: workers before + during the burst, people under the El ----------------
  if (s.scene === "yard" && near(0, -14, 40)) {
    const W: [number, number][] = [[3.2, -15.8], [-4.6, -14.2], [8.4, -12.6], [-9.6, -11.4], [12.4, -9.4]];
    W.forEach(([x, z], i) => {
      if (st === "before") { if (f >= L(6)) return;
        act(out, cam, t, 20 + i, WORKER(i), `wk${i}`, x, 0, z, ...to(x, z), { mode: "stand", expr: (["neutral", "smile", "whistle", "grin", "neutral"] as Expr[])[i], look: i % 2 ? 1 : -1, headTilt: 10 }, {}, 1.0); return; }
      if (typeof st !== "number") return;
      // flee from the tank (away from it, toward the camera side)
      const fl = Math.min(6, st * 4.5), dx = x / (Math.hypot(x, z + 34) || 1), dz = (z + 34) / (Math.hypot(x, z + 34) || 1);
      const px = x + dx * fl, pz = z + dz * fl;
      act(out, cam, t, 20 + i, WORKER(i), `wk${i}`, px, 0, pz, dx, dz, { mode: "march", expr: i % 2 ? "terrified" : "shock", ...run(t, i + 20) }, { hop: 0.3 * Math.abs(Math.sin(t * 9 + i)), lean: 0.16 }, 1.5);
      pop(out, f, s.a + 2 + i * 3, "!", [px, 2.3, pz], 0.5);
    });
    // people under the El on Commercial Street (L5 shots): look up, point, run
    if (typeof st === "number" && f >= L(5) && f < L(6)) [[5.6, -2.8], [7.4, -4.2], [3.4, -1.6], [9.4, -1.8]].forEach(([x, z], i) => {
      const snap = f >= C("snapped");
      act(out, cam, t, 30 + i, TOWN(i + 2), `el${i}`, x, 0, z, ...to(x, z), { mode: snap ? "march" : "stand", expr: snap ? "terrified" : "shock", prop: snap ? null : "point", look: -1, headTilt: -14, ...(snap ? run(t, i) : {}) },
        snap ? { hop: 0.3 * Math.abs(Math.sin(t * 9 + i)), lean: 0.15 } : { lean: -0.1 }, 1.4);
      if (!snap) pop(out, f, L(5) + 3 + i * 4, "!", [x, 2.3, z], 0.5);
    });
    // ---- the flashback: owners, painter, neighbours with buckets, the kid ----
    if (st === "before" && f >= L(6) && f < L(9)) {
      OWNERS.forEach((p, i) => act(out, cam, t, 40 + i, { ...OWNER, moustache: i ? undefined : OWNER.moustache }, `own${i}`, p[0], 0, p[2], ...to(p[0], p[2]),
        { mode: "stand", expr: f >= L(7) ? (i ? "grin" : "proud") : "stern", prop: i === 0 && f >= L(7) ? "point" : null, look: i ? -1 : 1 }, {}, 1.0));
      act(out, cam, t, 45, PAINT, "painter", PAINTER[0] + 0.05, PAINTER[1] - 1.6, PAINTER[2] + 0.55, 0.3, 1,
        { mode: "stand", expr: f >= C("brown") ? "whistle" : "smile", prop: ["pan", q(0.5 + 0.5 * Math.sin(t * 7), 6)], wave: Math.sin(t * 6) }, { shadow: false }, 1.0);
      if (f >= L(8)) NEIGHBORS.forEach((p, i) => act(out, cam, t, 50 + i, TOWN(i + 8), `nb${i}`, p[0], 0, p[2], ...to(p[0], p[2]),
        { mode: "stand", expr: (["grin", "laugh", "smile", "lick"] as Expr[])[i], prop: i === 1 ? ["pan", 0.3] : null }, f >= C("free") ? cheer(t, i) : {}, 1.2));
      if (f >= L(8)) act(out, cam, t, 58, KIDO, "kid", KID[0], 0, KID[2], ...to(KID[0], KID[2]), { mode: "stand", expr: "lick", prop: "point", headTilt: 10 * Math.sin(t * 4) }, f >= C("free") ? cheer(t, 8) : {}, 1.3);
    }
  }
  // ---------------- after: stuck in the cold syrup, rescuers ----------------
  if (st === "after" && s.scene !== "harbor") {
    STUCK.forEach((p, i) => { if (!near(p[0], p[2], 40)) return;
      act(out, cam, t, 60 + i, TOWN(i + 3), `st${i}`, p[0], -0.35, p[2], ...to(p[0], p[2]), { mode: "stand", expr: (["pained", "cry", "exhausted", "terrified"] as Expr[])[i], prop: i === 0 ? "fists" : null, headTilt: 12 * Math.sin(t * 3 + i) },
        { lean: 0.12 * Math.sin(t * 5 + i), shadow: false }, 1.2);
      if (i === 0 && f >= C("glue")) sweat(out, t, i, p[0], -0.35, p[2], cam);
      if (i === 1) tears(out, t, p[0], -0.35, p[2], 61);
    });
    RESCUERS.forEach((p, i) => { if (!near(p[0], p[2], 40)) return;
      const k = ((f - L(9)) / 30) * 0.4; act(out, cam, t, 70 + i, i % 2 ? NURSE : SAILOR, `res${i}`, p[0] + Math.sin(k + i) * 0.4, -0.3, p[2] + k * 0.6, ...to(p[0], p[2]),
        { mode: "march", expr: (["exhausted", "pained", "cry", "exhausted", "nervous"] as Expr[])[i], ...{ phase: q((t * 0.7 + i * 0.3) % 1, 24) }, prop: i === 0 ? "point" : null, look: i % 2 ? 1 : -1 },
        { shadow: false, lean: 0.06 }, 0.6);
      if (i === 2 && f >= C("everyone") - 20) tears(out, t, p[0], -0.3, p[2], 72);
    });
  }
  // ---------------- the harbour ----------------
  if (s.scene === "harbor" && near(DOCKER[0], DOCKER[2], 30)) {
    act(out, cam, t, 80, WORKER(4), "dock", DOCKER[0], 0, DOCKER[2], ...to(DOCKER[0], DOCKER[2]), { mode: "stand", expr: "exhausted", headTilt: -12, look: 1 }, {}, 0.5);
    act(out, cam, t, 81, TOWN(11), "dock2", DOCKER[0] - 1.6, 0, DOCKER[2] + 0.6, ...to(DOCKER[0] - 1.6, DOCKER[2] + 0.6), { mode: "stand", expr: "cry", headTilt: -8 }, {}, 0.5);
    tears(out, t, DOCKER[0] - 1.6, 0, DOCKER[2] + 0.6, 81);
  }
  // ---------------- the loop line: a calm street, a man sniffs the sweet air ----------------
  if (s.scene === "street" && st === "before") {
    act(out, cam, t, 90, TOWN(1), "sniff", SNIFFER[0], 0, SNIFFER[2], ...to(SNIFFER[0], SNIFFER[2]), { mode: "stand", expr: f > L(12) + 20 ? "smile_closed" : "relief", headTilt: -12 + 6 * Math.sin(t * 5) }, {}, 1.0);
    [[-3.2, 21], [3.8, 19], [-2.0, 14], [4.4, 33]].forEach(([x, z], i) => act(out, cam, t, 91 + i, TOWN(i + 4), `walk${i}`, x, 0, z + (f / 30) * 0.8 * (i % 2 ? 1 : -1), 0, i % 2 ? 1 : -1,
      { mode: "stroll", expr: (["smile", "whistle", "neutral", "grin"] as Expr[])[i], phase: q((t * 1.6 + i * 0.3) % 1, 24) }, {}, 0.8));
  }
  void EL_Z;
  return out;
};
