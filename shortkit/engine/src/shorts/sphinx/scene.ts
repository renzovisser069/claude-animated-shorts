// Giza plateau (photo look): sand dunes, the Blender Sphinx (body + separate nose), its rock enclosure, Khafre and
// Khufu pyramids, the French cannon + cannonball, offering baskets, scattered stones.
import * as THREE from "three";
import { pbr, instance } from "../../engine/assets";
import { SHOTS, camAt, CANNON, FARMERS, ballAt, noseAt } from "./story";
void SHOTS; void camAt;

const dune = (x: number, z: number) => {
  const d = Math.hypot(x, z - 20), w = THREE.MathUtils.smoothstep(d, 80, 220);
  return w * (2.5 * Math.sin(x * 0.018 + 1) * Math.cos(z * 0.014) + 1.6 * Math.sin(x * 0.041 - z * 0.027) + 2);
};
const ground = () => {
  const g = new THREE.PlaneGeometry(2000, 2000, 220, 220); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, dune(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, pbr("aerial_sand", { repeat: [400, 400], color: "#f2dcb8" })); o.receiveShadow = true; return o;
};
const pyramid = (x: number, z: number, h: number, base: number) => {
  const g = new THREE.ConeGeometry(base / Math.SQRT2, h, 4, 1); g.rotateY(Math.PI / 4);
  const m = new THREE.Mesh(g, pbr("large_sandstone_blocks_01", { repeat: [base / 6, h / 6], color: "#e8d2a8" }));
  m.position.set(x, h / 2 - 1, z); m.castShadow = m.receiveShadow = true; return m;
};
const S: { ball?: THREE.Mesh; sphinx?: THREE.Group } = {};

export const build = (R: THREE.Group) => {
  R.add(ground());
  // the enclosure: rough rock walls round the Sphinx (it sits in a quarried pit)
  const wall = pbr("sandstone_cracks", { repeat: [8, 1], color: "#e0c69c" });
  for (const [x, z, w, d, ry] of [[-22, 5, 4, 70, 0], [22, 5, 4, 70, 0], [0, -32, 48, 4, 0]] as [number, number, number, number, number][]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 7, d), wall); m.position.set(x, 3.2, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; R.add(m);
  }
  // the Sphinx (GLB: objects "sphinx" + "nose"); the nose is posed per frame
  S.sphinx = instance("sphinx", { x: 0, z: 0 }); R.add(S.sphinx);
  // pyramids behind (Khafre, Khufu, Menkaure), hazy in the distance
  R.add(pyramid(-40, -300, 136, 215), pyramid(170, -470, 140, 230), pyramid(-260, -560, 65, 105));
  // the French cannon: bronze barrel on a wooden carriage, two big wheels
  const bronze = new THREE.MeshStandardMaterial({ color: "#8a6a3a", metalness: 0.85, roughness: 0.38 }), wood = pbr("bark_willow", { repeat: [1, 1], color: "#8a6a4a" });
  const cg = new THREE.Group(); cg.position.set(CANNON[0], 0, CANNON[2]); cg.rotation.y = Math.PI - 0.05; R.add(cg);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.6, 18), bronze); barrel.rotation.x = Math.PI / 2 - 0.12; barrel.position.set(0, 1.15, 0.7); barrel.castShadow = true; cg.add(barrel);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 8, 18), bronze); ring.position.set(0, 1.3, 1.95); cg.add(ring);
  const car = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 2.4), wood); car.position.set(0, 0.62, -0.2); car.rotation.x = 0.18; car.castShadow = true; cg.add(car);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 22), wood); w.rotation.y = Math.PI / 2; w.position.set(s * 0.42, 0.6, 0.35); w.castShadow = true; cg.add(w);
    for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 0.06), wood); sp.position.set(s * 0.42, 0.6, 0.35); sp.rotation.x = (k * Math.PI) / 6; cg.add(sp); } }
  for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshStandardMaterial({ color: "#1d1d1d", metalness: 0.6, roughness: 0.5 }));
    b.position.set(CANNON[0] + 1.2 + (k % 3) * 0.3, 0.14 + (k > 2 ? 0.25 : 0), CANNON[2] + 0.8 + (k % 2) * 0.28); R.add(b); }
  S.ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: "#151515", metalness: 0.7, roughness: 0.4 })); S.ball.castShadow = true; R.add(S.ball);
  // offering baskets with fruit at the paws
  const basket = new THREE.MeshStandardMaterial({ color: "#a8824a", roughness: 0.9 }), fruit = ["#d9412b", "#e8b43a", "#7aa83a"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
  FARMERS.forEach((p, i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.28, 14), basket); b.position.set(p[0] + 0.2, 0.14, p[2] - 1.0); b.castShadow = true; R.add(b);
    for (let k = 0; k < 4; k++) { const fr = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), fruit[(i + k) % 3]); fr.position.set(p[0] + 0.2 + (k % 2 - 0.5) * 0.16, 0.33, p[2] - 1.0 + (k > 1 ? 0.08 : -0.08)); R.add(fr); } });
  // (no scattered rocks: the decimated rock models read as giant boulders in close shots)
};

export const props = (_id: number, f: number) => {
  const b = ballAt(f); if (S.ball) { S.ball.visible = !!b; if (b) S.ball.position.set(...b); }
  const n = noseAt(f), nose = S.sphinx?.getObjectByName("nose");
  if (nose) {
    if (!nose.userData.p0) { nose.userData.p0 = nose.position.clone(); nose.userData.r0 = nose.rotation.clone(); }
    const p0 = nose.userData.p0 as THREE.Vector3, r0 = nose.userData.r0 as THREE.Euler;
    nose.visible = n.on; nose.position.set(p0.x, p0.y + n.dy, p0.z + n.dz); nose.rotation.set(r0.x + n.rot, r0.y, r0.z + 0.3 * n.rot);
  }
};
