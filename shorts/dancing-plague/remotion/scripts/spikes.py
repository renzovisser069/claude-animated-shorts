# frames whose mean colour jumps away and straight back (1-frame flashes); planned cuts change once, not twice
import subprocess, sys, numpy as np
vid, off = sys.argv[1], int(sys.argv[2])
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-vf", "scale=45:80", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
m = np.frombuffer(raw, np.uint8).reshape(-1, 80, 45, 3).astype(float).mean((1, 2))
d = np.abs(np.diff(m, axis=0)).sum(1)
print([off + i for i in range(1, len(m) - 1) if d[i - 1] > 15 and d[i] > 15 and np.abs(m[i - 1] - m[i + 1]).sum() < 12])
