// Ghost Army scenery: Normandy field + road, the depot of inflatables, the dusk speaker truck, the café, the Rhine
// with forty rubber tanks, the German guns, the real assault boats. Moving pieces are posed in props(id, f).
import * as THREE from "three";
import { grass, tree, road, patch, fence, treeline, lawnTex, fieldTex, WIND, rnd } from "../../engine/realistic";
import { twoTone } from "../../engine/shade";
import { ctex, facadeHD } from "../../engine/paint";
import {
  SHOTS, camAt, ROAD_Z, TANK_A, INF_T, INF_TR, INF_C, DEPOT_ROWS, SPK, RADIO, CAFE, GEN, SPY, RIVER, ROWS, DUD, GUNS, BOATS,
  tankA, bikeX, FR1, FR2, infT, infTR, infC, depotInf, gunAim, dudFlat, boatZ,
} from "./story";

const lens = (() => { const out: [number, number, number][] = []; for (const s of SHOTS) for (let f = s.a; f < s.b; f += 3) out.push(camAt(s.id, f).pos); return out; })();
const nearLens = (x: number, z: number, r: number) => lens.some((p) => p[1] < 1.2 && Math.hypot(p[0] - x, p[2] - z) < r);

const mats = new Map<string, THREE.Material>();
const M = (key: string, color: string, extra: THREE.MeshLambertMaterialParameters = {}) => {
  let m = mats.get(key);
  if (!m) { m = twoTone(new THREE.MeshLambertMaterial({ color, ...extra })); mats.set(key, m); }
  return m;
};
const OLIVE = () => M("olive", "#5d6a3a"), DARK = () => M("dark", "#2c2d29"), HUB = () => M("hub", "#4a4c40");
const add = (p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; p.add(o); return o;
};
const box = (p: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material) =>
  add(p, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const cyl = (p: THREE.Object3D, r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, seg = 16) =>
  add(p, new THREE.CylinderGeometry(r1, r0, h, seg), m, x, y, z, rx, ry, rz);

// ---------------- textures ----------------
const starTex = () => ctex("ghostStar", 256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); g.strokeStyle = "#f2f0e6"; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#f2f0e6"; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 40 : 100; g.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)); }
  g.closePath(); g.fill();
});
const riverTex = () => ctex("ghostRiver", 1024, 1024, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#3f6f86"); gr.addColorStop(0.5, "#376578"); gr.addColorStop(1, "#3f6f86");
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024); g.lineCap = "round";
  for (let i = 0; i < 260; i++) {
    const x = r() * 1024, y = r() * 1024, l = 30 + r() * 90;
    g.strokeStyle = ["rgba(150,200,215,.35)", "rgba(90,140,160,.4)", "rgba(220,240,245,.45)"][i % 3]; g.lineWidth = 2 + r() * 3;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 5, x + l, y); g.stroke();
  }
});
const mudTex = () => ctex("ghostMud", 512, 512, (g, r) => {
  g.fillStyle = "#7a6a4e"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = ["#6e5e44", "#857457", "#5f5240", "#8d7d60"][i % 4]; g.fillRect(r() * 512, r() * 512, 3 + r() * 8, 2 + r() * 5); }
});
const awningTex = () => ctex("ghostAwning", 512, 256, (g) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f4efe2" : "#b8352f"; g.fillRect(i * 64, 0, 64, 256); }
  g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, 200, 512, 56);
});
const signTex = () => ctex("ghostCafe", 512, 128, (g) => {
  g.fillStyle = "#23302a"; g.fillRect(0, 0, 512, 128); g.strokeStyle = "#d9b45a"; g.lineWidth = 8; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = "#f1e3b8"; g.font = "bold 78px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("CAFÉ DE LA GARE", 256, 68);
});
const radioTex = () => ctex("ghostRadio", 256, 160, (g) => {
  g.fillStyle = "#4b5038"; g.fillRect(0, 0, 256, 160); g.fillStyle = "#23251d"; g.fillRect(14, 14, 120, 70);
  g.fillStyle = "#e6d79a"; g.fillRect(22, 22, 104, 54); g.strokeStyle = "#3b2f1e"; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(30 + i * 11, 70); g.lineTo(30 + i * 11, 60 - (i % 3) * 6); g.stroke(); }
  for (const [x, y] of [[170, 45], [215, 45], [170, 110], [215, 110], [60, 120]]) { g.fillStyle = "#1a1a16"; g.beginPath(); g.arc(x, y, 16, 0, 7); g.fill(); g.fillStyle = "#9a9a86"; g.fillRect(x - 2, y - 14, 4, 12); }
});

// ---------------- vehicles + props (forward = +x) ----------------
export type Inflatable = { g: THREE.Group; body: THREE.Group };
/** M4 Sherman, real size (5.8 x 2.6 x 2.75 m). body scales for inflation / deflation */
const makeTank = (paint: THREE.Material): Inflatable => {
  const g = new THREE.Group(), b = new THREE.Group(), dark = DARK(), hub = HUB();
  for (const s of [-1, 1]) {
    box(b, -2.9, 2.9, 0.05, 0.95, s > 0 ? 0.86 : -1.32, s > 0 ? 1.32 : -0.86, dark);
    for (let k = 0; k < 6; k++) cyl(b, 0.31, 0.31, 0.1, hub, -2.2 + k * 0.88, 0.42, s * 1.36, Math.PI / 2, 0, 0, 14);
    cyl(b, 0.24, 0.24, 0.1, hub, 2.62, 0.72, s * 1.36, Math.PI / 2, 0, 0, 12);
  }
  box(b, -2.75, 2.45, 0.55, 1.5, -0.86, 0.86, paint);
  box(b, -2.85, 2.0, 1.3, 1.95, -1.3, 1.3, paint);
  add(b, new THREE.BoxGeometry(1.45, 0.14, 2.6), paint, 2.47, 1.43, 0, 0, 0, -0.84);
  cyl(b, 1.0, 0.88, 0.78, paint, -0.3, 2.34, 0, 0, 0, 0, 20);
  box(b, -1.65, -0.6, 1.98, 2.6, -0.7, 0.7, paint);
  box(b, 0.55, 0.95, 2.05, 2.62, -0.42, 0.42, paint);
  cyl(b, 0.075, 0.065, 2.5, paint, 2.15, 2.33, 0, 0, 0, Math.PI / 2, 10);
  cyl(b, 0.3, 0.3, 0.12, paint, -0.55, 2.78, 0.32, 0, 0, 0, 12);
  const starM = twoTone(new THREE.MeshLambertMaterial({ map: starTex(), transparent: true, alphaTest: 0.3 }));
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), starM); d.position.set(-1.1, 1.62, s * 1.305); d.rotation.y = s > 0 ? 0 : Math.PI; b.add(d); }
  g.add(b); return { g, body: b };
};
/** towed anti-tank gun: wheels, shield, long barrel, split trail */
const makeGun = (paint: THREE.Material): Inflatable => {
  const g = new THREE.Group(), b = new THREE.Group(), dark = DARK();
  for (const s of [-1, 1]) cyl(b, 0.42, 0.42, 0.18, dark, 0, 0.42, s * 0.85, Math.PI / 2, 0, 0, 18);
  cyl(b, 0.05, 0.05, 1.7, dark, 0, 0.42, 0, Math.PI / 2);
  box(b, 0.15, 0.24, 0.35, 1.45, -0.95, 0.95, paint);
  cyl(b, 0.07, 0.055, 2.6, paint, 1.35, 0.95, 0, 0, 0, Math.PI / 2, 10);
  box(b, -0.3, 0.3, 0.7, 1.1, -0.25, 0.25, paint);
  for (const s of [-1, 1]) add(b, new THREE.BoxGeometry(2.3, 0.12, 0.14), paint, -1.15, 0.28, s * 0.35, 0, s * 0.22, 0.12);
  g.add(b); return { g, body: b };
};
/** 2.5 t army truck with a canvas tilt (horns: the speaker truck) */
const makeTruck = (paint: THREE.Material, horns = false): Inflatable => {
  const g = new THREE.Group(), b = new THREE.Group(), dark = DARK(), hub = HUB(), tarp = M("tarp", "#6c6b4a"), glass = M("glass", "#3b4a52");
  box(b, -2.8, 2.6, 0.6, 0.8, -0.6, 0.6, dark);
  box(b, -2.8, 0.2, 0.95, 1.1, -1.05, 1.05, paint);
  for (const s of [-1, 1]) box(b, -2.8, 0.2, 1.1, 1.55, s * 1.05 - 0.05, s * 1.05 + 0.05, paint);
  if (!horns) box(b, -2.8, 0.2, 1.55, 2.75, -1.08, 1.08, tarp);
  box(b, 0.3, 1.5, 0.95, 2.25, -0.95, 0.95, paint);
  box(b, 0.32, 1.48, 2.25, 2.32, -0.97, 0.97, dark);
  for (const s of [-1, 1]) box(b, 0.55, 1.3, 1.55, 2.05, s * 0.96 - 0.01, s * 0.96 + 0.01, glass);
  box(b, 1.51, 1.53, 1.55, 2.05, -0.75, 0.75, glass);
  box(b, 1.5, 2.6, 0.9, 1.55, -0.62, 0.62, paint);
  box(b, 2.6, 2.66, 0.85, 1.5, -0.55, 0.55, dark);
  for (const s of [-1, 1]) box(b, 1.4, 2.55, 0.85, 0.97, s * 0.62, s * 1.05, paint);
  for (const [x, z] of [[1.9, 0.95], [1.9, -0.95], [-1.3, 0.95], [-1.3, -0.95], [-2.3, 0.95], [-2.3, -0.95]]) {
    cyl(b, 0.45, 0.45, 0.26, dark, x, 0.45, z, Math.PI / 2, 0, 0, 18); cyl(b, 0.2, 0.2, 0.28, hub, x, 0.45, z, Math.PI / 2, 0, 0, 8);
  }
  const starM = twoTone(new THREE.MeshLambertMaterial({ map: starTex(), transparent: true, alphaTest: 0.3 }));
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), starM); d.position.set(0.9, 1.55, s * 0.965); d.rotation.y = s > 0 ? 0 : Math.PI; b.add(d); }
  if (horns) {
    const hm = twoTone(new THREE.MeshLambertMaterial({ color: "#8a8c78", side: THREE.DoubleSide }));
    box(b, -2.4, -0.4, 1.1, 1.9, -0.7, 0.7, M("ampBox", "#3e4232"));
    for (const [x, y, yaw] of [[-2.0, 2.45, 0.25], [-0.9, 2.45, -0.15], [-1.45, 3.35, 0.05]]) {
      const h = add(b, new THREE.CylinderGeometry(0.62, 0.13, 1.25, 20, 1, true), hm, x, y, 0.35, Math.PI / 2, yaw, 0);
      h.rotation.order = "YXZ";
      cyl(b, 0.05, 0.05, 1.0, dark, x, y - 0.5, 0, 0, 0, 0, 6);
    }
  }
  g.add(b); return { g, body: b };
};
const makeBike = () => {
  const g = new THREE.Group(), frame = M("bikeFrame", "#7a2a22"), blk = DARK();
  for (const x of [-0.52, 0.52]) add(g, new THREE.TorusGeometry(0.34, 0.025, 8, 28), blk, x, 0.36, 0);
  const bar = (a: [number, number], c: [number, number], m: THREE.Material = frame) => {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    add(g, new THREE.CylinderGeometry(0.02, 0.02, L, 6), m, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 0, 0, 0, Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.PI / 2);
  };
  bar([-0.52, 0.36], [0, 0.32]); bar([0, 0.32], [-0.15, 0.85]); bar([-0.15, 0.85], [-0.52, 0.36]); bar([-0.15, 0.8], [0.42, 0.85]); bar([0, 0.32], [0.42, 0.85]);
  bar([0.42, 0.85], [0.52, 0.36], blk); bar([0.42, 0.85], [0.38, 1.0], blk);
  add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.55, 6), blk, 0.38, 1.0, 0, Math.PI / 2);
  box(g, -0.26, -0.04, 0.86, 0.92, -0.08, 0.08, M("saddle", "#3a2a1e"));
  return g;
};
const makeBoat = () => {
  const g = new THREE.Group(), hull = M("boat", "#55593e"), inner = M("boatIn", "#3d402e");
  box(g, -2.3, 2.3, -0.15, 0.45, -0.85, 0.85, hull);
  box(g, -2.1, 2.1, 0.3, 0.47, -0.68, 0.68, inner);
  add(g, new THREE.BoxGeometry(0.8, 0.6, 1.7), hull, 2.5, 0.18, 0, 0, 0, 0.5);
  return g;
};

// ---------------- the world ----------------
const S: {
  tankA?: Inflatable; infT?: Inflatable; infTR?: Inflatable; infC?: Inflatable; depot: Inflatable[]; rows: Inflatable[]; dud?: Inflatable;
  guns: Inflatable[]; bikes: THREE.Group[]; boats: THREE.Group[]; river?: THREE.Texture;
} = { depot: [], rows: [], guns: [], bikes: [], boats: [] };

const place = (R: THREE.Group, it: Inflatable, x: number, z: number, yaw = 0) => { it.g.position.set(x, 0, z); it.g.rotation.y = yaw; R.add(it.g); return it; };

export const build = (R: THREE.Group) => {
  const olive = OLIVE(), rubber = M("rubberOlive", "#617040"), grey = M("german", "#5d6158");
  // ground: lawn everywhere, crop fields, the Normandy road, the river with muddy banks
  R.add(patch(-600, 600, -600, 600, lawnTex(), 4));
  R.add(patch(-60, 30, 12, 60, fieldTex("gold", "#b9a04e", "#ad9446", "#9a8245"), 24, 0.01, true));
  R.add(patch(-140, -20, -60, -16, fieldTex("green", "#7f9a45", "#6f8a3e", "#5d7a37"), 24, 0.01, true));
  R.add(road([-200, 0, ROAD_Z], [120, 0, ROAD_Z], 6));
  R.add(fence([-60, 0, ROAD_Z - 4], [30, 0, ROAD_Z - 4]));
  R.add(fence([-60, 0, ROAD_Z + 4], [-8, 0, ROAD_Z + 4]), fence([6, 0, ROAD_Z + 4], [30, 0, ROAD_Z + 4]));
  R.add(patch(RIVER.x0, RIVER.x1, RIVER.z0 - 3, RIVER.z0 + 1, mudTex(), 6, 0.015));
  R.add(patch(RIVER.x0, RIVER.x1, RIVER.z1 - 1, RIVER.z1 + 3, mudTex(), 6, 0.015));
  S.river = riverTex(); R.add(patch(RIVER.x0, RIVER.x1, RIVER.z0, RIVER.z1, S.river, 40, 0.04));
  // zone A: the Normandy tank + the cyclists' bikes
  S.tankA = place(R, makeTank(rubber), TANK_A[0], TANK_A[2]);
  for (const p of [FR1, FR2]) { const b = makeBike(); b.position.set(p[0], 0, p[2]); R.add(b); S.bikes.push(b); }
  // zone B: depot rows + the three demo inflatables
  for (let i = 0; i < DEPOT_ROWS.nx; i++) for (let k = 0; k < DEPOT_ROWS.nz; k++) {
    const x = DEPOT_ROWS.x0 + i * DEPOT_ROWS.dx, z = DEPOT_ROWS.z0 + k * DEPOT_ROWS.dz, kind = (i + k) % 3;
    S.depot.push(place(R, kind === 2 ? makeTruck(rubber) : kind === 1 ? makeGun(rubber) : makeTank(rubber), x, z, -0.15 + 0.3 * rnd(i, k)));
  }
  S.infT = place(R, makeTank(rubber), INF_T[0], INF_T[2], 0.5);
  S.infTR = place(R, makeTruck(rubber), INF_TR[0], INF_TR[2], 0.4);
  S.infC = place(R, makeGun(rubber), INF_C[0], INF_C[2], 0.9);
  // zone C: speaker truck + radio table (horns face +z)
  place(R, makeTruck(olive, true), SPK[0], SPK[2]);
  const crate = M("crate", "#8a6a45");
  box(R, RADIO[0] - 0.6, RADIO[0] + 0.6, 0, 0.75, RADIO[2] - 1.0, RADIO[2] - 0.4, crate);
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.38, 0.32), [M("radioS", "#4b5038"), M("radioS", "#4b5038"), M("radioS", "#4b5038"), M("radioS", "#4b5038"), M("radioS", "#4b5038"),
    twoTone(new THREE.MeshLambertMaterial({ map: radioTex() }))]);
  radio.rotation.y = Math.PI; radio.position.set(RADIO[0] - 0.1, 0.94, RADIO[2] - 0.72); radio.castShadow = true; R.add(radio);
  cyl(R, 0.012, 0.012, 1.6, DARK(), RADIO[0] + 0.15, 1.6, RADIO[2] - 0.75, 0, 0, 0.08, 5);
  place(R, makeTruck(olive), SPK[0] + 12, SPK[2] - 2, 0.2);
  // zone D: the café
  const W = CAFE.x1 - CAFE.x0, fac = twoTone(new THREE.MeshLambertMaterial({ map: facadeHD("ghostCafe", W, CAFE.h, { wall: "#e6d6b8", shutter: "#3f6a5a", door: true }) }));
  const wall = M("cafeWall", "#e0cfb0"), roofM = M("cafeRoof", "#8a4a3a");
  const house = new THREE.Mesh(new THREE.BoxGeometry(W, CAFE.h, 8), [wall, wall, roofM, wall, wall, fac]);
  house.position.set((CAFE.x0 + CAFE.x1) / 2, CAFE.h / 2, CAFE.z + 4); house.castShadow = house.receiveShadow = true; R.add(house);
  add(R, new THREE.BoxGeometry(W + 0.4, 0.6, 8.6), roofM, (CAFE.x0 + CAFE.x1) / 2, CAFE.h + 0.3, CAFE.z + 4);
  const aw = add(R, new THREE.PlaneGeometry(W - 1, 2.2), twoTone(new THREE.MeshLambertMaterial({ map: awningTex(), side: THREE.DoubleSide })), (CAFE.x0 + CAFE.x1) / 2, 3.1, CAFE.z - 0.9, -1.0, Math.PI, 0);
  aw.castShadow = true;
  add(R, new THREE.PlaneGeometry(5, 1.25), twoTone(new THREE.MeshLambertMaterial({ map: signTex() })), (CAFE.x0 + CAFE.x1) / 2, 4.7, CAFE.z - 0.02, 0, Math.PI, 0);
  const tableM = M("table", "#d8d2c4"), chairM = M("chair", "#5a3a2a");
  for (const [x, z] of [[GEN[0] + 0.9, GEN[2] + 0.4], [SPY[0] + 0.95, SPY[2] + 0.2], [-69.5, 37.4]]) {
    cyl(R, 0.45, 0.45, 0.05, tableM, x, 0.76, z, 0, 0, 0, 20); cyl(R, 0.04, 0.04, 0.74, chairM, x, 0.37, z, 0, 0, 0, 6);
    for (const s of [-1, 1]) { box(R, x + s * 0.8 - 0.22, x + s * 0.8 + 0.22, 0.44, 0.49, z - 0.22, z + 0.22, chairM); box(R, x + s * 0.8 + s * 0.2 - 0.03, x + s * 0.8 + s * 0.2 + 0.03, 0.49, 1.0, z - 0.22, z + 0.22, chairM); }
    cyl(R, 0.05, 0.04, 0.12, M("cup", "#f4f1ea"), x + 0.15, 0.85, z - 0.1, 0, 0, 0, 10);
  }
  // zone E: forty rubber tanks / trucks / guns in rows, the German guns opposite
  for (let i = 0; i < ROWS.nx; i++) for (let k = 0; k < ROWS.nz; k++) {
    const x = ROWS.x0 + i * ROWS.dx, z = ROWS.z0 + k * ROWS.dz, kind = k === 0 && i % 2 ? 2 : 0;
    const it = place(R, kind ? makeTruck(rubber) : makeTank(rubber), x, z, -Math.PI / 2 + 0.08 * (rnd(i, k + 4) - 0.5));
    if (x === DUD[0] && z === DUD[2]) S.dud = it; else S.rows.push(it);
  }
  for (const p of GUNS) S.guns.push(place(R, makeGun(grey), p[0], p[2], Math.PI / 2));
  // zone F: the real crossing, assault boats
  for (const p of BOATS) { const b = makeBoat(); b.position.set(p[0], 0, 106); b.rotation.y = -Math.PI / 2 + 0.12; R.add(b); S.boats.push(b); }
  // trees + tree lines
  const trees: [number, number, number][] = [[-14, 16, 12], [10, 22, 14], [-28, 8, 11], [24, 6, 12], [36, -18, 11], [96, 20, 13], [90, -2, 10], [40, 44, 12],
    [-58, -22, 12], [-84, 4, 11], [-50, 24, 10], [-82, 30, 12], [-56, 48, 11], [-46, 78, 12], [46, 76, 13], [60, 92, 11], [-60, 96, 12], [150, 96, 12], [230, 98, 11], [175, 88, 12]];
  trees.forEach(([x, z, h], i) => R.add(tree({ x, z, h, seed: 3 + i, spread: 1 + 0.2 * rnd(i, 2) })));
  for (let i = 0; i < 14; i++) R.add(tree({ x: -60 + i * 10 + rnd(i, 7) * 4, z: 200 + rnd(i, 8) * 10, h: 11 + rnd(i, 9) * 4, seed: 40 + i }));
  R.add(treeline(430, 20));
  // grass where the lens is low
  R.add(grass({ x0: -26, x1: 26, z0: -26, z1: 14, count: 60000, height: 0.5, density: (x, z) => Math.max(0.15, 1 - Math.hypot(x, z + 4) / 30),
    avoid: (x, z) => Math.abs(z - ROAD_Z) < 3.4 || nearLens(x, z, 0.45) }));
  R.add(grass({ x0: 36, x1: 100, z0: -14, z1: 40, count: 34000, height: 0.35, density: (x, z) => Math.max(0.2, 1 - Math.hypot(x - 58, z - 8) / 40), avoid: (x, z) => nearLens(x, z, 0.45) }));
  R.add(grass({ x0: -46, x1: 46, z0: 70, z1: 106, count: 30000, height: 0.4, avoid: (x, z) => nearLens(x, z, 0.45) }));
  R.add(grass({ x0: -40, x1: 40, z0: 174, z1: 196, count: 14000, height: 0.4, seed: 4 }));
  R.add(grass({ x0: 180, x1: 230, z0: 100, z1: 108, count: 6000, height: 0.45, seed: 5 }));
  R.add(grass({ x0: -84, x1: -52, z0: -20, z1: 6, count: 9000, height: 0.4, seed: 6, avoid: (x, z) => nearLens(x, z, 0.45) }));
};

const inflate = (it: Inflatable | undefined, k: number, wob = 0) => {
  if (!it) return;
  const s = Math.max(0.04, k);
  it.body.scale.set(1 + 0.08 * (1 - s) + 0.04 * wob, s * (1 - 0.06 * wob), 1 + 0.1 * (1 - s) + 0.05 * wob);
  it.body.visible = true;
};
export const props = (_id: number, f: number) => {
  WIND.uWind.value = 1;
  if (S.river) S.river.offset.set((f / 30) * 0.018, 0);
  const a = tankA(f);
  if (S.tankA) { S.tankA.g.position.y = a.y; S.tankA.g.rotation.y = a.yaw; inflate(S.tankA, 1 - 0.75 * a.flat, a.wob); }
  S.bikes.forEach((b, i) => { const p = i ? FR2 : FR1; b.position.x = bikeX(f) + (p[0] - FR1[0]); });
  inflate(S.infT, infT(f)); inflate(S.infTR, infTR(f)); inflate(S.infC, infC(f));
  const d = depotInf(f); S.depot.forEach((it, i) => inflate(it, Math.max(0.12, Math.min(1, d + 0.15 * rnd(i, 30) * (d < 1 ? 1 : 0)))));
  const aim = gunAim(f); S.guns.forEach((g, i) => { g.g.rotation.y = Math.PI / 2 + (1 - aim) * (i - 1) * 0.5 + aim * (i - 1) * -0.12; });
  inflate(S.dud, 1 - 0.8 * dudFlat(f));
  S.boats.forEach((b, i) => { b.position.z = boatZ(f, i); b.position.y = 0.04 * Math.sin(f * 0.15 + i); });
};
