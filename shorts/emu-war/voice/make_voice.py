"""Synthesize voice.wav + words.json with Kokoro (local, onnx).
Word timings: each line is synthesized whole; words inside get durations proportional to
their stand-alone synthesized lengths, then boundaries snap to the nearest energy dip."""
import json, re, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
M = "/home/user/emu-short/voice/models/"
VOICE = sys.argv[1] if len(sys.argv) > 1 else "am_michael"
SPEED = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
k = Kokoro(M + "kokoro-v1.0.onnx", M + "voices-v1.0.bin")
# (text, pause after in s)
LINES = [
 ("In 1932, Australia sent soldiers with machine guns to fight a flock of birds.", .35),
 ("The birds won.", .6),
 ("After the First World War, veterans were given farms in Western Australia to grow wheat.", .3),
 ("Then twenty thousand emus showed up and started eating it.", .45),
 ("So the army sent Major Meredith, two soldiers, two machine guns and ten thousand bullets.", .45),
 ("On day one, the emus wandered out of range.", .25),
 ("When the guns finally fired, the flock split into tiny groups and sprinted off in every direction.", .45),
 ("Two days later, a thousand emus walked straight into an ambush at a dam.", .3),
 ("The gun jammed after twelve.", .5),
 ("So Meredith bolted a machine gun onto a truck.", .25),
 ("The emus outran the truck, and the ride was so bumpy the gunner couldn't aim.", .45),
 ("After six days and two and a half thousand bullets, the army went home.", .6),
 ("Luckily, not a single soldier was hurt.", .45),
 ("Unluckily, neither were most of the emus.", .6),
 ("You see, a machine gun is built for an enemy that stays bunched up.", .3),
 ("Ever tried to hit a fly with a frying pan?", .25),
 ("One big swing, and it's already somewhere else.", .4),
 ("The emus even posted a tall lookout while the rest of the flock ate.", .45),
 ("The army came back once more, and by December they had fired nearly ten thousand bullets for about a thousand birds.", .35),
 ("That's ten bullets per emu.", .6),
 ("Today, the emu is on Australia's coat of arms.", .3),
 ("The machine gun is not.", .8),
]
SR = 24000
PS = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
def synth(t):
    a, sr = k.create(t, voice=VOICE, speed=SPEED, lang="en-us"); assert sr == SR; return a
def trim(a, thr=0.01):
    idx = np.where(np.abs(a) > thr)[0]
    return (idx[0], idx[-1] + 1) if len(idx) else (0, len(a))
def env(a, win=240):
    return np.sqrt(np.convolve(a**2, np.ones(win)/win, mode="same"))
out, words, t = [np.zeros(int(.25*SR), np.float32)], [], .25
for li, (text, pause) in enumerate(LINES):
    a = synth(text); s, e = trim(a); a = a[s:e]
    toks = text.split()
    lens = []
    for w in toks:
        b = synth(w); bs, be = trim(b); lens.append(be - bs)
    lens = np.array(lens, float); cum = np.concatenate([[0], np.cumsum(lens)]) / lens.sum() * len(a)
    en = env(a)
    bounds = [0]
    for c in cum[1:-1]:
        lo, hi = int(max(bounds[-1] + 1, c - .08*SR)), int(min(len(a) - 1, c + .08*SR))
        bounds.append(lo + int(np.argmin(en[lo:hi])) if hi > lo else int(c))
    bounds.append(len(a))
    for w, b0, b1 in zip(toks, bounds[:-1], bounds[1:]):
        words.append({"word": re.sub(r"[^\w'’-]", "", w), "start": round(t + b0/SR, 3), "end": round(t + b1/SR, 3), "line": li})
    pause *= PS
    out += [a.astype(np.float32), np.zeros(int(pause*SR), np.float32)]
    t += len(a)/SR + pause
y = np.concatenate(out)
sf.write("/home/user/emu-short/voice/voice.wav", y, SR)
json.dump(words, open("/home/user/emu-short/voice/words.json", "w"), indent=0)
print(VOICE, "dur", round(len(y)/SR, 2), "words", len(words))
