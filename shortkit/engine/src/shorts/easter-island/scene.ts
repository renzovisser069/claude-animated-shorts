// Easter Island scenery (photo look): displaced terrain with photo grass, the sea (HDRI reflections, moving normal
// map), coastal rocks, the ahu with seven moai, Paro, the quarry heads on the volcano slope, the old road, fallen moai,
// the walking moai with three ropes, a fridge. Moving pieces are posed in props(id, f).
import * as THREE from "three";
import { grass, WIND } from "../../engine/realistic";
import { pbr, instance } from "../../engine/assets";
import { ctex } from "../../engine/paint";
import {
  SHOTS, camAt, height, SEA_Y, COAST_Z, AHU, PARO, PARO_S, LYING, HEADS, FALLEN, FRIDGE, walkAt, TEAMS, MOAI_H, C, L, ROPE_ON,
} from "./story";

const lens = (() => { const out: [number, number, number][] = []; for (const s of SHOTS) for (let f = s.a; f < s.b; f += 3) out.push(camAt(s.id, f).pos); return out; })();
const nearLens = (x: number, z: number, r: number) => lens.some((p) => p[1] - height(p[0], p[2]) < 1.0 && Math.hypot(p[0] - x, p[2] - z) < r);
const ROAD = (x: number, z: number) => Math.abs(x) < 2.6 && z > -70 && z < 96;

/** terrain mesh: photo grass, vertex colours darken slopes and the cliff band */
const terrain = () => {
  const S = 900, N = 300, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col: number[] = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, height(x, z)); }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), slope = 1 - n.getY(i), beach = THREE.MathUtils.smoothstep(y, SEA_Y + 2.2, SEA_Y + 0.4);
    const k = 1 - Math.min(0.55, slope * 2.2);
    col.push(k * (1 - 0.3 * beach) + 0.25 * beach * 0.9, k * (1 - 0.45 * beach) + 0.2 * beach * 0.8, k * (1 - 0.6 * beach) + 0.15 * beach * 0.7);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const m = pbr("grass_ground", { repeat: [225, 225], color: "#d4f2a0" }); m.vertexColors = true;
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o;
};
/** the old road: a dirt strip draped on the ground, slightly dipped in the middle */
const roadMesh = () => {
  const g = new THREE.PlaneGeometry(5.2, 170, 8, 170); g.rotateX(-Math.PI / 2); g.translate(0, 0, 13);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, height(x, z) + 0.03 - 0.06 * (1 - (x / 2.6) ** 2)); }
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, pbr("forrest_ground_01", { repeat: [1.3, 42], color: "#f0dcb8" })); o.receiveShadow = true; return o;
};
const waveTex = () => ctex("eiWaves", 512, 512, (g, r) => {   // tangent-space normal map of small crossing waves
  const im = g.createImageData(512, 512), d = im.data;
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const u = (x / 512) * Math.PI * 2, v = (y / 512) * Math.PI * 2;
    const dx = 0.5 * Math.cos(3 * u + 2 * v) + 0.3 * Math.cos(7 * u - 3 * v + 1) + 0.15 * Math.cos(13 * u + 11 * v);
    const dy = 0.4 * Math.cos(2 * u + 5 * v + 2) + 0.3 * Math.cos(-4 * u + 9 * v) + 0.15 * Math.cos(11 * u - 14 * v);
    const i = (y * 512 + x) * 4; d[i] = 128 + 60 * dx; d[i + 1] = 128 + 60 * dy; d[i + 2] = 255; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); void r;
});
const ropeMat = new THREE.MeshStandardMaterial({ color: "#8a6a3e", roughness: 0.9 });
const rope = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), ropeMat); m.castShadow = true; m.visible = false; return m; };

const S: { walker?: THREE.Group; ropes: THREE.Mesh[]; sea?: THREE.Texture; fridge?: THREE.Group } = { ropes: [] };
const at = (x: number, z: number) => height(x, z);

export const build = (R: THREE.Group) => {
  S.ropes = []; // module state belongs to the latest world (a second instance must not double the ropes)
  R.add(terrain(), roadMesh());
  const sea = new THREE.MeshStandardMaterial({ color: "#1f5a73", roughness: 0.14, metalness: 0.0, normalMap: (S.sea = waveTex()) });
  S.sea.wrapS = S.sea.wrapT = THREE.RepeatWrapping; S.sea.repeat.set(160, 160); sea.normalScale.set(0.6, 0.6);
  const seaM = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), sea); seaM.rotation.x = -Math.PI / 2; seaM.position.set(0, SEA_Y, 1100 + COAST_Z); R.add(seaM);
  // coastal rocks along the shore
  for (let i = 0; i < 26; i++) { const x = -200 + i * 16 + ((i * 37) % 9), z = COAST_Z + 10 + ((i * 53) % 7);
    R.add(instance(["coast_rocks_01", "coast_rocks_02", "coast_land_rocks_02"][i % 3], { x, z, y: at(x, z) - 0.6, s: 2.2 + (i % 4) * 0.6, ry: i * 1.7 })); }
  // the ahu: a long platform of dark stone, seven moai facing inland
  const ay = at(AHU.x, AHU.z), len = AHU.n * AHU.dx + 2.4;
  const ahu = new THREE.Mesh(new THREE.BoxGeometry(len, 1.6, 4.4), pbr("dark_rock", { repeat: [len / 2.4, 1] }));
  ahu.position.set(AHU.x, ay + 0.2, AHU.z); ahu.castShadow = ahu.receiveShadow = true; R.add(ahu);
  for (let i = 0; i < AHU.n; i++) R.add(instance("moai", { x: AHU.x - (AHU.n - 1) / 2 * AHU.dx + i * AHU.dx, z: AHU.z, y: ay + 1.0, s: 1.25 + 0.12 * ((i * 5) % 3), ry: Math.PI + 0.04 * (i - 3) }));
  // Paro, 9.6 m
  R.add(instance("moai", { x: PARO[0], z: PARO[2], s: PARO_S, ry: 0.15 }));
  // the lying statue at the quarry foot (face up), the heads on the volcano slope (sunk to the chest)
  const ly = instance("moai", { x: LYING[0], z: LYING[2], y: 0.42, s: 1.2, ry: 0 }); ly.rotation.set(-Math.PI / 2, 0, 0.1, "YXZ"); R.add(ly);
  for (const [x, z, s] of HEADS) R.add(instance("moai", { x, z, y: at(x, z) - MOAI_H * s * 0.45, s, ry: 0.1 * Math.sin(x) }));
  // fallen moai on the old road (face down)
  for (const [x, z, r] of FALLEN) { const o = instance("moai", { x, z, y: 0.45, s: 1.1, ry: r }); o.rotation.set(Math.PI / 2, r, 0, "YXZ"); R.add(o); }
  // the walker (moai inside a group posed every frame) + its three ropes
  S.walker = new THREE.Group(); S.walker.add(instance("moai", { x: 0, z: 0 })); R.add(S.walker);
  for (let i = 0; i < 3; i++) { const r = rope(); S.ropes.push(r); R.add(r); }
  // the fridge (a white box with a door line), walked like a moai
  S.fridge = new THREE.Group(); const fm = new THREE.MeshStandardMaterial({ color: "#f2f2ee", roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.8, 0.7), fm); body.position.y = 0.9; body.castShadow = true; S.fridge.add(body);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.02, 0.71), new THREE.MeshStandardMaterial({ color: "#9a9a96" })); line.position.y = 1.25; S.fridge.add(line);
  const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 0.04), new THREE.MeshStandardMaterial({ color: "#8a8a86", metalness: 0.6, roughness: 0.3 })); hdl.position.set(0.3, 1.5, 0.37); S.fridge.add(hdl);
  S.fridge.position.set(FRIDGE[0], 0, FRIDGE[2]); R.add(S.fridge);
  // scattered boulders, ferns, tall grass tufts
  for (let i = 0; i < 18; i++) { const x = -60 + ((i * 41) % 120), z = -60 + ((i * 67) % 150); if (ROAD(x, z) || Math.hypot(x, z) < 14) continue;
    R.add(instance(i % 3 ? "boulder_01" : "coast_land_rocks_02", { x, z, y: at(x, z) - 0.2, s: 0.5 + (i % 4) * 0.3, ry: i })); }
  for (let i = 0; i < 24; i++) { const x = -40 + ((i * 29) % 80), z = -50 + ((i * 47) % 120); if (ROAD(x, z) || Math.hypot(x, z) < 12) continue;
    R.add(instance(i % 2 ? "fern_02" : "grass_medium_01", { x, z, y: at(x, z), s: 1.2 + (i % 3) * 0.4, ry: i })); }
  // instanced grass, lifted onto the terrain
  const lift = (im: THREE.InstancedMesh) => { const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m4); m4.decompose(p, q, s); p.y = height(p.x, p.z); im.setMatrixAt(i, m4.compose(p, q, s)); } im.instanceMatrix.needsUpdate = true; return im; };
  R.add(lift(grass({ x0: -45, x1: 45, z0: -95, z1: 100, count: 120000, height: 0.42, dry: 0.4,
    density: (x, z) => (height(x, z) < SEA_Y + 1 ? 0 : 0.85), avoid: (x, z) => ROAD(x, z) || nearLens(x, z, 0.45) || Math.hypot(x, z - 0) < 1.2 || Math.hypot(x + 8.4, z + 76) < 7 || Math.hypot(x + 14, z + 84) < 3.5 })));
  R.add(lift(grass({ x0: -160, x1: 160, z0: -200, z1: 118, count: 120000, height: 0.38, seed: 7, dry: 0.5,
    density: (x, z) => (height(x, z) < SEA_Y + 1.5 ? 0 : 0.7), avoid: (x, z) => (Math.abs(x) < 45 && z > -95 && z < 100) })));
};

export const props = (_id: number, f: number) => {
  WIND.uWind.value = 1.3;
  if (S.sea) S.sea.offset.set((f / 30) * 0.004, (f / 30) * 0.006);
  const w = walkAt(f);
  if (S.walker) { S.walker.position.set(w.x, w.lift, w.z); S.walker.rotation.set(0, w.yaw, w.roll, "YXZ"); }
  // ropes from the head to each team's front puller (from "ropes" on, while the walk scenes run)
  const on = f >= ROPE_ON() && f < L(13) || f >= L(15) && f < L(16) || f >= L(17);
  const hx = w.x - Math.sin(w.roll) * 2.85, hy = w.lift + 2.85 * Math.cos(w.roll), hz = w.z + 0.05;
  S.ropes.forEach((r, i) => {
    r.visible = on; if (!on) return;
    const [ax, az] = TEAMS[i % 3], tx = w.x + ax * 0.55, tz = w.z + az * 0.55, ty = 1.05;
    const a = new THREE.Vector3(hx, hy, hz), b = new THREE.Vector3(tx, ty, tz), d = b.clone().sub(a);
    r.position.copy(a).addScaledVector(d, 0.5); r.scale.set(1, d.length(), 1); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  });
  // the fridge waddles while it is on screen
  if (S.fridge) { const t = Math.max(0, f - C("fridge")) / 30, a = 0.09 * Math.sin(t * Math.PI * 2 * 0.9);
    S.fridge.position.set(FRIDGE[0], 0.4 * Math.abs(Math.sin(a)), FRIDGE[2] + 0.35 * t); S.fridge.rotation.set(0, 0.12 * Math.sin(t * Math.PI * 2 * 0.9 + 0.6), a, "YXZ"); }
};
