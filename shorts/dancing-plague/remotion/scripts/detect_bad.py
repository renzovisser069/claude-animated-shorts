# frames of a video (or a PNG folder) that show the tiled-canvas glitch: a corner of the frame repeated as a grid
import subprocess, sys, os, numpy as np
src, off = sys.argv[1], int(sys.argv[2])
W, H = 135, 240
if os.path.isdir(src):
    from PIL import Image
    names = sorted(n for n in os.listdir(src) if n.endswith(".png"))
    F = np.stack([np.asarray(Image.open(os.path.join(src, n)).convert("L").resize((W, H))) for n in names]).astype(np.float32)
else:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
bad = []
for i, f in enumerate(F):
    if f.std() < 1.0:          # flat frame (planned white flash)
        continue
    v = min(np.abs(f[0:100] - f[dy:dy + 100]).mean() for dy in range(12, 70))
    h = min(np.abs(f[:, 0:40] - f[:, dx:dx + 40]).mean() for dx in range(30, 95))
    if v < 1.6 and h < 1.6:
        bad.append(off + i)
print(",".join(map(str, bad)))
