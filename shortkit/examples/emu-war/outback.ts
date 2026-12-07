// Hand-painted textures for the Western Australian wheat belt: red-ochre dirt, the wheat field seen from afar, wheat
// clumps and dry grass tufts (alpha cards), weatherboards, corrugated iron, gum bark, crate boards.
import { ctex } from "./paint";

const TAU = Math.PI * 2;
const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
const blotch = (g: CanvasRenderingContext2D, x: number, y: number, rad: number, sq: number, rgb: string, a: number) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, rad);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.save(); g.translate(x, y); g.scale(1, 1 / sq); g.translate(-x, -y);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill(); g.restore();
};
const wrap = (S: number, x: number, y: number, m: number, fn: (x: number, y: number) => void) => {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -m && x + dx < S + m && y + dy > -m && y + dy < S + m) fn(x + dx, y + dy);
};

/** red-ochre outback dirt: 1024 px = 6 m, broad soft patches, pebbles, sparse dry twigs */
export const dirtHD = () => ctex("dirtHD", 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#c97a48"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 18; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 120, 320), k = r();
    wrap(S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.3, k > 0.6 ? "222,152,98" : k > 0.3 ? "180,98,58" : "196,140,92", 0.4));
  }
  for (let i = 0; i < 900; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rr = U(r, 1.5, 4.5), c = r() > 0.5 ? "rgba(120,62,36,0.55)" : "rgba(238,190,140,0.55)";
    wrap(S, x, y, 6, (xx, yy) => { g.fillStyle = c; g.beginPath(); g.ellipse(xx, yy, rr, rr * 0.7, 0, 0, TAU); g.fill(); });
  }
  g.lineCap = "round"; g.lineWidth = 2;
  for (let i = 0; i < 160; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), l = U(r, 8, 22), a = U(r, 0, TAU);
    wrap(S, x, y, 24, (xx, yy) => { g.strokeStyle = "rgba(214,176,112,0.6)"; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + Math.cos(a) * l, yy + Math.sin(a) * l); g.stroke(); });
  }
});
/** packed road dirt, lighter and smoother, wheel ruts along u */
export const roadHD = () => ctex("roadHD", 512, 512, (g, r) => {
  const S = 512;
  g.fillStyle = "#d99a64"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 10; i++) { const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 60, 160); wrap(S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.0, r() > 0.5 ? "236,182,130" : "196,128,80", 0.35)); }
  for (const v of [0.3, 0.7]) { g.fillStyle = "rgba(160,92,56,0.35)"; g.fillRect(0, v * S - 18, S, 36); }
  for (let i = 0; i < 300; i++) { const x = U(r, 0, S), y = U(r, 0, S); g.fillStyle = "rgba(150,84,50,0.5)"; g.beginPath(); g.arc(x, y, U(r, 1, 3), 0, TAU); g.fill(); }
});
/** the wheat field seen from afar: golden rows with soft variation (1024 px = 8 m) */
export const wheatGround = () => ctex("wheatGround", 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#dcb24e"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) { const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 120, 300); wrap(S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, r() > 0.5 ? "240,206,110" : "196,150,52", 0.4)); }
  for (let y = 0; y < S; y += 16) { g.fillStyle = "rgba(160,116,40,0.22)"; g.fillRect(0, y, S, 5); }
  g.lineWidth = 2;
  for (let i = 0; i < 2600; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), h = U(r, 6, 14);
    g.strokeStyle = r() > 0.5 ? "rgba(250,224,140,0.6)" : "rgba(170,120,40,0.5)";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + U(r, -2, 2), y - h); g.stroke();
  }
});
/** one wheat clump on an alpha card (256 x 256): stalks + ears, ink-free */
export const wheatClump = () => ctex("wheatClump", 256, 256, (g, r) => {
  for (let i = 0; i < 26; i++) {
    const x0 = U(r, 40, 216), lean = U(r, -26, 26), top = U(r, 24, 70);
    const col = r() > 0.4 ? "#e3b94f" : "#c99a36";
    g.strokeStyle = col; g.lineWidth = U(r, 2.5, 4); g.lineCap = "round";
    g.beginPath(); g.moveTo(x0, 256); g.quadraticCurveTo(x0 + lean * 0.3, 140, x0 + lean, top + 24); g.stroke();
    g.fillStyle = r() > 0.5 ? "#f0cf6a" : "#d8a940";
    for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x0 + lean + (k % 2 ? 4 : -4), top + k * 7, 5, 8, (k % 2 ? 0.4 : -0.4), 0, TAU); g.fill(); }
    g.strokeStyle = "rgba(240,215,140,0.9)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x0 + lean, top); g.lineTo(x0 + lean + U(r, -6, 6), top - 18); g.stroke();
  }
});
/** dry outback grass tuft on an alpha card (256 x 128) */
export const tuft = () => ctex("tuft", 256, 128, (g, r) => {
  for (let i = 0; i < 30; i++) {
    const x0 = U(r, 70, 186), a = U(r, -1.1, 1.1), l = U(r, 50, 120);
    g.strokeStyle = r() > 0.5 ? "#c8b06a" : "#9f8a4a"; g.lineWidth = U(r, 2, 3.5); g.lineCap = "round";
    g.beginPath(); g.moveTo(x0, 128); g.quadraticCurveTo(x0 + Math.sin(a) * l * 0.4, 128 - l * 0.6, x0 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke();
  }
});
/** white-painted weatherboards with dark seams (512 px = 2 m) */
export const boards = (key: string, col: string, seam: string) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 43) {
    g.fillStyle = seam; g.fillRect(0, y, 512, 5);
    g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(0, y + 6, 512, 6);
    for (let k = 0; k < 3; k++) { const x = U(r, 0, 512); g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect(x, y + 5, U(r, 40, 140), 36); }
  }
});
/** corrugated iron roof (512 px = 2 m): ribs along v */
export const corrugated = () => ctex("corrugated", 512, 512, (g, r) => {
  g.fillStyle = "#b3b8bd"; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 16) {
    const gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, "#8d939a"); gr.addColorStop(0.5, "#d4d8dc"); gr.addColorStop(1, "#8d939a");
    g.fillStyle = gr; g.fillRect(x, 0, 16, 512);
  }
  for (let i = 0; i < 8; i++) { const x = U(r, 0, 512), y = U(r, 0, 512); blotch(g, x, y, U(r, 30, 90), 1, "150,96,64", 0.25); }
  g.fillStyle = "rgba(60,60,70,0.5)"; for (let y = 0; y < 512; y += 256) g.fillRect(0, y, 512, 4);
});
/** pale gum (eucalypt) bark with grey-pink patches */
export const bark = () => ctex("gumBark", 256, 512, (g, r) => {
  g.fillStyle = "#e2d6c6"; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 26; i++) { const x = U(r, 0, 256), y = U(r, 0, 512); blotch(g, x, y, U(r, 20, 60), 0.4, r() > 0.5 ? "168,150,140" : "214,170,150", 0.6); }
  g.strokeStyle = "rgba(120,100,90,0.4)"; g.lineWidth = 2;
  for (let i = 0; i < 20; i++) { const x = U(r, 0, 256), y = U(r, 0, 512); g.beginPath(); g.moveTo(x, y); g.lineTo(x + U(r, -4, 4), y + U(r, 30, 90)); g.stroke(); }
});
/** crate boards: pine planks with ink seams and a stencil-free darker band */
export const crateWood = () => ctex("crateWood", 512, 512, (g, r) => {
  g.fillStyle = "#b98a52"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    g.fillStyle = "rgba(40,28,30,0.8)"; g.fillRect(0, y, 512, 6);
    for (let k = 0; k < 6; k++) { g.strokeStyle = "rgba(130,86,46,0.5)"; g.lineWidth = 2; const yy = y + U(r, 14, 120); g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(170, yy + U(r, -8, 8), 340, yy + U(r, -8, 8), 512, yy); g.stroke(); }
  }
  g.fillStyle = "rgba(40,28,30,0.8)"; g.fillRect(0, 0, 10, 512); g.fillRect(502, 0, 10, 512);
  g.fillStyle = "rgba(90,96,70,0.55)"; g.fillRect(0, 230, 512, 50);
});
/** muddy water of the dam: flat brown-green with soft ripple marks */
export const damWater = () => ctex("damWater", 512, 512, (g, r) => {
  g.fillStyle = "#6f8f86"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10; i++) { const x = U(r, 0, 512), y = U(r, 0, 512); wrap(512, x, y, 160, (xx, yy) => blotch(g, xx, yy, U(r, 60, 150), 1.6, r() > 0.5 ? "140,170,160" : "90,118,108", 0.4)); }
  g.strokeStyle = "rgba(220,235,230,0.55)"; g.lineWidth = 3; g.lineCap = "round";
  for (let i = 0; i < 40; i++) { const x = U(r, 0, 512), y = U(r, 0, 512), l = U(r, 10, 34); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); }
});
