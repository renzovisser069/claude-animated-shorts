// node scripts/render_chunks.mjs <comp> <worker k> <workers n> <outdir> [chunk=32]   (run from the engine folder)
// Resumable render: worker k renders 32-frame chunks round-robin into <outdir>/c_<start>.mp4 and skips finished ones.
// One browser per worker = its own GPU process (several tabs in ONE browser share a single-threaded GPU process: no
// speed-up and a tiled-canvas glitch on ~20 % of frames). A crash or session restart loses at most one chunk.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const [comp, k, n, dir, size = "32"] = process.argv.slice(2);
const K = Number(k), Nw = Number(n), S = Number(size);
fs.mkdirSync(dir, { recursive: true });
const browserExecutable = process.env.CHROME || "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const chromiumOptions = { gl: "angle", enableMultiProcessOnLinux: true };
// BUNDLE=<dir from bundle.mjs> reuses one shared bundle (run.sh does this); otherwise bundle privately
const serveUrl = process.env.BUNDLE ? path.resolve(process.env.BUNDLE) : await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public"), outDir: path.resolve(`out/bundle_${comp}_${K}`) });
const composition = await selectComposition({ serveUrl, id: comp, browserExecutable, chromiumOptions });
const total = composition.durationInFrames;
for (let c = K * S; c < total; c += Nw * S) {
  const out = `${dir}/c_${String(c).padStart(5, "0")}.mp4`;
  if (fs.existsSync(out)) continue;
  const t0 = Date.now();
  await renderMedia({ composition, serveUrl, codec: "h264", crf: 16, outputLocation: out + ".tmp.mp4", scale: 4 / 3, concurrency: 1,
    frameRange: [c, Math.min(total - 1, c + S - 1)], browserExecutable, chromiumOptions, timeoutInMilliseconds: 600000, muted: true });
  fs.renameSync(out + ".tmp.mp4", out);
  console.log("chunk", c, ((Date.now() - t0) / 1000).toFixed(0) + "s");
}
fs.writeFileSync(`${dir}/total.txt`, String(total));
console.log("WORKER DONE", K);
