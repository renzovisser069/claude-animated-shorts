// Ghost Army cast: four GIs + two French cyclists (Normandy), the lead artist + depot crew, the radio man, the fake
// general + the spy in the café, German gunners, GIs in the assault boats. Expressions change on every line.
import { Stage, CamInfo, beginStage, guy, fxAt, pop, sweat, q, hh } from "../../engine/cards";
import { Outfit, Expr, Pen, SKINS, fxPuff, fxBurst, farmer, INK } from "../../engine/toon";
import { fxSpark } from "../../engine/fxplus";
import {
  SHOTS, C, L, SOLD, FR1, FR2, tankA, bikeX, LEAD_B, INF_T, INF_TR, INF_C, RADIO, GEN, SPY, GERS, GUNS, DUD, BOATS, boatZ, LEAD_R, MEDAL,
  ROWS, ramp, gunAim, dudFlat,
} from "./story";
import type { V3 } from "../../engine/camera";

const GI = (v: number, extra: Partial<Outfit> = {}): Outfit => ({ jacket: "#6b6b45", pants: "#5c5a3f", boots: "#3a2a1e", hat: "cap", cap: "#575a38", belt: "#8a7a50",
  skin: SKINS[v % 4], moustache: v % 4 === 2 ? "#4a3426" : undefined, ...extra });
const LEAD: Outfit = GI(1, { cap: "#7d7c48", jacket: "#727149" });
const FRA: Outfit = { ...farmer(1), moustache: "#4a3426" };
const FRB: Outfit = { jacket: "#3f5f8a", pants: "#5b4a3a", boots: "#4a3426", hat: "flatcap", cap: "#2e2a36", skin: SKINS[2] };
const GENL: Outfit = { jacket: "#7a6a48", pants: "#5e5034", boots: "#2a1e1a", hat: "cap", cap: "#5e5034", buttons: "#e8c45a", moustache: "#4a3020", build: "stout", skin: SKINS[0], belt: "#3a2a1e" };
const SPYO: Outfit = { jacket: "#3b3f52", pants: "#2e2a36", boots: INK, hat: "flatcap", cap: "#1d1b22", moustache: "#2a201a", skin: SKINS[3] };
const GER = (v: number): Outfit => ({ jacket: "#7e8784", pants: "#4a4e54", boots: "#1e1c1c", hat: "cap", cap: "#5a6266", belt: "#2a2420", skin: SKINS[(v + 1) % 4] });

// ---- 2D effects ----
const rings = (p: Pen, u: number) => {
  const g = p.g; g.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    const w = (u + k / 3) % 1, r = 40 + 200 * w, a = 1 - w;
    g.strokeStyle = `rgba(255,236,170,${(0.85 * a).toFixed(3)})`; g.lineWidth = 16 * (1 - 0.6 * w);
    g.beginPath(); g.arc(256, 256, r, -0.7, 0.7); g.stroke(); g.beginPath(); g.arc(256, 256, r, Math.PI - 0.7, Math.PI + 0.7); g.stroke();
  }
};
const stamp = (p: Pen, k: number, year: boolean) => {
  const g = p.g, s = 1 + 1.6 * (1 - k);
  g.save(); g.translate(512, 256); g.rotate(-0.16); g.scale(s, s); g.globalAlpha = Math.min(1, k * 1.5);
  g.strokeStyle = "#c8231f"; g.lineWidth = 18; g.strokeRect(-400, -120, 800, 240);
  g.fillStyle = "#c8231f"; g.font = "900 150px Inter, Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("TOP SECRET", 0, -8);
  g.restore();
  if (year) { g.fillStyle = "#fff6dc"; g.strokeStyle = INK; g.lineWidth = 14; g.font = "900 120px Inter, Arial Black, sans-serif"; g.textAlign = "center";
    g.strokeText("until 1996", 512, 470); g.fillText("until 1996", 512, 470); }
};
const medal = (p: Pen, k: number) => {
  const g = p.g, s = 0.4 + 0.6 * k;
  g.save(); g.translate(128, 150); g.scale(s, s);
  g.fillStyle = "#2f4f9a"; g.beginPath(); g.moveTo(-40, -150); g.lineTo(40, -150); g.lineTo(18, -30); g.lineTo(-18, -30); g.closePath(); g.fill();
  g.fillStyle = "#c8231f"; g.fillRect(-10, -150, 20, 120);
  g.fillStyle = "#e8b83a"; g.strokeStyle = "#8a6416"; g.lineWidth = 10; g.beginPath(); g.arc(0, 30, 62, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#fff2b0"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 14 : 34; g.lineTo(r * Math.cos(a), 30 + r * Math.sin(a)); } g.closePath(); g.fill();
  g.restore();
};
const sparks = (out: Stage, t: number, c: V3, n: number, spread: number, size = 0.3) => {
  for (let k = 0; k < n; k++) { const kk = q(((t * 2 + k / n) % 1), 12);
    fxAt(out, `spk${kk}`, 200, 200, (p) => fxSpark(p, kk), [c[0] + (hh(k, 70) - 0.5) * spread, c[1] + (hh(k, 71) - 0.5) * spread, c[2] + (hh(k, 72) - 0.5) * 0.4], size, size); }
};
const puffs = (out: Stage, t: number, c: V3, n: number, size: number, rate = 2.5) => {
  for (let k = 0; k < n; k++) { const u = q(((t * rate + k / n) % 1), 15); fxAt(out, `puff${u}`, 300, 300, (p) => fxPuff(p, u), [c[0] + (k - (n - 1) / 2) * 0.3, c[1] + u * 0.4, c[2]], size, size, 0, true); }
};
/** a 2D fx card fixed relative to the camera (d metres ahead, ox right, oy up) */
const hud = (out: Stage, cam: CamInfo, key: string, cw: number, ch: number, draw: (p: Pen) => void, d: number, w: number, h: number, oy = 0) => {
  const fwd = { x: cam.right.z, z: -cam.right.x }; // horizontal forward from the right vector
  fxAt(out, key, cw, ch, draw, [cam.pos.x + fwd.x * d, cam.pos.y + oy, cam.pos.z + fwd.z * d], w, h);
};

export const stage = (id: number, t: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] }, s = SHOTS[id - 1], zone = s.scene[0];
  beginStage(s.light, cam.sun);
  const toCam = (x: number, z: number): [number, number] => [cam.pos.x - x, cam.pos.z - z];

  if (zone === "A") {
    const a = tankA(f), up = a.y > 1.2, end = f >= L(17), leak = end && f >= C("leak");
    SOLD.forEach((p, i) => {
      // they walk the tank round a little while it is up (it turns with yaw)
      const cs = Math.cos(a.yaw), sn = Math.sin(a.yaw), x = p[0] * cs + p[2] * sn, z = -p[0] * sn + p[2] * cs;
      let expr: Expr = up ? (i % 2 ? "grin" : "proud") : "neutral";
      if (f >= L(2) && f < L(3) && i === 0) expr = "grin";
      if (f >= C("rubber") && f < L(4)) expr = i === 1 ? "laugh" : "smile";
      if (end) expr = leak ? (i % 2 ? "shock" : "terrified") : "proud";
      const [dx, dz] = i === 0 && f >= L(2) && f < L(3) ? [FR1[0] - x, FR1[2] - z] : toCam(x, z);
      const pose = up ? { mode: "dance" as const, phase: 0.25, expr, prop: null } : i === 1 && f >= C("rubber") && !end ? { mode: "stand" as const, expr, prop: "point" as const } : { mode: "stand" as const, expr };
      guy(out, cam, t, 10 + i, GI(i), `gi${i}`, x, 0, z, dx, dz, pose, { hop: leak ? 0.25 * Math.abs(Math.sin(t * 9 + i)) : 0 });
    });
    if (f >= L(2) && f < L(3)) pop(out, f, C("strong"), "!", [SOLD[0][0], 2.35, SOLD[0][2]], 0.4);
    if (leak) { const n = f - C("leak"); if (n < 40) puffs(out, t, [1.2, a.y + 1.5, -1.2], 3, 0.7, 3.5); }
    // the cyclists
    const bx = bikeX(f), stopped = f >= C("watched");
    [FR1, FR2].forEach((p, i) => {
      const x = bx + (p[0] - FR1[0]);
      let expr: Expr = stopped ? (i ? "shock" : "terrified") : "neutral";
      if (f >= L(2) && f < L(4)) expr = i ? "dazed" : "shock";
      if (end) expr = leak ? "laugh" : "shock";
      const [dx, dz] = stopped ? [TANK_X - x, 0 - p[2]] : [1, 0];
      guy(out, cam, t, 20 + i, i ? FRB : FRA, `fr${i}`, x, 0.42, p[2], dx, dz, { mode: "sit", expr, headTilt: stopped ? 0 : 3 * Math.sin(t * 6 + i) });
    });
    if (f >= C("watched") && f < L(2)) { pop(out, f, C("watched") + 4, "!", [FR1[0], 2.5, FR1[2]], 0.45); pop(out, f, C("watched") + 8, "?", [FR2[0], 2.5, FR2[2]], 0.45); }
  }

  if (zone === "B") {
    const medalTime = f >= L(16) && f < L(17), secret = f >= L(15) && f < L(16);
    if (medalTime) {
      MEDAL.forEach((p, i) => guy(out, cam, t, 40 + i, i === 1 ? LEAD : GI(i + 4), i === 1 ? "lead" : `gm${i}`, p[0], 0, p[2], ...toCam(p[0], p[2]),
        { mode: "stand", expr: f >= C("medal") ? (i === 1 ? "laugh" : "proud") : "proud" }, { hop: f >= C("medal") ? 0.3 * Math.max(0, Math.sin(t * 8 + i)) : 0 }));
      const k = q(ramp(f, L(16) + 6, 10), 10);
      fxAt(out, `medal${k}`, 256, 300, (p) => medal(p, k), [52, 1.25, 2.95], 0.28, 0.33);
      if (f >= C("medal")) sparks(out, t, [52, 2.0, 2.8], 6, 2.4, 0.28);
    } else {
      // lead artist in front, crew at the inflatables
      const leadExpr: Expr = f < C("bigger") ? "smile" : "grin";
      guy(out, cam, t, 30, LEAD, "lead", LEAD_B[0], 0, LEAD_B[2], ...toCam(LEAD_B[0], LEAD_B[2]), { mode: "stand", expr: secret ? "nervous" : leadExpr, prop: f >= C("bigger") && f < L(6) ? "point" : null });
      const crew: [V3, number][] = [[[INF_T[0] - 2, 0, INF_T[2] - 2.4], C("blew")], [[INF_TR[0] - 1, 0, INF_TR[2] - 2.8], C("trucks")], [[INF_C[0] - 0.4, 0, INF_C[2] - 1.8], C("cannons")]];
      crew.forEach(([p, at], i) => {
        const pumping = f >= at && f < at + 26, done = f >= at + 26;
        guy(out, cam, t, 31 + i, GI(i + 1), `crew${i}`, p[0], 0, p[2], ...toCam(p[0], p[2]),
          { mode: pumping ? "dance" : "stand", phase: pumping ? q((t * 2.2) % 1, 24) : 0, expr: secret ? "nervous" : done ? "grin" : pumping ? "manic" : "neutral", prop: ["hammer", pumping ? q(Math.abs(Math.sin(t * 9)), 6) : 0] },
          { squash: pumping ? Math.max(0, -Math.sin(t * 14)) * 0.6 : 0 });
        if (f >= at && f < at + 30) puffs(out, t, [p[0] + 1.0, 0.3, p[2] + 1.0], 2, 0.5, 3);
      });
      // more crew among the rows
      for (let i = 0; i < 6; i++) { const x = 46 + i * 8 + hh(i, 3) * 3, z = 17 + (i % 2) * 9; guy(out, cam, t, 50 + i, GI(i), `row${i % 4}`, x, 0, z, ...toCam(x, z), { mode: "stand", expr: secret ? "nervous" : i % 2 ? "smile" : "neutral" }); }
      if (secret && f >= C("secret")) { const k = q(ramp(f, C("secret"), 6), 12); hud(out, cam, `stamp${k}${f >= C("until") ? "y" : ""}`, 1024, 560, (p) => stamp(p, k, f >= C("until")), 1.6, 0.62, 0.34, 0.1); }
    }
  }

  if (zone === "C") {
    // the speaker truck: rings out of the horns; the radio man at his set
    if (f < L(8)) for (const [x, y] of [[-72, 2.45], [-70.9, 2.45], [-71.45, 3.35]]) { const u = q((t * 1.4) % 1, 16); fxAt(out, `ring${u}`, 512, 512, (p) => rings(p, u), [x + 2 + 0, y, -10 + 1.6], 1.6, 1.6); }
    if (f >= C("speakers") && f < L(8)) for (let k = 0; k < 2; k++) { const x = -66.5 - k * 6.5, z = -5.5 - k; guy(out, cam, t, 60 + k, GI(k + 2), `night${k}`, x, 0, z, ...toCam(x, z), { mode: "stand", expr: k ? "grin" : "laugh" }); }
    const talk = f >= L(8);
    guy(out, cam, t, 63, GI(3), "radio", RADIO[0], 0, RADIO[2] - 0.05, ...toCam(RADIO[0], RADIO[2]), { mode: "sit", expr: talk ? (f >= C("orders") ? "grin" : "stern") : "neutral", prop: talk ? "scroll" : null, headTilt: talk ? 4 * Math.sin(t * 7) : 0 });
    if (talk) pop(out, f, C("exist"), "?", [RADIO[0] + 0.3, 2.0, RADIO[2]], 0.45);
  }

  if (zone === "D") {
    const loud = f >= C("loudly");
    guy(out, cam, t, 70, GENL, "gen", GEN[0], 0, GEN[2], ...toCam(GEN[0], GEN[2]), { mode: "stand", expr: loud ? "laugh" : "proud", prop: loud ? "point" : "pipe", headTilt: loud ? 5 * Math.sin(t * 9) : 0 },
      { hop: loud ? 0.2 * Math.max(0, Math.sin(t * 7)) : 0 });
    guy(out, cam, t, 71, GI(2, { cap: "#5e5034" }), "aide", GEN[0] + 1.7, 0, GEN[2] + 0.6, ...toCam(GEN[0] + 1.7, GEN[2] + 0.6), { mode: "sit", expr: "grin" });
    const spyExpr: Expr = f >= C("spies") ? "nervous" : "stern";
    guy(out, cam, t, 72, SPYO, "spy", SPY[0], 0, SPY[2], ...toCam(SPY[0], SPY[2]), { mode: "sit", expr: spyExpr, prop: "scroll", look: f >= C("spies") ? -1 : 0 });
    if (f >= C("spies")) { sweat(out, t, 1, SPY[0], -0.45, SPY[2], cam); pop(out, f, C("spies") + 6, "!", [SPY[0], 1.9, SPY[2]], 0.4); }
    if (loud) for (let k = 0; k < 2; k++) { const u = q((t * 1.8 + k / 2) % 1, 16); fxAt(out, `ring${u}`, 512, 512, (p) => rings(p, u), [GEN[0] + 0.5, 1.7, GEN[2] - 0.3], 1.0, 1.0); }
  }

  if (zone === "E" || zone === "F") {
    // German gunners (only near the camera)
    if (cam.pos.z > 150) GERS.forEach((p, i) => {
      const aimed = gunAim(f) > 0.5;
      guy(out, cam, t, 80 + i, GER(i), `ger${i}`, p[0], 0, p[2], ...toCam(p[0], p[2]), { mode: "stand", expr: aimed ? (i === 1 ? "grin" : "stern") : "shock", prop: aimed && i === 1 ? "point" : null });
      if (!aimed) pop(out, f, L(12) + 8 + i * 5, "!", [p[0], 2.4, p[2]], 0.5);
    });
    if (cam.pos.z > 150 && f >= C("aimed") + 14) for (const g of GUNS) { const n = (f - C("aimed") - 14) % 40; if (n < 10) { const u = q(n / 10, 10); fxAt(out, `burst${u}`, 500, 500, (p) => fxBurst(p, u, "#ffb84a"), [g[0], 0.95, g[2] - 2.8], 1.2, 1.2); } }
    // the hit balloon: smoke + a sad sag
    if (f >= C("balloons") && f < L(13)) {
      const n = f - C("balloons");
      if (n < 14) { const u = q(n / 14, 10); fxAt(out, `burst${u}`, 500, 500, (p) => fxBurst(p, u, "#ffd27a"), [DUD[0], 2.2, DUD[2] - 1.5], 2.4, 2.4); }
      if (dudFlat(f) > 0) puffs(out, t, [DUD[0] + 1, 1.4, DUD[2] - 1.4], 3, 0.9, 3);
    }
    // a few ghost soldiers among the rubber rows
    if (cam.pos.z < 110 && cam.pos.z > 60) for (let i = 0; i < 5; i++) { const x = ROWS.x0 + 4 + i * 16, z = ROWS.z0 + 3 + (i % 2) * 5.7; guy(out, cam, t, 90 + i, GI(i), `row${i % 4}`, x, 0, z, ...toCam(x, z), { mode: "stand", expr: "smile" }); }
    // the magic trick: lead waves one hand, sparkles
    if (f >= L(14) && f < C("while")) {
      guy(out, cam, t, 99, LEAD, "lead", LEAD_R[0], 0, LEAD_R[2], ...toCam(LEAD_R[0], LEAD_R[2]), { mode: "stand", expr: "grin", wave: Math.sin(t * 10) });
      sparks(out, t, [LEAD_R[0] - 0.45, 2.1, LEAD_R[2] - 0.2], 5, 0.7, 0.22);
    }
    // the real crossing: GIs in the boats
    if (cam.pos.x > 150) BOATS.forEach((b, i) => { const z = boatZ(f, i); for (let k = 0; k < 4; k++) { const x = b[0] + (k % 2 ? 0.35 : -0.35), zz = z - 1.4 + k * 0.85;
      guy(out, cam, t, 100 + i * 4 + k, GI(i + k), `boat${(i + k) % 4}`, x, 0.15, zz, 0, 1, { mode: "sit", expr: k % 2 ? "stern" : "neutral" }, { shadow: false }); } });
  }
  return out;
};
const TANK_X = 0;
