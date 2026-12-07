import sys
from PIL import Image, ImageDraw
pre, frames, out = sys.argv[1], sys.argv[2].split(','), sys.argv[3]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 6
ims = [Image.open(f'{pre}{f}.jpg').resize((270, 480)) for f in frames]
rows = (len(ims) + cols - 1) // cols
s = Image.new('RGB', (270 * cols, 480 * rows), 'black')
for i, (im, f) in enumerate(zip(ims, frames)):
    s.paste(im, ((i % cols) * 270, (i // cols) * 480)); ImageDraw.Draw(s).text(((i % cols) * 270 + 6, (i // cols) * 480 + 6), f, fill='red')
s.save(out, quality=85)
