// Liquid surfaces (visual upgrade 2026-12-13, molasses wave): a grid over a rectangle whose vertices follow a pure
// height function every frame -> waves, floods, mud slides, lava. The function returns the height, a forward "curl"
// (the crest leans over its own front: a breaking wave is NOT a heightfield) along a flow direction, and whether the
// point is wet at all (dry vertices sink under the ground, so the front face forms by itself).
// Look: MeshPhysicalMaterial (clearcoat over a dark body colour) + vertex colours that lighten the thin, lifted crest
// (light through syrup / foam on water) + a scrolling ripple normal map. HDRI reflections do the rest.
import * as THREE from "three";
import { ctex } from "./paint";

export type LiquidFn = (x: number, z: number) => { y: number; curl: number; on: boolean };
export type LiquidLook = { body: THREE.ColorRepresentation; crest: THREE.ColorRepresentation; rough?: number; clearcoat?: number; ripple?: number; env?: number };
export const MOLASSES: LiquidLook = { body: "#3a1a08", crest: "#8a420e", rough: 0.32, clearcoat: 0.35, ripple: 0.3, env: 0.45 };
export const MUDDY_WATER: LiquidLook = { body: "#4a3a22", crest: "#c8b89a", rough: 0.1, clearcoat: 0.6, ripple: 0.6 };

let RIP: THREE.Texture | null = null;
const rippleTex = () => RIP ??= ctex("liqRipple", 256, 256, (g) => {
  const im = g.createImageData(256, 256), d = im.data;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = (x / 256) * Math.PI * 2, v = (y / 256) * Math.PI * 2;
    const dx = 0.5 * Math.cos(2 * u + 3 * v) + 0.35 * Math.cos(5 * u - 2 * v + 1) + 0.2 * Math.cos(9 * u + 7 * v);
    const dy = 0.45 * Math.cos(3 * u + 2 * v + 2) + 0.3 * Math.cos(-2 * u + 6 * v) + 0.2 * Math.cos(8 * u - 9 * v);
    const i = (y * 256 + x) * 4; d[i] = 128 + 55 * dx; d[i + 1] = 128 + 55 * dy; d[i + 2] = 255; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
});

export class LiquidSurface {
  mesh: THREE.Mesh; private geo: THREE.BufferGeometry; private nx: number; private nz: number; private base: Float32Array;
  private body: THREE.Color; private crest: THREE.Color; private tex: THREE.Texture;
  /** rect [x0, x1, z0, z1], cell size in metres; flow(x, z) = unit xz direction the curl leans to */
  constructor(root: THREE.Object3D, rect: [number, number, number, number], cell: number, private flow: (x: number, z: number) => [number, number], look: LiquidLook = MOLASSES) {
    const [x0, x1, z0, z1] = rect; this.nx = Math.max(2, Math.round((x1 - x0) / cell)); this.nz = Math.max(2, Math.round((z1 - z0) / cell));
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, this.nx, this.nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    this.base = (g.attributes.position.array as Float32Array).slice(); this.geo = g;
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, this.base[i * 3] / 6, this.base[i * 3 + 2] / 6);   // world-scaled ripples
    this.tex = rippleTex().clone(); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.needsUpdate = true;
    const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", vertexColors: true, roughness: look.rough ?? 0.2, metalness: 0, clearcoat: look.clearcoat ?? 1, clearcoatRoughness: 0.06,
      normalMap: this.tex, envMapIntensity: look.env ?? 0.9 });
    m.normalScale.set(look.ripple ?? 0.4, look.ripple ?? 0.4);
    this.body = new THREE.Color(look.body); this.crest = new THREE.Color(look.crest);
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; root.add(this.mesh);
  }
  /** pose the surface for this frame (t = seconds, scrolls the ripples) */
  update(fn: LiquidFn | null, t: number) {
    if (!fn) { this.mesh.visible = false; return; }
    const p = this.geo.attributes.position as THREE.BufferAttribute, c = this.geo.attributes.color as THREE.BufferAttribute, b = this.base, n = p.count;
    let any = false; const tmp = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = b[i * 3], z = b[i * 3 + 2], w = fn(x, z);
      if (!w.on) { p.setXYZ(i, x, -0.8, z); c.setXYZ(i, this.body.r, this.body.g, this.body.b); continue; }
      any = true; const [dx, dz] = w.curl ? this.flow(x, z) : [0, 0];
      p.setXYZ(i, x + dx * w.curl, w.y, z + dz * w.curl);
      const k = Math.min(0.85, w.curl * 0.35);
      tmp.copy(this.body).lerp(this.crest, k); c.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    this.mesh.visible = any; if (!any) return;
    p.needsUpdate = true; c.needsUpdate = true; this.geo.computeVertexNormals();
    this.tex.offset.set(t * 0.05, -t * 0.11);
  }
}
