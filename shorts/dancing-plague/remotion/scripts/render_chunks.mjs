// resumable render: worker k of n renders 32-frame chunks (round-robin) to out/plc/c_<start>.mp4, skipping finished ones.
// One bundle + one browser per worker (own GPU process: no tiled-canvas glitch); a restart loses at most one chunk.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const [k, n, total, size = "32"] = process.argv.slice(2).map(Number);
const dir = "out/plc"; fs.mkdirSync(dir, { recursive: true });
const browserExecutable = "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const chromiumOptions = { gl: "angle", enableMultiProcessOnLinux: true };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public"), outDir: path.resolve(`out/bundle_${k}`) });
const composition = await selectComposition({ serveUrl, id: "PlagueShort", browserExecutable, chromiumOptions });
for (let c = k * size; c < total; c += n * size) {
  const out = `${dir}/c_${String(c).padStart(4, "0")}.mp4`;
  if (fs.existsSync(out)) continue;
  const t0 = Date.now();
  await renderMedia({ composition, serveUrl, codec: "h264", crf: 16, outputLocation: out + ".tmp.mp4", scale: 4 / 3, concurrency: 1,
    frameRange: [c, Math.min(total - 1, c + size - 1)], browserExecutable, chromiumOptions, timeoutInMilliseconds: 600000, muted: true });
  fs.renameSync(out + ".tmp.mp4", out);
  console.log("chunk", c, ((Date.now() - t0) / 1000).toFixed(0) + "s");
}
console.log("WORKER DONE", k);
